import { sb, campusName, ensureCampus, isAdmin, isLecturer, isClassRep } from './db.js';
import { state } from './state.js';
import { esc } from './util.js';
import { renderRoleTab, renderStaff } from './views/staff.js';
import { renderStudent } from './views/student.js';
import { renderAnnouncements, studentAnnouncements, renderNotifications, updateBell } from './views/announcements.js';
import { renderOnboarding } from './views/onboarding.js';
import { workspacesFor } from './lib/workspaces.js';
import { renderFooter } from './views/footer.js';

/* Config gate */
export function renderNoConfig(){
  const wrap = document.createElement('div');
  wrap.className='card';
  wrap.style.maxWidth='560px'; wrap.style.margin='60px auto';
  wrap.innerHTML = `<h2><span class="htitle">Almost there</span></h2>
    <p>This page needs to be pointed at your Supabase project before it will work. Open <code>js/config.js</code> in a text editor and fill in:</p>
    <pre style="background:var(--paper);padding:12px;border-radius:9px;font-size:12px;">const SUPABASE_URL = "https://YOUR-PROJECT.supabase.co";
const SUPABASE_ANON_KEY = "YOUR-ANON-PUBLIC-KEY";</pre>
    <p class="muted">Both are on your Supabase dashboard under Project Settings → API. Save the file and reload this page.</p>`;
  return wrap;
}

/* Tabs */
/** One login for everyone once migration 006 is in; older databases keep the separate Student and Staff tabs. */
export const isUnified = ()=>!!state.caps.v6;
const signedIn = ()=>!!(state.currentStudent || state.session);

function tabList(){
  if(isUnified()){
    const needsRole = !!state.session && !state.staff;
    const tabs = workspacesFor({ student:state.currentStudent, staffRole:state.staff?.role, needsRole, pending:state.myRequest?.status === 'pending' }).map(w=>[w.tab, w.label]);
    if(!tabs.length) tabs.push(['student', 'Student']);
    if(signedIn() && state.caps.notices) tabs.push(['announcements', 'Notifications']);
    return tabs;
  }
  const tabs = [['student','My Timetable']];
  if(state.caps.notices) tabs.push(['announcements', 'Announcements']);
  // Lecturers and class reps sign in under Staff; their tab appears once they have.
  if(state.caps.campuses && isLecturer()) tabs.push(['lecturer', 'Lecturer']);
  if(state.caps.v3 && isClassRep()) tabs.push(['rep', 'Class rep']);
  tabs.push(['staff', state.caps.campuses ? 'Staff' : 'Admin']);
  return tabs;
}

/** Switches the top-level tab, loading the campus that tab works on. */
export async function setTab(t){
  state.tab = t;
  try{
    if(t==='student' && state.currentStudent?.campus_id) await ensureCampus(state.currentStudent.campus_id);
    if(['staff','lecturer','rep'].includes(t) && state.staff?.campus_id && (isLecturer() || isClassRep() || (isAdmin() && state.staff.role!=='super_admin'))) await ensureCampus(state.staff.campus_id);
  }catch(err){ console.error(err); }
  render();
}

