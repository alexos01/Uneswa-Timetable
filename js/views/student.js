import { appBase } from '../lib/site.js';
import { findItButton, campusGuideButton } from './directions.js';
import { sb, checkSemesterReset, fetchStudent, saveStudent, ensureCampus, goneOffline, studentGate, studentSignIn, studentSignOut } from '../db.js';
import { getToken } from '../student-token.js';
import { afterSignIn, renderVerifyEmail } from './staff.js';
import { cachedStudent } from '../cache.js';
import { isNetworkError } from '../sync.js';
import { BUSY_MESSAGE, isBusy } from '../lib/patient-fetch.js';
import { renderNoticeList } from './notices.js';
import { isNative, requestNotificationPermission } from '../platform.js';
import { pushAvailable } from '../push.js';
import { courseTimetable, exportCoursePdf, exportPdf } from '../pdf.js';
import { saveText, shareBlob } from '../platform.js';
import { savedPdf, timetablePdf } from '../timetable-pdf.js';
import { templateHeader, toCsv } from '../lib/csv.js';
import { render, renderStatus } from '../render.js';
import { browsableModules, facName, moduleYear, progName, state, yearLabel } from '../state.js';
import { KIND_LABEL, LEVELS, OTHER_GROUPS, facultyChoices, isGroup, kindOf, levelCounts, programmesFor } from '../lib/levels.js';
import { afterInsert, esc, toast } from '../util.js';
import { renderStudyPlan } from './study-plan.js';
import { renderPlanner } from './planner.js';
import { renderLanding } from './landing.js';
import { MIN_PASSWORD, passwordProblem } from '../lib/password.js';
import { CONTACT } from '../config.js';
import { termsLabel, recordAcceptance } from '../lib/legal.js';
import { renderToday } from './today.js';
import { renderTasks } from './tasks.js';
import { moodleOf, rotationOf } from '../lib/extras.js';
import { autoSync, renderMoodlePrompt } from './moodle.js';
import { remindNow, renderStudyCard } from './study.js';
import { renderFocus, renderGrades } from './progress.js';
import { setPattern } from '../lib/rotation.js';
import { saveExtras } from './extras.js';
import { currentPage, goToPage, renderSubnav } from './subnav.js';
import { renderSettings } from './settings.js';
import { colorsFor } from '../lib/subjects.js';
import { examsFor, dateOf, isoOf, mondayOf } from '../lib/weekview.js';
import { nextExam } from '../lib/agenda.js';
import { renderOfficialDocuments } from './documents.js';
import { loadCourses, coursesLoaded, CALENDAR_EDITION, calendarPage, courseInfo, courseSummary, courseTitle, totalCredits } from '../lib/courses.js';
import { mergeSessions, searchModules, sortSessions, subjectOf } from '../lib/modules.js';
import { buildCalendar } from '../lib/calendar.js';
import { changeFor, formatDay, localIsoDate, noticeSummary, noticesFor } from '../lib/notices.js';
import { MAX_MINUTES_BEFORE, MINUTES_SHORTCUTS, MIN_MINUTES_BEFORE, parseMinutesBefore } from '../lib/reminders.js';

/* Student view */
/** The student's timetable rows exactly as stored: one per hour slot. Use for ids and saving. */
export function myModules(student){ return state.modules.filter(m => (student.module_ids||[]).includes(m.id)); }
/** The classes the student attends: back-to-back hours joined into one block. Use for anything shown or scheduled. */
export function mySessions(student){ return mergeSessions(myModules(student)); }

/** When and where a module meets, one class to a line. Groups and staff timetables add the lecturer. */
function sessionLines(blocks){
  return `<div class="meta">${blocks.map(s=>`<div class="sess"><b>${esc(s.day.slice(0,3))} ${esc(s.start_time)}–${esc(s.end_time||'')}</b> <span>${esc(s.venue||'Room to be confirmed')}${s.lecturer ? ` · ${esc(s.lecturer)}` : ''}</span></div>`).join('')}</div>`;
}
/** One module to tick, in the course list and in the search results. */
function moduleRow(student, code, sessions, note){
  const ids = sessions.map(s=>s.id); // every stored row, so ticking selects the whole module
  const checked = ids.some(id=>(student.module_ids||[]).includes(id));
  return `<label class="modrow"><input type="checkbox" data-ids="${ids.join(',')}" ${checked?'checked':''}>
    <div class="modbody"><div class="code">${esc(code)} <span class="muted">${esc(note)}</span></div>
    ${courseTitle(code) ? `<div class="modtitle">${esc(courseTitle(code))}</div>` : ''}
    ${sessionLines(mergeSessions(sessions))}</div><span class="modadded" aria-hidden="true">Added</span></label>`;
}

/** The faculty <option>s: faculties with a course at the chosen level, plus groups and staff timetables. */
function facultyOptionsHtml(){
  const { faculties, hasGroups } = facultyChoices(state.faculties, state.programmes, state.pickLevel);
  return faculties.map(f=>`<option value="${esc(f.id)}" ${state.pickFaculty===f.id?'selected':''}>${esc(f.name)}</option>`).join('')
    + (hasGroups ? `<option value="${OTHER_GROUPS}" ${state.pickFaculty===OTHER_GROUPS?'selected':''}>Other groups &amp; staff timetables</option>` : '');
}
function levelOptionsHtml(){
  const counts = levelCounts(state.programmes);
  return `<option value="">All levels</option>` + LEVELS.map(l=>`<option value="${l.id}" ${state.pickLevel===l.id?'selected':''}>${esc(l.label)}${counts[l.id] ? ` · ${counts[l.id]} course${counts[l.id]>1?'s':''}` : ' · none yet'}</option>`).join('');
}
export function myExams(student){
  return examsFor(state.exams, myModules(student)); // this student's courses only, each exam once, by date
}
export function nextClass(student){
  const now=new Date(); const dayNames=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  const mods = mySessions(student); const todayIdx = now.getDay(); const nowMin = now.getHours()*60+now.getMinutes();
  const todays = mods.filter(m=>m.day===dayNames[todayIdx]);
  const upcomingToday = todays.filter(m=>{ const [h,mi]=m.start_time.split(':').map(Number); return h*60+mi>=nowMin; }).sort((a,b)=>a.start_time.localeCompare(b.start_time));
  const dayAfter = d=>{ const x = new Date(now); x.setDate(x.getDate()+d); return x; };
  if(upcomingToday.length) return {mod:upcomingToday[0], when:'today', date:now};
  for(let d=1; d<=6; d++){
    const idx=(todayIdx+d)%7, dn=dayNames[idx];
    const found = mods.filter(m=>m.day===dn).sort((a,b)=>a.start_time.localeCompare(b.start_time));
    if(found.length) return {mod:found[0], when: d===1?'tomorrow':dn, date:dayAfter(d)};
  }
  return null;
}

