import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp, tables } from './helpers.mjs';
import { signedInAs, v7Seed, ids } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

const iso = d=>`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const inDays = n=>{ const d = new Date(); d.setDate(d.getDate() + n); return d; };
const compact = d=>iso(d).replace(/-/g, '');
const student = (extra = {})=>({ id:'202100123', name:'Test Student', campus_id:'kwaluseni', module_ids:['k1'], semester_version:1, history:[], updated_at:'2026-09-17T07:43:19Z', study_plan:[], tasks:[], extras:{}, ...extra });
function seedFor(extra = {}, st = {}){
  const s = v7Seed();
  s.tables.students.push(student(st));
  Object.assign(s, extra);
  return s;
}
const open = (seed, { localStorage = {}, ...opts } = {})=>openApp(browser, server.url, seed, { localStorage:{ ...signedInAs(seed, '202100123'), ...localStorage }, ...opts });
async function pickCourse(page){
  await page.click('[data-page=modules]');
  await page.selectOption('#facSel', ids.FAC_SCI);
  await page.selectOption('#progSel', ids.BSC_CS);
  await page.waitForSelector('#modList .modrow', { state:'attached' });
}
const feed = ()=>`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:a1@learn\r\nSUMMARY:Lab report 1 is due\r\nCATEGORIES:CSC111\r\nDTSTART:${compact(inDays(2))}T100000\r\nDTEND:${compact(inDays(2))}T100000\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;
const MOODLE = 'https://learn.uneswa.ac.sz/calendar/export_execute.php?userid=12&authtoken=abc123&preset_what=all&preset_time=recentupcoming';

test('ticking a module shows at once, keeps the scroll, and two quick ticks are both saved', async ()=>{
  const { page, errors } = await open(seedFor(), { viewport:{ width:390, height:500 } });
  await pickCourse(page);
  const boxes = page.locator('#modList .modrow input');
  assert.ok(await boxes.count() >= 2, 'at least two modules to tick');
  const before = await page.evaluate(ids=>{ const el = document.querySelector(`#modList input[data-ids="${ids}"]`); el.scrollIntoView({ block:'center' }); return window.scrollY; }, await page.locator('#modList .modrow input:not(:checked)').first().getAttribute('data-ids'));
  assert.ok(before > 0, 'the page is scrolled down');
  const unticked = page.locator('#modList .modrow input:not(:checked)');
  const first = await unticked.first().getAttribute('data-ids');
  // Watch for any moment the picker resets (the "restart" students saw) and mark the page so a rebuild shows.
  await page.evaluate(()=>{
    window.__resets = 0;
    document.getElementById('modList').__same = true;
    new MutationObserver(()=>{ const f = document.getElementById('facSel'); if(!f || !f.value) window.__resets++; }).observe(document.getElementById('main'), { childList:true, subtree:true, attributes:true });
  });
  await page.evaluate(ids=>document.querySelector(`#modList input[data-ids="${ids}"]`).click(), first); // a tap, no scrolling by the test
  await page.waitForFunction(ids=>document.querySelector(`#modList input[data-ids="${ids}"]`)?.checked, first);
  assert.ok(Math.abs(await page.evaluate(()=>window.scrollY) - before) < 40, 'the page did not jump back to the top');
  await page.waitForFunction(()=>/CSC/.test(document.getElementById('myCourses')?.textContent || ''));
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(()=>document.getElementById('modList').__same), true, 'the module list was not rebuilt');
  assert.equal(await page.evaluate(()=>window.__resets), 0, 'the faculty and course pickers never went blank');
  const second = await page.locator('#modList .modrow input:not(:checked)').first().getAttribute('data-ids');
  await page.locator(`#modList input[data-ids="${second}"]`).check();
  await page.waitForFunction(([a, b])=>{
    const s = window.__FAKE_TABLES__.students[0].module_ids;
    return a.split(',').every(id=>s.includes(id)) && b.split(',').every(id=>s.includes(id));
  }, [first, second]);
  assert.ok((await tables(page)).students[0].module_ids.includes('k1'), 'the module that was already ticked stays');
  assert.deepEqual(errors, []);
});

