import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp, tables } from './helpers.mjs';
import { signedInAs, v6Seed, v7Seed } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

const iso = d=>`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const inDays = n=>{ const d = new Date(); d.setDate(d.getDate() + n); return d; };
const compact = d=>iso(d).replace(/-/g, '');
const student = (modules = ['k1', 'k2'])=>({ id:'202100123', name:'Test Student', campus_id:'kwaluseni', module_ids:modules, semester_version:1, history:[], updated_at:'2026-09-17T07:43:19Z', study_plan:[], tasks:[], extras:{} });
function seedFor(extra = {}){
  const s = v7Seed();
  s.tables.students.push(student());
  Object.assign(s, extra);
  return s;
}
const open = (seed, opts = {})=>openApp(browser, server.url, seed, { localStorage: signedInAs(seed, '202100123'), ...opts });
const feed = ()=>`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:a1@learn\r\nSUMMARY:Lab report 1 is due\r\nCATEGORIES:CSC111\r\nDTSTART:${compact(inDays(2))}T100000\r\nDTEND:${compact(inDays(2))}T100000\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:a2@learn\r\nSUMMARY:Online tutorial\r\nCATEGORIES:CSC211\r\nDTSTART:${compact(inDays(1))}T133000\r\nDTEND:${compact(inDays(1))}T143000\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;
const MOODLE = 'https://learn.uneswa.ac.sz/calendar/export_execute.php?userid=12&authtoken=abc123&preset_what=all&preset_time=recentupcoming';

test('the Progress page needs migration 007', async ()=>{
  const a = await open(seedFor());
  await a.page.waitForSelector('.subnav');
  assert.deepEqual(await a.page.$$eval('.subnav button span', b=>b.map(x=>x.textContent)), ['Timetable', 'Modules', 'Tasks', 'Progress', 'Exams', 'Settings']);
  assert.deepEqual(a.errors, []);
  const s6 = v6Seed(); s6.tables.students.push(student());
  const b = await open(s6);
  await b.page.waitForSelector('.subnav');
  assert.deepEqual(await b.page.$$eval('.subnav button span', x=>x.map(y=>y.textContent)), ['Timetable', 'Modules', 'Tasks', 'Exams', 'Settings']);
});

test('grades: add results, see averages per subject and overall, delete one', async ()=>{
  const { page, errors } = await open(seedFor());
  await page.click('[data-page=progress]'); await page.waitForSelector('#gradesCard');
  await page.click('#grAdd');
  assert.match(await page.textContent('#toast'), /subject/i);
  await page.selectOption('#grCode', 'CSC111'); await page.fill('#grTitle', 'Test 1'); await page.fill('#grScore', '40'); await page.fill('#grOutOf', '50'); await page.click('#grAdd');
  await page.waitForSelector('#grList [data-grade]');
  await page.selectOption('#grCode', 'CSC111'); await page.fill('#grTitle', 'Test 2'); await page.fill('#grScore', '30'); await page.fill('#grOutOf', '50'); await page.click('#grAdd');
  await page.waitForFunction(()=>document.querySelectorAll('#grList [data-grade]').length === 2);
  assert.match(await page.textContent('#gradesCard .statrow'), /70%[\s\S]*Average/);
  assert.match(await page.textContent('[data-subject=CSC111]'), /70%/);
  assert.match(await page.textContent('#gradesCard'), /rough estimate on a generic 4\.0 scale/);
  assert.equal((await tables(page)).students[0].extras.grades.length, 2);
  await page.click('[data-delgrade]');
  await page.waitForFunction(()=>window.__FAKE_TABLES__.students[0].extras.grades.length === 1);
  assert.deepEqual(errors, []);
});