/* Sign-in with a password (migration 004), in two steps: the student number, then
   the password, or choosing one when the number has none yet. */
let gateStep = null; // { id, status, campus } once the number has been checked; { kind:'verify', email } after an email sign-up
let gateMode = 'signin'; // the sign in / create account switch on the one login page
let gateDraft = ''; // what was typed in the box, kept when the switch is flipped
const STUDENT_ID = /^[0-9A-Za-z]{4,20}$/;

const NOT_REGISTERED = 'This number is not on the university\'s list of registered students. Check it, or ask your campus admin.';
export function signInError(r){
  if(r.error === 'wrong_password') return `Wrong password. ${r.attempts_left} more ${r.attempts_left===1?'try':'tries'} before this number is locked for 15 minutes.`;
  if(r.error === 'locked') return `Too many wrong passwords. Try again after ${new Date(r.until).toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' })}.`;
  if(r.error === 'code_required') return 'Enter the one-time code from your campus admin.';
  if(r.error === 'wrong_code') return `That code is not right. ${r.attempts_left} more ${r.attempts_left===1?'try':'tries'} before a 15 minute wait.`;
  if(r.error === 'code_locked') return `Too many wrong codes. Try again after ${new Date(r.until).toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' })}.`;
  if(r.error === 'code_expired') return 'There is no working code for this number. Ask your campus admin for a new one.';
  if(r.error === 'not_registered') return NOT_REGISTERED;
  if(r.error === 'ask_admin') return 'The university has no private detail for this number. Ask your campus admin for a one-time code.';
  if(r.error === 'proof_required') return `To check this number is yours, enter your ${r.label}. You are only asked once.`;
  if(r.error === 'wrong_proof') return `That does not match the university's records. ${r.attempts_left} more ${r.attempts_left===1?'try':'tries'} before a 15 minute wait.`;
  if(r.error === 'proof_locked') return `Too many wrong tries. Try again after ${new Date(r.until).toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' })}.`;
  if(r.error === 'short_password') return `Passwords need at least ${MIN_PASSWORD} characters.`;
  if(r.error === 'easy_password' || r.error === 'password_has_number') return 'That password is easy to guess. Choose another one.';
  if(r.error === 'slow_down') return `Too many tries from this internet connection. Try again after ${new Date(r.until).toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' })}, or use another connection.`;
  if(r.error === 'bad_id') return 'Check your student number.';
  return 'Something went wrong. Try again.';
}

/** Signed in: open the student's timetable on their campus. */
async function enterTimetable(student){
  await Promise.all([loadCourses().catch(()=>{}), state.caps.campuses && student.campus_id && ensureCampus(student.campus_id)]);
  const wasReset = checkSemesterReset(student);
  if(wasReset) await saveStudent(student); else state.currentStudent = student;
  if(!state.currentStudent) return; // signed out again while saving
  state.currentStudentId = student.id; state.resetNotice = wasReset; state.gateNotice = null; gateStep = null;
  try{ localStorage.setItem('uneswa_last_student', student.id); }catch{}
  document.dispatchEvent(new CustomEvent('timetable:changed'));
  render();
}

const FORGOT = `<details class="forgot"><summary>Forgot your password?</summary>
  <p><b>Student number:</b> ask your campus admin for a one-time code. Bring your student card. Not sure who that is? Email <a href="mailto:${CONTACT.email}">${CONTACT.email}</a>.</p>
  <p><b>Email account:</b> type your email above, then tap the reset link under the password box.</p></details>`;

