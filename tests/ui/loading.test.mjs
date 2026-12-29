import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { startServer, launch, openApp } from './helpers.mjs';
import { signedInAs, v13Seed } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

const withStudent = seed=>{
  seed.tables.students = [{ id:'202100123', name:'Test Student', campus_id:'kwaluseni', module_ids:['k1'], semester_version:1, history:[], study_plan:[], tasks:[], extras:{} }];
  seed.tables.student_credentials = [{ student_id:'202100123', password:'maizeriver1', failed_attempts:0, locked_until:null }];
  return seed;
};
const asked = page=>page.evaluate(()=>window.__FAKE_LOG__.filter(x=>x.rpc || (x.op === 'select')).map(x=>x.rpc || x.table));
/** Repeats an async check in the page until it answers yes (waitForFunction does not wait for a promise's answer). */
async function until(page, check, arg){
  for(let i = 0; i < 60; i++){ if(await page.evaluate(check, arg)) return; await page.waitForTimeout(150); }
  assert.fail('never happened: ' + check);
}
const saved = page=>until(page, ()=>new Promise(r=>{ const q = indexedDB.open('uneswa-timetable'); q.onsuccess = ()=>{ const g = q.result.transaction('kv').objectStore('kv').get('campus:kwaluseni'); g.onsuccess = ()=>r(!!g.result?.feed); }; }));

test('a new visitor can type before the server has answered, and keeps what they typed', async ()=>{
  const seed = withStudent(v13Seed()); seed.latencyMs = 2500;
  let early = null;
  const { page:p, errors } = await openApp(browser, server.url, seed, { beforeLoad: async ({ page })=>{
    page.waitForSelector('#gateId').then(async ()=>{ early = await page.textContent('#semesterLabel'); await page.fill('#gateId', '202100123'); }).catch(()=>{});
  } });
  assert.equal(early, 'Loading…', 'the form was there first');
  assert.equal(await p.inputValue('#gateId'), '202100123');
  await p.click('#gateGo'); await p.waitForSelector('#gatePass'); await p.fill('#gatePass', 'maizeriver1'); await p.click('#gateGo');
  await p.waitForSelector('.subnav');
  await p.click('[data-page=home]'); await p.waitForSelector('table.grid .cell-mod');
  assert.match(await p.textContent('table.grid'), /CSC111/);
  assert.deepEqual(errors, []);
});

test('opening the app is one request for the campus, and the campus list is filled in', async ()=>{
  const { page, errors } = await openApp(browser, server.url, withStudent(v13Seed()));
  await saved(page);
  const log = await asked(page);
  assert.deepEqual([...new Set(log)], ['app_start'], 'no table is read one by one');
  assert.ok(log.length <= 2);
  await page.click('[data-gmode=signup]');
  assert.ok(await page.locator('#gateCampus option').count() > 1);
  assert.deepEqual(errors, []);
});

test('coming back downloads the timetable only when it changed', async ()=>{
  const seed = withStudent(v13Seed());
  const { page, errors } = await openApp(browser, server.url, seed, { localStorage: signedInAs(seed, '202100123') });
  await saved(page);
  const reply = ()=>page.evaluate(async ()=>{ const { state } = await import('/js/state.js'); const { sb } = await import('/js/db.js');
    const { data } = await sb.rpc('app_start', { p_campus:'kwaluseni', p_core:state.feed.core, p_news:state.feed.news }); return { core:!!data.core, news:!!data.news }; });
  await page.reload(); await page.waitForSelector('.subnav');
  await page.waitForFunction(()=>window.__FAKE_LOG__.some(x=>x.rpc === 'app_start') && window.__FAKE_LOG__.some(x=>x.rpc === 'student_get'));
  const args = await page.evaluate(()=>window.__FAKE_LOG__.find(x=>x.rpc === 'app_start').args);
  assert.ok(args.p_core && args.p_news, 'it says which version it has');
  assert.deepEqual(await reply(), { core:false, news:false });
  // A class moves while the app is open: the page follows.
  await page.click('[data-page=home]'); await page.waitForSelector('table.grid .cell-mod');
  await page.evaluate(async ()=>{ const { sb } = await import('/js/db.js'); await sb.from('modules').update({ venue:'NEW ROOM 9' }).eq('id', 'k1'); });
  await page.waitForFunction(()=>/NEW ROOM 9/.test(document.querySelector('#main').textContent), null, { timeout:20000 });
  assert.deepEqual(errors, []);
});

test('staff still see groups waiting for approval, and students do not', async ()=>{
  const seed = withStudent(v13Seed()); seed.signedInAs = 'kadmin@test.local';
  seed.tables.programmes.push({ id:'grp-wait', name:'Waiting group', faculty_id:null, campus_id:'kwaluseni', level:'undergraduate', kind:'group', status:'pending' });
  const { page, errors } = await openApp(browser, server.url, seed);
  await page.waitForSelector('.admintabs');
  const names = p=>p.evaluate(async ()=>(await import('/js/state.js')).state.programmes.map(x=>x.name));
  assert.ok((await names(page)).includes('Waiting group'));
  delete seed.signedInAs;
  const other = await openApp(browser, server.url, seed, { localStorage: signedInAs(seed, '202100123') });
  await other.page.waitForSelector('.subnav');
  assert.ok(!(await names(other.page)).includes('Waiting group'));
  assert.deepEqual(errors, []);
});

test('with no live connection the page asks again after a few minutes', async ()=>{
  const seed = withStudent(v13Seed()); seed.noLive = true;
  const localStorage = signedInAs(seed, '202100123');
  const { page } = await openApp(browser, server.url, seed, { localStorage, beforeLoad: async ({ page })=>page.clock.install() });
  await page.waitForSelector('.subnav');
  const count = ()=>page.evaluate(()=>window.__FAKE_LOG__.filter(x=>x.rpc === 'app_start').length);
  const before = await count();
  await page.clock.runFor(2 * 60000); assert.equal(await count(), before, 'not straight away');
  await page.clock.runFor(5 * 60000); assert.ok(await count() > before);
});

test('a new version is fetched in the background, takes over on the next visit, and brings only what changed', async ()=>{
  const sw = server.instead['/sw.js'];
  const { page, context } = await openApp(browser, server.url, v13Seed(), { serviceWorkers:'allow' });
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.reload(); await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const names = ()=>page.evaluate(async ()=>(await caches.keys()).filter(k=>k.startsWith('uneswa-app-')));
  const [first] = await names();
  const css = '/* new */ ' + (await readFile(new URL('../../css/app.css', import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
  const print = createHash('sha256').update(css).digest('hex').slice(0, 10);
  server.instead['/sw.js'] = sw.replace(/'css\/app\.css': '\w+'/, `'css/app.css': '${print}'`); server.instead['/css/app.css'] = css; server.seen.length = 0;
  await page.evaluate(async ()=>{ const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
  await until(page, async ()=>!!(await navigator.serviceWorker.getRegistration()).waiting);
  assert.deepEqual(server.seen.filter(f=>/\.(js|css|html)$/.test(f) && f !== '/sw.js'), ['/css/app.css']);
  await page.goto('about:blank'); await page.goto(server.url); // the next visit
  await until(page, async f=>{ const k = (await caches.keys()).filter(k=>k.startsWith('uneswa-app-')); return k.length === 1 && k[0] !== f; }, first);
  await page.waitForSelector('#gateId');
  server.instead['/sw.js'] = sw; delete server.instead['/css/app.css'];
  await context.close();
});