test('a save tells my other devices, without sending my data, and a signal from another device brings its change in', async ()=>{
  const seed = seedFor();
  const { page, errors } = await open(seed);
  await page.waitForSelector('.subnav');
  await page.waitForFunction(()=>(window.__FAKE_BROADCASTS__ || []).some(b=>b.event === 'changed'));
  const channel = await page.evaluate(()=>window.__FAKE_BROADCASTS__.find(b=>b.event === 'changed').name);
  assert.match(channel, /^me-[0-9a-f]{24}$/, 'the channel name is a hash, not the student number');

  await pickCourse(page);
  const pick = await page.locator('#modList .modrow input:not(:checked)').first().getAttribute('data-ids');
  await page.locator(`#modList input[data-ids="${pick}"]`).check();
  await page.waitForFunction(()=>window.__FAKE_LOG__.some(l=>l.broadcast && l.event === 'changed'));
  const sent = await page.evaluate(()=>window.__FAKE_LOG__.find(l=>l.broadcast && l.event === 'changed'));
  assert.equal(sent.broadcast, channel);
  assert.deepEqual(Object.keys(sent.payload), ['device']);
  assert.ok(!JSON.stringify(sent).includes('202100123'), 'no student number in the signal');

  // Another device adds a task, then sends its signal.
  await page.evaluate(()=>{
    const s = window.__FAKE_TABLES__.students[0];
    s.tasks = [...(s.tasks || []), { id:'t-other', title:'Read chapter 4', code:'CSC111', due:'', done:false, steps:[] }];
    s.updated_at = new Date(Date.now() + 60000).toISOString();
    window.__FAKE_BROADCASTS__.filter(b=>b.event === 'changed').forEach(b=>b.cb({ payload:{ device:'other-phone' } }));
  });
  await page.click('[data-page=tasks]');
  await page.waitForFunction(()=>document.body.textContent.includes('Read chapter 4'), null, { timeout:10000 });
  assert.deepEqual(errors, []);
});

test('Moodle syncs by itself when the app opens, says what is new, and settings say it is automatic', async ()=>{
  const old = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
  const seed = seedFor({ moodleIcs:feed() }, { extras:{ moodle:{ syncedAt:old, events:[] } } });
  const { page, errors } = await open(seed, { localStorage:{ 'uneswa_moodle_url:202100123':MOODLE } });
  await page.waitForFunction(()=>window.__FAKE_TABLES__.students[0].tasks.some(t=>t.title === 'Lab report 1'), null, { timeout:10000 });
  await page.waitForFunction(()=>/Moodle: 1 new deadline/.test(document.getElementById('toast').textContent));
  assert.equal((await tables(page)).students[0].tasks.filter(t=>t.title === 'Lab report 1').length, 1);
  await page.click('[data-page=settings]'); await page.waitForSelector('#set-moodle');
  await page.click('#set-moodle summary');
  assert.match(await page.textContent('#set-moodle'), /every 20 minutes/);
  assert.deepEqual(errors, []);
});

test('pop-up messages are readable in light and in dark mode', async ()=>{
  const { page } = await open(seedFor());
  await page.waitForSelector('.subnav');
  for(const theme of ['light', 'dark']){
    const ratio = await page.evaluate(t=>{
      document.documentElement.setAttribute('data-theme', t);
      const el = document.getElementById('toast');
      el.textContent = 'Saved'; el.classList.add('show');
      const rgb = s=>s.match(/[\d.]+/g).slice(0, 3).map(Number);
      const lum = ([r, g, b])=>{ const f = v=>{ v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const cs = getComputedStyle(el);
      const a = lum(rgb(cs.color)), b = lum(rgb(cs.backgroundColor));
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    }, theme);
    assert.ok(ratio >= 4.5, `${theme}: contrast ${ratio.toFixed(2)} is at least 4.5`);
  }
});

test('a choice made the moment a page appears is not lost, even when timers run late', async ()=>{
  const lateTimers = ()=>{ const st = window.setTimeout; window.setTimeout = (f, ms, ...a)=>st(f, ms || 2000, ...a); }; // a busy phone
  const { page, errors } = await open(seedFor(), { initScript:lateTimers });
  await page.click('[data-page=modules]');
  await page.selectOption('#facSel', ids.FAC_SCI);
  assert.ok(await page.locator('#progSel option').count() > 1, 'the courses of that faculty are offered at once');
  assert.deepEqual(errors, []);
});