function renderPasswordGate(){
  if(gateStep?.kind === 'verify') return renderVerifyEmail(gateStep.email, ()=>{ gateStep = null; gateMode = 'signin'; render(); });
  const wrap = document.createElement('div');
  const step = gateStep;
  const campusField = state.caps.campuses ? `<div class="field"><label for="gateCampus">Campus</label><select id="gateCampus">${state.campuses.map(c=>`<option value="${esc(c.id)}" ${c.id===(step?.campus||state.campusId)?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div>` : '';
  const choosing = step && step.status !== 'password';
  const needsCode = step?.status === 'no_password' && state.caps.v9;
  const unified = !!state.caps.v6; // one box for students and staff
  const title = !step ? (!unified ? 'Find your timetable' : gateMode === 'signup' ? 'Create your account' : 'Sign in') : step.status === 'password' ? 'Enter your password' : step.status === 'new' ? 'Create your timetable' : 'Choose a password';
  const intro = !step ? '' : step.status === 'no_password'
    ? `<p class="muted">Student number <b>${esc(step.id)}</b> has no password yet. ${needsCode ? 'To keep your timetable safe, ask your campus admin for a one-time code, then choose a password.' : 'Choose one now.'} From then on it opens this timetable on any phone.</p>`
    : step.status === 'new' ? `<p class="muted">Student number <b>${esc(step.id)}</b> is new here. Choose a password to keep your timetable yours.</p>`
    : `<p class="muted">Student number <b>${esc(step.id)}</b></p>`;
  wrap.innerHTML = `<form class="adminlock card" id="gateForm" novalidate>
    <h2 style="justify-content:center;"><span class="htitle">${title}</span></h2>
    ${state.gateNotice && !step ? `<div class="warnbox">${esc(state.gateNotice)}</div>` : ''}
    ${!step && !unified ? `<div class="field"><label for="gateId">Student number</label><input id="gateId" autocomplete="username" inputmode="numeric" placeholder="e.g. 202100123"></div>${campusField}` : !step ? `<div class="seg" role="tablist" aria-label="Sign in or create an account">${[['signin', 'Sign in'], ['signup', 'Create account']].map(([m, l])=>`<button type="button" role="tab" data-gmode="${m}" class="${gateMode === m ? 'on' : ''}" aria-selected="${gateMode === m}">${l}</button>`).join('')}</div>
      <div class="field"><label for="gateId">Student number or email</label><input id="gateId" autocomplete="username" placeholder="e.g. 202100123 or you@example.com" value="${esc(gateDraft)}"></div>
      <div id="emailBox"></div>${gateMode === 'signup' ? `<div id="campusBox">${campusField}</div>` : ''}`
      : `${intro}<input type="hidden" id="gateId" autocomplete="username" value="${esc(step.id)}">
        ${step.status === 'new' ? '<div class="field"><label for="gateName">Your name</label><input id="gateName" autocomplete="name" placeholder="e.g. Nomvula Dlamini"></div>' : ''}
        ${needsCode ? '<div class="field"><label for="gateCode">One-time code</label><input id="gateCode" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" placeholder="e.g. ABCD-2345"></div>' : ''}
        <div class="field"><label for="gatePass">${choosing ? 'Choose a password' : 'Password'}</label><input id="gatePass" type="password" autocomplete="${choosing ? 'new-password' : 'current-password'}"></div>
        ${choosing ? '<div class="field"><label for="gatePass2">Type it again</label><input id="gatePass2" type="password" autocomplete="new-password"></div>' : ''}
        <div class="field" id="proofBox" ${step.proof ? '' : 'hidden'}><label for="gateProof">${esc(step.proof || '')}</label><input id="gateProof" autocomplete="off" spellcheck="false"></div>
        <label class="showpass"><input type="checkbox" id="gateShow"> Show password</label>
        ${choosing ? termsLabel('gateTerms') : ''}`}
    <div id="gateError" class="warnbox" hidden></div>
    <button class="btn terracotta" id="gateGo" type="submit" style="width:100%;">${!step ? 'Continue' : step.status === 'password' ? 'Sign in' : step.status === 'new' ? 'Create my timetable' : 'Set password'}</button>
    ${step ? `<div class="row" style="justify-content:space-between;margin-top:10px;"><button class="btn small secondary" type="button" id="gateBack">Use another number</button>
      ${step.status === 'password' ? '' : `<span class="muted">At least ${MIN_PASSWORD} characters.</span>`}</div>${step.status === 'password' ? FORGOT : ''}`
      : unified && gateMode === 'signin' ? FORGOT : '<div class="muted gatehint">Your module choices are saved to your student number, behind a password you choose.</div>'}
  </form>`;
  afterInsert(()=>{
    const q = id=>wrap.querySelector(id);
    const btn = q('#gateGo');
    const fail = msg=>{ const e = q('#gateError'); e.textContent = msg; e.hidden = false; btn.disabled = false; e.scrollIntoView({ block:'nearest' }); };
    q('#gateBack')?.addEventListener('click', ()=>{ gateStep = null; render(); });
    if(!step && unified){
      // One box for everyone: a student number goes down the student path, an email asks for a password here.
      const idBox = q('#gateId'), box = q('#emailBox');
      const isEmail = ()=>idBox.value.includes('@');
      const sync = ()=>{
        const want = isEmail() ? gateMode : '';
        if(box.dataset.mode === want) return;
        box.dataset.mode = want;
        if(q('#campusBox')) q('#campusBox').hidden = !!want;
        btn.textContent = want === 'signin' ? 'Sign in' : want === 'signup' ? 'Create account' : 'Continue';
        box.innerHTML = !want ? '' : `<div class="field"><label for="gatePass">Password</label><input id="gatePass" type="password" autocomplete="${want === 'signup' ? 'new-password' : 'current-password'}"></div>
          ${want === 'signup' ? '<div class="field"><label for="gatePass2">Type it again</label><input id="gatePass2" type="password" autocomplete="new-password"></div>' : ''}
          <label class="showpass"><input type="checkbox" id="gateShow"> Show password</label>
          ${want === 'signup' ? termsLabel('gateTerms') + `<div class="muted">At least ${MIN_PASSWORD} characters. Next we ask what you are: student, lecturer, class rep or admin.</div>` : '<div><button class="linkbtn" type="button" id="gateForgot">Forgot your password?</button></div>'}`;
        box.querySelector('#gateShow')?.addEventListener('change', e=>{ for(const id of ['#gatePass', '#gatePass2']){ const f = box.querySelector(id); if(f) f.type = e.target.checked ? 'text' : 'password'; } });
        box.querySelector('#gateForgot')?.addEventListener('click', async ()=>{
          const email = idBox.value.trim();
          const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
          toast(error ? error.message : 'If that email has an account, a reset link is on its way.');
        });
      };
      idBox.addEventListener('input', ()=>{ gateDraft = idBox.value; sync(); });
      wrap.querySelectorAll('[data-gmode]').forEach(b=>{ b.onclick = ()=>{ gateMode = b.dataset.gmode; gateDraft = idBox.value; render(); }; });
      sync();
    }
    q('#gateShow')?.addEventListener('change', e=>{ for(const id of ['#gatePass', '#gatePass2']){ const f = q(id); if(f) f.type = e.target.checked ? 'text' : 'password'; } });
    (q('#gateCode') || q('#gatePass') || q('#gateId'))?.focus();
    const emailSubmit = async ()=>{
      const email = q('#gateId').value.trim(), pass = q('#gatePass').value;
      if(!/^\S+@\S+\.\S+$/.test(email)) return fail('Check your email address.');
      if(gateMode === 'signup'){
        if(passwordProblem(pass)) return fail(passwordProblem(pass));
        if(pass !== q('#gatePass2').value) return fail("The two passwords don't match.");
        if(!q('#gateTerms').checked) return fail('Please agree to the Terms and the Privacy Policy to create your account.');
        const { data, error } = await sb.auth.signUp({ email, password: pass, options:{ emailRedirectTo:appBase(location) } });
        if(error) return fail(error.message);
        recordAcceptance();
        if(!data.session){ gateStep = { kind:'verify', email }; render(); return; }
        toast('Account created');
        state.addingRole = false; gateDraft = ''; gateMode = 'signin';
        return afterSignIn(data.session);
      }
      if(!pass) return fail('Enter your password.');
      const { data, error } = await sb.auth.signInWithPassword({ email, password: pass });
      if(error) return fail(error.message);
      state.addingRole = false; gateDraft = ''; gateMode = 'signin';
      return afterSignIn(data.session);
    };
    q('#gateForm').onsubmit = async e=>{
      e.preventDefault();
      btn.disabled = true;
      if(!step && unified && q('#gateId').value.includes('@')) return emailSubmit();
      if(!step){
        const id = q('#gateId').value.trim();
        if(!STUDENT_ID.test(id)) return fail(unified ? 'Enter your student number or email.' : 'Enter your student number.');
        const campus = q('#gateCampus')?.value || null;
        if(state.offline){
          // Offline, only a student already signed in on this device can get back in.
          const cached = getToken(id) ? await cachedStudent(id) : null;
          if(!cached) return fail("You're offline. Connect to the internet to sign in.");
          return enterTimetable(cached);
        }
        try{
          const gate = await studentGate(id);
          if(gate.status === 'not_registered') return fail(NOT_REGISTERED);
          if(unified && gateMode === 'signin' && gate.status === 'new'){ // often a typing mistake, so do not start a new account
            fail(`We can't find ${id}. Check the number, or create an account if you are new.`);
            const make = document.createElement('button'); make.type = 'button'; make.className = 'btn secondary'; make.id = 'gateMake'; make.textContent = 'Create an account';
            make.onclick = ()=>{ gateMode = 'signup'; gateDraft = id; render(); };
            q('#gateError').append(make);
            return;
          }
          gateStep = { id, campus, ...gate }; render();
        }
        catch(err){
          if(isBusy(err)) return fail(BUSY_MESSAGE);
          if(isNetworkError(err)){ goneOffline(); return fail("You're offline. Connect to the internet to sign in."); }
          fail(err.code === 'PT429' ? err.message : 'Could not check your student number: '+err.message);
        }
        return;
      }
      const pass = q('#gatePass').value;
      if(needsCode && !q('#gateCode').value.trim()) return fail('Enter the one-time code from your campus admin.');
      if(step.proof && !q('#gateProof').value.trim()) return fail(`Enter your ${step.proof}.`);
      if(!pass) return fail('Enter your password.');
      if(choosing && passwordProblem(pass, step.id)) return fail(passwordProblem(pass, step.id));
      if(choosing && pass !== q('#gatePass2').value) return fail("The two passwords don't match.");
      if(choosing && !q('#gateTerms').checked) return fail('Please agree to the Terms and the Privacy Policy to create your account.');
      try{
        const r = await studentSignIn(step.id, pass, { name: q('#gateName')?.value.trim() || null, campus: step.campus, code: q('#gateCode')?.value.trim() || null, proof: q('#gateProof').value.trim() || null });
        if(r.error === 'proof_required'){ // an account from before the school register was switched on
          step.proof = r.label;
          q('#proofBox label').textContent = r.label; q('#proofBox').hidden = false; q('#gateProof').focus();
        }
        if(r.error) return fail(signInError(r));
        if(choosing) recordAcceptance();
        await enterTimetable(r.student);
      }catch(err){
        if(isBusy(err)) return fail(BUSY_MESSAGE);
          if(isNetworkError(err)){ goneOffline(); return fail("You're offline. Connect to the internet to sign in."); }
        fail('Could not sign in: '+err.message);
      }
    };
  });
  return wrap;
}

