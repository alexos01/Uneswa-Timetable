// Renders the install-prompt screenshots listed in manifest.webmanifest, using the UI tests'
// fake backend and made-up demo data (no real student data). Run: node scripts/make-screenshots.mjs
import { startServer, launch, openApp } from '../tests/ui/helpers.mjs';
import { v5Seed } from '../tests/ui/fixtures.mjs';

const iso = n=>{ const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const server = await startServer(), browser = await launch();

async function open(viewport){
  const seed = v5Seed();
  seed.tables.exams.push({ id:'x1', code:'CSC111', exam_date:iso(12), start_time:'14:00', end_time:'16:00', venue:'Tent 2', programme_id:'prog-bsc-cs', campus_id:'kwaluseni' });
  const { page } = await openApp(browser, server.url, seed, { viewport });
  await page.fill('#gateId', '202100123'); await page.click('#gateGo'); await page.waitForSelector('#gatePass');
  await page.fill('#gateName', 'Demo Student'); await page.fill('#gatePass', 'demo1234'); await page.fill('#gatePass2', 'demo1234');
  await page.check('#gateTerms'); await page.click('#gateGo'); await page.waitForSelector('#facSel');
  await page.selectOption('#facSel', 'fac-sci'); await page.selectOption('#progSel', 'prog-bsc-cs');
  for(const c of ['CSC111', 'CSC211', 'MAT111']) await page.locator('#modList .modrow', { hasText:c }).locator('input').check();
  for(const [t, n, c] of [['Chemistry lab report', 1, 'CSC211'], ['Read chapter 2', -1, 'MAT111'], ['Group project slides', 4, 'CSC111']]){
    await page.fill('#tkTitle', t); await page.selectOption('#tkCode', c); await page.fill('#tkDue', iso(n)); await page.click('#tkAdd'); await page.waitForTimeout(150);
  }
  await page.fill('#spTitle', 'Revise CSC111 notes'); await page.selectOption('#spDay', 'Monday'); await page.fill('#spStart', '15:00'); await page.fill('#spEnd', '17:00'); await page.click('#spAdd');
  await page.waitForSelector('#spList [data-block]');
  await page.waitForTimeout(3200); // let the toast go
  return page;
}
const scrollTo = (page, sel)=>page.evaluate(s=>document.querySelector(s).scrollIntoView({ block:'start' }), sel);

let page = await open({ width:1280, height:720 });
await page.evaluate(()=>window.scrollTo(0, 0));
await scrollTo(page, '.planner'); await page.screenshot({ path:'screenshots/wide-week.png' });
await page.click('[data-mode=month]'); await scrollTo(page, '.planner'); await page.screenshot({ path:'screenshots/wide-month.png' });
await page.context().close();

page = await open({ width:540, height:960 });
await scrollTo(page, '.todaycard'); await page.screenshot({ path:'screenshots/narrow-today.png' });
await page.click('[data-mode=agenda]'); await scrollTo(page, '.planner'); await page.screenshot({ path:'screenshots/narrow-agenda.png' });
await browser.close(); await server.close();
console.log('screenshots written');
