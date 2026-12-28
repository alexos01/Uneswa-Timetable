import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp, tables } from './helpers.mjs';
import { signedInAs, v7Seed } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

const FIVE = [{ min:70, point:5, letter:'A' }, { min:50, point:3, letter:'C' }, { min:0, point:0, letter:'F' }];
const lecturerRow = ()=>({ campus_id:'kwaluseni', code:'CSC111', credits:12, weights:{ assignment:40, exam:60 }, set_by_role:'lecturer', set_by_name:'Dr Lecturer', updated_at:'2026-09-20T08:00:00Z' });
function seed({ rows = [], scale = null, grading } = {}){
  const s = v7Seed();
  s.schemaVersion = 8;
  s.users.push({ id:'u-rep', email:'rep@test.local', password:'secret' });
  s.tables.staff.push({ user_id:'u-rep', role:'class_rep', campus_id:'kwaluseni', email:'rep@test.local', display_name:'Rep One' });
  s.tables.lecturer_modules.push({ user_id:'u-rep', campus_id:'kwaluseni', code:'CSC111' });
  s.tables.module_grading = rows;
  s.tables.grading_scales = scale ? [{ campus_id:'kwaluseni', bands:scale, updated_by_name:'Kwaluseni Admin' }] : [];
  s.tables.students.push({ id:'202100123', name:'Test Student', campus_id:'kwaluseni', module_ids:['k1', 'k3'], semester_version:1, history:[], updated_at:'2026-09-17T07:43:19Z', study_plan:[], tasks:[],
    extras:{ grades:[
      { id:'g1', code:'CSC111', title:'Assignment 1', kind:'assignment', score:80, outOf:100, weight:1, date:'2026-09-10' },
      { id:'g2', code:'CSC111', title:'Exam', kind:'exam', score:40, outOf:100, weight:1, date:'2026-09-20' },
    ], ...(grading ? { grading } : {}) } });
  return s;
}
async function staffSignIn(page, email){ await page.fill('#gateId', email); await page.fill('#gatePass', 'secret'); await page.click('#gateGo'); await page.waitForSelector('#signOutBtn'); }

test('a class rep sets a marking scheme; the weights must add up to 100', async ()=>{
  const { page, errors } = await openApp(browser, server.url, seed(), { localStorage:{ uneswa_terms:'1' } });
  await staffSignIn(page, 'rep@test.local');
  await page.waitForSelector('#schemeEditor');
  await page.fill('#schemeEditorW-assignment', '50'); await page.fill('#schemeEditorW-exam', '40');
  assert.match(await page.textContent('#schemeEditorTotal'), /90% \(must be 100%\)/);
  await page.click('#schemeEditorSave');
  assert.match(await page.textContent('#toast'), /90%, not 100%/);
  await page.fill('#schemeEditorW-exam', '50'); await page.fill('#schemeEditorCredits', '12');
  await page.click('#schemeEditorSave');
  await page.waitForFunction(()=>(window.__FAKE_TABLES__.module_grading || []).length === 1);
  const row = (await tables(page)).module_grading[0];
  assert.deepEqual([row.code, row.credits, row.weights, row.set_by_role], ['CSC111', 12, { assignment:50, exam:50 }, 'class_rep']);
  assert.match(await page.textContent('#schemeEditor'), /Set by Rep One \(class rep\)/);
  assert.deepEqual(errors, []);
});

test('the lecturer replaces the rep’s scheme, and then the rep cannot change it', async ()=>{
  const repRow = { ...lecturerRow(), weights:{ exam:100 }, set_by_role:'class_rep', set_by_name:'Rep One' };
  const a = await openApp(browser, server.url, seed({ rows:[repRow] }), { localStorage:{ uneswa_terms:'1' } });
  await staffSignIn(a.page, 'lect@test.local');
  await a.page.waitForSelector('#schemeEditor');
  assert.match(await a.page.textContent('#schemeEditor'), /Set by Rep One \(class rep\)\./);
  await a.page.fill('#schemeEditorW-exam', '60'); await a.page.fill('#schemeEditorW-assignment', '40');
  await a.page.click('#schemeEditorSave');
  await a.page.waitForFunction(()=>window.__FAKE_TABLES__.module_grading[0].set_by_role === 'lecturer');
  assert.deepEqual(a.errors, []);

  const b = await openApp(browser, server.url, seed({ rows:[lecturerRow()] }), { localStorage:{ uneswa_terms:'1' } });
  await staffSignIn(b.page, 'rep@test.local');
  await b.page.waitForSelector('#schemeEditor');
  assert.match(await b.page.textContent('#schemeEditor'), /Set by Dr Lecturer \(lecturer\)\. Only a lecturer or admin can change it\./);
  assert.equal(await b.page.isDisabled('#schemeEditorW-exam'), true);
  assert.equal(await b.page.isDisabled('#schemeEditorSave'), true);
  assert.deepEqual(b.errors, []);
});