export function renderStudentGate(){
  if(state.caps.v4) return renderPasswordGate();
  const wrap=document.createElement('div');
  wrap.innerHTML = `<div class="adminlock card">
    <h2 style="justify-content:center;"><span class="htitle">Find your timetable</span></h2>
    <div class="field"><label>Student number</label><input id="gateId" placeholder="e.g. 202100123"></div>
    <div class="field"><label>Your name</label><input id="gateName" placeholder="e.g. Nomvula Dlamini"></div>
    ${state.caps.campuses ? `<div class="field"><label for="gateCampus">Campus</label><select id="gateCampus">${state.campuses.map(c=>`<option value="${esc(c.id)}" ${c.id===state.campusId?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div>` : ''}
    <button class="btn terracotta" id="gateGo" style="width:100%;">Continue</button>
    <div class="muted" style="margin-top:10px;">Your module choices are saved to your student number so you can pick up where you left off.</div>
  </div>`;
  afterInsert(()=>{
    document.getElementById('gateGo').onclick = async ()=>{
      const id = document.getElementById('gateId').value.trim();
      const name = document.getElementById('gateName').value.trim();
      if(!id){ toast('Enter your student number'); return; }
      document.getElementById('gateGo').disabled = true;
      let student;
      if(state.offline) student = await cachedStudent(id);
      else{
        try{ student = await fetchStudent(id); }
        catch(err){
          if(!isNetworkError(err)){ toast('Could not load your timetable: '+err.message); document.getElementById('gateGo').disabled = false; return; }
          goneOffline();
          student = await cachedStudent(id);
        }
      }
      const campusSel = document.getElementById('gateCampus');
      const campus = campusSel ? (state.offline ? state.campusId : campusSel.value) : null; // offline: only this campus is on the device
      if(campus) await ensureCampus(campus);
      if(!student){ student = { id, name, programme_id:null, module_ids:[], semester_version: state.meta.semester_version, updated_at:new Date().toISOString(), history:[] }; }
      else if(name) student.name = name;
      if(campus) student.campus_id = campus;
      const wasReset = checkSemesterReset(student);
      const saved = await saveStudent(student);
      if(!saved){ document.getElementById('gateGo').disabled = false; return; }
      state.currentStudentId = id; state.resetNotice = wasReset;
      try{ localStorage.setItem('uneswa_last_student', id); }catch{}
      document.dispatchEvent(new CustomEvent('timetable:changed'));
      render();
    };
  });
  return wrap;
}

/** Signed in with an email but no student number: add one (a lecturer or class rep who is also a student). */
function renderLinkStudent(){
  const wrap = document.createElement('div'); wrap.className = 'onboard';
  wrap.innerHTML = `<div class="pagehead"><div><h2 class="pagetitle">Add your student number</h2>
      <p class="pagesub">Signed in as ${esc(state.session.user.email)}. Add your student number to use the timetable next to your other role.</p></div></div>
    <div class="gatewrap" id="linkGate"></div>`;
  wrap.querySelector('#linkGate').appendChild(renderPasswordGate());
  return wrap;
}

/** A signed-in student who wants a staff role signs in with an email first. */
function renderAddRole(){
  const wrap = document.createElement('div'); wrap.className = 'onboard';
  wrap.innerHTML = `<div class="pagehead"><div><h2 class="pagetitle">Add a role</h2>
      <p class="pagesub">Class rep, lecturer or admin? Sign in or create an account with your email. We then ask which role you need, and an admin approves it.</p></div></div>
    <div class="gatewrap" id="roleGate"></div>
    <p style="text-align:center;"><button class="btn secondary" id="roleCancel">Cancel</button></p>`;
  wrap.querySelector('#roleGate').appendChild(renderPasswordGate());
  afterInsert(()=>{ wrap.querySelector('#roleCancel').onclick = ()=>{ state.addingRole = false; render(); }; });
  return wrap;
}

export function renderStudent(){
  const wrap = document.createElement('div');
  const student = state.currentStudent;
  if(student && !coursesLoaded()) loadCourses().then(render, ()=>{}); // course titles and credits
  if(!student && state.session && state.caps.v6){ wrap.appendChild(renderLinkStudent()); return wrap; } // signed in with an email, no student number yet
  if(student && state.addingRole && !state.session && state.caps.v6){ wrap.appendChild(renderAddRole()); return wrap; }
  if(!student){ wrap.appendChild(renderLanding(renderStudentGate())); return wrap; }
  const pageId = currentPage(myModules(student).length > 0);

  if(state.resetNotice){
    const n=document.createElement('div'); n.className='notice';
    n.innerHTML = `<span>A new semester has started (${esc(state.meta.semester)}), so your module list was cleared. Choose your modules again.</span>
      <button class="btn small secondary" id="dismissNotice">Got it</button>`;
    wrap.appendChild(n);
    afterInsert(()=>{ document.getElementById('dismissNotice').onclick=()=>{ state.resetNotice=false; render(); }; });
  }

  const who = document.createElement('div'); who.className = 'whobar';
  who.innerHTML = `<span class="muted">Signed in as <b>${esc(student.name || student.id)}</b> (${esc(student.id)})</span>`;
  wrap.appendChild(who);
  wrap.appendChild(renderSubnav(pageId, student));
  const body = document.createElement('div'); body.className = 'pagebody page-' + pageId; body.id = 'page-' + pageId;
  body.appendChild(({ home:homePage, modules:modulesPage, tasks:tasksPage, progress:progressPage, exams:examsPage, settings:settingsPage })[pageId](student));
  wrap.appendChild(body);
  return wrap;
}

/* Timetable: what is next, today, changes from lecturers, and the timetable in four views. */
function homePage(student){
  const page = document.createElement('div');
  const nc = nextClass(student);
  const banner=document.createElement('div');
  if(nc){
    const change = changeFor(noticesFor(state.notices, myModules(student)), nc.mod.code, localIsoDate(nc.date), nc.mod.start_time);
    const when = nc.when.charAt(0).toUpperCase() + nc.when.slice(1);
    banner.className='today-banner';
    banner.innerHTML = `<h2 class="next">${esc(when)} ${esc(nc.mod.start_time)} · ${esc(nc.mod.code)}</h2>
      <div class="subd">${esc(nc.mod.venue||'Venue to be confirmed')}${nc.mod.end_time ? ` · until ${esc(nc.mod.end_time)}` : ''}</div>
      <div class="bannernav">${findItButton(nc.mod.venue, { onDark:true })}${campusGuideButton({ onDark:true })}</div>
      ${change ? `<div class="bannerchange kind-${esc(change.kind)}">${esc(noticeSummary(change))}${change.title?` · ${esc(change.title)}`:''}</div>` : ''}`;
  } else {
    banner.className='today-banner empty';
    banner.innerHTML = `<h2 class="next">No classes yet</h2>
      <div class="subd">Choose your course and tick your modules, and your week fills in.</div>
      <p style="margin:10px 0 0;"><button class="btn small" id="goModules">Pick my modules</button></p>`;
  }
  page.appendChild(banner);
  const mp = renderMoodlePrompt(student); if(mp) page.appendChild(mp);
  const sc = renderStudyCard(student); if(sc) page.appendChild(sc);
  setTimeout(()=>{ autoSync(student); remindNow(student); }, 0);
  page.querySelector('#goModules')?.addEventListener('click', ()=>goToPage('modules'));
  {
    const mods = mySessions(student), colors = colorsFor(mods.map(m=>m.code));
    if(mods.length || myExams(student).length || (state.caps.v5 && (student.tasks || []).length)){
      page.appendChild(renderToday({ student, classes:mods, exams:myExams(student), tasks:state.caps.v5 ? (student.tasks || []) : [], plan:student.study_plan || [], external:state.caps.v7 ? moodleOf(student).events : [], rotation:state.caps.v7 ? rotationOf(student) : null, colors, tasksEnabled:state.caps.v5 }));
    }
  }

  if(state.caps.notices){
    const sessions = myModules(student);
    page.appendChild(renderNoticeList([...new Set(sessions.map(m=>m.code))], { title:'Coming up: tests and class changes', sessions }));
  }
  page.appendChild(renderWeekGrid(student));
  const pdfCard = renderTimetablePdfCard();
  if(pdfCard) page.appendChild(pdfCard);
  return page;
}

/* Modules: pick the course and tick the modules; see what is registered. */
function modulesPage(student){
  const page = document.createElement('div'); page.className = 'modpage';
  const grid2 = document.createElement('div'); grid2.className = 'grid2 even';
  const left = document.createElement('div');
  let step = 1; // the picker's numbered steps; Level only exists once migration 005 is run
  left.innerHTML = `
    <div class="card">
      <h2><span class="htitle">Add your modules</span></h2>
      ${state.caps.v5 ? `<div class="field"><label for="levelSel"><span class="stepnum">${step++}</span>Level (certificate, degree, IDE, postgraduate, master's, PhD)</label>
        <select id="levelSel">${levelOptionsHtml()}</select></div>` : ''}
      <div class="field"><label for="facSel"><span class="stepnum">${step++}</span>Faculty</label>
        <select id="facSel"><option value="">Choose a faculty…</option>${facultyOptionsHtml()}</select></div>
      <div class="field"><label for="progSel"><span class="stepnum">${step++}</span>Course or group</label>
        <select id="progSel"><option value="">Choose a course…</option></select></div>
      <div class="field"><label for="yearSel"><span class="stepnum">${step++}</span>Year (optional, narrows the list)</label>
        <select id="yearSel"><option value="">All years</option></select></div>
      <div class="field"><label for="subjectSel"><span class="stepnum">${step++}</span>Subject (optional, for degrees that cover several subjects)</label>
        <select id="subjectSel"><option value="">All subjects</option></select></div>
      <div class="field"><label><span class="stepnum">${step++}</span>Modules on this course</label></div>
      <div class="modlist" id="modList"></div>
      <div class="row coursedl" id="courseDownloads" hidden><span class="muted">Official timetable for this course:</span>
        <button class="btn small secondary" id="coursePdfBtn">PDF</button><button class="btn small secondary" id="courseCsvBtn">CSV</button></div>
      <div class="divider"></div>
      <div class="field"><label for="modSearch">Or search by module code or name</label><input id="modSearch" type="search" value="${esc(state.searchQuery)}" placeholder="e.g. CSC211 or accounting"></div>
      <label class="row searchscope"><input type="checkbox" id="searchAll" ${state.searchAllCourses?'checked':''}> Include other courses (electives)</label>
      <div class="modlist" id="searchList"></div>
    </div>`;
  grid2.appendChild(left);
  const right = document.createElement('div');
  right.appendChild(renderMyCourses(student));
  grid2.appendChild(right);
  page.appendChild(grid2);

  afterInsert(()=>{
    if(!page.isConnected) return; // already replaced, e.g. the student was signed out meanwhile
    const facSel = document.getElementById('facSel');
    const progSel = document.getElementById('progSel');
    const yearSel = document.getElementById('yearSel');
    const subjectSel = document.getElementById('subjectSel');
    const levelSel = document.getElementById('levelSel');
    function refreshFacultyOptions(){
      facSel.innerHTML = `<option value="">Choose a faculty…</option>` + facultyOptionsHtml();
      if(state.pickFaculty && facSel.value !== state.pickFaculty) state.pickFaculty = ''; // not offered at this level
    }
    function refreshProgOptions(){
      const opts = programmesFor(state.programmes, { facultyId: state.pickFaculty, level: state.pickLevel });
      const withTimetable = new Set(browsableModules().map(m=>m.programme_id));
      progSel.innerHTML = `<option value="">Choose a course…</option>` + opts.map(p=>`<option value="${p.id}" ${state.pickProgramme===p.id?'selected':''}>${esc(p.name)}${isGroup(p) ? ` (${KIND_LABEL[kindOf(p)].toLowerCase()})` : ''}${withTimetable.has(p.id) ? '' : ' (no timetable yet)'}</option>`).join('');
    }
    function refreshYearOptions(){
      const mods = browsableModules().filter(m=>m.programme_id===state.pickProgramme);
      const years = [...new Set(mods.map(m=>moduleYear(m.code)).filter(y=>y!=null))].sort((a,b)=>a-b);
      yearSel.innerHTML = `<option value="">All years</option>` + years.map(y=>`<option value="${y}" ${String(state.pickYear)===String(y)?'selected':''}>${yearLabel(y)}</option>`).join('');
    }
    /** Subjects (module-code letters) on the chosen course and year; a pick that no longer exists is dropped. */
    function refreshSubjectOptions(){
      let mods = browsableModules().filter(m=>m.programme_id===state.pickProgramme);
      if(state.pickYear) mods = mods.filter(m=>String(moduleYear(m.code))===String(state.pickYear));
      const counts = {};
      for(const code of new Set(mods.map(m=>m.code))){ const s = subjectOf(code); if(s) counts[s] = (counts[s]||0) + 1; }
      if(!counts[state.pickSubject]) state.pickSubject = '';
      subjectSel.innerHTML = `<option value="">All subjects</option>` + Object.keys(counts).sort().map(s=>`<option value="${s}" ${state.pickSubject===s?'selected':''}>${s} · ${counts[s]} module${counts[s]>1?'s':''}</option>`).join('');
    }
    if(levelSel) levelSel.onchange = e=>{
      state.pickLevel = e.target.value; state.pickProgramme=''; state.pickYear=''; state.pickSubject='';
      refreshFacultyOptions(); refreshProgOptions(); refreshYearOptions(); refreshSubjectOptions(); renderProgModList(student);
    };
    facSel.onchange = e=>{ state.pickFaculty = e.target.value; state.pickProgramme=''; state.pickYear=''; state.pickSubject=''; refreshProgOptions(); refreshYearOptions(); refreshSubjectOptions(); renderProgModList(student); };
    progSel.onchange = e=>{ state.pickProgramme = e.target.value; state.pickYear=''; state.pickSubject=''; refreshYearOptions(); refreshSubjectOptions(); renderProgModList(student); renderSearchList(student, state.searchQuery); };
    yearSel.onchange = e=>{ state.pickYear = e.target.value; refreshSubjectOptions(); renderProgModList(student); };
    subjectSel.onchange = e=>{ state.pickSubject = e.target.value; renderProgModList(student); };
    refreshProgOptions();
    refreshYearOptions();
    refreshSubjectOptions();
    renderProgModList(student);
    document.getElementById('coursePdfBtn').onclick = ()=>exportCoursePdf(state.pickProgramme, state.pickYear);
    document.getElementById('courseCsvBtn').onclick = ()=>exportCourseCsv(state.pickProgramme, state.pickYear);
    document.getElementById('modSearch').oninput = e=>renderSearchList(student, e.target.value);
    document.getElementById('searchAll').onchange = e=>{ state.searchAllCourses = e.target.checked; renderSearchList(student, state.searchQuery); };
    if(state.searchQuery) renderSearchList(student, state.searchQuery);
  });
  return page;
}

/* Tasks and study plan. */
function tasksPage(student){
  const page = document.createElement('div');
  const grid2 = document.createElement('div'); grid2.className = 'grid2 even';
  const mods = mySessions(student);
  const left = document.createElement('div'), right = document.createElement('div');
  left.appendChild(renderTasks(student, { colors:colorsFor(mods.map(m=>m.code)), codes:[...new Set(mods.map(m=>m.code))].sort() }));
  right.appendChild(renderStudyPlan(student));
  grid2.append(left, right);
  page.appendChild(grid2);
  return page;
}

/* Progress: the focus timer and the grades book. */
function progressPage(student){
  const page = document.createElement('div');
  const mods = mySessions(student), codes = [...new Set(mods.map(m=>m.code))].sort(), colors = colorsFor(codes);
  const grid2 = document.createElement('div'); grid2.className = 'grid2 even';
  const left = document.createElement('div'), right = document.createElement('div');
  left.appendChild(renderFocus(student, { colors, codes }));
  right.appendChild(renderGrades(student, { colors, codes }));
  grid2.append(left, right);
  page.appendChild(grid2);
  return page;
}

/* Exams: the student's own exams, a way to see them on the week grid, and the official PDFs. */
function examsPage(student){
  const page = document.createElement('div');
  const grid2 = document.createElement('div'); grid2.className = 'grid2 even';
  const left = document.createElement('div'), right = document.createElement('div');
  left.appendChild(renderExamsCard(student));
  const officialDocs = renderOfficialDocuments();
  if(officialDocs) right.appendChild(officialDocs);
  else right.innerHTML = '<div class="card"><h2><span class="htitle">Official timetables</span></h2><div class="muted">No official PDFs have been released for your campus yet.</div></div>';
  grid2.append(left, right);
  page.appendChild(grid2);
  return page;
}

function settingsPage(student){
  return renderSettings(student, { exportPdf, exportCalendar });
}

export function groupModulesByCode(mods){
  const map = {};
  mods.forEach(m=>{ (map[m.code] = map[m.code]||[]).push(m); });
  return map;
}
export async function toggleModuleGroup(student, ids, checked){
  student.module_ids = student.module_ids || [];
  if(checked){
    ids.forEach(id=>{ if(!student.module_ids.includes(id)) student.module_ids.push(id); });
  } else {
    const idSet = new Set(ids);
    student.module_ids = student.module_ids.filter(x=>!idSet.has(x));
  }
  student.semester_version = state.meta.semester_version;
  student.updated_at = new Date().toISOString();
  // Show the change at once and save behind it. On the Modules page nothing is rebuilt: the pickers,
  // the list and its scroll stay exactly as they are; only the ticks and "My registered courses" change.
  if(!updateModulesInPlace(student)) render();
  document.dispatchEvent(new CustomEvent('timetable:changed'));
  await saveStudent(student);
}

/** Brings the Modules page in line with the student's modules without redrawing it. False when that page is not showing. */
export function updateModulesInPlace(student){
  const list = document.getElementById('modList'), mine = document.getElementById('myCourses');
  if(!list || !mine) return false;
  const have = new Set(student.module_ids || []);
  document.querySelectorAll('#modList input[data-ids], #searchList input[data-ids]').forEach(cb=>{
    cb.checked = cb.getAttribute('data-ids').split(',').some(id=>have.has(id));
  });
  mine.replaceWith(renderMyCourses(student));
  renderStatus();
  return true;
}

/** The student's classes and exams as an .ics file for their phone or Google calendar. */
function exportCalendar(student){
  const ics = buildCalendar({ sessions: mySessions(student), exams: myExams(student), calendarName: `UNESWA Timetable (${student.id})` });
  saveText(ics, `${(student.name||student.id).trim().replace(/[^A-Za-z0-9.]+/g, '-')}-timetable.ics`, 'text/calendar')
    .then(how=>toast(how === 'shared' ? 'Calendar file ready: choose your calendar app' : 'Calendar file downloaded. Open it to add your classes to your calendar.'))
    .catch(err=>{ if(!/cancel/i.test(err?.message||'')) toast('Could not save the calendar file: '+(err?.message||err)); });
}

function exportCourseCsv(programmeId, year){
  const { sessions } = courseTimetable(programmeId, year);
  const prog = state.programmes.find(p=>p.id===programmeId);
  const rows = mergeSessions(sessions).map(m=>[m.code, m.day, m.start_time, m.end_time, m.venue, prog?.name || '', prog?.faculty_id ? facName(prog.faculty_id) : '']);
  const name = (prog?.name || 'course').trim().replace(/[^A-Za-z0-9.]+/g, '-');
  saveText(toCsv([templateHeader('modules'), ...rows]), `${name}${year ? '-year-'+year : ''}-timetable.csv`)
    .then(how=>toast(how === 'shared' ? 'CSV ready to save or share' : 'CSV downloaded'))
    .catch(err=>{ if(!/cancel/i.test(err?.message||'')) toast('Could not save the CSV: '+(err?.message||err)); });
}

export function renderProgModList(student){
  const el = document.getElementById('modList');
  if(!el) return;
  const dl = document.getElementById('courseDownloads');
  const browsable = browsableModules();
  if(dl) dl.hidden = !state.pickProgramme || !browsable.some(m=>m.programme_id===state.pickProgramme);
  if(!state.pickProgramme){ el.innerHTML = `<div class="empty-state">Pick a faculty and course above to see its modules.</div>`; return; }
  let mods = browsable.filter(m=>m.programme_id===state.pickProgramme);
  if(state.pickYear){ mods = mods.filter(m=>String(moduleYear(m.code))===String(state.pickYear)); }
  if(state.pickSubject){ mods = mods.filter(m=>subjectOf(m.code)===state.pickSubject); }
  if(mods.length===0){ el.innerHTML = `<div class="empty-state">${state.pickYear||state.pickSubject?'No modules match that year and subject on this course.':'No modules loaded for this course yet.'}</div>`; return; }
  const groups = groupModulesByCode(mods);
  const codes = Object.keys(groups).sort();
  el.innerHTML = codes.map(code=>{
    const n = mergeSessions(groups[code]).length; // what the student attends
    return moduleRow(student, code, groups[code], `${n} class${n>1?'es':''} a week`);
  }).join('');
  el.querySelectorAll('input[type=checkbox]').forEach(cb=>{
    cb.onchange = e=>toggleModuleGroup(student, e.target.getAttribute('data-ids').split(','), e.target.checked);
  });
}
export function renderSearchList(student, q){
  const el = document.getElementById('searchList');
  if(!el) return;
  state.searchQuery = q||'';
  const results = searchModules(browsableModules(), q, { programmeId: state.pickProgramme, allCourses: state.searchAllCourses, titleOf: courseTitle });
  if(!(q||'').trim()){ el.innerHTML=''; return; }
  const scopeNote = state.pickProgramme && !state.searchAllCourses
    ? `No match in ${esc(progName(state.pickProgramme))}. Tick “Include other courses” to search electives.`
    : 'No matches.';
  el.innerHTML = results.map(g=>moduleRow(student, g.code, g.sessions, progName(g.programme_id))).join('') || `<div class="empty-state">${scopeNote}</div>`;
  el.querySelectorAll('input[type=checkbox]').forEach(cb=>{
    cb.onchange = e=>toggleModuleGroup(student, e.target.getAttribute('data-ids').split(','), e.target.checked);
  });
}

export function renderMyCourses(student){
  const card=document.createElement('div'); card.className='card'; card.id='myCourses';
  const rotOf = ()=>rotationOf(student);
  const mods = mySessions(student);
  const uniqueCodes = new Set(mods.map(m=>m.code));
  card.innerHTML = `<h2><span class="htitle">My registered courses</span>${uniqueCodes.size ? ` <span class="pill">${uniqueCodes.size} module${uniqueCodes.size!==1?'s':''}</span>` : ''}</h2>`;
  if(mods.length===0){ card.innerHTML += `<div class="empty-state">No modules yet. Pick your faculty and course to add them.</div>`; return card; }
  const byProg = {};
  mods.forEach(m=>{ (byProg[m.programme_id]=byProg[m.programme_id]||[]).push(m); });
  Object.keys(byProg).forEach(pid=>{
    const g=document.createElement('div'); g.className='coursegroup';
    const groups = groupModulesByCode(byProg[pid]);
    const chips = Object.keys(groups).sort().map(code=>{
      const n = groups[code].length;
      return `<div class="mymod"><div class="modbody"><span class="modchip">${esc(code)}${n>1?` ×${n}`:''}</span>
        ${courseTitle(code) ? `<div class="modtitle">${esc(courseTitle(code))}</div>` : ''}${sessionLines(groups[code])}</div>
        <button class="btn small secondary" type="button" data-unregister="${esc(code)}" data-prog="${esc(pid)}" aria-label="Remove ${esc(code)}">Remove</button></div>`;
    }).join('');
    g.innerHTML = `<div class="cgtitle">${esc(progName(pid))}</div>
      <div class="cgfac">${esc(isGroup(state.programmes.find(p=>p.id===pid)) ? KIND_LABEL[kindOf(state.programmes.find(p=>p.id===pid))] : facName(state.programmes.find(p=>p.id===pid)?.faculty_id))}</div>
      <div>${chips}</div>`;
    const rot = state.caps.v7 ? rotationOf(student) : null;
    if(rot?.on){
      // Rotating weeks: say which sessions meet in week A, week B or every week.
      g.insertAdjacentHTML('beforeend', `<div class="rotlist">${byProg[pid].map(s=>`<label class="rotrow"><span><b>${esc(s.code)}</b> ${esc(s.day)} ${esc(s.start_time || '')}</span>
        <select data-pattern="${esc(s.id)}" aria-label="Weeks for ${esc(s.code)} ${esc(s.day)}"><option value="">Every week</option><option value="A" ${rot.pattern[s.id] === 'A' ? 'selected' : ''}>Week A only</option><option value="B" ${rot.pattern[s.id] === 'B' ? 'selected' : ''}>Week B only</option></select></label>`).join('')}</div>`);
      g.querySelectorAll('[data-pattern]').forEach(sel=>{ sel.onchange = ()=>saveExtras(student, { rotation:setPattern(rotOf(), sel.dataset.pattern, sel.value) }, { redraw:false }); });
    }
    g.querySelectorAll('[data-unregister]').forEach(b=>{ b.onclick = ()=>{
      const { unregister:code, prog } = b.dataset;
      const ids = state.modules.filter(m=>m.code === code && String(m.programme_id) === prog).map(m=>m.id); // the stored rows, not the merged classes
      if(confirm(`Remove ${code} from your timetable?`)) toggleModuleGroup(student, ids, false);
    }; });
    card.appendChild(g);
  });
  card.insertAdjacentHTML('beforeend', courseOutlineHtml([...uniqueCodes].sort()));
  return card;
}

/** What the UNESWA Calendar says about each registered module, and the credits they add up to. */
function courseOutlineHtml(codes){
  const rows = [...new Set(codes.map(c=>c.replace(/\(.*\)$/, '')))], known = rows.filter(courseInfo);
  if(!known.length) return '';
  const { total, unknown } = totalCredits(rows);
  return `<div id="courseOutline"><div class="subhead">Course outline</div>
    ${known.map(c=>{ const i = courseInfo(c); return `<div class="kv" data-outline="${esc(c)}" style="align-items:flex-start;"><span><b>${esc(c)}</b> ${esc(i.title)}<br><span class="muted">${esc(courseSummary(i))}${i.prerequisites.length ? `<br>Pass first: ${esc(i.prerequisites.join(', '))}` : ''}</span></span><a href="${esc(calendarPage(i))}" target="_blank" rel="noopener" aria-label="${esc(c)} in the UNESWA Calendar">p.&nbsp;${i.page}</a></div>`; }).join('')}
    <div class="kv"><span><b>Total</b></span><b id="creditTotal">${total} credits</b></div>
    ${unknown.length ? `<div class="muted">Not counted: ${esc(unknown.join(', '))}. The Calendar has no single credit figure for ${unknown.length === 1 ? 'it' : 'them'}.</div>` : ''}
    <div class="muted" style="margin-top:6px;">From the UNESWA Calendar ${esc(CALENDAR_EDITION)}. Check with your department: courses change between editions.</div></div>`;
}

export function renderWeekGrid(student){
  const card=document.createElement('div'); card.className='card';
  const mods = mySessions(student); // a 3-hour class is one entry in its first hour, not three
  card.innerHTML = `<h2><span class="htitle">Weekly timetable</span>${mods.length ? ' <span class="row"><button class="btn small secondary" id="exportIcsBtn">Add to calendar</button><button class="btn small terracotta" id="exportPdfBtn">Export PDF</button></span>' : ''}</h2>`;
  if(mods.length===0){ card.appendChild(Object.assign(document.createElement('div'),{className:'empty-state',textContent:'Your week fills in as you add modules.'})); return card; }
  const colors = colorsFor(mods.map(m=>m.code));
  card.appendChild(renderPlanner({ student, classes:mods, exams:myExams(student), tasks:state.caps.v5 ? (student.tasks || []) : [], studyEnabled:state.caps.v5, external:state.caps.v7 ? moodleOf(student).events : [], rotation:state.caps.v7 ? rotationOf(student) : null, colors }));
  afterInsert(()=>{
    document.getElementById('exportPdfBtn').onclick = ()=>exportPdf(student);
    document.getElementById('exportIcsBtn').onclick = ()=>exportCalendar(student);
  });
  return card;
}

/** The university's own timetable PDF, at the bottom of the page. Opens from the copy on
    the device when there is one, so it works offline. */
function renderTimetablePdfCard(){
  const pdf = timetablePdf();
  if(!pdf) return null;
  const card = document.createElement('div'); card.className = 'card pdfcard';
  const day = pdf.at ? ' on ' + new Date(pdf.at).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' }) : '';
  card.innerHTML = `<h2><span class="htitle">Official timetable</span></h2>
    <p class="muted">The timetable PDF from the university, uploaded${esc(day)}. If a class here looks different, the PDF and your department have the final word.</p>
    <div class="row"><a class="btn secondary" id="ttPdfLink" href="${esc(pdf.url)}" target="_blank" rel="noopener">Open the PDF</a>
      <span class="muted" id="ttPdfState"></span></div>`;
  const link = card.querySelector('#ttPdfLink'), note = card.querySelector('#ttPdfState');
  savedPdf().then(blob=>{
    if(blob){
      note.textContent = 'Saved on this device';
      if(!isNative){ link.href = URL.createObjectURL(blob); link.download = pdf.name; }
    }else if(state.offline){
      link.removeAttribute('href'); link.classList.add('disabled');
      note.textContent = 'Not saved on this device yet. Open the app once with a connection.';
    }
  });
  if(isNative) link.onclick = async e=>{
    e.preventDefault();
    try{
      const blob = await savedPdf() || await fetch(pdf.url).then(r=>{ if(!r.ok) throw new Error('download failed'); return r.blob(); });
      await shareBlob(blob, pdf.name, 'Open the timetable PDF');
    }catch(err){ if(!/cancel/i.test(err?.message||'')) toast('Could not open the PDF: '+(err?.message||err)); }
  };
  return card;
}

export function renderExamsCard(student){
  const card=document.createElement('div'); card.className='card';
  const exams = myExams(student);
  card.innerHTML = `<h2><span class="htitle">My exams</span>${exams.length ? ` <span class="tag">${exams.length}</span>` : ''}</h2>`;
  if(exams.length===0){ card.innerHTML += `<div class="muted">No exam dates published yet for your modules.</div>`; }
  else exams.forEach(e=>{
    const row=document.createElement('div'); row.className='examrow';
    row.innerHTML = `<span><b>${esc(e.code)}</b> &nbsp; <span class="muted">${esc(e.venue||'Venue TBC')}</span>${findItButton(e.venue)}</span>
      <span>${e.exam_date?formatDay(e.exam_date):'Date to be confirmed'} · ${esc(e.start_time||'')}</span>`;
    card.appendChild(row);
  });
  if(exams.length){
    const row = document.createElement('div'); row.className = 'row'; row.style.marginTop = '12px';
    row.innerHTML = '<button class="btn secondary" id="examsOnGrid">Show on my timetable</button>';
    row.firstChild.onclick = ()=>{
      const today = isoOf(new Date()), e = nextExam(exams, today) || exams[0];
      if(e?.exam_date){ state.viewMode = 'week'; state.weekMonday = isoOf(mondayOf(dateOf(e.exam_date))); state.dayIso = e.exam_date; state.weekLayers = { ...state.weekLayers, exams:true }; }
      goToPage('home');
    };
    card.appendChild(row);
  }
  return card;
}
