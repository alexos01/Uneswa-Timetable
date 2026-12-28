import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp, tables } from './helpers.mjs';
import { v11Seed } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

async function openMake(seed, viewport){
  const r = await openApp(browser, server.url, seed, { localStorage:{ uneswa_terms:'1' }, ...(viewport ? { viewport } : {}) });
  r.page.on('dialog', d=>d.accept());
  await r.page.fill('#gateId', 'kadmin@test.local'); await r.page.fill('#gatePass', 'secret'); await r.page.click('#gateGo');
  await r.page.click('.admintabs [data-t=make]'); await r.page.waitForSelector('#mkFrom');
  return r;
}
const upload = (page, sel, text)=>page.setInputFiles(sel, { name:'x.csv', mimeType:'text/csv', buffer:Buffer.from(text) });
const saved = page=>page.waitForFunction(()=>document.querySelector('#mkSaved')?.textContent === 'Saved', null, { timeout:8000 });

test('from this semester to the next: lecturers, clashes, publish', async ()=>{
  const { page, errors } = await openMake(v11Seed());
  const before = (await tables(page)).modules.length;
  // Who teaches what comes from a spreadsheet. Dr X has two classes at Monday 08:00.
  await upload(page, '#stFile', 'Module,Title,Lecturer,Not available\r\nCSC112,,Dr X,Fri\r\nACF112,,Dr X,\r\nMAT112,,Dr M,\r\n');
  await page.waitForFunction(()=>/2 lecturers saved/.test(document.querySelector('#stMsg')?.textContent));
  await page.fill('#mkName', 'Semester 2 2026/2027');
  await page.check('#mkSwap');
  await page.click('#mkStart');
  // CSC211 has no partner in the Calendar, so the admin chooses what takes its place.
  await page.waitForSelector('[data-aside="CSC211"]');
  await page.fill('[data-aside="CSC211"] input', 'csc 214');
  await page.click('[data-aside="CSC211"] button');
  await page.waitForSelector('[data-aside="CSC211"]', { state:'detached' });
  await page.click('[data-view=clashes]');
  assert.match(await page.textContent('#mkPlan'), /Dr X is in two places/);
  assert.match(await page.textContent('#mkPlan'), /Dr X is not available/);
  await page.click('#mkFix');
  await page.waitForFunction(()=>/No clashes/.test(document.querySelector('#mkPlan').textContent));
  await saved(page);
  assert.equal((await tables(page)).modules.length, before, 'nothing is live yet');

  await page.click('[data-view=publish]'); await page.click('#mkCheck'); await page.waitForSelector('#mkDiff');
  assert.equal(await page.isChecked('#mkNew'), true, 'different modules: a new semester is suggested');
  await page.click('#mkPublish');
  await page.waitForSelector('#mkFrom');
  const t = await tables(page), course = new Set(t.programmes.filter(p=>(p.kind || 'course') === 'course').map(p=>p.id)), live = t.modules.filter(m=>m.campus_id === 'kwaluseni' && course.has(m.programme_id));
  assert.deepEqual([...new Set(live.map(m=>m.code))].sort(), ['ACF112', 'CSC112', 'CSC214', 'MAT112']);
  assert.ok(live.filter(m=>m.code === 'CSC112').every(m=>m.lecturer === 'Dr X' && m.day !== 'Friday'));
  assert.ok(t.modules.some(m=>m.campus_id === 'luyengo'), 'other campuses are untouched');
  assert.ok(t.modules.some(m=>m.code === 'CHOIR'), 'group timetables are untouched');
  assert.deepEqual([t.campus_settings[0].semester, t.campus_settings[0].semester_version], ['Semester 2 2026/2027', 2]);
  assert.match(await page.textContent('#makeTimetable'), /Earlier timetables[\s\S]*Semester 1 2026\/2027/);
  assert.deepEqual(errors, []);
});

