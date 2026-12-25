import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startServer, launch, openApp } from './helpers.mjs';
import { signedInAs, v7Seed } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

const staffSignIn = async (page, email)=>{ await page.fill('#gateId', email); await page.fill('#gatePass', 'secret'); await page.click('#gateGo'); await page.waitForSelector('#signOutBtn'); };
const logs = page=>page.evaluate(()=>window.__FAKE_LOG__);

test('admins open on an Overview that counts the campus and links to what needs doing; requests and groups share one Approvals tab', async ()=>{
  const seed = v7Seed();
  seed.users.push({ id:'u-wanna', email:'wanna@test.local', password:'secret' });
  seed.tables.role_requests.push({ id:'rq1', user_id:'u-wanna', email:'wanna@test.local', display_name:'Wanna', role:'lecturer', campus_id:'kwaluseni', status:'pending', created_at:new Date().toISOString() });
  const { page, errors } = await openApp(browser, server.url, seed, { localStorage:{ uneswa_terms:'1' } });
  await staffSignIn(page, 'kadmin@test.local');
  await page.waitForSelector('#adminOverview');
  assert.equal(await page.getAttribute('.admintabs button.active', 'data-t'), 'overview');
  await page.waitForFunction(()=>/\d/.test(document.getElementById('ovStudents')?.textContent || ''));
  const text = await page.textContent('#adminOverview');
  assert.match(text, /Class sessions[\s\S]*Exams[\s\S]*Courses and groups/);
  assert.match(text, /1 role request waiting for you/);
  assert.match(text, /1 group or staff timetable waiting for approval/, 'the v5 group waiting in the seed');
  assert.equal(await page.textContent('[data-t=approvals] .tabcount'), '2', 'one count for both kinds of approval');
  assert.equal(await page.locator('[data-t=requests], [data-t=groups]').count(), 0, 'the two old tabs are gone');
  await page.click('#adminOverview [data-go=approvals]');
  await page.waitForSelector('#requestsCard [data-req]');
  assert.match(await page.textContent('#adminBody'), /Wanna[\s\S]*Choir practice/);
  assert.deepEqual(errors, []);
});

test('lecturers and class reps share one space with their teaching week; reps also announce to their class', async ()=>{
  const seed = v7Seed();
  const { page, errors } = await openApp(browser, server.url, seed, { localStorage:{ uneswa_terms:'1' }, fixedTime:'2026-10-19T06:30:00' }); // a Monday
  await staffSignIn(page, 'lect@test.local');
  await page.waitForSelector('#teachingWeek');
  const week = await page.textContent('#teachingWeek');
  assert.match(week, /Monday[\s\S]*Today[\s\S]*CSC111 · 08:00–08:50[\s\S]*Wednesday[\s\S]*CSC111 · 10:00–10:50/);
  assert.doesNotMatch(week, /CSC211/, 'only the lecturer\'s own modules');
  assert.equal(await page.locator('#caCourse').count(), 0, 'announcing to a class is for class reps');
  assert.deepEqual(errors, []);
});

test('staff can sign out on every device from Settings', async ()=>{
  const { page, errors } = await openApp(browser, server.url, v7Seed(), { localStorage:{ uneswa_terms:'1' } });
  await staffSignIn(page, 'lect@test.local');
  await page.click('#staffSettingsBtn'); await page.waitForSelector('dialog#staffSettings[open]');
  page.once('dialog', d=>d.accept());
  await page.click('#ssOutAll');
  await page.waitForSelector('#gateId');
  assert.ok((await logs(page)).some(l=>l.signOut === 'global'), 'every session is ended, not only this one');
  assert.deepEqual(errors, []);
});

test('student settings: one Timetable card with rotating weeks, sync across devices, and a copy of my data', async ()=>{
  const seed = v7Seed();
  seed.tables.students.push({ id:'202100123', name:'Test Student', campus_id:'kwaluseni', module_ids:['k1'], semester_version:1, history:[], updated_at:'2026-09-17T07:43:19Z', study_plan:[], tasks:[{ id:'t1', title:'Essay', code:'CSC111', due:'', done:false, steps:[] }], extras:{} });
  const { page, errors } = await openApp(browser, server.url, seed, { localStorage:signedInAs(seed, '202100123') });
  await page.click('[data-page=settings]'); await page.waitForSelector('#set-device');
  assert.equal(await page.locator('#set-rotation').count(), 0);
  assert.match(await page.textContent('#set-timetable'), /Open my timetable as[\s\S]*Rotating weeks[\s\S]*week A and a week B/);
  const device = await page.textContent('#set-device');
  assert.match(device, /Sync and this device[\s\S]*Last synced[\s\S]*a change on one shows on the others/);
  assert.doesNotMatch(device, /Last synced\s*not yet/, 'the record was just fetched');
  await page.click('#setSyncNow');
  await page.waitForFunction(()=>/Up to date/.test(document.getElementById('toast').textContent));

  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#setExport')]);
  assert.equal(dl.suggestedFilename(), 'uneswa-timetable-data-202100123.json');
  const data = JSON.parse(await readFile(await dl.path(), 'utf8'));
  assert.equal(data.student.id, '202100123');
  assert.equal(data.student.tasks[0].title, 'Essay');
  assert.ok(!JSON.stringify(data).includes('token-202100123'), 'no sign-in token in the file');
  assert.deepEqual(errors, []);
});
