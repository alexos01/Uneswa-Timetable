import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp, tables } from './helpers.mjs';
import { campusSeed, v5Seed } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

async function studentSignIn(page){
  await page.fill('#gateId', '202100123');
  if(await page.locator('#gateName').isVisible()) await page.fill('#gateName', 'Test Student');
  await page.click('#gateGo');
  await page.waitForSelector('#gatePass, #facSel');
  if(await page.locator('#gatePass').count()){ // after migration 004 a new student chooses a password
    await page.fill('#gateName', 'Test Student'); await page.fill('#gatePass', 'secret1'); await page.fill('#gatePass2', 'secret1');
    await page.click('#gateGo');
  }
  await page.waitForSelector('#facSel');
}
async function staffSignIn(page, email, tab='#tab-staff'){
  await page.click(tab); await page.fill('#adminEmail', email); await page.fill('#adminPass', 'secret');
  await page.click('#adminGoBtn'); await page.waitForSelector('#signOutBtn');
}

test('before migration 005 there is no level picker, study plan or PDF list', async ()=>{
  const { page, errors } = await openApp(browser, server.url, campusSeed());
  await studentSignIn(page);
  assert.equal(await page.locator('#levelSel').count(), 0);
  assert.equal(await page.locator('#studyPlanCard').count(), 0);
  assert.equal(await page.locator('#officialDocs').count(), 0);
  assert.deepEqual(errors, []);
});

test('student filters by level and sees only approved groups', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v5Seed());
  await studentSignIn(page);
  await page.selectOption('#levelSel', 'diploma');
  assert.deepEqual(await page.locator('#facSel option').allTextContents(), ['Choose a faculty…', 'Faculty of Science and Engineering']);
  await page.selectOption('#levelSel', '');
  await page.selectOption('#facSel', '__other');
  const progs = await page.locator('#progSel option').allTextContents();
  assert.ok(progs.some(p=>/Chemistry repeat group/.test(p)), String(progs));
  assert.ok(!progs.some(p=>/Choir/.test(p)), 'a group waiting for approval is hidden');
  await page.selectOption('#progSel', 'grp-ok');
  assert.match(await page.textContent('#modList'), /Dr Dlamini/, 'the lecturer is shown');
  assert.deepEqual(errors, []);
});

test('study plan: add a block, see the clash with a class, remove it, and it is saved', async ()=>{
  const seed = v5Seed();
  const { page, errors } = await openApp(browser, server.url, seed);
  await studentSignIn(page);
  await page.selectOption('#facSel', 'fac-sci'); await page.selectOption('#progSel', 'prog-bsc-cs');
  await page.locator('#modList .modrow', { hasText:'CSC111' }).locator('input').check();
  await page.waitForSelector('#studyPlanCard');
  await page.click('#spAdd');
  assert.match(await page.textContent('#toast'), /title/i, 'a block needs a title');
  await page.fill('#spTitle', 'Revise CSC111');
  await page.selectOption('#spDay', 'Monday'); await page.fill('#spStart', '08:00'); await page.fill('#spEnd', '09:00');
  await page.click('#spAdd');
  await page.waitForSelector('#spList [data-block]');
  assert.match(await page.textContent('#spList'), /Revise CSC111.*Monday 08:00–09:00/s);
  assert.match(await page.textContent('#spList'), /Overlaps CSC111/);
  assert.equal((await tables(page)).students[0].study_plan.length, 1);
  await page.click('#spList [data-del]');
  await page.waitForSelector('#spList .empty-state');
  assert.equal((await tables(page)).students[0].study_plan.length, 0);
  assert.deepEqual(errors, []);
});

test('student sees this campus\'s official PDFs only', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v5Seed());
  await studentSignIn(page);
  const card = await page.textContent('#officialDocs');
  assert.match(card, /Semester 1 composite/); assert.match(card, /2\.0 MB/);
  assert.doesNotMatch(card, /Luyengo exams/);
  assert.match(await page.getAttribute('#officialDocs a', 'href'), /__storage__\/official-timetables%2Fkwaluseni%2F1-composite\.pdf$/);
  assert.deepEqual(errors, []);
});

test('lecturer proposes a group, adds a session that must name a lecturer', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v5Seed());
  await staffSignIn(page, 'lect@test.local');
  await page.waitForSelector('#grCreate');
  await page.fill('#grName', 'Physics tutorials'); await page.selectOption('#grKind', 'group');
  await page.click('#grCreate');
  const block = page.locator('[data-group]', { hasText:'Physics tutorials' });
  await block.waitFor();
  assert.match(await block.textContent(), /Waiting for approval/);
  await block.locator('[data-f=code]').fill('PHY-TUT'); await block.locator('[data-f=start_time]').fill('15:00');
  await block.locator('[data-addsess]').click();
  assert.match(await page.textContent('#toast'), /lecturer/i);
  await block.locator('[data-f=lecturer]').fill('Dr Mamba');
  await block.locator('[data-addsess]').click();
  await page.locator('[data-group]', { hasText:'PHY-TUT' }).waitFor();
  const db = await tables(page);
  const prog = db.programmes.find(p=>p.name === 'Physics tutorials');
  assert.deepEqual([prog.status, prog.kind, prog.faculty_id], ['pending', 'group', null]);
  assert.equal(db.modules.find(m=>m.code === 'PHY-TUT').lecturer, 'Dr Mamba');
  assert.deepEqual(errors, []);
});

test('campus admin approves a waiting group and rejects nothing else', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v5Seed());
  await staffSignIn(page, 'kadmin@test.local');
  await page.click('[data-t="groups"]');
  await page.waitForSelector('[data-approve]');
  assert.match(await page.textContent('.card'), /Choir practice/);
  await page.click('[data-approve="grp-wait"]');
  await page.waitForSelector('.empty-state');
  assert.equal((await tables(page)).programmes.find(p=>p.id === 'grp-wait').status, 'approved');
  assert.deepEqual(errors, []);
});

test('campus admin uploads and deletes an official PDF', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v5Seed());
  await staffSignIn(page, 'kadmin@test.local');
  await page.click('[data-t="documents"]');
  await page.waitForSelector('#docUpload');
  await page.click('#docUpload');
  assert.match(await page.textContent('#toast'), /Choose a PDF/);
  await page.setInputFiles('#docFile', { name:'rooms.pdf', mimeType:'application/pdf', buffer:Buffer.from('%PDF-1.4') });
  await page.fill('#docTitle', 'Room timetable'); await page.selectOption('#docKind', 'room');
  await page.click('#docUpload');
  await page.locator('.admintbl a', { hasText:'Room timetable' }).waitFor();
  const db = await tables(page);
  const doc = db.official_documents.find(d=>d.title === 'Room timetable');
  assert.match(doc.file_path, /^kwaluseni\/\d+-rooms\.pdf$/);
  page.once('dialog', d=>d.accept());
  await page.click(`[data-deldoc="${doc.id}"]`);
  await page.waitForFunction(()=>!document.body.textContent.includes('Room timetable'));
  assert.deepEqual(errors, []);
});
