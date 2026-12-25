import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp, tables } from './helpers.mjs';
import { signedInAs, v6Seed } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

const student = (id = '202100123', modules = [])=>({ id, name:'Test Student', campus_id:'kwaluseni', module_ids:modules, semester_version:1, history:[], updated_at:'2026-09-17T07:43:19Z', study_plan:[], tasks:[] });
function seedWithRep(){
  const s = v6Seed();
  s.users.push({ id:'u-rep', email:'rep@test.local', password:'secret' });
  s.tables.staff.push({ user_id:'u-rep', role:'class_rep', campus_id:'kwaluseni', email:'rep@test.local', display_name:'Rep One' });
  return s;
}
async function emailSignIn(page, email, password = 'secret'){
  await page.fill('#gateId', email);
  await page.fill('#gatePass', password);
  await page.click('#gateGo');
}

test('one login box: a student number asks for the student path, an email asks for a password', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v6Seed());
  await page.waitForSelector('#gateId');
  assert.equal(await page.locator('#gatePass').count(), 0);
  assert.equal(await page.textContent('#gateGo'), 'Continue');
  await page.fill('#gateId', 'someone@test.local');
  await page.waitForSelector('#gatePass');
  assert.equal(await page.textContent('#gateGo'), 'Sign in');
  assert.equal(await page.locator('#campusBox').isHidden(), true, 'no campus question for an email');
  await page.click('[data-gmode=signup]');
  await page.fill('#gateId', 'someone@test.local');
  await page.waitForSelector('#gatePass2');
  assert.equal(await page.textContent('#gateGo'), 'Create account');
  await page.fill('#gateId', '202100999');
  await page.waitForFunction(()=>!document.querySelector('#gatePass'));
  assert.equal(await page.textContent('#gateGo'), 'Continue');
  assert.deepEqual(errors, []);
});

test('wrong email password is said plainly; an admin lands on Admin with no switcher when they are only an admin', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v6Seed());
  await page.waitForSelector('#gateId');
  await emailSignIn(page, 'kadmin@test.local', 'nope');
  await page.waitForSelector('#gateError:not([hidden])');
  assert.match(await page.textContent('#gateError'), /Invalid login/);
  await page.fill('#gatePass', 'secret'); await page.click('#gateGo');
  await page.waitForSelector('.admintabs');
  assert.equal(await page.getAttribute('#tab-staff', 'aria-current'), 'page');
  assert.deepEqual(await page.$$eval('#tabs button', b=>b.map(x=>x.textContent)), ['Student', 'Admin'], 'an admin can also open the student side');
  assert.deepEqual(errors, []);
});

test('sign up with email, say what you are, an admin approves, and you land in your new role', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v6Seed());
  await page.waitForSelector('#gateId');
  await page.click('[data-gmode=signup]');
  await page.fill('#gateId', 'newrep@test.local');
  await page.fill('#gatePass', 'longenough1'); await page.fill('#gatePass2', 'longenough1');
  await page.click('#gateGo');
  await page.waitForSelector('#gateError:not([hidden])');
  assert.match(await page.textContent('#gateError'), /Terms/);
  await page.check('#gateTerms'); await page.click('#gateGo');

  await page.waitForSelector('.onboard #roleForm');
  assert.match(await page.textContent('.pagetitle'), /What are you/);
  assert.deepEqual(await page.$$eval('#tabs button', b=>b.map(x=>x.textContent)), ['Student', 'Get a role']);
  await page.fill('#rqNote', 'Class rep for BSc Computer Science year 2');
  await page.click('#rqSend');
  assert.match(await page.textContent('#toast'), /name/i, 'a name is needed');
  await page.fill('#rqName', 'New Rep'); await page.click('#rqSend');
  await page.waitForSelector('#reqPending');
  const req = (await tables(page)).role_requests;
  assert.equal(req.length, 1);
  assert.deepEqual([req[0].role, req[0].campus_id, req[0].status, req[0].display_name], ['class_rep', 'kwaluseni', 'pending', 'New Rep']);
  assert.equal(await page.textContent('#tab-onboarding'), 'Role request');

  await page.click('#recheck');
  assert.match(await page.textContent('#toast'), /waiting/i);
  await page.click('#tab-onboarding'); await page.click('#obSignOut');
  await page.waitForSelector('#gateId');

  // The campus admin sees it, with a count, and approves.
  await emailSignIn(page, 'kadmin@test.local');
  await page.waitForSelector('.admintabs');
  assert.equal(await page.textContent('[data-t=approvals] .tabcount'), '2', 'the request, and the group already waiting in the seed');
  await page.click('[data-t=approvals]');
  await page.waitForSelector('#requestsCard [data-req]');
  assert.match(await page.textContent('#requestsCard'), /New Rep[\s\S]*Class rep[\s\S]*Kwaluseni[\s\S]*Class rep for BSc/);
  await page.click('[data-ok]');
  await page.waitForFunction(()=>window.__FAKE_TABLES__.staff.some(s=>s.email === 'newrep@test.local' && s.role === 'class_rep'));
  await page.waitForSelector('#requestsCard .empty-state');
  await page.click('#signOutBtn'); await page.waitForSelector('#gateId');

  // The new class rep signs in and lands on the Class rep workspace; Student is one tap away.
  await emailSignIn(page, 'newrep@test.local', 'longenough1');
  await page.waitForSelector('#tab-rep.active');
  assert.deepEqual(await page.$$eval('#tabs button', b=>b.map(x=>x.textContent)), ['Student', 'Class rep']);
  await page.click('#tab-student');
  await page.waitForSelector('.onboard #linkGate');
  assert.match(await page.textContent('.pagetitle'), /student number/i);
  await page.click('#tab-rep'); await page.waitForSelector('#tab-rep.active');
  assert.deepEqual(errors, []);
});