test('focus timer: a finished session is logged, the break starts, stats update', async ()=>{
  const { page, errors } = await open(seedFor());
  await page.click('[data-page=progress]'); await page.waitForSelector('#fcStart');
  await page.selectOption('#fcPreset', '15'); await page.selectOption('#fcCode', 'CSC111');
  await page.click('#fcStart');
  await page.waitForSelector('#fcClock');
  assert.match(await page.textContent('#fcClock'), /^1[45]:\d\d$/);
  assert.match(await page.textContent('.timerphase'), /Focus · CSC111/);
  // Make it nearly finished, as if the page had been left open, then come back to it.
  await page.evaluate(()=>{ const t = JSON.parse(localStorage.getItem('uneswa_focus')); t.startedAt = Date.now() - t.durationMs + 1200; localStorage.setItem('uneswa_focus', JSON.stringify(t)); });
  await page.click('[data-page=tasks]'); await page.click('[data-page=progress]');
  await page.waitForFunction(()=>window.__FAKE_TABLES__.students[0].extras.focus?.length === 1, null, { timeout:8000 });
  const s = (await tables(page)).students[0].extras.focus[0];
  assert.deepEqual([s.code, s.minutes], ['CSC111', 15]);
  await page.waitForSelector('.timerbox.rest');
  assert.match(await page.textContent('.statrow'), /15 min[\s\S]*Today/);
  assert.match(await page.textContent('#focusCard'), /Last 7 days[\s\S]*CSC111/);
  await page.click('#fcStop'); await page.waitForSelector('#fcStart');
  assert.equal(await page.evaluate(()=>localStorage.getItem('uneswa_focus')), null);
  assert.deepEqual(errors, []);
});

test('tasks: steps drive progress and a repeating task makes the next one', async ()=>{
  const { page, errors } = await open(seedFor());
  await page.click('[data-page=tasks]'); await page.waitForSelector('#tkTitle');
  await page.fill('#tkTitle', 'Weekly quiz'); await page.fill('#tkDue', iso(inDays(1))); await page.selectOption('#tkRepeat', 'weekly'); await page.click('#tkAdd');
  await page.waitForSelector('[data-task]');
  await page.click('.substeps summary');
  await page.fill('[data-subnew]', 'Read notes'); await page.click('[data-subadd]');
  await page.waitForSelector('[data-sub]');
  await page.fill('[data-subnew]', 'Do past paper'); await page.press('[data-subnew]', 'Enter');
  await page.waitForFunction(()=>document.querySelectorAll('[data-sub]').length === 2);
  assert.match(await page.textContent('.substeps summary'), /Steps 0\/2.*repeats every week/);
  await page.locator('[data-sub]').first().check();
  await page.waitForFunction(()=>window.__FAKE_TABLES__.students[0].tasks[0].progress === 50);
  await page.locator('[data-sub]').nth(1).click(); // click, not check(): the page redraws with the next task and check() would tick that one
  await page.waitForFunction(()=>window.__FAKE_TABLES__.students[0].tasks.length === 2);
  const t = (await tables(page)).students[0].tasks;
  const done = t.find(x=>x.done), next = t.find(x=>!x.done);
  assert.equal(done.progress, 100);
  assert.equal(next.title, 'Weekly quiz'); assert.equal(next.due, iso(inDays(8)), 'a week later');
  assert.ok(next.subtasks.every(s=>!s.done), 'steps start again');
  assert.deepEqual(errors, []);
});

test('moodle: asked once, a wrong link is refused, a good one brings in deadlines and events, then sync twice adds nothing', async ()=>{
  const seed = seedFor({ moodleIcs:feed() });
  const { page, errors } = await open(seed);
  await page.waitForSelector('#moodlePrompt');
  assert.match(await page.textContent('#moodlePrompt'), /learn\.uneswa\.ac\.sz[\s\S]*optional/);
  await page.click('#mpLater');
  assert.equal(await page.locator('#moodlePrompt').count(), 0);
  await page.click('[data-page=tasks]'); await page.click('[data-page=home]'); await page.waitForSelector('.planner');
  assert.equal(await page.locator('#moodlePrompt').count(), 0, 'not asked again for a week');

  await page.click('[data-page=settings]'); await page.waitForSelector('#set-moodle');
  await page.click('#set-moodle summary');
  await page.fill('#mdUrl', 'https://evil.example/calendar/export_execute.php?userid=1&authtoken=x'); await page.click('#mdConnect');
  assert.match(await page.textContent('#toast'), /Paste the calendar address from Moodle/);
  assert.equal((await page.evaluate(()=>window.__FAKE_LOG__.filter(l=>l.fn))).length, 0, 'nothing was sent for a wrong link');
  await page.fill('#mdUrl', MOODLE); await page.click('#mdConnect');
  await page.waitForFunction(()=>window.__FAKE_TABLES__.students[0].tasks.length === 1);
  const st = (await tables(page)).students[0];
  assert.deepEqual([st.tasks[0].title, st.tasks[0].code, st.tasks[0].due, st.tasks[0].time, st.tasks[0].source], ['Lab report 1', 'CSC111', iso(inDays(2)), '10:00', 'moodle']);
  assert.equal(st.extras.moodle.events.length, 1);
  assert.equal(st.extras.moodle.events[0].title, 'Online tutorial');
  assert.equal(JSON.stringify(st).includes('abc123'), false, 'the secret link is not saved to the server');
  assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('uneswa_moodle_url:'))), true);
  assert.match(await page.textContent('#set-moodle'), /Connected[\s\S]*last synced/i);

  await page.click('#mdSync'); await page.waitForTimeout(400);
  assert.equal((await tables(page)).students[0].tasks.length, 1, 'syncing again adds nothing twice');

  await page.click('[data-page=home]'); await page.waitForSelector('.planner');
  await page.click('[data-mode=agenda]');
  assert.match(await page.textContent('.agenda'), /Online tutorial/);
  assert.match(await page.textContent('.agenda'), /Lab report 1/);

  await page.click('[data-page=settings]'); await page.click('#mdOffLink');
  await page.waitForFunction(()=>!Object.keys(localStorage).some(k=>k.startsWith('uneswa_moodle_url:')));
  assert.equal((await tables(page)).students[0].extras.moodle.events.length, 0);
  assert.equal((await tables(page)).students[0].tasks.length, 1, 'deadlines already added stay');
  assert.deepEqual(errors, []);
});

