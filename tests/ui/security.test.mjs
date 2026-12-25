import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp } from './helpers.mjs';
import { signedInAs, v7Seed } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

// Text typed by people (names, titles, notices, venues) must never run as code or become markup.
const X = '"><img src=x onerror="window.__xss=(window.__xss||0)+1"><script>window.__xss=(window.__xss||0)+1</script>';
function hostile(){
  const s = v7Seed();
  const t = s.tables;
  t.faculties.forEach(f=>{ f.name = f.name + X; });
  t.programmes.forEach(p=>{ p.name = p.name + X; });
  t.modules.forEach(m=>{ m.venue = X; });
  t.announcements.forEach(a=>{ a.title = X; a.body = X; a.author_name = X; });
  t.class_notices.forEach(n=>{ n.title = X; n.details = X; n.venue = X; n.author_name = X; });
  t.staff.forEach(x=>{ x.display_name = X; });
  t.students.push({ id:'202100123', name:'Eve ' + X, campus_id:'kwaluseni', module_ids:['k1', 'k2'], semester_version:1, history:[], updated_at:'2026-09-17T07:43:19Z', study_plan:[],
    tasks:[{ id:'t1', title:X, code:'CSC111', type:'assignment', due:'2030-01-01', time:'', progress:0, done:false, note:X, subtasks:[{ id:'s', title:X, done:false }] }],
    extras:{ grades:[{ id:'g', code:'CSC111', title:X, kind:'test', score:1, outOf:2, weight:1, date:'' }], moodle:{ name:X, courses:[{ code:'CSC111', name:X }], tests:[{ id:'q', title:X, code:'CSC111', date:'2030-01-01' }], events:[{ id:'e', title:X, code:'', date:'2030-01-01', start:'10:00', end:'11:00', sub:X }] } } });
  return s;
}
const clean = async page=>({ ran:await page.evaluate(()=>window.__xss || 0), injected:await page.locator('img[src="x"]').count() });

test('hostile text never runs on any student page', async ()=>{
  const seed = hostile();
  const { page } = await openApp(browser, server.url, seed, { localStorage:{ ...signedInAs(seed, '202100123'), uneswa_moodle_token_unused:'' } });
  await page.waitForSelector('.subnav');
  for(const p of ['home', 'modules', 'tasks', 'progress', 'exams', 'settings']){
    await page.click(`[data-page=${p}]`); await page.waitForTimeout(250);
    assert.deepEqual(await clean(page), { ran:0, injected:0 }, p);
  }
  await page.click('[data-page=home]');
  for(const m of ['day', 'week', 'month', 'agenda']){ await page.click(`[data-mode=${m}]`); await page.waitForTimeout(200); assert.deepEqual(await clean(page), { ran:0, injected:0 }, m); }
  await page.click('#bellBtn'); await page.waitForSelector('.notif'); await page.waitForTimeout(250);
  assert.deepEqual(await clean(page), { ran:0, injected:0 }, 'notifications');
});

test('hostile text never runs in the admin, campus admin and lecturer screens', async ()=>{
  for(const email of ['admin@test.local', 'kadmin@test.local', 'lect@test.local']){
    const seed = hostile();
    const { page } = await openApp(browser, server.url, seed, { localStorage:{ uneswa_terms:'1' } });
    await page.fill('#gateId', email); await page.fill('#gatePass', 'secret'); await page.click('#gateGo');
    await page.waitForSelector('#signOutBtn');
    const tabs = await page.$$eval('.admintabs button', b=>b.map((_, i)=>i));
    for(const i of tabs){ await page.locator('.admintabs button').nth(i).click(); await page.waitForTimeout(250); assert.deepEqual(await clean(page), { ran:0, injected:0 }, email + ' tab ' + i); }
    assert.deepEqual(await clean(page), { ran:0, injected:0 }, email);
  }
});

test('the pages carry a content security policy that blocks inline script and other sites', async ()=>{
  const { readFileSync } = await import('node:fs');
  for(const f of ['index.html', 'terms.html', 'privacy.html', 'cookies.html']){
    const html = readFileSync(f, 'utf8');
    const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)?.[1] || '';
    assert.ok(/script-src 'self';/.test(csp) && !/script-src[^;]*unsafe-inline/.test(csp), f);
    assert.match(csp, /connect-src 'self' https:\/\/\*\.supabase\.co wss:\/\/\*\.supabase\.co https:\/\/api\.anthropic\.com;/, f + ': only the app, Supabase and Anthropic');
    assert.ok(/object-src 'none'/.test(csp) && /base-uri 'self'/.test(csp) && /form-action 'self'/.test(csp), f);
    assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(html), f + ' has an inline script');
  }
});