test('an admin can reject a request, and the person is told', async ()=>{
  const seed = v6Seed();
  seed.users.push({ id:'u-wanna', email:'wanna@test.local', password:'secret' });
  seed.tables.role_requests.push({ id:'rq1', user_id:'u-wanna', email:'wanna@test.local', display_name:'Wanna', role:'lecturer', campus_id:'kwaluseni', status:'pending', created_at:new Date().toISOString() });
  const { page, errors } = await openApp(browser, server.url, seed);
  await page.waitForSelector('#gateId');
  await emailSignIn(page, 'kadmin@test.local');
  await page.click('[data-t=approvals]'); await page.waitForSelector('[data-no]');
  await page.click('[data-no]');
  await page.waitForFunction(()=>window.__FAKE_TABLES__.role_requests[0].status === 'rejected');
  assert.equal((await tables(page)).staff.some(s=>s.email === 'wanna@test.local'), false);
  await page.click('#signOutBtn'); await page.waitForSelector('#gateId');
  await emailSignIn(page, 'wanna@test.local');
  await page.waitForSelector('#reqRejected');
  assert.match(await page.textContent('#reqRejected'), /not approved/);
  assert.deepEqual(errors, []);
});

test('a student who is also a class rep adds the role from Settings and switches between the two', async ()=>{
  const seed = seedWithRep();
  seed.tables.students.push(student('202100123', ['k1']));
  const { page, errors } = await openApp(browser, server.url, seed, { localStorage: signedInAs(seed, '202100123') });
  await page.waitForSelector('.subnav');
  assert.equal(await page.locator('#tabs').isHidden(), true, 'one role: no switcher');
  await page.click('[data-page=settings]');
  await page.click('#addRoleBtn');
  await page.waitForSelector('#roleGate #gateId');
  await page.click('#roleCancel'); await page.waitForSelector('.subnav');
  await page.click('[data-page=settings]'); await page.click('#addRoleBtn');
  await emailSignIn(page, 'rep@test.local');
  await page.waitForSelector('#tab-rep.active');
  assert.deepEqual(await page.$$eval('#tabs button', b=>b.map(x=>x.textContent)), ['Student', 'Class rep']);
  await page.click('#tab-student');
  await page.waitForSelector('.subnav'); // still signed in as the student, nothing lost
  assert.match(await page.textContent('.whobar'), /Test Student/);
  await page.click('[data-page=settings]');
  assert.match(await page.textContent('#set-account'), /rep@test\.local[\s\S]*Class rep/);
  await page.click('#switchStudentBtn'); // signs out of both
  await page.waitForSelector('#gateId');
  assert.equal(await page.locator('#tabs').isHidden(), true);
  assert.equal(await page.locator('#bellBtn:visible').count(), 0);
  assert.deepEqual(errors, []);
});