function renderTabs(){
  const el = document.getElementById('tabs');
  const bell = document.getElementById('bellBtn');
  if(isUnified()){
    // Workspaces are a switcher that only appears when there is more than one; notifications live in the bell.
    const spaces = tabList().filter(([id])=>id !== 'announcements');
    el.hidden = spaces.length < 2;
    el.innerHTML = spaces.map(([id,label])=>`<button data-tab="${id}" id="tab-${id}" class="${state.tab===id?'active':''}" ${state.tab===id ? 'aria-current="page"' : ''}>${esc(label)}</button>`).join('');
    el.querySelectorAll('button').forEach(b=>{ b.onclick = ()=>setTab(b.getAttribute('data-tab')); });
    bell.hidden = !(signedIn() && state.caps.notices);
    bell.classList.toggle('active', state.tab === 'announcements');
    // The bell is a toggle: a second tap goes back to where you were.
    bell.onclick = ()=>{
      if(state.tab === 'announcements') return setTab(state.tabBeforeBell && state.tabBeforeBell !== 'announcements' ? state.tabBeforeBell : (state.currentStudent ? 'student' : (spaces[0]?.[0] || 'student')));
      state.tabBeforeBell = state.tab; return setTab('announcements');
    };
    updateBell();
    return;
  }
  bell.hidden = true; el.hidden = false;
  el.innerHTML = tabList().map(([id,label])=>{
    const count = id==='announcements' ? studentAnnouncements().length : 0;
    return `<button data-tab="${id}" id="tab-${id}" class="${state.tab===id?'active':''}">${esc(label)}${count?` <span class="tabcount">${count}</span>`:''}</button>`;
  }).join('');
  el.querySelectorAll('button').forEach(b=>{ b.onclick = ()=>setTab(b.getAttribute('data-tab')); });
}

function semesterLine(){
  if(state.opening) return 'Loading…'; // the sign-in page is up before the server has answered
  const parts = [];
  if(state.caps.campuses) parts.push(campusName(state.campusId) + ' campus');
  parts.push(state.meta.semester || 'Semester not set');
  if(state.meta.updated_at) parts.push('updated ' + new Date(state.meta.updated_at).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' }));
  if(state.offline) parts.push('offline');
  else if(state.syncing) parts.push('syncing…');
  if(state.pendingSync) parts.push(`${state.pendingSync} change${state.pendingSync>1?'s':''} waiting to sync`);
  return parts.join(' · ');
}

/** Refreshes the header line (campus, semester, offline) without redrawing the page. */
export function renderStatus(){
  document.getElementById('semesterLabel').textContent = semesterLine();
  updateBell();
  document.body.classList.toggle('is-offline', !!state.offline);
}

// Redrawing the same page keeps the scroll position; moving to another page starts at the top.
let lastTab = null;
export function render(){
  renderStatus();
  const main = document.getElementById('main');
  const sameTab = lastTab === state.tab, y = window.scrollY;
  const focusKey = focusedKey();
  main.style.minHeight = main.offsetHeight + 'px'; // no jump while the page is rebuilt
  main.innerHTML = '';
  if(!sb){ main.appendChild(renderNoConfig()); return; }
  if(!tabList().some(([id])=>id===state.tab)) state.tab = ['lecturer','rep'].includes(state.tab) ? 'staff' : 'student'; // e.g. after signing out
  renderTabs();
  if(state.tab==='announcements' && state.caps.notices) main.appendChild(isUnified() ? renderNotifications() : renderAnnouncements());
  else if(state.tab==='onboarding') main.appendChild(renderOnboarding());
  else if(state.tab==='lecturer') main.appendChild(renderRoleTab('lecturer'));
  else if(state.tab==='rep') main.appendChild(renderRoleTab('class_rep'));
  else if(state.tab==='staff') main.appendChild(renderStaff());
  else main.appendChild(renderStudent());
  renderFooter();
  main.style.minHeight = '';
  lastTab = state.tab;
  if(sameTab){ window.scrollTo(0, y); restoreFocus(focusKey); }
}

/** Something that finds the focused control again in the redrawn page: its id, or its data-* attributes. */
function focusedKey(){
  const el = document.activeElement;
  if(!el || el === document.body || !el.closest?.('#main')) return null;
  if(el.id) return '#' + CSS.escape(el.id);
  const attrs = [...el.attributes].filter(a=>a.name.startsWith('data-')).map(a=>`[${a.name}="${CSS.escape(a.value)}"]`).join('');
  return attrs ? el.tagName.toLowerCase() + attrs : null;
}
function restoreFocus(key){
  if(!key) return;
  try{ document.querySelector('#main ' + key)?.focus({ preventScroll:true }); }catch{}
}
