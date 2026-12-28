import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp } from './helpers.mjs';
import { signedInAs, v7Seed } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

const ID = '202100900';
async function open(seedChange = ()=>{}){
  const s = v7Seed();
  s.tables.campus_settings[0].semester_version = 3;
  s.tables.students.push({ id:ID, name:'Test Student', campus_id:'kwaluseni', module_ids:['k1', 'k2'], semester_version:3, history:[], study_plan:[], tasks:[], extras:{}, updated_at:'2026-12-01T00:00:00Z' });
  seedChange(s);
  const { page } = await openApp(browser, server.url, s, { localStorage:signedInAs(s, ID) });
  return page;
}
const saved = page=>page.evaluate(id=>{ const r = window.__FAKE_TABLES__.students.find(x=>x.id === id); return { modules:r.module_ids, version:r.semester_version }; }, ID);

test('a failed semester settings request never clears the modules; a real new semester still does', async ()=>{
  const page = await open();
  await page.waitForSelector('[data-page=modules]');
  await page.evaluate(async ()=>{
    const t = window.__FAKE_TABLES__, keep = t.campus_settings;
    delete t.campus_settings; // this one request now fails
    await (await import('/js/db.js')).refreshAndRender();
    t.campus_settings = keep;
  });
  assert.deepEqual(await saved(page), { modules:['k1', 'k2'], version:3 });

  await page.evaluate(async ()=>{
    window.__FAKE_TABLES__.campus_settings[0].semester_version = 4;
    await (await import('/js/db.js')).refreshAndRender();
  });
  assert.deepEqual(await saved(page), { modules:[], version:4 });
});

test('opening the app while the settings request fails keeps the modules', async ()=>{
  const page = await open(s=>{ delete s.tables.campus_settings; });
  await page.evaluate(async ()=>{
    const { state } = await import('/js/state.js'), { checkSemesterReset } = await import('/js/db.js');
    const student = { module_ids:['k1'], semester_version:3 };
    window.__reset = checkSemesterReset(student); window.__version = state.meta.semester_version;
  });
  assert.deepEqual(await page.evaluate(()=>[window.__reset, window.__version]), [false, null]);
  assert.deepEqual(await saved(page), { modules:['k1', 'k2'], version:3 });
});
