import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp, tables } from './helpers.mjs';
import { signedInAs, v6Seed, v7Seed } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

const attr = (page, a)=>page.evaluate(x=>document.documentElement.getAttribute(x), a);
const logs = page=>page.evaluate(()=>window.__FAKE_LOG__);
const staffSignIn = async (page, email)=>{ await page.fill('#gateId', email); await page.fill('#gatePass', 'secret'); await page.click('#gateGo'); await page.waitForSelector('#signOutBtn'); };
const student = ()=>({ id:'202100123', name:'Test Student', campus_id:'kwaluseni', module_ids:['k1'], semester_version:1, history:[], updated_at:'2026-09-17T07:43:19Z', study_plan:[], tasks:[] });

test('admin, campus admin and lecturer all have Settings: appearance, account, password (admins in one Settings tab)', async ()=>{
  for(const email of ['admin@test.local', 'kadmin@test.local', 'lect@test.local']){
    const admin = email !== 'lect@test.local';
    const { page, errors } = await openApp(browser, server.url, v7Seed(), { localStorage:{ uneswa_terms:'1' } });
    await staffSignIn(page, email);
    await page.click('#staffSettingsBtn');
    const box = admin ? '#adminAccount' : '#staffSettings';
    await page.waitForSelector(admin ? '#adminSettings #adminAccount' : 'dialog#staffSettings[open]');
    if(admin){
      assert.equal(await page.getAttribute('.admintabs button.active', 'data-t'), 'settings', 'the Settings button opens the Settings tab');
      assert.equal(await page.locator('dialog#staffSettings').count(), 0, 'no second settings window for admins');
      assert.match(await page.textContent('#adminSettings'), /Your account[\s\S]*Semester[\s\S]*/);
    }
    assert.match(await page.textContent(box), new RegExp(email.replace('.', '\\.')));
    await page.selectOption('#ssTheme', 'dark');
    assert.equal(await attr(page, 'data-theme'), 'dark', email);
    await page.selectOption('#ssBrand', 'uneswa');
    assert.equal(await attr(page, 'data-brand'), 'uneswa');
    await page.waitForFunction(()=>window.__FAKE_LOG__.some(l=>l.updateUser?.data?.prefs?.brand === 'uneswa'));
    assert.deepEqual((await logs(page)).filter(l=>l.updateUser?.data).pop().updateUser.data.prefs, { theme:'dark', brand:'uneswa' }, 'saved with the account');
    await page.fill('#ssPass', 'short'); await page.click('#ssSetPass');
    assert.match(await page.textContent('#toast'), /at least 8/);
    await page.fill('#ssPass', 'a-longer-secret'); await page.click('#ssSetPass');
    await page.waitForFunction(()=>window.__FAKE_LOG__.some(l=>l.updateUser?.password === 'a-longer-secret'));
    if(!admin){
      await page.keyboard.press('Escape');
      await page.waitForSelector('dialog#staffSettings', { state:'detached' });
    }
    assert.deepEqual(errors, []);
  }
});

test('the look follows the account to another device: staff sign-in and student record', async ()=>{
  const staffSeed = v7Seed(); staffSeed.users[0].user_metadata = { prefs:{ theme:'dark', brand:'uneswa' } };
  staffSeed.signedInAs = 'admin@test.local'; // already signed in on this "new device"
  const a = await openApp(browser, server.url, staffSeed, { localStorage:{ uneswa_terms:'1' } });
  await a.page.waitForSelector('#signOutBtn');
  assert.deepEqual([await attr(a.page, 'data-theme'), await attr(a.page, 'data-brand')], ['dark', 'uneswa']);

  const seed = v7Seed(); seed.tables.students.push({ ...student(), extras:{ prefs:{ theme:'dark', brand:'uneswa' } } });
  const b = await openApp(browser, server.url, seed, { localStorage:signedInAs(seed, '202100123') });
  await b.page.waitForSelector('.subnav');
  assert.deepEqual([await attr(b.page, 'data-theme'), await attr(b.page, 'data-brand')], ['dark', 'uneswa'], 'a new device picks up the saved look');
  await b.page.click('[data-page=settings]'); await b.page.selectOption('#themeSel', 'light');
  await b.page.waitForFunction(()=>window.__FAKE_TABLES__.students[0].extras.prefs?.theme === 'light');
  assert.deepEqual((await tables(b.page)).students[0].extras.prefs, { theme:'light', brand:'uneswa' });
});

test('after confirming the email link the person is signed in and asked what they are; an old link is explained', async ()=>{
  const seed = v6Seed(); seed.signedInAs = 'new@test.local';
  const a = await openApp(browser, server.url + '#access_token=abc&refresh_token=def&expires_in=3600&token_type=bearer&type=signup', seed);
  await a.page.waitForSelector('#chStudent');
  assert.match(await a.page.textContent('#toast'), /Email confirmed/);
  assert.equal(await a.page.evaluate(()=>location.hash), '', 'the tokens are removed from the address');
  assert.deepEqual(a.errors, []);

  const b = await openApp(browser, server.url + '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired', v6Seed());
  await b.page.waitForFunction(()=>/expired or was already used/.test(document.querySelector('#toast')?.textContent || ''));
  await b.page.waitForSelector('#gateForm');
});

test('the 404 page sends people to the app and keeps the sign-in that came with the link', async ()=>{
  const seed = v6Seed(); seed.signedInAs = 'new@test.local';
  const { page } = await openApp(browser, server.url + '404.html?x=1#access_token=abc&refresh_token=def&type=signup', seed);
  await page.waitForSelector('#chStudent');
  assert.equal(new URL(page.url()).pathname, '/', 'now in the app, not on the 404 page');
  assert.match(await page.textContent('#toast'), /Email confirmed/);
});

test('a change saved from another device appears here when the app comes back into view', async ()=>{
  const seed = v7Seed(); seed.tables.students.push(student());
  const { page } = await openApp(browser, server.url, seed, { localStorage:signedInAs(seed, '202100123') });
  await page.waitForSelector('.subnav'); await page.click('[data-page=tasks]'); await page.waitForSelector('#tkTitle');
  assert.equal(await page.locator('.taskrow').count(), 0);
  await page.evaluate(()=>{
    const s = window.__FAKE_DB__.tables.students[0];
    s.tasks = [{ id:'z1', title:'Added on my phone', code:'', type:'assignment', due:'2030-01-01', time:'', progress:0, done:false, note:'' }];
    s.updated_at = '2099-01-01T00:00:00Z';
    window.dispatchEvent(new Event('focus'));
  });
  await page.waitForSelector('.taskrow:has-text("Added on my phone")');
});
