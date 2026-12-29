import { appBase } from '../lib/site.js';
import { settingsButtonHtml } from './staff-settings.js';
import { sb, loadStaff, isAdmin, isLecturer, isClassRep, ensureCampus, campusName } from '../db.js';
import { render, setTab } from '../render.js';
import { state } from '../state.js';
import { afterInsert, esc, toast } from '../util.js';
import { loadRequestCount } from './admin-requests.js';
import { signOutStudent } from './student-session.js';
import { ROLE_LABEL } from './admin-staff.js';
import { loadCourses } from '../lib/courses.js';
import { recordAcceptance, termsLabel } from '../lib/legal.js';

/* Staff sign-in and role routing
   Everyone signs in under Staff; afterwards the app moves to the tab for the
   account's role. Admins work under Staff, lecturers under Lecturer and class reps
   under Class rep, and those two tabs are only shown to them. */
const TAB_FOR = { lecturer:'lecturer', class_rep:'rep', campus_admin:'staff', super_admin:'staff' };
const TAB_LABEL = { lecturer:'Lecturer', rep:'Class rep', staff:'Staff' };

// Admin, lecturer and class rep pages are fetched when a staff member signs in: students never need them.
let views = null, fetching = null;
export function loadStaffViews(){
  fetching ||= Promise.all([import('./admin.js'), import('./lecturer.js'), import('./rep.js'), loadCourses().catch(()=>{})])
    .then(([a, l, r])=>{ views = { renderAdmin:a.renderAdmin, renderLecturer:l.renderLecturer, renderRep:r.renderRep }; })
    .catch(err=>{ fetching = null; throw err; });
  return fetching;
}
/** Draws a staff page, or a short message while its code is on the way. */
function staffView(name){
  if(views) return views[name]();
  const wrap = document.createElement('div'); wrap.className = 'card'; wrap.innerHTML = '<p class="muted">Opening…</p>';
  loadStaffViews().then(render, ()=>{ wrap.innerHTML = '<p>This page could not be loaded. Check your connection.</p><button class="btn">Try again</button>'; wrap.querySelector('button').onclick = ()=>render(); });
  return wrap;
}

export function renderStaff(){
  if(!state.session) return renderSignIn('Staff sign in');
  if(isAdmin()) return staffView('renderAdmin');
  if(isLecturer() || isClassRep()) return renderWrongTab();
  return renderNoRole();
}

/** The Lecturer and Class rep tabs, shown only to a signed-in lecturer or class rep. */
export function renderRoleTab(role){
  return staffView(role==='lecturer' ? 'renderLecturer' : 'renderRep');
}

export async function afterSignIn(session){
  await loadStaff(session);
  if(state.staff) await Promise.all([loadStaffViews().catch(()=>{}), ensureCampus(state.staff.role === 'super_admin' ? state.campusId : state.staff.campus_id || state.campusId)]);
  if(state.staff && ['campus_admin', 'super_admin'].includes(state.staff.role)) await loadRequestCount();
  if(state.staff && TAB_FOR[state.staff.role] && state.caps.campuses){ await setTab(TAB_FOR[state.staff.role]); return; }
  // One login: someone with no role yet is asked what they are.
  if(!state.staff && state.caps.v6){ await setTab('onboarding'); return; }
  render();
}

function renderWrongTab(){
  const wrap = document.createElement('div');
  const tab = TAB_FOR[state.staff.role];
  wrap.innerHTML = `<div class="adminlock card" style="text-align:left;">
    <h2><span class="htitle">Signed in as ${esc(ROLE_LABEL[state.staff.role] || state.staff.role)}</span></h2>
    <p>Your tools are under the <b>${esc(TAB_LABEL[tab])}</b> tab.</p>
    <div class="row"><button class="btn" id="goHomeTab">Open ${esc(TAB_LABEL[tab])}</button><button class="btn secondary" id="signOutBtn">Sign out</button></div>
  </div>`;
  afterInsert(()=>{
    document.getElementById('goHomeTab').onclick = ()=>setTab(tab);
    document.getElementById('signOutBtn').onclick = signOut;
  });
  return wrap;
}

/** Signs out of everything on this device: the email account and, with one login, the student too. */
export async function signOut(){
  await sb.auth.signOut();
  state.session = null; state.staff = null; state.myRequest = null; state.addingRole = false;
  if(state.caps.v6 && state.currentStudent) await signOutStudent();
  if(state.caps.v6) state.tab = 'student';
  render();
}

