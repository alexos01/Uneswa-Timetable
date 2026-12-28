import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp } from './helpers.mjs';
import { legacySeed, ids } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

async function signIn(page, id='202100777', name='Offline Student'){
  await page.fill('#gateId', id);
  await page.fill('#gateName', name);
  await page.click('#gateGo');
  await page.waitForSelector('#facSel');
}

test('installed web app opens with no connection at all', async ()=>{
  const { page, context, errors } = await openApp(browser, server.url, legacySeed(), { serviceWorkers:'allow' });
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.reload(); // the page is now controlled by the service worker
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await signIn(page);
  await page.click('[data-page=modules]');
  await page.selectOption('#facSel', ids.FAC_SCI);
  await page.selectOption('#progSel', ids.BSC_CS);
  await page.locator('#modList .modrow', { hasText:'CSC211' }).locator('input').check();
  await page.click('[data-page=home]');
  await page.waitForSelector('table.grid .cell-mod');

  await context.setOffline(true);
  await context.addInitScript(()=>{ window.__FAKE_DB__.failNetwork = true; });
  await page.reload();
  await page.click('[data-page=home]');
  await page.waitForSelector('table.grid .cell-mod');
  assert.match(await page.textContent('table.grid'), /CSC211/);
  assert.match(await page.textContent('#semesterLabel'), /offline/);
  assert.deepEqual(errors.filter(e=>!/Failed to fetch|fetchAllRows|ERR_INTERNET_DISCONNECTED/.test(e)), []);
});

test('offline, the whole campus timetable is still there to browse', async ()=>{
  const { page, context, errors } = await openApp(browser, server.url, legacySeed());
  await signIn(page, '202100778', 'Browsing Student');
  await page.click('[data-page=modules]');
  await page.selectOption('#facSel', ids.FAC_SCI);
  await page.selectOption('#progSel', ids.BSC_CS);
  await page.locator('#modList .modrow', { hasText:'CSC211' }).locator('input').check();
  await page.click('[data-page=home]');
  await page.waitForSelector('table.grid .cell-mod');
  await page.waitForFunction(()=>new Promise(r=>{ const q = indexedDB.open('uneswa-timetable'); q.onsuccess = ()=>{
    const g = q.result.transaction('kv').objectStore('kv').get('student:202100778'); g.onsuccess = ()=>r(!!g.result?.module_ids?.length); }; }));

  await context.addInitScript(()=>{ window.__FAKE_DB__.failNetwork = true; });
  await page.reload();
  await page.click('[data-page=home]');
  await page.waitForSelector('table.grid .cell-mod');
  await page.click('[data-page=modules]');
  await page.selectOption('#facSel', ids.FAC_COM);
  await page.selectOption('#progSel', ids.BCOM);
  assert.match(await page.textContent('#modList'), /ACF111/, 'another course is browsable offline');
  assert.deepEqual(errors.filter(e=>!/Failed to fetch|fetchAllRows/.test(e)), []);
});

test('modules ticked offline are saved on the device and sync when back online', async ()=>{
  const { page, context, errors } = await openApp(browser, server.url, legacySeed());
  await signIn(page, '202100779', 'Syncing Student');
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
  await page.click('[data-page=modules]');
  await page.selectOption('#facSel', ids.FAC_SCI);
  await page.selectOption('#progSel', ids.BSC_CS);
  await page.locator('#modList .modrow', { hasText:'MAT111' }).locator('input').check();
  await page.waitForFunction(()=>document.querySelector('#semesterLabel').textContent.includes('1 change waiting to sync'));
  await page.click('[data-page=home]');
  assert.match(await page.textContent('table.grid'), /MAT111/, 'the change shows straight away');

  await page.evaluate(()=>{ window.__FAKE_DB__.failNetwork = false; window.dispatchEvent(new Event('online')); });
  await page.waitForFunction(()=>window.__FAKE_TABLES__.students.some(s=>s.id==='202100779' && s.module_ids.includes('m4')));
  await page.waitForFunction(()=>!/offline|waiting to sync/.test(document.querySelector('#semesterLabel').textContent));
  assert.match(await page.textContent('#toast'), /back online/);
  assert.match(await page.textContent('table.grid'), /MAT111/);
  assert.deepEqual(errors.filter(e=>!/Failed to fetch|fetchAllRows/.test(e)), []);
});