test('who is free, a lecturer’s week, and moving one class to a suggested time', async ()=>{
  const s = v11Seed();
  s.tables.teaching_staff = [{ id:'t1', campus_id:'kwaluseni', name:'Dr X', codes:['CSC111'], busy:[] }, { id:'t2', campus_id:'kwaluseni', name:'Dr M', codes:['MAT111'], busy:[] }];
  const { page, errors } = await openMake(s, { width:390, height:844 });
  await page.fill('#mkName', 'Next year'); await page.click('#mkStart'); await page.waitForSelector('#mkPlan');
  // Monday 08:00: Dr X teaches CSC111, so only Dr M is free. Then Dr M is marked as away.
  assert.match(await page.textContent('#stFreeList'), /1 free:\s*Dr M/);
  await page.click('[data-staff=t2]'); await page.click('[data-away="Monday|08:00"]');
  await page.waitForFunction(()=>/Nobody is free/.test(document.querySelector('#stFreeList').textContent));
  assert.deepEqual((await tables(page)).teaching_staff.find(l=>l.id === 't2').busy, [{ day:'Monday', start:'08:00', end:'09:00' }]);
  await page.click('[data-staff=t2]'); await page.click('[data-staff=t1]');
  assert.match(await page.textContent('[data-away="Monday|08:00"]'), /CSC111/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth), true, 'fits a phone');

  await page.click('[data-view=classes]'); await page.fill('#mkQ', 'MAT111'); await page.press('#mkQ', 'Enter');
  await page.waitForFunction(()=>document.querySelectorAll('#mkPlan [data-edit]:not([data-edit=new])').length === 1);
  await page.click('#mkPlan [data-edit]:not([data-edit=new])');
  await page.selectOption('#edDay', 'Monday'); await page.selectOption('#edStart', '08:00');
  await page.waitForFunction(()=>/Dr M is not available/.test(document.querySelector('#edState').textContent));
  await page.click('[data-slot="0"]');
  await page.waitForFunction(()=>/are free/.test(document.querySelector('#edState').textContent));
  await page.click('#mkEditor button:not([type=button])');
  await saved(page);
  const plan = (await tables(page)).timetable_plans[0];
  const moved = plan.data.classes.find(c=>c.code === 'MAT111');
  assert.ok(!(moved.day === 'Monday' && moved.start === '08:00') && !(moved.day === 'Thursday' && moved.start === '15:00'), 'at the suggested time');
  assert.deepEqual(errors, []);
});

test('two admins on one draft: the second save is refused, not lost silently', async ()=>{
  const { page } = await openMake(v11Seed());
  await page.fill('#mkName', 'Shared'); await page.click('#mkStart'); await page.waitForSelector('#mkPlan');
  await page.evaluate(()=>{ window.__FAKE_TABLES__.timetable_plans[0].rev = 7; });
  await page.click('[data-view=classes]'); await page.click('#mkPlan [data-edit]:not([data-edit=new])');
  await page.click('#edRemove');
  await page.waitForFunction(()=>/Another admin changed this draft/.test(document.querySelector('#mkSaved').textContent), null, { timeout:8000 });
});

test('an old timetable from a CSV file; courses not on this campus are left out', async ()=>{
  const { page, errors } = await openMake(v11Seed());
  await page.selectOption('#mkFrom', 'csv'); await page.fill('#mkName', 'From file');
  await upload(page, '#mkFile', 'Code,Day,Start,End,Venue,Course,Lecturer\r\nCSC111,Mon,8:00,8:50,A1,B.Sc. Computer Science,Dr Old\r\nZZZ111,Mon,8:00,8:50,A1,Unknown Course,\r\n');
  await page.click('#mkStart'); await page.waitForSelector('#mkPlan');
  assert.match(await page.textContent('#toast'), /left out courses not on this campus: Unknown Course/);
  const { classes } = (await tables(page)).timetable_plans[0].data;
  assert.deepEqual(classes.map(c=>[c.code, c.lecturer, c.progs]), [['CSC111', 'Dr Old', ['prog-bsc-cs']]]);
  assert.deepEqual(errors, []);
});

test('before migration 011 the tab is not shown', async ()=>{
  const s = v11Seed(); s.schemaVersion = 10; delete s.tables.timetable_plans;
  const { page } = await openApp(browser, server.url, s, { localStorage:{ uneswa_terms:'1' } });
  await page.fill('#gateId', 'kadmin@test.local'); await page.fill('#gatePass', 'secret'); await page.click('#gateGo');
  await page.waitForSelector('.admintabs');
  assert.equal(await page.locator('.admintabs [data-t=make]').count(), 0);
});