test('moodle: a saved .ics file works without the sync function, and a sync problem is explained', async ()=>{
  const seed = seedFor({ moodleError:'Moodle did not accept that link. Export a new one from Moodle.' });
  const { page, errors } = await open(seed);
  await page.click('[data-page=settings]'); await page.waitForSelector('#set-moodle');
  await page.click('#set-moodle summary');
  await page.fill('#mdUrl', MOODLE); await page.click('#mdConnect');
  await page.waitForFunction(()=>/did not accept that link/.test(document.querySelector('#toast').textContent));
  await page.setInputFiles('#mdFile', { name:'icalexport.ics', mimeType:'text/calendar', buffer:Buffer.from(feed()) });
  await page.waitForFunction(()=>window.__FAKE_TABLES__.students[0].tasks.length === 1);
  await page.waitForFunction(()=>/Imported from Moodle: 1 new deadline, 1 event/.test(document.querySelector('#toast').textContent)); // shown just after the save
  assert.deepEqual(errors, []);
});

test('rotating weeks: pin a class to week B and it only shows in week B', async ()=>{
  const { page, errors } = await open(seedFor());
  await page.click('[data-page=settings]'); await page.waitForSelector('#rotOn');
  await page.check('#rotOn'); await page.waitForSelector('#rotNow');
  await page.selectOption('#rotNow', 'A');
  await page.waitForFunction(()=>window.__FAKE_TABLES__.students[0].extras.rotation?.on === true);
  await page.click('[data-page=modules]'); await page.waitForSelector('[data-pattern]');
  const monday = page.locator('.rotrow', { hasText:'CSC111 Monday' }).locator('select');
  await monday.selectOption('B');
  await page.waitForFunction(()=>Object.values(window.__FAKE_TABLES__.students[0].extras.rotation.pattern).includes('B'));
  await page.click('[data-page=home]'); await page.waitForSelector('.weekgrid');
  await page.click('[data-mode=week]');
  const mondayCell = ()=>page.locator('td.daycol[data-day="Monday"] .cell-mod', { hasText:'CSC111' }).count();
  assert.equal(await mondayCell(), 0, 'this is week A, so the week B class is hidden');
  await page.click('[data-nav="1"]');
  await page.waitForFunction(()=>document.querySelectorAll('td.daycol[data-day="Monday"] .cell-mod').length > 0);
  assert.equal(await mondayCell(), 1, 'next week is week B');
  assert.equal(await page.locator('td.daycol[data-day="Wednesday"] .cell-mod', { hasText:'CSC111' }).count(), 1, 'an unpinned class meets every week');
  assert.deepEqual(errors, []);
});

test('dark mode: chosen in Settings, applied at once and remembered', async ()=>{
  const { page, errors } = await open(seedFor());
  const attr = ()=>page.evaluate(()=>document.documentElement.getAttribute('data-theme'));
  assert.equal(await attr(), 'light');
  const light = await page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
  await page.click('[data-page=settings]'); await page.selectOption('#themeSel', 'dark');
  assert.equal(await attr(), 'dark');
  const dark = await page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
  assert.notEqual(light, dark);
  assert.equal(await page.evaluate(()=>localStorage.getItem('uneswa_theme')), 'dark');
  await page.reload(); await page.waitForSelector('.subnav');
  assert.equal(await attr(), 'dark', 'remembered');
  await page.click('[data-page=settings]'); await page.selectOption('#themeSel', 'auto');
  assert.equal(await page.evaluate(()=>localStorage.getItem('uneswa_theme')), null);
  assert.deepEqual(errors, []);
});