test('a student can sign in for the first time with no connection', async ()=>{
  const { page, context, errors } = await openApp(browser, server.url, legacySeed());
  await signIn(page, '202100780', 'First Visit'); // loads the campus copy
  await page.click('[data-page=settings]');
  await page.click('#switchStudentBtn');
  await context.addInitScript(()=>{ window.__FAKE_DB__.failNetwork = true; });
  await page.reload();
  await signIn(page, '202100781', 'Offline Newcomer');
  await page.click('[data-page=modules]');
  await page.selectOption('#facSel', ids.FAC_SCI);
  await page.selectOption('#progSel', ids.BSC_CS);
  await page.locator('#modList .modrow', { hasText:'CSC111' }).locator('input').check();
  await page.click('[data-page=home]');
  await page.waitForSelector('table.grid .cell-mod');
  assert.match(await page.textContent('#semesterLabel'), /waiting to sync/);
  assert.deepEqual(errors.filter(e=>!/Failed to fetch|fetchAllRows/.test(e)), []);
});

test('on a slow connection the app opens on the saved copy at once and syncs behind it', async ()=>{
  const { page, context, errors } = await openApp(browser, server.url, legacySeed());
  await signIn(page, '202100780', 'Slow Student');
  await page.click('[data-page=modules]');
  await page.selectOption('#facSel', ids.FAC_SCI);
  await page.selectOption('#progSel', ids.BSC_CS);
  await page.locator('#modList .modrow', { hasText:'CSC211' }).locator('input').check();
  await page.click('[data-page=home]');
  await page.waitForSelector('table.grid .cell-mod');
  await page.waitForFunction(()=>new Promise(r=>{ const q = indexedDB.open('uneswa-timetable'); q.onsuccess = ()=>{
    const g = q.result.transaction('kv').objectStore('kv').get('student:202100780'); g.onsuccess = ()=>r(!!g.result?.module_ids?.length); }; }));

  // Every request now takes 3 s, and a lecturer has moved CSC211 meanwhile.
  await context.addInitScript(()=>{
    window.__FAKE_DB__.latencyMs = 3000;
    window.__FAKE_DB__.tables.modules.find(m=>m.code==='CSC211').venue = 'NEW.ROOM';
  });
  const started = Date.now();
  await page.reload();
  await page.click('[data-page=home]');
  await page.waitForSelector('table.grid .cell-mod');
  assert.ok(Date.now() - started < 2500, `timetable shown before the server answered (${Date.now() - started} ms)`);
  assert.match(await page.textContent('#semesterLabel'), /syncing/);
  assert.match(await page.textContent('table.grid'), /G\.005/, 'the saved copy');

  await page.waitForFunction(()=>!/syncing/.test(document.querySelector('#semesterLabel').textContent), null, { timeout:30000 });
  await page.waitForFunction(()=>document.querySelector('table.grid').textContent.includes('NEW.ROOM'), null, { timeout:10000 });
  assert.doesNotMatch(await page.textContent('#semesterLabel'), /offline/);
  assert.deepEqual(errors, []);
});

