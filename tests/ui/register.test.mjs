import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp, tables } from './helpers.mjs';
import { signedInAs, v10Seed } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

const errorText = async (page, re)=>page.waitForFunction(s=>{ const e = document.querySelector('#gateError'); return e && !e.hidden && new RegExp(s).test(e.textContent); }, re.source);
const enterNumber = async (page, id, side = 'signin')=>{ await page.click(`[data-gmode=${side}]`); await page.fill('#gateId', id); await page.click('#gateGo'); };
async function adminSeed(){
  const s = v10Seed();
  s.users.push({ id:'u-boss', email:'boss@test.local', password:'secret' });
  s.tables.staff = (s.tables.staff || []).filter(x=>x.user_id !== 'u-boss').concat([{ user_id:'u-boss', role:'super_admin', campus_id:null, email:'boss@test.local', display_name:'Boss' }]);
  return s;
}
async function openStudents(page, email){
  await page.fill('#gateId', email); await page.fill('#gatePass', 'secret'); await page.click('#gateGo');
  await page.click('[data-t="students"]');
  await page.waitForSelector('#schoolRegister');
}

test('switched off, sign-up is unchanged: any number, no extra question', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v10Seed());
  await enterNumber(page, '202100800', 'signup');
  await page.waitForSelector('#gatePass');
  assert.equal(await page.locator('#gateProof').isVisible(), false);
  await page.fill('#gatePass', 'maizeriver1'); await page.fill('#gatePass2', 'maizeriver1'); await page.check('#gateTerms'); await page.click('#gateGo');
  await page.waitForSelector('[data-page=modules]');
  assert.deepEqual(errors, []);
});

test('a super admin uploads the list in parts and switches it on', async ()=>{
  const seed = await adminSeed();
  seed.tables.students = [{ id:'999900001', name:'Fake', campus_id:'kwaluseni', module_ids:[], semester_version:1, history:[] }];
  const { page, errors } = await openApp(browser, server.url, seed);
  await openStudents(page, 'boss@test.local');
  assert.equal(await page.textContent('#regState'), 'Off');
  assert.equal(await page.isDisabled('#regSwitch'), true, 'nothing to switch on yet');
  assert.match(await page.textContent('#regWhy'), /after you upload/, 'and it says why');
  assert.equal(await page.evaluate(()=>document.querySelector('#adminBody .card').id), 'schoolRegister', 'at the top, not below hundreds of students');
  const csv = 'Student number,Full name,Private detail\n' + Array.from({ length:230 }, (_, i)=>`2021${10000 + i},Student ${i},ID${10000 + i}`).join('\n') + '\nbad!,X,\n';
  await page.setInputFiles('#regFile', { name:'list.csv', mimeType:'text/csv', buffer:Buffer.from(csv) });
  await page.click('#regUpload');
  await page.waitForFunction(()=>/230 students saved/.test(document.querySelector('#regStatus')?.textContent));
  assert.match(await page.textContent('#regStatus'), /Line 232/);
  assert.match(await page.textContent('#regCounts'), /230 students on the list/);
  assert.deepEqual((await tables(page)).import_sizes, [100, 100, 30]);

  let asked = '';
  page.once('dialog', d=>{ asked = d.message(); d.accept(); });
  await page.click('#regSwitch');
  await page.waitForFunction(()=>document.querySelector('#regState')?.textContent === 'On');
  assert.match(asked, /1 account of 1 not on the list will be locked out/);
  assert.deepEqual(errors, []);
});

test('a campus admin can help a student but not upload or switch', async ()=>{
  const seed = v10Seed();
  seed.tables.school_register = [{ student_number:'202100801', full_name:'No Detail', status:'active', proof:null }];
  const { page, errors } = await openApp(browser, server.url, seed);
  await openStudents(page, 'kadmin@test.local');
  assert.equal(await page.locator('#regUpload, #regSwitch').count(), 0);
  await page.fill('#regNumber', '202100801'); await page.click('#regFind button');
  await page.waitForSelector('#regCode');
  page.once('dialog', d=>d.accept());
  await page.click('#regCode');
  await page.waitForSelector('.onecode');
  assert.match(await page.textContent('#stuCode'), /202100801/);
  assert.deepEqual(errors, []);
});

test('switched on, only a listed student who proves the number is theirs signs up', async ()=>{
  const seed = v10Seed();
  seed.tables.school_access.enforced = true;
  seed.tables.school_register = [{ student_number:'202100802', full_name:'Nomvula Dlamini', status:'active', proof:'9901016100002' }];
  const { page, errors } = await openApp(browser, server.url, seed);
  await enterNumber(page, '999900001');
  await errorText(page, /not on the university's list/);
  await enterNumber(page, '202100802', 'signup');
  await page.waitForSelector('#gateProof');
  assert.match(await page.textContent('#proofBox'), /National ID number/);
  await page.fill('#gatePass', 'maizeriver1'); await page.fill('#gatePass2', 'maizeriver1'); await page.check('#gateTerms');
  await page.click('#gateGo');
  await errorText(page, /Enter your National ID number/);
  await page.fill('#gateProof', '123456'); await page.click('#gateGo');
  await errorText(page, /does not match the university's records\. 4 more tries/);
  await page.fill('#gateProof', '9901 0161 00002'); await page.click('#gateGo');
  await page.waitForSelector('[data-page=modules]');
  assert.equal((await tables(page)).students.find(s=>s.id==='202100802').name, 'Nomvula Dlamini');
  assert.doesNotMatch(await page.evaluate(()=>JSON.stringify({ ...localStorage })), /9901/, 'the private detail is not kept on the device');
  assert.deepEqual(errors, []);
});

test('an account from before the switch is signed out and proves itself once', async ()=>{
  const seed = v10Seed();
  seed.tables.school_access.enforced = true;
  seed.tables.school_register = [{ student_number:'202100803', full_name:'Early Bird', status:'active', proof:'ID7777' }];
  seed.tables.students = [{ id:'202100803', name:'Early', campus_id:'kwaluseni', module_ids:['k1'], semester_version:1, history:[], study_plan:[], tasks:[], extras:{} }];
  seed.tables.student_credentials = [{ student_id:'202100803', password:'maizeriver1', failed_attempts:0, locked_until:null }];
  const { page, errors } = await openApp(browser, server.url, seed, { localStorage: signedInAs(seed, '202100803') });
  await page.waitForSelector('#gateId');
  await enterNumber(page, '202100803');
  await page.waitForSelector('#gatePass');
  await page.fill('#gatePass', 'maizeriver1'); await page.click('#gateGo');
  await errorText(page, /You are only asked once/);
  await page.fill('#gateProof', 'id-7777'); await page.click('#gateGo');
  await page.waitForSelector('[data-page=modules]');
  assert.deepEqual((await tables(page)).students[0].module_ids, ['k1'], 'their timetable is still there');
  assert.deepEqual(errors, []);
});
