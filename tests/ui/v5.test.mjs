import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp, tables } from './helpers.mjs';
import { campusSeed, v5Seed } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

async function studentSignIn(page, ready = '#facSel'){
  if(await page.locator('[data-gmode=signup]').count()) await page.click('[data-gmode=signup]'); // a new number needs this side
  await page.fill('#gateId', '202100123');
  if(await page.locator('#gateName').isVisible()) await page.fill('#gateName', 'Test Student');
  await page.click('#gateGo');
  await page.waitForSelector('#gatePass, #facSel');
  if(await page.locator('#gatePass').count()){ // after migration 004 a new student chooses a password
    await page.fill('#gateName', 'Test Student'); await page.fill('#gatePass', 'maizeriver1'); await page.fill('#gatePass2', 'maizeriver1');
    await page.check('#gateTerms');
    await page.click('#gateGo');
  }
  await page.waitForSelector(ready);
}
async function staffSignIn(page, email, tab='#tab-staff'){
  if(await page.locator(tab).count()){ await page.click(tab); await page.fill('#adminEmail', email); await page.fill('#adminPass', 'secret'); await page.click('#adminGoBtn'); }
  else { await page.fill('#gateId', email); await page.fill('#gatePass', 'secret'); await page.click('#gateGo'); } // one login page
  await page.waitForSelector('#signOutBtn');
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
  await studentSignIn(page); await pickCsc111(page, 'tasks');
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
  await page.click('[data-page=exams]');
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
  await page.click('[data-t="approvals"]');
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
  await page.click('[data-t="settings"]'); // official PDFs live in Settings, with the rest
  await page.waitForSelector('#adminSettings #docUpload');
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
  await page.waitForFunction(()=>window.__FAKE_TABLES__.official_documents.every(d=>d.title !== 'Room timetable'));
  await page.waitForSelector('.admintbl a', { hasText:'Semester 1 composite' });
  assert.equal(await page.locator('.admintbl a', { hasText:'Room timetable' }).count(), 0);
  assert.deepEqual(errors, []);
});

// Exams in the weekly timetable and the draggable study plan.
const EXAM_DAY = '2099-01-05'; // a Monday, so it is always in the future
function examSeed(){
  const seed = v5Seed();
  for(const n of [1, 2, 3]) seed.tables.exams.push({ id:'dup'+n, code:'CSC111', exam_date:EXAM_DAY, start_time:'14:00', end_time:'16:00', venue:'Tent 2', programme_id:'prog-bsc-cs', campus_id:'kwaluseni' });
  seed.tables.exams.push({ id:'other', code:'CSC111', exam_date:EXAM_DAY, start_time:'09:00', end_time:'11:00', venue:'Other course', programme_id:'prog-bcom', campus_id:'kwaluseni' });
  return seed;
}
// Picks CSC111 on the Modules page, then opens the page the test needs.
async function pickCsc111(page, goto = 'home'){
  await page.selectOption('#facSel', 'fac-sci'); await page.selectOption('#progSel', 'prog-bsc-cs');
  await page.locator('#modList .modrow', { hasText:'CSC111' }).locator('input').check();
  await page.click(`[data-page=${goto}]`);
  await page.waitForSelector({ home:'.planner', tasks:'#tasksCard', exams:'#page-exams' }[goto]);
}

test('exams: repeated rows show once, only the student\'s own course, and the grid jumps to the exam week', async ()=>{
  const { page, errors } = await openApp(browser, server.url, examSeed());
  await studentSignIn(page); await pickCsc111(page);
  assert.equal(await page.locator('.cell-exam').count(), 0, 'no exam in the current week');
  await page.click('[data-nextexam]');
  await page.waitForSelector('.cell-exam');
  assert.match(await page.textContent('.weeklabel'), /5 Jan.*11 Jan 2099/);
  assert.equal(await page.locator('.cell-exam').count(), 1, 'one exam, not three, and not the other course\'s');
  const box = await page.locator('.cell-exam').boundingBox(), col = await page.locator('td.daycol[data-day="Monday"]').boundingBox();
  assert.ok(Math.abs(box.height - 120 * 1) < 4, `a 2 hour exam is drawn 2 hours tall (${box.height})`);
  assert.ok(box.x >= col.x - 1 && box.x + box.width <= col.x + col.width + 1, 'in the Monday column');
  await page.uncheck('[data-layer=exams]');
  assert.equal(await page.locator('.cell-exam').count(), 0);
  await page.click('[data-page=exams]'); await page.waitForSelector('.examrow');
  const rows = await page.locator('.examrow').allTextContents();
  assert.equal(rows.length, 2, `the 2026 exam and one 2099 exam: ${rows}`);
  await page.click('#examsOnGrid'); // the exams page links back to the timetable, on the exam week
  await page.waitForSelector('.cell-exam');
  assert.match(await page.textContent('.weeklabel'), /5 Jan.*11 Jan 2099/);
  assert.deepEqual(errors, []);
});