function renderSignIn(title){
  const wrap = document.createElement('div');
  const canSignUp = state.caps.campuses;
  wrap.innerHTML = `<div class="adminlock card">
    <h2 style="justify-content:center;"><span class="htitle">${esc(canSignUp ? title : 'Admin sign in')}</span></h2>
    <div class="field"><label for="adminEmail">Email</label><input id="adminEmail" type="email" autocomplete="username" placeholder="you@example.com"></div>
    <div class="field"><label for="adminPass">Password</label><input id="adminPass" type="password" autocomplete="current-password"></div>
    <label class="showpass"><input type="checkbox" id="adminShow"> Show password</label>
    <button class="btn terracotta" id="adminGoBtn" style="width:100%;">Sign in</button>
    <div style="margin-top:8px;"><button class="linkbtn" type="button" id="forgotBtn">Forgot your password?</button></div>
    ${canSignUp ? `<div class="divider"></div>${termsLabel('staffTerms')}
      <button class="btn secondary" id="signUpBtn" style="width:100%;margin-top:8px;">Create a staff account</button>
      <div class="muted" style="margin-top:10px;">Lecturers, class reps and campus admins: create an account, then ask your campus admin to give it a role.</div>`
      : `<div class="muted" style="margin-top:10px;">Create this login once in your Supabase dashboard under Authentication → Users.</div>`}
  </div>`;
  afterInsert(()=>{
    const creds = ()=>({ email: document.getElementById('adminEmail').value.trim(), password: document.getElementById('adminPass').value });
    document.getElementById('adminGoBtn').onclick = async ()=>{
      const { email, password } = creds();
      if(!email || !password){ toast('Enter email and password'); return; }
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if(error){ toast(error.message); return; }
      await afterSignIn(data.session);
    };
    document.getElementById('adminShow').onchange = e=>{ document.getElementById('adminPass').type = e.target.checked ? 'text' : 'password'; };
    document.getElementById('forgotBtn').onclick = async ()=>{
      const { email } = creds();
      if(!email){ toast('Type your email above first'); return; }
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      toast(error ? error.message : 'If that email has an account, a reset link is on its way.');
    };
    const up = document.getElementById('signUpBtn');
    if(up) up.onclick = async ()=>{
      const { email, password } = creds();
      if(!email || password.length < 8){ toast('Enter your email and a password of at least 8 characters'); return; }
      if(!document.getElementById('staffTerms').checked){ toast('Please agree to the Terms and the Privacy Policy first'); return; }
      const { data, error } = await sb.auth.signUp({ email, password, options:{ emailRedirectTo:appBase(location) } });
      if(error){ toast(error.message); return; }
      recordAcceptance();
      if(!data.session){ wrap.replaceChildren(renderVerifyEmail(email, ()=>render())); return; }
      toast('Account created');
      await afterSignIn(data.session);
    };
  });
  return wrap;
}

/** Shown after sign-up when the project requires the email address to be confirmed first. */
export function renderVerifyEmail(email, back){
  const card = document.createElement('div'); card.className = 'adminlock card'; card.id = 'verifyCard';
  card.innerHTML = `<h2 style="justify-content:center;"><span class="htitle">Check your email</span></h2>
    <p>We sent a confirmation link to <b>${esc(email)}</b>. Open it to confirm your address, then come back and sign in.</p>
    <p class="muted">Nothing there? Look in your spam folder, or send it again.</p>
    <div class="row"><button class="btn" id="resendBtn">Send it again</button><button class="btn secondary" id="verifyBack">Back to sign in</button></div>`;
  card.querySelector('#resendBtn').onclick = async e=>{
    e.target.disabled = true;
    const { error } = await sb.auth.resend({ type:'signup', email, options:{ emailRedirectTo:appBase(location) } });
    toast(error ? error.message : 'Sent. It can take a minute to arrive.');
    setTimeout(()=>{ e.target.disabled = false; }, 30000); // not too often
  };
  card.querySelector('#verifyBack').onclick = back;
  return card;
}

function renderNoRole(){
  const wrap = document.createElement('div');
  wrap.innerHTML = `<div class="adminlock card" style="text-align:left;">
    <h2><span class="htitle">Waiting for a role</span></h2>
    <p>You're signed in as <b>${esc(state.session.user.email)}</b>, but this account hasn't been given a staff role yet.</p>
    <p class="muted">Ask your campus admin to add this email under <b>Staff → Staff &amp; lecturers</b>. Then sign out and sign in again.</p>
    <div class="row"><button class="btn secondary" id="recheckBtn">Check again</button><button class="btn secondary" id="signOutBtn">Sign out</button></div>
  </div>`;
  afterInsert(()=>{
    document.getElementById('signOutBtn').onclick = signOut;
    document.getElementById('recheckBtn').onclick = ()=>afterSignIn(state.session);
  });
  return wrap;
}

/** Header strip shared by the admin and lecturer views. */
export function staffHeader(extraHtml=''){
  const s = state.staff;
  const roleLabel = ROLE_LABEL[s.role] || s.role;
  const where = s.legacy ? '' : (s.role==='super_admin' ? 'all campuses' : campusName(s.campus_id));
  return `<div class="staffbar"><span class="muted">Signed in as <b>${esc(s.display_name || s.email || state.session.user.email)}</b>
      · ${esc(roleLabel)}${where ? ` · ${esc(where)}` : ''}</span>${extraHtml}
    <span class="staffbtns">${settingsButtonHtml()}<button class="btn secondary small" id="signOutBtn">Sign out</button></span></div>`;
}
