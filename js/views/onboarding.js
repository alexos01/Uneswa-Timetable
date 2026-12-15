import { loadStaff, requestRole } from '../db.js';
import { render, setTab } from '../render.js';
import { state } from '../state.js';
import { esc, toast } from '../util.js';
import { signOut } from './staff.js';
import { REQUEST_ROLES, homeTabFor, roleLabel } from '../lib/workspaces.js';

/* "What are you?" Shown after someone signs in with an email that has no role yet.
   Student works straight away. Lecturer, class rep and admin are requests that an admin approves. */
export function renderOnboarding(){
  const wrap = document.createElement('div'); wrap.className = 'onboard';
  const email = state.session?.user?.email || '';
  const req = state.myRequest;
  const campuses = state.campuses || [];
  const pending = req?.status === 'pending';

  wrap.innerHTML = `<div class="pagehead"><div><h2 class="pagetitle">${pending ? 'Request sent' : 'Welcome. What are you?'}</h2>
      <p class="pagesub">Signed in as ${esc(email)}</p></div><span class="staffbtns"><button class="btn secondary small" id="staffSettingsBtn" type="button">Settings</button><button class="btn secondary small" id="obSignOut">Sign out</button></span></div>
    ${pending ? `<section class="card statuscard" id="reqPending"><h2><span class="htitle">Waiting for approval</span></h2>
        <p>You asked to be a <b>${esc(roleLabel(req.role))}</b> on <b>${esc(campusLabel(req.campus_id))}</b>. An admin has to approve it before you can post anything. Until then you can use the app as a student.</p>
        <div class="row"><button class="btn" id="recheck">Check again</button><button class="btn secondary" id="asStudent">Use the app as a student</button><button class="btn secondary" id="changeReq">Change my request</button></div></section>` : `
    ${req?.status === 'rejected' ? `<div class="warnbox" id="reqRejected">Your request to be a ${esc(roleLabel(req.role))} was not approved. You can ask again, or use the app as a student.</div>` : ''}
    <div class="grid2 even">
      <section class="card choice" id="chStudent"><h2><span class="htitle">I am a student</span></h2>
        <p class="muted">See your timetable, exams, tasks and notifications. You need your student number.</p>
        <button class="btn" id="asStudent">Continue as a student</button></section>
      <section class="card choice" id="chStaff"><h2><span class="htitle">I work at the university</span></h2>
        <p class="muted">Lecturers, class reps and admins post notices and manage timetables, so an admin checks each request first.</p>
        <form id="roleForm" novalidate>
          <div class="field"><label>I am a</label><div class="radios">${REQUEST_ROLES.map((r, i)=>`<label class="radio"><input type="radio" name="role" value="${r.id}" ${i === 1 ? 'checked' : ''}><span><b>${esc(r.label)}</b><small>${esc(r.help)}</small></span></label>`).join('')}</div></div>
          <div class="field"><label for="rqCampus">Campus</label><select id="rqCampus">${campuses.map(c=>`<option value="${esc(c.id)}" ${c.id === state.campusId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
          <div class="field"><label for="rqName">Your name</label><input id="rqName" autocomplete="name" placeholder="e.g. Nomvula Dlamini"></div>
          <div class="field"><label for="rqNote">Anything the admin should know (optional)</label><textarea id="rqNote" maxlength="500" placeholder="e.g. Class rep for BSc Computer Science year 2"></textarea></div>
          <button class="btn terracotta" id="rqSend" type="submit">Send request</button>
        </form></section>
    </div>`}`;

  const q = s=>wrap.querySelector(s);
  q('#obSignOut').addEventListener('click', signOut);
  q('#asStudent')?.addEventListener('click', ()=>setTab('student'));
  q('#recheck')?.addEventListener('click', async e=>{
    e.target.disabled = true;
    await loadStaff(state.session);
    if(state.staff){ toast(`Approved. You are now a ${roleLabel(state.staff.role)}.`); await setTab(homeTabFor(state.staff.role)); }
    else { toast(state.myRequest?.status === 'rejected' ? 'That request was not approved' : 'Still waiting for an admin'); render(); }
  });
  q('#changeReq')?.addEventListener('click', ()=>{ state.myRequest = null; render(); });
  q('#roleForm')?.addEventListener('submit', async e=>{
    e.preventDefault();
    const role = wrap.querySelector('input[name=role]:checked')?.value;
    const campus = q('#rqCampus').value, name = q('#rqName').value.trim();
    if(!name){ toast('Please enter your name'); q('#rqName').focus(); return; }
    q('#rqSend').disabled = true;
    try{
      await requestRole({ role, campus, name, note: q('#rqNote').value.trim() });
      toast('Request sent. An admin will review it.');
      render();
    }catch(err){ toast(err.message); q('#rqSend').disabled = false; }
  });
  return wrap;
}

const campusLabel = id=>(state.campuses.find(c=>c.id === id)?.name) || id;
