import { CONTACT } from '../config.js';
import { changeStudentPassword, checkSemesterReset, ensureCampus, saveStudent, studentSignOutAll, studentSignedOut } from '../db.js';
import { isNetworkError } from '../sync.js';
import { passwordProblem } from '../lib/password.js';
import { signInError } from './student.js';
import { signOutStudent } from './student-session.js';
import { signOut } from './staff.js';
import { showConsent } from './consent.js';
import { roleLabel } from '../lib/workspaces.js';
import { setPref } from './prefs.js';
import { BRANDS, BRAND_KEY, THEMES, THEME_KEY, cleanBrand, cleanTheme } from '../lib/theme.js';
import { rotationOf } from '../lib/extras.js';
import { isoOf, mondayOf } from '../lib/weekview.js';
import { renderMoodleCard } from './moodle.js';
import { saveExtras } from './extras.js';
import { weekLetter } from '../lib/rotation.js';
import { isNative, requestNotificationPermission, saveText } from '../platform.js';
import { pushAvailable } from '../push.js';
import { render } from '../render.js';
import { state } from '../state.js';
import { esc, toast } from '../util.js';
import { FAQ } from './landing.js';
import { MAX_MINUTES_BEFORE, MINUTES_SHORTCUTS, MIN_MINUTES_BEFORE, parseMinutesBefore } from '../lib/reminders.js';

/* Settings: account and campus, reminders, how the timetable opens, install and offline,
   help, and the legal pages. */
export const VIEW_KEY = 'uneswa_view';
const currentBrand = ()=>{ try{ return cleanBrand(localStorage.getItem(BRAND_KEY)); }catch{ return 'auto'; } };
const currentTheme = ()=>{ try{ return cleanTheme(localStorage.getItem(THEME_KEY)); }catch{ return 'auto'; } };
export const savedView = ()=>{ try{ return localStorage.getItem(VIEW_KEY) || ''; }catch{ return ''; } };

