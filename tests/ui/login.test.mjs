import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp, tables } from './helpers.mjs';
import { signedInAs, v11Seed, v12Seed } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

const student = (id = '202100123')=>({ id, name:'Test Student', campus_id:'kwaluseni', module_ids:['k1'], semester_version:1, history:[], study_plan:[], tasks:[], extras:{} });
const withStudent = (seed, password = 'maizeriver1')=>{
  seed.tables.students = [student()];
  seed.tables.student_credentials = [{ student_id:'202100123', password, failed_attempts:0, locked_until:null }];
  return seed;
};
const says = (page, re, sel = '#gateError')=>page.waitForFunction(([s, r])=>{ const e = document.querySelector(s); return e && !e.hidden && new RegExp(r).test(e.textContent); }, [sel, re.source]);

test('a mistyped number does not start a new account', async ()=>{
  const { page, errors } = await openApp(browser, server.url, withStudent(v12Seed()));
  assert.equal(await page.locator('#gateCampus').count(), 0, 'signing in does not ask for a campus');
  await page.fill('#gateId', '202100124'); await page.click('#gateGo');
  await says(page, /can't find 202100124/);
  assert.equal(await page.locator('#gatePass').count(), 0);
  await page.fill('#gateId', '202100123'); await page.click('#gateGo');
  await page.waitForSelector('#gatePass');
  assert.match(await page.textContent('#gateForm h2'), /Enter your password/);
  await page.fill('#gatePass', 'maizeriver1'); await page.click('#gateGo');
  await page.waitForSelector('.subnav');
  assert.deepEqual(errors, []);
});

test('a new student creates an account from there, on the campus they choose, with a password that is hard to guess', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v12Seed());
  await page.fill('#gateId', '202100999'); await page.click('#gateGo');
  await page.click('#gateMake');
  assert.equal(await page.inputValue('#gateId'), '202100999', 'the number is kept');
  await page.selectOption('#gateCampus', 'luyengo'); await page.click('#gateGo');
  await page.waitForSelector('#gatePass2');
  await page.fill('#gateName', 'New Student'); await page.check('#gateTerms');
  const choose = async p=>{ await page.fill('#gatePass', p); await page.fill('#gatePass2', p); await page.click('#gateGo'); };
  await choose('maize12'); await says(page, /at least 8/);
  await choose('password123'); await says(page, /easy to guess/);
  await choose('x202100999'); await says(page, /student number out/);
  await choose('maizeriver1');
  await page.waitForSelector('.subnav');
  assert.equal((await tables(page)).students.find(s=>s.id === '202100999').campus_id, 'luyengo');
  assert.deepEqual(errors, []);
});

test('a short password from before the new rules still signs in', async ()=>{
  const { page } = await openApp(browser, server.url, withStudent(v12Seed(), 'old123'));
  await page.fill('#gateId', '202100123'); await page.click('#gateGo');
  await page.fill('#gatePass', 'old123'); await page.click('#gateGo');
  await page.waitForSelector('.subnav');
});

test('too many tries from one connection are explained', async ()=>{
  const seed = v12Seed(); seed.tables.too_many_lookups = true;
  const { page } = await openApp(browser, server.url, seed);
  await page.fill('#gateId', '202100123'); await page.click('#gateGo');
  await says(page, /^Too many tries from this internet connection/);
});

test('on a phone the form comes first, fits, and is large enough to read and tap', async ()=>{
  for(const [width, height] of [[390, 844], [360, 640], [320, 568]]){
    const { page, context } = await openApp(browser, server.url, v12Seed(), { viewport:{ width, height } });
    const at = await page.evaluate(()=>({
      go:document.querySelector('#gateGo').getBoundingClientRect().bottom, about:document.querySelector('.herotext').getBoundingClientRect().top,
      wide:document.documentElement.scrollWidth, font:parseFloat(getComputedStyle(document.querySelector('#gateId')).fontSize),
      small:[...document.querySelectorAll('#gateForm button, #gateForm input, #gateForm summary')].filter(e=>e.offsetParent && e.getBoundingClientRect().height < 44).map(e=>e.id || e.textContent),
      tiny:[...document.querySelectorAll('#gateForm *')].filter(e=>e.offsetParent && [...e.childNodes].some(n=>n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 15).map(e=>e.textContent),
    }));
    assert.ok(at.go <= height, `${width}px: the button is on the first screen (${at.go})`);
    assert.ok(at.go < at.about, 'the welcome text comes after the form');
    assert.ok(at.wide <= width, 'nothing runs off the side');
    assert.ok(at.font >= 16, 'iPhones do not zoom in on the box');
    assert.deepEqual(at.small, []); assert.deepEqual(at.tiny, []);
    await context.close();
  }
});

test('a student changes their password, which signs out their other devices', async ()=>{
  const seed = withStudent(v12Seed()); const localStorage = signedInAs(seed, '202100123');
  seed.tables.student_credentials = [{ student_id:'202100123', password:'maizeriver1', failed_attempts:0, locked_until:null }];
  seed.tables.student_sessions.push({ token:'other-phone', student_id:'202100123' });
  const { page, errors } = await openApp(browser, server.url, seed, { localStorage });
  await page.click('[data-page=settings]'); await page.click('#passBox summary');
  const change = async (old, next, again = next)=>{ await page.fill('#passOld', old); await page.fill('#passNew', next); await page.fill('#passNew2', again); await page.click('#passGo'); };
  await change('maizeriver1', 'goatmountain4', 'goatmountain5'); await says(page, /don't match/, '#passError');
  await change('not mine', 'goatmountain4'); await says(page, /Wrong password\. 4 more/, '#passError');
  await change('maizeriver1', 'goatmountain4');
  await page.waitForFunction(()=>window.__FAKE_TABLES__.student_credentials[0].password === 'goatmountain4');
  const left = (await tables(page)).student_sessions;
  assert.equal(left.length, 1); assert.notEqual(left[0].token, 'other-phone');
  page.once('dialog', d=>d.accept());
  await page.click('#outAllBtn');
  await page.waitForSelector('#gateId');
  assert.equal((await tables(page)).student_sessions.length, 0);
  assert.deepEqual(errors, []);
});

test('before migration 012 the password section is not offered', async ()=>{
  const seed = withStudent(v11Seed());
  const { page } = await openApp(browser, server.url, seed, { localStorage: signedInAs(seed, '202100123') });
  await page.click('[data-page=settings]'); await page.waitForSelector('#switchStudentBtn');
  assert.equal(await page.locator('#passBox').count(), 0);
});