test('study plan: add by clicking the grid, drag to a new day and time, stretch, and edit the note', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v5Seed());
  await studentSignIn(page); await pickCsc111(page);
  const toGrid = ()=>page.evaluate(()=>document.querySelector('.weekgrid').scrollIntoView({ block:'start' }));
  const colBox = async day=>{ await toGrid(); return page.locator(`td.daycol[data-day="${day}"]`).boundingBox(); };
  const plan = async ()=>(await tables(page)).students[0].study_plan;

  // Click an empty spot on Friday at about 10:00 (7:00 is the top of the grid, 60 px an hour).
  const fri = await colBox('Friday');
  await page.mouse.click(fri.x + 20, fri.y + 3 * 60 + 5);
  await page.fill('#edTitle', 'Past papers'); await page.click('#edSave');
  await page.waitForSelector('.cell-study');
  let [b] = await plan();
  assert.deepEqual([b.title, b.day, b.start, b.end], ['Past papers', 'Friday', '10:00', '11:00']);

  // Drag it to Wednesday at 14:00 (grabbing 10 px below its top edge).
  const wed = await colBox('Wednesday'), blk = await page.locator('.cell-study').boundingBox();
  await page.mouse.move(blk.x + 15, blk.y + 10); await page.mouse.down();
  await page.mouse.move(wed.x + 40, wed.y + 7 * 60 + 10, { steps:8 }); await page.mouse.up();
  await page.waitForFunction(()=>window.__FAKE_TABLES__.students[0].study_plan[0].day === 'Wednesday');
  [b] = await plan();
  assert.deepEqual([b.day, b.start, b.end], ['Wednesday', '14:00', '15:00'], 'moved, same length');

  // Stretch by the bottom edge to 16:30.
  await toGrid();
  const moved = await page.locator('.cell-study').boundingBox();
  await page.mouse.move(moved.x + moved.width / 2, moved.y + moved.height - 3); await page.mouse.down();
  await page.mouse.move(moved.x + moved.width / 2, moved.y + moved.height - 3 + 90 * 1, { steps:6 }); await page.mouse.up();
  await page.waitForFunction(()=>window.__FAKE_TABLES__.students[0].study_plan[0].end !== '15:00');
  assert.equal((await plan())[0].end, '16:30');

  // A click without dragging opens the editor; add a note.
  await page.locator('.cell-study').click({ position:{ x:20, y:10 } });
  await page.fill('#edNote', 'Chapters 3 and 4'); await page.click('#edSave');
  await page.waitForSelector('.cell-study .note');
  assert.equal((await plan())[0].note, 'Chapters 3 and 4');
  await page.click('[data-page=tasks]');
  assert.match(await page.textContent('#spList'), /Past papers/, 'the study plan list agrees');
  await page.click('[data-page=home]'); await page.waitForSelector('.cell-study');

  // Keyboard: arrow keys move it, Enter then Delete removes it.
  await page.locator('.cell-study').focus(); await page.keyboard.press('ArrowDown');
  await page.waitForFunction(()=>window.__FAKE_TABLES__.students[0].study_plan[0].start === '14:15');
  await page.locator('.cell-study').focus(); await page.keyboard.press('Enter');
  await page.click('#edDelete');
  await page.waitForFunction(()=>window.__FAKE_TABLES__.students[0].study_plan.length === 0);
  assert.equal(await page.locator('.cell-study').count(), 0);
  assert.deepEqual(errors, []);
});

test('study plan: a block that overlaps a class is marked', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v5Seed());
  await studentSignIn(page); await pickCsc111(page, 'tasks');
  await page.fill('#spTitle', 'Clash'); await page.selectOption('#spDay', 'Monday'); await page.fill('#spStart', '08:00'); await page.fill('#spEnd', '09:00');
  await page.click('#spAdd');
  await page.waitForSelector('#spList [data-block]');
  await page.click('[data-page=home]');
  await page.waitForSelector('.cell-study.clash');
  assert.equal(await page.locator('.cell-study .clashtag').count(), 1);
  assert.deepEqual(errors, []);
});

