// Shared harness for UI tests: serves the repo, launches Chromium and swaps
// vendor/supabase.js for the in-memory fake so tests never touch live data.
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const types = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.webmanifest':'application/manifest+json' };

export async function startServer(){
  const seen = [], instead = {}; // the path of every request, and text to serve in place of a file ('/sw.js')
  // The service worker keeps only files with the listed fingerprint, so it is told about the stand-in too.
  const text = async f=>(await readFile(join(root, f), 'utf8')).replace(/\r\n/g, '\n'), fake = await text('tests/ui/fake-supabase.js');
  instead['/vendor/supabase.js'] = fake;
  instead['/sw.js'] = (await text('sw.js')).replace(/('vendor\/supabase\.js': ')\w+/, `$1${createHash('sha256').update(fake).digest('hex').slice(0, 10)}`);
  const server = createServer(async (req, res)=>{
    seen.push(new URL(req.url, 'http://x').pathname);
    let file = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if((await stat(file).catch(()=>null))?.isDirectory()) file = join(file, 'index.html');
    try{ const body = instead[new URL(req.url, 'http://x').pathname] ?? await readFile(file); res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' }); res.end(body); }
    catch{ res.writeHead(404); res.end(); }
  });
  await new Promise(r=>server.listen(0, r));
  return { seen, instead, url:`http://localhost:${server.address().port}/`, close:()=>new Promise(r=>server.close(r)) };
}

function chromiumPath(){
  if(process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  for(const p of ['/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/google-chrome']) if(existsSync(p)) return p;
  return undefined; // fall back to a Playwright-managed browser
}

export async function launch(){
  return chromium.launch({ executablePath: chromiumPath(), args:['--no-sandbox', '--no-proxy-server'] });
}

/** Opens the app with a seeded fake backend. Returns { page, errors }.
    The service worker is blocked unless a test asks for it, so other tests always
    load the files on disk. Routes are set on the context so they also catch
    requests the service worker makes. */
export async function openApp(browser, baseUrl, seed, { viewport={ width:1280, height:900 }, localStorage={}, serviceWorkers='block', fixedTime=null, initScript=null, beforeLoad=null } = {}){
  const context = await browser.newContext({ viewport, acceptDownloads:true, serviceWorkers });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  page.on('console', m=>{ if(m.type()==='error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await context.route('**/vendor/supabase.js', route=>route.fulfill({ path: join(root, 'tests/ui/fake-supabase.js'), contentType:'text/javascript' }));
  await context.route(/^https?:\/\/(?!localhost)/, route=>route.abort()); // no outside network in tests
  await page.addInitScript(([s, ls])=>{
    window.__FAKE_DB__ = s;
    if(!('uneswa_consent' in ls) && window.localStorage.getItem('uneswa_consent') === null) window.localStorage.setItem('uneswa_consent', JSON.stringify({ v:1, choice:'all', at:'2026-12-15T00:00:00.000Z' })); // pass uneswa_consent: '' to see the cookie notice
    for(const [k,v] of Object.entries(ls)) if(k !== 'uneswa_consent' || window.localStorage.getItem(k) === null) window.localStorage.setItem(k, v); // the cookie choice, once made, is kept across reloads
  }, [seed, localStorage]);
  if(initScript) await page.addInitScript(initScript);
  if(beforeLoad) await beforeLoad({ context, page });
  // UI_CPU_SLOWDOWN=6 npm run test:ui runs the browser as slowly as a busy CI runner, to catch races.
  if(process.env.UI_CPU_SLOWDOWN) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.UI_CPU_SLOWDOWN) });
  if(fixedTime) await page.clock.setFixedTime(new Date(fixedTime)); // Date is frozen, timers still run
  await page.goto(baseUrl);
  await page.waitForFunction(()=>document.querySelector('#semesterLabel')?.textContent !== 'Loading…');
  return { page, context, errors };
}

export async function tables(page){ return page.evaluate(()=>window.__FAKE_TABLES__); }
