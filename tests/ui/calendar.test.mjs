import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp } from './helpers.mjs';
import { signedInAs, v9Seed } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

test('modules show the Calendar’s titles, outline and credits, and grades use the UNESWA scale', async ()=>{
  const s = v9Seed();
  s.tables.students.push({ id:'202100123', name:'Test Student', campus_id:'kwaluseni', module_ids:['k1', 'k4'], semester_version:1, history:[], study_plan:[], tasks:[],
    extras:{ grades:[
      { id:'g1', code:'CSC111', title:'Test 1', kind:'test', score:80, outOf:100, weight:1, date:'2026-09-10' },
      { id:'g2', code:'CSC111', title:'Exam', kind:'exam', score:60, outOf:100, weight:1, date:'2026-09-20' },
    ] } });
  const { page, errors } = await openApp(browser, server.url, s, { localStorage:signedInAs(s, '202100123'), viewport:{ width:390, height:844 } });
  await page.click('[data-page=modules]'); await page.waitForSelector('#courseOutline');
  assert.match(await page.textContent('[data-outline="CSC111"]'), /Introduction to Computer Science.*3 h lectures and 3 h practicals a week · 4 credits/s);
  assert.equal(await page.textContent('#creditTotal'), '7.7 credits');
  assert.match(await page.getAttribute('[data-outline="CSC111"] a', 'href'), /uneswa\.ac\.sz.+#page=204$/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth), true, 'fits a phone');

  await page.click('[data-page=progress]'); await page.waitForSelector('#gradesCard');
  assert.match(await page.textContent('[data-subject="CSC111"]'), /68%\s*C\+/); // 80 x 40% + 60 x 60%
  assert.equal(await page.textContent('#grGpa'), '3.50');
  assert.match(await page.textContent('#grScaleNote'), /out of 6 on the UNESWA scale.*Lower Division range/s);
  await page.click('#howCount summary');
  assert.match(await page.textContent('[data-scheme="CSC111"]'), /4 credits.*Coursework 40% · Exam 60% \(UNESWA Calendar\)/s);
  if(process.env.SHOT) { await page.screenshot({ path:process.env.SHOT + '-grades.png', fullPage:true }); await page.click('[data-page=modules]'); await page.waitForSelector('#courseOutline'); await (await page.$('#myCourses')).screenshot({ path:process.env.SHOT + '-outline.png' }); }
  assert.deepEqual(errors, []);
});