test('students see staff schemes and the campus scale, which win over their own, and can set their own elsewhere', async ()=>{
  const s = seed({ rows:[lecturerRow()], scale:FIVE, grading:{ modules:{ CSC111:{ weights:{ assignment:100 } } } } });
  const { page, errors } = await openApp(browser, server.url, s, { localStorage:signedInAs(s, '202100123') });
  await page.click('[data-page=progress]'); await page.waitForSelector('#gradesCard');
  // 80 × 40% + 40 × 60% = 56%: a C, 3 points on the campus's 5-point scale. The student's "assignments only" is ignored.
  assert.match(await page.textContent('[data-subject="CSC111"]'), /56%\s*C/);
  assert.equal(await page.textContent('#grGpa'), '3.00');
  assert.match(await page.textContent('#grScaleNote'), /out of 5 on the campus scale set by Kwaluseni Admin/);
  await page.click('#howCount summary');
  assert.match(await page.textContent('[data-scheme="CSC111"]'), /12 credits[\s\S]*Assignment 40% · Exam 60%[\s\S]*Set by Dr Lecturer \(lecturer\)/);
  assert.equal(await page.locator('[data-editscheme="CSC111"]').count(), 0, 'no editing a staff scheme');
  assert.equal(await page.locator('#ownScaleBtn').count(), 0, 'no own scale when the campus has one');
  await page.click('[data-editscheme="CSC211"]');
  await page.fill('#ownW-test', '100');
  await page.click('#ownSave');
  await page.waitForFunction(()=>window.__FAKE_TABLES__.students[0].extras.grading?.modules?.CSC211);
  assert.deepEqual((await tables(page)).students[0].extras.grading.modules.CSC211, { credits:null, weights:{ test:100 } });
  assert.equal(await page.locator('#howCount[open]').count(), 1, 'the section stays open after saving');
  assert.deepEqual(errors, []);
});

test('the campus admin sets the GPA scale and any module’s scheme in Settings', async ()=>{
  const { page, errors } = await openApp(browser, server.url, seed(), { localStorage:{ uneswa_terms:'1' } });
  await staffSignIn(page, 'kadmin@test.local');
  await page.click('#staffSettingsBtn'); await page.waitForSelector('#scaleEditor');
  assert.match(await page.textContent('#scaleEditor'), /Not set yet/);
  await page.fill('#scTable tr[data-band="0"] [data-f=point]', '6.5');
  await page.click('#scSave');
  assert.match(await page.textContent('#toast'), /fewer points|saved/);
  await page.waitForFunction(()=>(window.__FAKE_TABLES__.grading_scales || []).length === 1);
  assert.equal((await tables(page)).grading_scales[0].bands[0].point, 6.5);
  assert.match(await page.textContent('#scaleEditor'), /Set by Kwaluseni Admin/);
  // Admins can pick any module on the campus.
  const codes = await page.$$eval('#adminSchemeCode option', o=>o.map(x=>x.value));
  assert.ok(codes.includes('CSC111') && codes.includes('MAT111'), 'every module');
  await page.selectOption('#adminSchemeCode', 'MAT111');
  await page.fill('#adminSchemeW-exam', '100');
  await page.click('#adminSchemeSave');
  await page.waitForFunction(()=>(window.__FAKE_TABLES__.module_grading || []).some(r=>r.code === 'MAT111' && r.set_by_role === 'campus_admin'));
  assert.deepEqual(errors, []);
});