test('dark mode follows the device when set to automatic', async ()=>{
  const seed = seedFor();
  const { page } = await openApp(browser, server.url, seed, { localStorage: signedInAs(seed, '202100123') });
  await page.emulateMedia({ colorScheme:'dark' });
  await page.reload(); await page.waitForSelector('.subnav');
  assert.equal(await page.evaluate(()=>document.documentElement.getAttribute('data-theme')), 'dark');
});

const unix = (d, h = 12)=>Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate(), h).getTime() / 1000);
const api = ()=>({ name:'Test Student', courses:[{ id:1, code:'CSC111', name:'Computing I' }],
  assignments:[{ id:10, code:'CSC111', course:'Computing I', title:'Lab 1', due:unix(inDays(3), 16) }],
  quizzes:[{ id:20, code:'CSC111', course:'Computing I', title:'Quiz 1', open:unix(inDays(2), 9), close:unix(inDays(2), 10) }],
  grades:[{ id:30, code:'CSC111', title:'Lab 0', score:42, outOf:50, at:unix(inDays(-5)) }] });
const TOKEN = '0123456789abcdef0123456789abcdef';

test('moodle account: connect once, deadlines and tests arrive, study reminders show, marks only if agreed', async ()=>{
  const { page, errors } = await open(seedFor({ moodleApi:api() }));
  await page.click('[data-page=settings]'); await page.waitForSelector('#mdUser');
  assert.equal(await page.isChecked('#mdMarks'), false, 'sharing marks is off until the student chooses it');
  await page.fill('#mdUser', 'nomvula'); await page.fill('#mdPass', 'secret-pw'); await page.click('#mdLogin');
  await page.waitForFunction(()=>window.__FAKE_TABLES__.students[0].tasks.length === 2);
  let st = (await tables(page)).students[0];
  assert.deepEqual(st.tasks.map(t=>[t.title, t.type, t.source]).sort(), [['Lab 1', 'assignment', 'moodle'], ['Quiz 1', 'revision', 'moodle']]);
  assert.equal(st.extras.moodle.tests.length, 1);
  assert.deepEqual(st.extras.grades || [], [], 'no marks were copied');
  const log = await page.evaluate(()=>window.__FAKE_LOG__.filter(l=>l.fn === 'moodle-sync').map(l=>l.body));
  assert.deepEqual(log.map(b=>b.action), ['login', 'sync']);
  assert.equal(log[1].grades, false, 'the sync asked for no marks');
  assert.equal(JSON.stringify(st).includes('secret-pw') || JSON.stringify(st).includes(TOKEN), false, 'neither the password nor the key is saved to the server');
  assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('uneswa_moodle_token:'))), true);
  assert.equal(await page.locator('#mdPass').count(), 0, 'the password box is gone once connected');
  assert.match(await page.textContent('#set-moodle'), /Connected as[\s\S]*CSC111/);

  await page.click('[data-page=home]'); await page.waitForSelector('#studyCard');
  assert.match(await page.textContent('#studyCard'), /Quiz 1 in 2 days · CSC111/);
  assert.match(await page.textContent('#studyCard'), /No study time logged today/);
  await page.click('#bellBtn');
  assert.match(await page.textContent('.notiflist'), /Quiz 1 in 2 days[\s\S]*Study reminder/);
  await page.click('#bellBtn'); await page.waitForSelector('.subnav');

  await page.click('[data-page=settings]'); await page.check('#mdMarks');
  await page.waitForFunction(()=>window.__FAKE_TABLES__.students[0].extras.moodle.marks === true);
  await page.click('#mdSync');
  await page.waitForFunction(()=>(window.__FAKE_TABLES__.students[0].extras.grades || []).length === 1);
  st = (await tables(page)).students[0];
  assert.deepEqual([st.extras.grades[0].code, st.extras.grades[0].score, st.extras.grades[0].outOf, st.extras.grades[0].source], ['CSC111', 42, 50, 'moodle']);
  assert.equal((await page.evaluate(()=>window.__FAKE_LOG__.filter(l=>l.fn === 'moodle-sync').pop().body.grades)), true);
  await page.click('#mdSync'); await page.waitForTimeout(500);
  assert.equal((await tables(page)).students[0].extras.grades.length, 1, 'syncing again does not double the marks');

  await page.click('#mdOff');
  await page.waitForFunction(()=>!Object.keys(localStorage).some(k=>k.startsWith('uneswa_moodle_token:')));
  st = (await tables(page)).students[0];
  assert.deepEqual([st.extras.moodle.marks, st.extras.moodle.tests.length, st.tasks.length, st.extras.grades.length], [false, 0, 2, 1], 'deadlines and marks already copied stay');
  assert.deepEqual(errors, []);
});