// Diary views: Today card, Day / Month / Agenda, tasks.
const iso = d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const inDays = n=>{ const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };

test('tasks: add, see it on Today and in the agenda, overdue grouping, tick it off', async ()=>{
  const { page, errors } = await openApp(browser, server.url, examSeed());
  await studentSignIn(page); await pickCsc111(page, 'tasks');
  await page.fill('#tkTitle', 'Lab report'); await page.selectOption('#tkCode', 'CSC111'); await page.fill('#tkDue', inDays(1));
  await page.click('#tkAdd');
  await page.waitForSelector('#tkList [data-task]');
  assert.match(await page.textContent('#tkList'), /Lab report.*CSC111.*Due tomorrow/s);
  assert.equal(await page.textContent('.subbadge'), '1', 'the Tasks tab shows how many are open');
  await page.click('[data-page=home]');
  assert.match(await page.textContent('.todaycard'), /Due soon[\s\S]*Lab report[\s\S]*Due tomorrow/);
  assert.match(await page.textContent('.todaycard'), /Next exam[\s\S]*In \d+ days[\s\S]*CSC111/);
  assert.equal((await tables(page)).students[0].tasks.length, 1);

  await page.click('[data-mode=agenda]');
  assert.match(await page.textContent('.agenda'), /Lab report/);
  await page.click('[data-mode=week]');

  await page.click('[data-page=tasks]');
  await page.fill('#tkTitle', 'Read chapter 2'); await page.fill('#tkDue', inDays(-2)); await page.click('#tkAdd');
  await page.waitForSelector('.taskgroup.overdue');
  assert.match(await page.textContent('.taskgroup.overdue'), /Overdue by 2 days/);

  await page.locator('[data-task]', { hasText:'Lab report' }).locator('[data-done]').check();
  await page.waitForFunction(()=>window.__FAKE_TABLES__.students[0].tasks.find(t=>t.title === 'Lab report').done === true);
  assert.equal((await tables(page)).students[0].tasks.find(t=>t.title === 'Lab report').progress, 100);
  await page.click('[data-page=home]');
  assert.doesNotMatch(await page.textContent('.todaycard'), /Lab report/, 'finished tasks leave Today');
  assert.deepEqual(errors, []);
});

test('views: Day, Month (click a day) and Agenda switch without losing the timetable', async ()=>{
  const { page, errors } = await openApp(browser, server.url, examSeed());
  await studentSignIn(page); await pickCsc111(page);
  assert.equal(await page.getAttribute('[data-mode=week]', 'aria-selected'), 'true');
  await page.click('[data-mode=month]');
  assert.equal(await page.locator('.mday').count() % 7, 0);
  assert.ok(await page.locator('.mday.today').count() === 1);
  await page.click('.mday.today');
  await page.waitForSelector('table.dayview');
  assert.equal(await page.locator('table.dayview th').count(), 2, 'the time column and one day');
  assert.match(await page.textContent('.weeklabel'), new RegExp(String(new Date().getFullYear())));
  await page.click('[data-nav="1"]');
  assert.equal(await page.locator('table.dayview th').count(), 2);
  await page.click('[data-mode=agenda]');
  assert.ok(await page.locator('.agrow').count() >= 1, 'classes repeat every week so the agenda has entries');
  await page.click('[data-mode=week]');
  assert.ok(await page.locator('table.weekgrid th').count() >= 6);
  assert.deepEqual(errors, []);
});

test('subjects get their own colour in the timetable', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v5Seed());
  await studentSignIn(page);
  await page.selectOption('#facSel', 'fac-sci'); await page.selectOption('#progSel', 'prog-bsc-cs');
  for(const c of ['CSC111', 'CSC211']) await page.locator('#modList .modrow', { hasText:c }).locator('input').check();
  await page.click('[data-page=home]');
  await page.waitForSelector('.cell-mod');
  const colours = await page.$$eval('.cell-mod', els=>Object.fromEntries(els.map(e=>[e.querySelector('b').textContent, e.style.background])));
  assert.notEqual(colours.CSC111, colours.CSC211);
  assert.ok(colours.CSC111 && colours.CSC211);
  assert.deepEqual(errors, []);
});

