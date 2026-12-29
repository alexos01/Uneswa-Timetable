import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startServer, launch, openApp, tables } from './helpers.mjs';
import { legacySeed, ids, signedInAs, v11Seed } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

async function signIn(page, id='202100123', name='Test Student'){
  await page.fill('#gateId', id);
  await page.fill('#gateName', name);
  await page.click('#gateGo');
  await page.waitForSelector('#facSel');
}

test('student registers, picks a course and sees the module in the weekly grid', async ()=>{
  const { page, errors } = await openApp(browser, server.url, legacySeed());
  await signIn(page);
  await page.click('[data-page=modules]');
  await page.selectOption('#facSel', ids.FAC_SCI);
  await page.selectOption('#progSel', ids.BSC_CS);
  const rows = await page.locator('#modList .modrow').allTextContents();
  assert.equal(rows.length, 3, 'one row per module code, not per session');
  assert.match(rows[0], /CSC111.*2 classes a week/);
  await page.locator('#modList .modrow', { hasText:'CSC111' }).locator('input').check();
  await page.click('[data-page=home]');
  await page.waitForSelector('table.grid .cell-mod');
  const cells = await page.locator('table.grid .cell-mod').allTextContents();
  assert.equal(cells.length, 2);
  const db = await tables(page);
  assert.deepEqual(db.students[0].module_ids.sort(), ['m1','m2']);
  assert.deepEqual(errors, []);
});

/** A catch-all degree like the live "Bachelor of Science": several subjects, and a 3-hour class stored as hour slots. */
function umbrellaSeed(){
  const seed = legacySeed();
  const mk = (id, code, day, start, end, venue='S.2.55')=>({ id, code, day, start_time:start, end_time:end, venue, programme_id:ids.BSC_CS });
  seed.tables.modules.push(
    mk('h1','CHE301','Tuesday','12:00','12:50'), mk('h2','CHE301','Tuesday','13:00','13:50'), mk('h3','CHE301','Tuesday','14:00','14:50'),
    mk('h4','CHE301','Friday','12:00','12:50'),
    mk('p1','PHY101','Monday','09:00','09:50','S.1.01'),
  );
  return seed;
}

test('a class stored as hour slots shows once, and a subject filter hides other subjects', async ()=>{
  const { page, errors } = await openApp(browser, server.url, umbrellaSeed());
  await signIn(page);
  await page.click('[data-page=modules]');
  await page.selectOption('#facSel', ids.FAC_SCI);
  await page.selectOption('#progSel', ids.BSC_CS);

  // Subjects come from the module codes, with a count of modules each.
  const subjects = await page.locator('#subjectSel option').allTextContents();
  assert.ok(subjects.some(s=>/^CHE · 1 module$/.test(s)), `CHE listed: ${subjects}`);
  assert.ok(subjects.some(s=>/^PHY · 1 module$/.test(s)));

  await page.selectOption('#subjectSel', 'CHE');
  const rows = await page.locator('#modList .modrow').allTextContents();
  assert.equal(rows.length, 1, 'only chemistry is listed');
  assert.match(rows[0], /CHE301.*2 classes a week/, '4 hour slots are 2 classes: Tue 12:00-14:50 and Fri 12:00-12:50');
  assert.match(rows[0], /Tue 12:00–14:50/);

  await page.locator('#modList .modrow', { hasText:'CHE301' }).locator('input').check();
  await page.click('[data-page=home]');
  await page.waitForSelector('table.grid .cell-mod');
  const cells = await page.locator('table.grid .cell-mod').allTextContents();
  assert.equal(cells.length, 2, 'the grid shows each class once, not once per hour');
  assert.ok(cells.some(c=>/CHE30112:00–14:50/.test(c.replace(/\s+/g,''))));
  await page.click('[data-page=modules]');
  assert.match(await page.textContent('.modchip'), /^CHE301 ×2$/, 'chips count classes, not hour slots');
  const db = await tables(page);
  assert.deepEqual(db.students[0].module_ids.sort(), ['h1','h2','h3','h4'], 'every stored row is still saved');

  await page.selectOption('#subjectSel', '');
  assert.ok(await page.locator('#modList .modrow').count() > 1, 'all subjects again');
  assert.deepEqual(errors, []);
});