test('moodle account: wrong details are explained, an expired key asks to connect again', async ()=>{
  const bad = await open(seedFor({ moodleLoginError:'Moodle did not accept that username and password' }));
  await bad.page.click('[data-page=settings]'); await bad.page.waitForSelector('#mdUser');
  await bad.page.fill('#mdUser', 'x'); await bad.page.fill('#mdPass', 'y'); await bad.page.click('#mdLogin');
  await bad.page.waitForFunction(()=>/did not accept that username/.test(document.querySelector('#toast').textContent));
  assert.equal(await bad.page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('uneswa_moodle_token:'))), false);
  const old = await open(seedFor({ moodleExpired:true }), { localStorage:{ ...signedInAs(v7Seed(), '202100123'), ['uneswa_moodle_token:202100123']:TOKEN } });
  await old.page.waitForFunction(()=>/Connect again/.test(document.querySelector('#toast')?.textContent || ''));
  await old.page.click('[data-page=settings]'); await old.page.waitForSelector('#mdUser');
  assert.equal(await old.page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('uneswa_moodle_token:'))), false, 'the dead key is forgotten');
});

test('colours: UNESWA crest colours by choice or automatically on uneswa.ac.sz, with dark mode, and the choice sticks', async ()=>{
  const { page, errors } = await open(seedFor());
  await page.waitForSelector('.subnav');
  assert.equal(await page.evaluate(()=>document.documentElement.getAttribute('data-brand')), null, 'green by default off the university domain');
  await page.click('[data-page=settings]'); await page.waitForSelector('#brandSel');
  await page.selectOption('#brandSel', 'uneswa');
  assert.equal(await page.evaluate(()=>document.documentElement.getAttribute('data-brand')), 'uneswa');
  const navy = await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--forest').trim().toLowerCase());
  assert.equal(navy, '#0b3a6f');
  await page.selectOption('#themeSel', 'dark');
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--panel').trim().toLowerCase()), '#0f1d30');
  assert.equal(await page.evaluate(()=>document.querySelector('meta[name=theme-color]').content.toLowerCase()), '#060e1a');
  await page.reload(); await page.waitForSelector('.subnav');
  assert.equal(await page.evaluate(()=>document.documentElement.getAttribute('data-brand')), 'uneswa', 'remembered');
  await page.click('[data-page=settings]'); await page.selectOption('#brandSel', 'app');
  assert.equal(await page.evaluate(()=>document.documentElement.getAttribute('data-brand')), null);
  assert.deepEqual(errors, []);
});

test('dark mode: every text box on the page is dark, so typed text and hints are readable', async ()=>{
  const { page } = await open(seedFor(), { localStorage:{ ...signedInAs(v7Seed(), '202100123'), uneswa_theme:'dark' } });
  await page.click('[data-page=settings]'); await page.waitForSelector('#set-moodle');
  const bad = await page.$$eval('input:not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea', els=>els.filter(e=>{
    const c = getComputedStyle(e).backgroundColor.match(/\d+/g).map(Number); return (c[0] + c[1] + c[2]) / 3 > 100; }).map(e=>e.id || e.type));
  assert.deepEqual(bad, []);
});

test('sharing text to the app opens Tasks with the new task already typed', async ()=>{
  const seed = seedFor();
  const { page, errors } = await openApp(browser, server.url + '?source=share&title=Read%20chapter%203&text=for%20Monday', seed, { localStorage: signedInAs(seed, '202100123') });
  await page.waitForSelector('#tkTitle');
  assert.equal(await page.inputValue('#tkTitle'), 'Read chapter 3 for Monday');
  assert.deepEqual(errors, []);
});