test('a sync that finishes while the student is typing waits until they stop', async ()=>{
  const { page, context, errors } = await openApp(browser, server.url, legacySeed());
  await signIn(page, '202100781', 'Typing Student');
  await page.click('[data-page=modules]');
  await page.selectOption('#facSel', ids.FAC_SCI);
  await page.selectOption('#progSel', ids.BSC_CS);
  await page.locator('#modList .modrow', { hasText:'CSC211' }).locator('input').check();
  await page.click('[data-page=home]');
  await page.waitForSelector('table.grid .cell-mod');
  await page.waitForFunction(()=>new Promise(r=>{ const q = indexedDB.open('uneswa-timetable'); q.onsuccess = ()=>{
    const g = q.result.transaction('kv').objectStore('kv').get('student:202100781'); g.onsuccess = ()=>r(!!g.result?.module_ids?.length); }; }));

  await context.addInitScript(()=>{
    window.__FAKE_DB__.latencyMs = 1500;
    window.__FAKE_DB__.tables.modules.find(m=>m.code==='CSC211').venue = 'NEW.ROOM';
  });
  await page.reload();
  await page.click('[data-page=modules]');
  await page.waitForSelector('#modSearch');
  await page.click('#modSearch');
  await page.keyboard.type('MAT', { delay:50 });
  await page.waitForFunction(()=>!/syncing/.test(document.querySelector('#semesterLabel').textContent), null, { timeout:30000 });
  await page.waitForTimeout(800);
  assert.equal(await page.inputValue('#modSearch'), 'MAT', 'what they typed is still there');
  assert.equal(await page.evaluate(()=>document.activeElement.id), 'modSearch', 'still in the field');

  await page.click('h1');
  await page.click('[data-page=home]');
  await page.waitForFunction(()=>document.querySelector('table.grid')?.textContent.includes('NEW.ROOM'), null, { timeout:10000 });
  assert.deepEqual(errors, []);
});

test('a change made while an earlier one is being sent is not lost', async ()=>{
  const { page } = await openApp(browser, server.url, legacySeed());
  const out = await page.evaluate(async ()=>{
    const { flushOutbox, queueStudent, pendingStudents } = await import('/js/sync.js');
    const row = (n, at)=>({ id:'202100790', module_ids:n, updated_at:at });
    const got = [];
    let release, started;
    const sending = new Promise(r=>{ started = r; });
    const sb = { from:()=>({ upsert:r=>({ select:()=>({ single:async ()=>{
      got.push(r.module_ids.length);
      if(got.length === 1){ started(); await new Promise(x=>{ release = x; }); }
      return { data:r, error:null };
    } }) }) }) };
    await queueStudent(row(['m1'], '2026-12-28T10:00:00Z'));
    const flush = flushOutbox(sb);
    await sending;
    await queueStudent(row(['m1', 'm2'], '2026-12-28T10:00:01Z')); // ticked while the first is on its way
    release(); await flush;
    const failing = error=>({ from:()=>({ upsert:()=>({ select:()=>({ single:async ()=>({ data:null, error }) }) }) }) });
    await queueStudent(row(['m1', 'm2', 'm3'], '2026-12-28T10:00:02Z'));
    await flushOutbox(failing({ message:'Service Unavailable' }));
    await flushOutbox(failing({ code:'PGRST002', message:'Could not query the database for the schema cache' }));
    const left = (await pendingStudents()).map(r=>r.module_ids.length);
    await flushOutbox(failing({ code:'23514', message:'violates check constraint' }));
    return { got, left, refused:(await pendingStudents()).length };
  });
  assert.deepEqual(out.got, [1, 2], 'both changes reach the server, in order');
  assert.deepEqual(out.left, [3], 'a busy server does not lose the change either');
  assert.equal(out.refused, 0, 'data the database refuses is not retried forever');
});

test('a campus with more than 1,000 classes loads every one of them', async ()=>{
  const seed = legacySeed();
  for(let i = 0; i < 2500; i++) seed.tables.modules.push({ id:'x' + String(i).padStart(4, '0'), code:'BIG' + (100 + i % 5), day:'Monday', start_time:'08:00', end_time:'08:50', venue:'MPH', programme_id:ids.BSC_CS });
  const { page, errors } = await openApp(browser, server.url, seed);
  const [rows, distinct] = await page.evaluate(async ()=>{ const { state } = await import('/js/state.js'); return [state.modules.length, new Set(state.modules.map(m=>m.id)).size]; });
  assert.deepEqual([rows, distinct], [2506, 2506]);
  assert.deepEqual(errors, []);
});