test('timetable exports as a PDF', async ()=>{
  const { page, errors } = await openApp(browser, server.url, legacySeed());
  await signIn(page);
  await page.click('[data-page=modules]');
  await page.selectOption('#facSel', ids.FAC_SCI);
  await page.selectOption('#progSel', ids.BSC_CS);
  await page.locator('#modList .modrow', { hasText:'CSC211' }).locator('input').check();
  await page.click('[data-page=home]');
  await page.waitForSelector('#exportPdfBtn');
  await page.click('#exportPdfBtn');
  await page.waitForSelector('dialog#pdfPicker[open]');
  assert.equal(await page.locator('#pdfPicker .pdfdesign').count(), 5, 'five designs to choose from');
  const [download] = await Promise.all([ page.waitForEvent('download'), page.click('#pdfGo') ]);
  assert.match(download.suggestedFilename(), /Test-Student-timetable\.pdf/);
  assert.equal((await readFile(await download.path())).subarray(0, 5).toString(), '%PDF-');
  // Every other design makes a real PDF too, and the choice is remembered for next time.
  for(const id of ['print', 'night', 'list', 'large']){
    await page.click('#exportPdfBtn');
    await page.click(`#pdfPicker [data-design="${id}"]`);
    const [file] = await Promise.all([ page.waitForEvent('download'), page.click('#pdfGo') ]);
    assert.equal(file.suggestedFilename(), `Test-Student-timetable-${id}.pdf`);
    assert.equal((await readFile(await file.path())).subarray(0, 5).toString(), '%PDF-');
  }
  await page.click('#exportPdfBtn');
  assert.equal(await page.locator('#pdfPicker input[value="large"]').isChecked(), true, 'the last design is picked next time');
  await page.keyboard.press('Escape');
  assert.deepEqual(errors, []);
});

test('timetable downloads as a calendar file with the ticked classes and their exam', async ()=>{
  const { page, errors } = await openApp(browser, server.url, legacySeed(), { fixedTime:'2026-10-21T09:00:00' });
  await signIn(page);
  await page.click('[data-page=modules]');
  await page.selectOption('#facSel', ids.FAC_SCI);
  await page.selectOption('#progSel', ids.BSC_CS);
  await page.locator('#modList .modrow', { hasText:'CSC111' }).locator('input').check();
  await page.click('[data-page=home]');
  await page.waitForSelector('#exportIcsBtn');
  const [download] = await Promise.all([ page.waitForEvent('download'), page.click('#exportIcsBtn') ]);
  assert.match(download.suggestedFilename(), /Test-Student-timetable\.ics/);
  const ics = await readFile(await download.path(), 'utf8');
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 3, 'two CSC111 sessions and the CSC111 exam');
  assert.match(ics, /SUMMARY:CSC111 exam/);
  assert.match(ics, /RRULE:FREQ=WEEKLY;UNTIL=20261204T215959Z/, 'until the day before the 5 Dec exam');
  assert.match(await page.textContent('#toast'), /Calendar file downloaded/);
  assert.deepEqual(errors, []);
});

test('search is scoped to the chosen course, electives only when asked', async ()=>{
  const { page, errors } = await openApp(browser, server.url, legacySeed());
  await signIn(page);
  await page.click('[data-page=modules]');
  await page.selectOption('#facSel', ids.FAC_SCI);
  await page.selectOption('#progSel', ids.BSC_CS);
  await page.fill('#modSearch', 'CSC111');
  assert.equal(await page.locator('#searchList .modrow').count(), 1, 'only the chosen course');
  await page.check('#searchAll');
  const rows = page.locator('#searchList .modrow');
  assert.equal(await rows.count(), 2, 'one row per course');
  await rows.filter({ hasText:'Bachelor of Commerce' }).locator('input').check();
  await page.waitForFunction(()=>window.__FAKE_TABLES__.students[0]?.module_ids?.length === 1);
  assert.deepEqual((await tables(page)).students[0].module_ids, ['m6'], 'no sessions from other streams');
  assert.equal(await page.inputValue('#modSearch'), 'CSC111', 'query survives the re-render');
  assert.deepEqual(errors, []);
});