// Welcome page, terms, verification, installability.
test('welcome page: photos (saved in the app, so they always show), sections and the sign-in form together', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v5Seed());
  assert.match(await page.textContent('.herotitle'), /classes, exams and study time/);
  assert.equal(await page.locator('#herogate #gateForm').count(), 1, 'the sign-in form sits inside the header');
  assert.deepEqual(await page.$$eval('.lsection h2', h=>h.map(x=>x.textContent)), ['Lost on campus?', 'What you get', 'For every kind of student', 'How it works', 'Questions']);
  assert.equal(await page.locator('.featuregrid .feature').count(), 7);
  await page.waitForFunction(()=>!document.querySelector('.landing img[data-src]')); // they wait for the timetable
  const srcs = await page.$$eval('.landing img', i=>i.map(x=>x.src));
  assert.ok(srcs.length >= 5 && srcs.every(s=>s.startsWith(server.url + 'img/uneswa/') || s.startsWith(server.url + 'campus/photos/')), String(srcs));
  await page.waitForFunction(()=>[...document.querySelectorAll('.landing img')].every(i=>i.complete && i.naturalWidth > 600), null, { timeout:8000 });
  assert.equal(await page.locator('.landing img[hidden]').count(), 0, 'every photo loaded');
  assert.match(await page.textContent('#footer'), /Terms/);
  assert.deepEqual(errors, []);
});

test('creating a student account needs the terms to be accepted; show password works', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v5Seed());
  await page.fill('#gateId', '202100555'); await page.click('#gateGo'); await page.waitForSelector('#gatePass');
  await page.fill('#gateName', 'New One'); await page.fill('#gatePass', 'maizeriver1'); await page.fill('#gatePass2', 'maizeriver1');
  await page.check('#gateShow');
  assert.equal(await page.getAttribute('#gatePass', 'type'), 'text');
  await page.click('#gateGo');
  assert.match(await page.textContent('#gateError'), /agree to the Terms/);
  assert.equal(await page.evaluate(()=>localStorage.getItem('uneswa_terms')), null);
  const links = await page.$$eval('.termsrow a', a=>a.map(x=>x.getAttribute('href')));
  assert.deepEqual(links, ['terms.html', 'privacy.html']);
  await page.check('#gateTerms'); await page.click('#gateGo');
  await page.waitForSelector('#facSel');
  assert.equal(JSON.parse(await page.evaluate(()=>localStorage.getItem('uneswa_terms'))).version.length, 10);
  assert.deepEqual(errors, []);
});

test('staff sign-up: terms first, then a check-your-email screen with resend; forgot password', async ()=>{
  const seed = v5Seed(); seed.confirmEmail = true;
  const { page, errors } = await openApp(browser, server.url, seed);
  await page.click('#tab-staff');
  await page.fill('#adminEmail', 'newstaff@test.local'); await page.fill('#adminPass', 'longenough1');
  await page.click('#signUpBtn');
  assert.match(await page.textContent('#toast'), /agree to the Terms/);
  await page.check('#staffTerms'); await page.click('#signUpBtn');
  await page.waitForSelector('#verifyCard');
  assert.match(await page.textContent('#verifyCard'), /newstaff@test\.local/);
  await page.click('#resendBtn');
  await page.waitForFunction(()=>window.__FAKE_LOG__.some(l=>l.resend === 'newstaff@test.local'));
  await page.click('#verifyBack'); await page.waitForSelector('#forgotBtn');
  await page.fill('#adminEmail', 'newstaff@test.local'); await page.click('#forgotBtn');
  await page.waitForFunction(()=>window.__FAKE_LOG__.some(l=>l.reset === 'newstaff@test.local'));
  assert.deepEqual(errors, []);
});

test('the terms and privacy pages open and link to each other', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v5Seed());
  for(const [file, heading] of [['terms.html', 'Terms and Conditions'], ['privacy.html', 'Privacy Policy']]){
    await page.goto(server.url + file);
    assert.equal(await page.textContent('.legal h2'), heading);
    assert.ok(await page.locator('a[href="./"]').count() >= 1);
  }
  assert.match(await page.textContent('.legal'), /Supabase/);
  assert.deepEqual(errors, []);
});