function reminderHelp(){
  if(isNative) return 'Reminders arrive even when the app is closed, including the evening before a test.';
  if(pushAvailable()) return 'Reminders, and alerts when a class is late, cancelled or moved, arrive even when this page is closed. On an iPhone, first add this site to your Home Screen (Share → Add to Home Screen) and open it from there.';
  return 'In a browser, reminders only arrive while this page is open. Install the Android or iPhone app to get them when it is closed.';
}
const savedOn = at=>at ? new Date(at).toLocaleString('en-GB', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' }) : 'not yet';

export function renderSettings(student, { exportPdf, exportCalendar } = {}){
  const wrap = document.createElement('div'); wrap.className = 'settings';
  const section = (id, title, html)=>`<section class="card" id="set-${id}"><h2><span class="htitle">${title}</span></h2>${html}</section>`;
  const rot = state.caps.v7 ? rotationOf(student) : null;
  const thisLetter = rot ? weekLetter(isoOf(new Date()), rot.anchor, rot.anchorLetter) : 'A';
  const installBtn = document.getElementById('installBtn');
  const canInstall = installBtn && !installBtn.hidden;
  const mailto = `mailto:${CONTACT.email}?subject=${encodeURIComponent('Delete my UNESWA Timetable data')}&body=${encodeURIComponent(`Please delete the timetable record for student number ${student.id}.`)}`;

  wrap.innerHTML = `<div class="grid2 settingsgrid">
    <div>
      ${section('account', 'Account', `
        <div class="kv"><span>Name</span><b>${esc(student.name || '')}</b></div>
        <div class="kv"><span>Student number</span><b>${esc(student.id)}</b></div>
        ${state.caps.campuses ? `<div class="field" style="margin-top:10px;"><label for="studentCampusSel">Campus</label>
          <select id="studentCampusSel">${state.campuses.map(c=>`<option value="${esc(c.id)}" ${c.id === state.campusId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
          <div class="muted" style="margin-top:4px;">Switching campus starts a new module list for that campus.</div></div>` : ''}
        <div class="kv"><span>Semester</span><b>${esc(state.meta.semester || 'Not set')}</b></div>
        ${state.session ? `<div class="kv"><span>Email</span><b>${esc(state.session.user.email)}</b></div>
          <div class="kv"><span>Role</span><b>${esc(state.staff ? roleLabel(state.staff.role) : state.myRequest?.status === 'pending' ? 'Waiting for approval' : 'Student')}</b></div>` : ''}
        <div class="row" style="margin-top:12px;"><button class="btn secondary" id="switchStudentBtn">${state.caps.v4 ? 'Sign out' : 'Switch student'}</button>
          ${state.caps.v6 && !state.session ? '<button class="btn secondary" id="addRoleBtn">Add a role</button>' : ''}</div>
        ${state.caps.v6 && !state.session ? '<div class="muted" style="margin-top:6px;">Class rep, lecturer or admin? Add a role with your email. An admin approves it, and you switch between roles from the top of the page.</div>' : ''}
        ${state.caps.v12 ? `<details class="forgot" id="passBox"><summary>Password and devices</summary>
          <form id="passForm" novalidate><input type="hidden" autocomplete="username" value="${esc(student.id)}">
            <div class="field"><label for="passOld">Current password</label><input id="passOld" type="password" autocomplete="current-password"></div>
            <div class="field"><label for="passNew">New password</label><input id="passNew" type="password" autocomplete="new-password"></div>
            <div class="field"><label for="passNew2">Type it again</label><input id="passNew2" type="password" autocomplete="new-password"></div>
            <div id="passError" class="warnbox" role="alert" hidden></div>
            <button class="btn" id="passGo" type="submit">Change password</button>
            <div class="muted" style="margin-top:6px;">This signs out your other devices.</div></form>
          <div class="row" style="margin-top:12px;"><button class="btn secondary danger" id="outAllBtn" type="button">Sign out on all devices</button></div>
          <div class="muted" style="margin-top:6px;">Use this if your phone is lost, or you signed in on someone else's.</div></details>` : ''}`)}
      ${section('reminders', 'Reminders', `
        <label class="row" style="font-size:14px;"><input type="checkbox" id="notifToggle" ${state.notif.enabled ? 'checked' : ''}> Notify me before class starts</label>
        <div class="field" style="margin-top:10px;"><label for="notifMins">Minutes before</label>
          <div class="row minsrow"><input id="notifMins" type="number" inputmode="numeric" min="${MIN_MINUTES_BEFORE}" max="${MAX_MINUTES_BEFORE}" step="1" value="${state.notif.minutesBefore}"> <span class="muted">minutes</span></div>
          <div class="row minsrow" style="margin-top:6px;">${MINUTES_SHORTCUTS.map(m=>`<button class="btn small secondary" data-mins="${m}">${m}</button>`).join('')}</div></div>
        <div class="muted">${esc(reminderHelp())}</div>`)}
      ${section('appearance', 'Appearance', `
        <div class="field"><label for="themeSel">Colour theme</label>
          <select id="themeSel">${THEMES.map(t=>`<option value="${t.id}" ${currentTheme() === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}</select></div>
        <div class="field"><label for="brandSel">Colours</label>
          <select id="brandSel">${BRANDS.map(t=>`<option value="${t.id}" ${currentBrand() === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}</select></div>
        <div class="muted">Dark is easier on the eyes for late-night study.</div>`)}
      ${section('timetable', 'Timetable', `
        <div class="field"><label for="defView">Open my timetable as</label>
          <select id="defView"><option value="">Automatic (day on a phone, week on a computer)</option>
            ${[['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['agenda', 'Agenda']].map(([v, l])=>`<option value="${v}" ${savedView() === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="row"><button class="btn secondary" id="setCal">Add to calendar</button><button class="btn secondary" id="setPdf">Export PDF</button></div>
        <div class="muted" style="margin-top:6px;">Both include your classes and exams.</div>
        ${state.caps.v7 ? `<div class="divider"></div><h3 style="margin:0 0 6px;">Rotating weeks</h3>
        <label class="row" style="font-size:14px;"><input type="checkbox" id="rotOn" ${rot.on ? 'checked' : ''}> My timetable has a week A and a week B</label>
        ${rot.on ? `<div class="field" style="margin-top:10px;"><label for="rotNow">This week is</label><select id="rotNow"><option value="A" ${thisLetter === 'A' ? 'selected' : ''}>Week A</option><option value="B" ${thisLetter === 'B' ? 'selected' : ''}>Week B</option></select></div>
          <div class="muted">Then open <b>Modules</b> and set each class to week A, week B or every week.</div>` : '<div class="muted" style="margin-top:6px;">Turn this on if some of your classes only meet every second week.</div>'}` : ''}`)}
    </div>
    <div>
      ${state.caps.v7 ? '<div id="moodleSlot"></div>' : ''}
      ${section('device', 'Sync and this device', `
        <div class="kv"><span>Connection</span><b>${state.offline ? 'Offline' : 'Online'}</b></div>
        <div class="kv"><span>Last synced</span><b>${esc(savedOn(state.lastSyncedAt))}</b></div>
        <div class="kv"><span>Timetable last updated</span><b>${esc(savedOn(state.checkedAt || state.loadedAt))}</b></div>
        ${state.pendingSync ? `<div class="kv"><span>Waiting to sync</span><b>${state.pendingSync} change${state.pendingSync > 1 ? 's' : ''}</b></div>` : ''}
        <div class="muted" style="margin:8px 0;">Sign in with the same student number on your phone and computer: a change on one shows on the others within seconds. A copy is also kept on this device, so it opens with no connection.</div>
        <div class="row" style="margin-bottom:8px;"><button class="btn secondary" id="setSyncNow" ${state.offline ? 'disabled' : ''}>Sync now</button></div>
        ${isNative ? '' : `<div class="row"><button class="btn secondary" id="setInstall" ${canInstall ? '' : 'disabled'}>Install this app</button></div>
          <div class="muted" style="margin-top:6px;">${canInstall ? 'Adds UNESWA Timetable to your home screen.' : 'Already installed, or your browser offers it in its menu (on an iPhone: Share, then Add to Home Screen).'}</div>`}`)}
      ${section('help', 'Help', FAQ.map(([q, a])=>`<details class="faq"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')
        + `<p style="margin:12px 0 4px;">Something wrong with a class time? Contact ${esc(CONTACT.name)} at <a href="mailto:${esc(CONTACT.email)}">${esc(CONTACT.email)}</a>.</p>`)}
      ${section('legal', 'About and privacy', `
        <p style="margin:0 0 8px;"><a href="terms.html" target="_blank" rel="noopener">Terms and Conditions</a><br><a href="privacy.html" target="_blank" rel="noopener">Privacy Policy</a></p>
        <p style="margin:0 0 8px;"><a href="cookies.html" target="_blank" rel="noopener">Cookie Policy</a> · <button class="linkbtn" type="button" id="setCookies">Cookie settings</button></p>
        <p class="muted" style="margin:0 0 8px;">Student-built timetable app. Not an official University of Eswatini service.</p>
        <div class="row"><button class="btn small secondary" id="setExport" type="button">Download my data</button>
          <a class="btn small danger" id="setDelete" href="${esc(mailto)}">Ask for my data to be deleted</a></div>
        <div class="muted" style="margin-top:6px;">The download is everything the app keeps about you, as a file you can open or keep.</div>`)}
    </div></div>`;

  const q = s=>wrap.querySelector(s);
  q('#moodleSlot')?.replaceWith(renderMoodleCard(student));
  q('#themeSel').onchange = e=>{
    const v = cleanTheme(e.target.value);
    setPref('theme', v);
  };
  q('#brandSel').onchange = e=>{
    const v = cleanBrand(e.target.value);
    setPref('brand', v);
  };
  q('#rotOn')?.addEventListener('change', e=>{
    const next = e.target.checked ? { ...rot, on:true, anchor:rot.anchor || isoOf(mondayOf(new Date())), anchorLetter:rot.anchor ? rot.anchorLetter : 'A' } : { ...rot, on:false };
    saveExtras(student, { rotation:next });
  });
  q('#rotNow')?.addEventListener('change', e=>{ saveExtras(student, { rotation:{ ...rot, anchor:isoOf(mondayOf(new Date())), anchorLetter:e.target.value } }); });
  const csel = q('#studentCampusSel');
  if(csel) csel.onchange = async e=>{
    if(!confirm('Switching campus starts a new module list for that campus. Continue?')){ e.target.value = state.campusId; return; }
    await ensureCampus(e.target.value);
    student.campus_id = e.target.value;
    checkSemesterReset(student);
    student.module_ids = [];
    await saveStudent(student);
    document.dispatchEvent(new CustomEvent('timetable:changed'));
    render();
  };
  q('#switchStudentBtn').onclick = async ()=>{
    if(state.session) await signOut(); // the email account too: signing out signs out of everything
    else{ await signOutStudent(); state.tab = 'student'; render(); }
  };
  q('#passForm')?.addEventListener('submit', async e=>{
    e.preventDefault();
    const btn = q('#passGo'), box = q('#passError'), next = q('#passNew').value;
    const fail = msg=>{ box.textContent = msg; box.hidden = false; btn.disabled = false; };
    if(!q('#passOld').value) return fail('Enter your current password.');
    if(passwordProblem(next, student.id)) return fail(passwordProblem(next, student.id));
    if(next !== q('#passNew2').value) return fail("The two new passwords don't match.");
    btn.disabled = true;
    try{
      const r = await changeStudentPassword(student.id, q('#passOld').value, next);
      if(r.error === 'signed_out') return studentSignedOut();
      if(r.error) return fail(signInError(r));
      box.hidden = true; e.target.reset(); btn.disabled = false;
      toast('Password changed. Your other devices are signed out.');
    }catch(err){ fail(isNetworkError(err) ? "You're offline. Connect to the internet to change your password." : 'Could not change your password: '+err.message); }
  });
  q('#outAllBtn')?.addEventListener('click', async ()=>{
    if(!confirm('Sign out everywhere, including this device?')) return;
    try{ await studentSignOutAll(student.id); }
    catch(err){ toast(isNetworkError(err) ? "You're offline. Connect to the internet to sign out your other devices." : 'Could not sign out: '+err.message); return; }
    q('#switchStudentBtn').click();
  });
  q('#addRoleBtn')?.addEventListener('click', ()=>{ state.addingRole = true; render(); window.scrollTo(0, 0); });
  q('#setCookies').onclick = ()=>showConsent({ force:true });
  q('#setSyncNow')?.addEventListener('click', ()=>{ document.dispatchEvent(new CustomEvent('app:sync-now')); toast('Syncing…'); });
  q('#setExport').onclick = ()=>{
    const { id, name, campus_id, module_ids, semester_version, history, study_plan, tasks, extras, updated_at } = student;
    const data = JSON.stringify({ exported_at:new Date().toISOString(), student:{ id, name, campus_id, module_ids, semester_version, history, study_plan, tasks, extras, updated_at } }, null, 2);
    saveText(data, `uneswa-timetable-data-${student.id}.json`, 'application/json')
      .then(how=>toast(how === 'shared' ? 'Your data is ready to save' : 'Your data was downloaded'))
      .catch(err=>{ if(!/cancel/i.test(err?.message || '')) toast('Could not save the file: ' + (err?.message || err)); });
  };
  const saveNotif = ()=>{
    try{ localStorage.setItem('uneswa_notif', JSON.stringify(state.notif)); }catch{}
    document.dispatchEvent(new CustomEvent('timetable:changed'));
  };
  q('#notifToggle').onchange = async e=>{
    state.notif.enabled = e.target.checked;
    if(e.target.checked){
      const granted = await requestNotificationPermission().catch(()=>false);
      if(!granted){ state.notif.enabled = false; e.target.checked = false; toast('Notifications are turned off for this app in your phone or browser settings'); }
      else toast(`You'll be reminded ${state.notif.minutesBefore} minutes before each class`);
    }
    saveNotif();
  };
  const mins = q('#notifMins');
  const setMins = n=>{ mins.value = n; if(n === state.notif.minutesBefore) return; state.notif.minutesBefore = n; saveNotif(); };
  mins.onchange = ()=>{
    const n = parseMinutesBefore(mins.value);
    if(n === null){ toast(`Choose between ${MIN_MINUTES_BEFORE} and ${MAX_MINUTES_BEFORE} minutes`); mins.value = state.notif.minutesBefore; return; }
    setMins(n);
  };
  wrap.querySelectorAll('[data-mins]').forEach(b=>{ b.onclick = ()=>setMins(Number(b.dataset.mins)); });
  q('#defView').onchange = e=>{
    try{ e.target.value ? localStorage.setItem(VIEW_KEY, e.target.value) : localStorage.removeItem(VIEW_KEY); }catch{}
    state.viewMode = e.target.value || '';
    toast('Saved');
  };
  q('#setCal').onclick = ()=>exportCalendar?.(student);
  q('#setPdf').onclick = ()=>exportPdf?.(student);
  const inst = q('#setInstall'); if(inst) inst.onclick = ()=>installBtn?.click();
  return wrap;
}
