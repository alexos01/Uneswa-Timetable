import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp } from './helpers.mjs';
import { legacySeed, ids } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

async function studentWithCsc111(seed, opts = {}){
  const { page, errors } = await openApp(browser, server.url, seed, { fixedTime:'2026-10-19T06:30:00', viewport:{ width:390, height:800 }, ...opts });
  await page.fill('#gateId', '202100123');
  await page.fill('#gateName', 'Test Student');
  await page.click('#gateGo');
  await page.waitForSelector('#facSel');
  await page.click('[data-page=modules]');
  await page.selectOption('#facSel', ids.FAC_SCI);
  await page.selectOption('#progSel', ids.BSC_CS);
  await page.locator('#modList .modrow', { hasText:'CSC111' }).locator('input').check();
  await page.click('[data-page=home]');
  await page.waitForSelector('.today-banner');
  return { page, errors };
}

test('Find it on the next class opens walking directions to its building', async ()=>{
  const { page, errors } = await studentWithCsc111(legacySeed());
  const find = page.locator('.today-banner [data-findvenue]');
  assert.equal(await find.getAttribute('data-findvenue'), 'SC.LEC.TH.I');
  await find.click();
  const sheet = page.locator('#navSheet');
  await sheet.waitFor();
  assert.equal(await sheet.locator('#navTitle').textContent(), 'SLT');
  assert.match(await sheet.locator('.navsub').textContent(), /C6 · Science Lecture Theatre I/);
  const steps = sheet.locator('.navsteps button');
  const n = await steps.count();
  assert.ok(n > 3);
  assert.ok(await sheet.locator('.navphotos img').count() > 0);
  await steps.nth(0).click();
  assert.equal(await steps.nth(0).getAttribute('aria-pressed'), 'true');
  assert.equal(await sheet.locator('.navprogress b').textContent(), `Step 1 of ${n}`);
  for(let i = 1; i < n; i++) await steps.nth(i).click();
  assert.equal(await sheet.locator('.navprogress b').textContent(), 'You are there');
  // The photos load from the app's own files.
  const broken = await page.evaluate(()=>Promise.all([...document.querySelectorAll('.navphotos img')].slice(0, 2).map(img=>img.decode().then(()=>false, ()=>true))));
  assert.deepEqual(broken, [false, false]);
  // The tip goes for good once dismissed.
  await sheet.locator('[data-navtip]').click();
  await sheet.locator('button[value=close]').click();
  await find.click();
  assert.equal(await page.locator('#navSheet .navtip').count(), 0);
  assert.deepEqual(errors, []);
});

test('venues we cannot place get no button; the campus guide finds a room by its map code', async ()=>{
  const { page, errors } = await studentWithCsc111(legacySeed());
  await page.click('[data-page=modules]');
  await page.locator('#modList .modrow', { hasText:'CSC211' }).locator('input').check(); // venue G.005
  await page.click('[data-page=home]');
  await page.waitForSelector('.today-banner');
  assert.equal(await page.locator('[data-findvenue="G.005"]').count(), 0);
  await page.click('.today-banner [data-campusguide]');
  const sheet = page.locator('#navSheet');
  await sheet.waitFor();
  assert.ok(await sheet.locator('.navrow').count() >= 17);
  await sheet.locator('#navSearch').fill('E6');
  await sheet.locator('.navrow', { hasText:'Old Lecture Theatre' }).click();
  await sheet.locator('.navpin').waitFor();
  assert.equal(await sheet.locator('.navmapsec').getAttribute('open'), '');
  await sheet.locator('[data-navback]').click();
  await sheet.locator('#navSearch').waitFor();
  assert.deepEqual(errors, []);
});

test('no directions are offered on other campuses', async ()=>{
  const seed = legacySeed();
  const { page } = await studentWithCsc111(seed);
  await page.evaluate(async ()=>{ const { state } = await import('./js/state.js'); state.campusId = 'luyengo'; const { render } = await import('./js/render.js'); render(); });
  await page.waitForSelector('.today-banner');
  assert.equal(await page.locator('[data-findvenue], [data-campusguide]').count(), 0);
});