test('an installed-app shortcut opens the agenda', async ()=>{
  const { page, errors } = await openApp(browser, server.url + '?view=agenda&source=shortcut', v5Seed());
  await studentSignIn(page);
  await page.selectOption('#facSel', 'fac-sci'); await page.selectOption('#progSel', 'prog-bsc-cs');
  await page.locator('#modList .modrow', { hasText:'CSC111' }).locator('input').check();
  await page.click('[data-page=home]');
  await page.waitForSelector('[data-mode=agenda]');
  assert.equal(await page.getAttribute('[data-mode=agenda]', 'aria-selected'), 'true');
  assert.deepEqual(errors, []);
});

// Pages and Settings.
test('pages: a new student starts on Modules, each page holds its own cards, and the browser back button works', async ()=>{
  const { page, errors } = await openApp(browser, server.url, examSeed());
  await studentSignIn(page);
  assert.equal(await page.getAttribute('[data-page=modules]', 'aria-current'), 'page', 'no modules yet, so start by picking them');
  assert.deepEqual(await page.$$eval('.subnav button span', b=>b.map(x=>x.textContent)), ['Timetable', 'Modules', 'Tasks', 'Exams', 'Settings']);
  assert.equal(await page.locator('#tasksCard, .planner, #officialDocs, #set-account').count(), 0, 'nothing from the other pages');
  await pickCsc111(page, 'home');
  assert.equal(new URL(page.url()).hash, '#/home');
  assert.equal(await page.locator('#facSel, #tasksCard').count(), 0, 'the timetable page has no picker and no tasks');
  await page.click('[data-page=tasks]');
  await page.waitForSelector('#studyPlanCard');
  assert.ok(await page.locator('#tasksCard').count());
  assert.equal(await page.locator('.planner').count(), 0);
  await page.click('[data-page=exams]');
  await page.waitForSelector('#officialDocs');
  await page.goBack(); // to Tasks
  await page.waitForSelector('#tasksCard');
  await page.goBack(); // to the timetable
  await page.waitForSelector('.planner');
  assert.deepEqual(errors, []);
});

test('settings: account, reminders, default view, install, help and legal links', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v5Seed());
  await studentSignIn(page); await pickCsc111(page);
  await page.click('[data-page=settings]');
  await page.waitForSelector('#set-legal');
  assert.deepEqual(await page.$$eval('.settings .card h2', h=>h.map(x=>x.textContent)), ['Account', 'Reminders', 'Appearance', 'Timetable', 'Sync and this device', 'Help', 'About and privacy']);
  assert.match(await page.textContent('#set-account'), /Test Student[\s\S]*202100123/);
  assert.equal(await page.locator('#studentCampusSel option').count(), 3);
  await page.fill('#notifMins', '25'); await page.press('#notifMins', 'Tab');
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('uneswa_notif') || '{}').minutesBefore === 25);
  await page.selectOption('#defView', 'agenda');
  await page.waitForFunction(()=>localStorage.getItem('uneswa_view') === 'agenda');
  assert.deepEqual(await page.$$eval('#set-legal a[target=_blank]', a=>a.map(x=>x.getAttribute('href'))), ['terms.html', 'privacy.html', 'cookies.html']);
  assert.match(await page.getAttribute('#setDelete', 'href'), /^mailto:.*202100123/);
  assert.ok(await page.locator('#set-help .faq').count() >= 4);
  await page.click('[data-page=home]'); await page.waitForSelector('.planner');
  assert.equal(await page.getAttribute('[data-mode=agenda]', 'aria-selected'), 'true', 'the saved default view is used');
  assert.deepEqual(errors, []);
});

test('settings: sign out returns to the welcome page', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v5Seed());
  await studentSignIn(page);
  await page.click('[data-page=settings]');
  await page.click('#switchStudentBtn');
  await page.waitForSelector('#herogate #gateForm');
  assert.equal(await page.locator('.subnav').count(), 0);
  assert.deepEqual(errors, []);
});

test('pages: a shortcut with ?page=tasks opens Tasks; before migration 005 there is no Tasks page', async ()=>{
  const a = await openApp(browser, server.url + '?page=tasks&source=shortcut', v5Seed());
  await studentSignIn(a.page, '.subnav');
  assert.equal(await a.page.getAttribute('[data-page=tasks]', 'aria-current'), 'page');
  assert.deepEqual(a.errors, []);
  const b = await openApp(browser, server.url, campusSeed());
  await studentSignIn(b.page);
  assert.deepEqual(await b.page.$$eval('.subnav button span', x=>x.map(y=>y.textContent)), ['Timetable', 'Modules', 'Exams', 'Settings']);
});