test('opens offline with the last saved timetable', async ()=>{
  const { page, context, errors } = await openApp(browser, server.url, legacySeed());
  await signIn(page, '202100999', 'Offline Student');
  await page.click('[data-page=modules]');
  await page.selectOption('#facSel', ids.FAC_SCI);
  await page.selectOption('#progSel', ids.BSC_CS);
  await page.locator('#modList .modrow', { hasText:'CSC211' }).locator('input').check();
  await page.click('[data-page=home]');
  await page.waitForSelector('table.grid .cell-mod');
  await context.addInitScript(()=>{ window.__FAKE_DB__.failNetwork = true; });
  await page.reload();
  await page.click('[data-page=home]');
  await page.waitForSelector('table.grid .cell-mod');
  assert.match(await page.textContent('#semesterLabel'), /offline/);
  assert.match(await page.textContent('table.grid'), /CSC211/);
  assert.match(await page.textContent('#toast'), /You're offline/);
  assert.deepEqual(errors.filter(e=>!/Failed to fetch|fetchAllRows/.test(e)), []);
});

test('the official timetable for a course and year downloads as PDF and CSV', async ()=>{
  const { readFile } = await import('node:fs/promises');
  const { page, errors } = await openApp(browser, server.url, legacySeed());
  await signIn(page);
  assert.equal(await page.isVisible('#courseDownloads'), false, 'hidden until a course is picked');
  await page.click('[data-page=modules]');
  await page.selectOption('#facSel', ids.FAC_SCI);
  await page.selectOption('#progSel', ids.BSC_CS);
  await page.selectOption('#yearSel', '1');
  await page.click('#coursePdfBtn');
  const [pdf] = await Promise.all([ page.waitForEvent('download'), page.click('#pdfGo') ]);
  assert.equal(pdf.suggestedFilename(), 'B.Sc.-Computer-Science-year-1-timetable.pdf');
  assert.equal((await readFile(await pdf.path())).subarray(0, 5).toString(), '%PDF-');
  const [csv] = await Promise.all([ page.waitForEvent('download'), page.click('#courseCsvBtn') ]);
  assert.equal(csv.suggestedFilename(), 'B.Sc.-Computer-Science-year-1-timetable.csv');
  assert.equal(await readFile(await csv.path(), 'utf8'), [
    'Code,Day,Start,End,Venue,Course,Faculty',
    'CSC111,Monday,08:00,08:50,SC.LEC.TH.I,B.Sc. Computer Science,Faculty of Science and Engineering',
    'CSC111,Wednesday,10:00,10:50,SC.LEC.TH.I,B.Sc. Computer Science,Faculty of Science and Engineering',
    'MAT111,Thursday,15:00,15:50,MPH,B.Sc. Computer Science,Faculty of Science and Engineering',
  ].join('\r\n') + '\r\n', 'year 2 (CSC211) is left out');
  assert.deepEqual(errors, []);
});

test('modules are easy to read: the name, each class on its own line, and a button to remove one', async ()=>{
  const seed = v11Seed();
  seed.tables.students = [{ id:'202100123', name:'Test Student', campus_id:'kwaluseni', module_ids:[], semester_version:1, history:[], tasks:[], study_plan:[], extras:{} }];
  const { page, errors } = await openApp(browser, server.url, seed, { localStorage:signedInAs(seed, '202100123') });
  await page.click('[data-page=modules]');
  await page.selectOption('#facSel', 'fac-sci'); await page.selectOption('#progSel', 'prog-bsc-cs');
  const row = page.locator('#modList .modrow', { hasText:'CSC111' });
  assert.equal(await row.locator('.modtitle').textContent(), 'Introduction to Computer Science');
  assert.deepEqual(await row.locator('.sess').allTextContents(), ['Mon 08:00–08:50 SC.LEC.TH.I', 'Wed 10:00–10:50 SC.LEC.TH.I']);
  assert.equal(await row.locator('.modadded').isVisible(), false);
  assert.ok((await row.boundingBox()).height >= 48, 'big enough to tap');
  await row.locator('input').check();
  assert.equal(await row.locator('.modadded').isVisible(), true, 'says so in words, not only with a tick');
  const mine = page.locator('.mymod', { hasText:'CSC111' });
  assert.match(await mine.textContent(), /Introduction to Computer Science.*Mon 08:00–08:50/s);
  page.once('dialog', d=>d.accept());
  await mine.locator('[data-unregister]').click();
  await page.waitForFunction(()=>!document.querySelector('.mymod'));
  assert.equal(await row.locator('input').isChecked(), false);
  assert.deepEqual((await tables(page)).students[0].module_ids, []);
  assert.deepEqual(errors, []);
});

test('the words beside the Terms box can be read, in light and dark', async ()=>{
  for(const theme of ['light', 'dark']){
    const { page, context } = await openApp(browser, server.url, v11Seed(), { localStorage:{ uneswa_theme:theme } });
    await page.click('[data-gmode=signup]'); await page.fill('#gateId', '202100999'); await page.click('#gateGo'); await page.waitForSelector('#gateTerms');
    const [text, back] = await page.evaluate(()=>{
      const label = document.querySelector('.termsrow'); let e = label;
      while(/rgba\(0, 0, 0, 0\)/.test(getComputedStyle(e).backgroundColor)) e = e.parentElement;
      return [getComputedStyle(label).color, getComputedStyle(e).backgroundColor];
    });
    const lum = c=>{ const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(v=>{ v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const [hi, lo] = [lum(text), lum(back)].sort((a, b)=>b - a);
    assert.ok((hi + 0.05) / (lo + 0.05) >= 4.5, `${theme}: ${text} on ${back}`);
    await context.close();
  }
});