test('notifications: a count on the bell, new ones marked, read once viewed, filters', async ()=>{
  const seed = v6Seed();
  seed.tables.students.push(student('202100123', ['k1']));
  const { page, context, errors } = await openApp(browser, server.url, seed, { localStorage: signedInAs(seed, '202100123') });
  await page.waitForSelector('.subnav');
  assert.equal(await page.textContent('.bellbadge'), '3', 'two announcements and the test notice for CSC111');
  assert.equal(await page.getAttribute('#bellBtn', 'aria-label'), 'Notifications, 3 unread');
  await page.click('#bellBtn');
  await page.waitForSelector('.notif');
  assert.equal(await page.locator('.notif.unread').count(), 3);
  assert.match(await page.textContent('.pagesub'), /3 new/);
  assert.equal(await page.locator('.notif .newtag').count(), 3);
  assert.match(await page.textContent('.notiflist'), /Exam timetable is out[\s\S]*Welcome back|Welcome back[\s\S]*Exam timetable/);
  assert.match((await page.locator('.notif').first().textContent()), /Exam timetable is out/, 'pinned first');
  await page.waitForSelector('#bellBtn .bellbadge[hidden]', { state:'attached' });
  assert.equal(await page.getAttribute('#bellBtn', 'aria-label'), 'Notifications');

  await page.click('[data-f=changes]');
  assert.equal(await page.locator('.notif').count(), 1);
  assert.match(await page.textContent('.notif'), /CSC111/);
  await page.click('[data-f=posts]');
  assert.equal(await page.locator('.notif').count(), 2);

  // Leave with the bell and come back: nothing is new any more.
  await page.click('#bellBtn'); await page.waitForSelector('.subnav');
  await page.click('#bellBtn'); await page.waitForSelector('.pagesub');
  assert.equal(await page.locator('.notif.unread').count(), 0);
  assert.match(await page.textContent('.pagesub'), /all caught up/);

  // Read marks survive a reload, and only something new is counted.
  await context.addInitScript(()=>{ window.__FAKE_DB__.tables.announcements.push({ id:'a9', campus_id:'kwaluseni', title:'Fresh news', body:'Just posted', pinned:false, created_at:new Date().toISOString() }); });
  await page.reload();
  await page.waitForSelector('.subnav');
  assert.equal(await page.textContent('.bellbadge'), '1');
  await page.click('#bellBtn');
  assert.match(await page.locator('.notif.unread').textContent(), /Fresh news/);
  assert.deepEqual(errors, []);
});

test('cookie notice: shown first, essential only means no outside fonts, photos still show, and it can be changed later', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v6Seed(), { localStorage:{ uneswa_consent:'' } });
  await page.waitForSelector('#consentBar');
  assert.ok(await page.locator('.landing img').count() >= 5, 'the photos are part of the app, so they show before any choice');
  assert.equal(await page.locator('link[href*="fonts.googleapis"]').count(), 0);
  assert.match(await page.getAttribute('#consentBar a', 'href'), /cookies\.html/);
  await page.click('#consentEssential');
  assert.equal(await page.locator('#consentBar').count(), 0);
  assert.equal(JSON.parse(await page.evaluate(()=>localStorage.getItem('uneswa_consent'))).choice, 'essential');
  await page.reload();
  assert.equal(await page.locator('#consentBar').count(), 0, 'not asked again');

  await page.click('#cookieSettings');
  await page.waitForSelector('#consentBar');
  await page.click('#consentAll');
  await page.waitForSelector('link[href*="fonts.googleapis"]', { state:'attached' });
  assert.equal(JSON.parse(await page.evaluate(()=>localStorage.getItem('uneswa_consent'))).choice, 'all');
  assert.deepEqual(errors, []);
});

test('the cookie policy page lists what is stored and links back', async ()=>{
  const { page, errors } = await openApp(browser, server.url + 'cookies.html', v6Seed());
  assert.match(await page.textContent('h2'), /Cookie Policy/);
  const text = await page.textContent('main');
  for(const k of ['uneswa_student_token', 'uneswa_consent', 'uneswa_read', 'Google Fonts', 'uneswa_moodle_token']) assert.ok(text.includes(k), k);
  assert.match(await page.getAttribute('.topbar a', 'href'), /\.\//);
  assert.deepEqual(errors, []);
});
