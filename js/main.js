import { DEFAULT_CAMPUS } from './config.js';
import { GATE_NOTICE, SignedOutError, setCaps, startApp, refreshAndRender, checkSemesterReset, detectCapabilities, fetchStudent, loadAll, loadStaff, saveStudent, sb, scheduleRefresh, subscribeRealtime } from './db.js';
import { clearToken } from './student-token.js';
import { render, renderStatus, setTab } from './render.js';
import { state } from './state.js';
import { startReminders } from './reminders.js';
import { restoreSnapshot, saveSnapshot } from './cache.js';
import { flushOutbox, pendingStudents } from './sync.js';
import { hideSplash, initShell, initWebApp } from './platform.js';
import { toast } from './util.js';
import { keepPdfOnDevice } from './timetable-pdf.js';
import { parseLaunch } from './lib/launch.js';
import { goToPage, initPageRouting } from './views/subnav.js';
import { showConsent } from './views/consent.js';
import { loadRequestCount } from './views/admin-requests.js';
import { homeTabFor } from './lib/workspaces.js';
import { openCalendarFile } from './views/moodle.js';
import { parseAuthReturn } from './lib/site.js';
import { applyPrefs } from './views/prefs.js';
import { afterSignIn, loadStaffViews } from './views/staff.js';
import { loadCourses } from './lib/courses.js';
import { esc } from './util.js';
import './views/staff-settings.js';

function readLocal(key){ try{ return localStorage.getItem(key); }catch{ return null; } }

/** Loads everything from Supabase, sending any changes made offline first. Throws when the server can't be reached.
    With `behind` set, the page is already showing the saved copy and the student may have
    acted meanwhile: their record is only replaced if they are still on it and haven't changed it since. */
async function connect(studentId, { behind = false } = {}){
  const { data: sess } = await sb.auth.getSession();
  const session = sess?.session || null;
  const ownRecord = async ()=>{
    await flushOutbox(sb);
    if(!studentId) return {};
    try{ return { student:await fetchStudent(studentId) }; }
    catch(err){ if(!(err instanceof SignedOutError)) throw err; return { signedOut:err }; }
  };
  // With a saved copy the app already knows what the database can do, so both requests go out together.
  const early = state.caps.v4 && !state.opening ? ownRecord() : null;
  early?.catch(()=>{});
  const quick = await startApp({ light:!!session || !studentId });
  if(!quick) await detectCapabilities();
  if(state.caps.campuses && !state.campuses.some(c=>c.id===state.campusId)) state.campusId = DEFAULT_CAMPUS;
  let { student = null, signedOut = null } = await (early || ownRecord());
  // Since migration 004 a student needs a password: a device without a valid token goes to sign-in.
  if(signedOut && (!behind || state.currentStudentId === studentId)){
    clearToken();
    state.currentStudent = null; state.currentStudentId = null;
    state.gateNotice = signedOut.hadToken ? GATE_NOTICE.signedOut : GATE_NOTICE.passwords;
    try{ localStorage.removeItem('uneswa_last_student'); }catch{}
  }
  const local = state.currentStudent;
  if(behind && state.currentStudentId !== studentId) student = null;
  else if(student && local && local.id === student.id && (local.updated_at||'') > (student.updated_at||'')) student = local; // changed again while this was loading
  if(student && state.caps.campuses && student.campus_id) state.campusId = student.campus_id;
  if(session){
    applyPrefs(session.user?.user_metadata?.prefs);
    await loadStaff(session); // first: staff load more than students do
    if(state.staff) loadStaffViews().catch(()=>{});
  }
  if(quick && !session && !studentId){
    // The sign-in page needs no timetable. Fetch it now, so it is here by the time they have signed in.
    if(!state.currentStudent) loadAll().then(()=>{ renderStatus(); saveSnapshot(); }).catch(err=>console.warn('Timetable not loaded yet', err));
  }
  else if(!(quick && !session && state.feed?.campusId === state.campusId)) await loadAll();
  if(student){
    applyPrefs(student.extras?.prefs); // the look chosen on another device
    state.currentStudentId = studentId; state.currentStudent = student;
    const wasReset = checkSemesterReset(student);
    if(wasReset){ await saveStudent(student); state.resetNotice = true; }
  }
  if(session){
    if(state.staff) await loadStaffViews().catch(()=>{});
    if(state.staff && ['campus_admin', 'super_admin'].includes(state.staff.role)) await loadRequestCount();
    // One login: someone who only has a staff role opens straight on their own workspace.
    if(state.caps.v6 && state.staff && !state.currentStudent && state.tab === 'student' && !firstLoadDone) state.tab = homeTabFor(state.staff.role);
  }
  firstLoadDone = true;
  state.offline = false;
  if(state.pendingSync) await flushOutbox(sb); // changes made while this was loading
  subscribeRealtime();
}

/** What the page shows, to tell whether a sync changed anything. */
function shownData(){
  const { caps, campusId, campuses, meta, faculties, programmes, modules, exams, notices, announcements, currentStudent, staff, resetNotice } = state;
  return JSON.stringify({ caps, campusId, campuses, meta, faculties, programmes, modules, exams, notices, announcements, currentStudent, staff, resetNotice });
}

// Last time the student touched, typed or scrolled.
let lastInput = 0;
for(const t of ['pointerdown','keydown','input','focusin','scroll','wheel','touchstart']){
  window.addEventListener(t, ()=>{ lastInput = Date.now(); }, { capture:true, passive:true });
}
let firstLoadDone = false;
const PDF_WAIT_MS = 8000;
const NEWEST = 12; // the database version whose sign-in page is drawn before the server has answered
const IDLE_MS = 1500;
const TYPING = /^(textarea|select)$|^input:(text|search|number|email|password|tel|url|date|time)$/;
function typingInMain(){
  const el = document.activeElement;
  if(!el || !el.closest('#main')) return false;
  return TYPING.test(el.tagName.toLowerCase() + (el.tagName === 'INPUT' ? ':' + (el.type || 'text') : ''));
}

/** Redraws after a background sync without pulling the page from under the student:
    waits until they have stopped tapping, typing and scrolling and are not in a text
    field, then keeps the scroll position. A tap in progress is never lost to a redraw. */
function redrawWhenIdle(){
  if(Date.now() - lastInput < IDLE_MS || typingInMain()){ setTimeout(redrawWhenIdle, 500); return; }
  const y = window.scrollY;
  render();
  window.scrollTo(0, y);
}

document.addEventListener('app:redraw-idle', ()=>redrawWhenIdle());

const savedOn = at=>new Date(at).toLocaleString('en-GB', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' });

/** Came back from an emailed link (confirm address, reset password): say what happened, clean the address,
    and take a freshly signed-in person with no role yet straight on to "what are you?". */
function handleReturn(){
  const l = window.__landing; window.__landing = null;
  if(!l) return;
  const r = parseAuthReturn(l.hash, l.search);
  if(!r.kind) return;
  try{ history.replaceState(null, '', location.pathname); }catch{}
  toast(r.message);
  if(r.kind === 'verified' && state.session && state.caps.v6 && !state.staff && !state.currentStudent) state.tab = 'onboarding';
  render();
}

/* Init */
(async function init(){
  await initShell({
    // Android back button: return to My Timetable before leaving the app.
    onBack: ()=>{
      if(state.tab !== 'student'){ setTab('student'); return true; }
      if(state.currentStudent && state.page && state.page !== 'home'){ goToPage('home'); return true; }
      return false;
    },
    onResume: ()=>state.offline ? reconnect() : scheduleRefresh(0),
  });
  initWebApp();
  initPageRouting();
  showConsent();
  document.addEventListener('consent:changed', ()=>render());
  if(!sb){ render(); hideSplash(); return; }
  const savedNotif = readLocal('uneswa_notif');
  if(savedNotif){ try{ state.notif = JSON.parse(savedNotif); }catch{} }
  state.campusId = readLocal('uneswa_campus') || DEFAULT_CAMPUS;
  { const launch = parseLaunch(location.search); // an installed app's shortcuts open a given tab or view
    if(launch.view) state.viewMode = launch.view;
    if(launch.tab) state.tab = launch.tab;
    if(launch.page) state.page = launch.page;
    if(launch.page === 'tasks') state.taskDraft = launch.draft; }
  const lastId = readLocal('uneswa_last_student');
  const show = ()=>{
    render();
    hideSplash();
    startReminders();
    document.dispatchEvent(new CustomEvent('timetable:changed'));
  };

  // Open straight away on the copy saved on this device, and sync behind it.
  const [savedAt] = await Promise.all([restoreSnapshot(lastId).catch(err=>{ console.error(err); return null; }), lastId && loadCourses().catch(()=>{})]);
  if(savedAt){
    state.offline = false; state.syncing = true;
    state.pendingSync = (await pendingStudents()).length;
    show();
    const before = shownData();
    try{
      await connect(lastId, { behind:true });
      state.syncing = false;
      handleReturn();
      if(shownData() !== before) redrawWhenIdle(); else renderStatus();
      document.dispatchEvent(new CustomEvent('timetable:changed'));
    }catch(err){
      console.error(err);
      state.syncing = false; state.offline = true;
      renderStatus();
      toast(`You're offline. Showing your timetable saved ${savedOn(savedAt)}.`);
    }
    return;
  }

  // Nothing saved on this device yet. Someone new gets the sign-in page straight away, before the server answers.
  const isNew = !lastId && !hasSession() && !window.__landing?.hash;
  if(isNew){ setCaps(NEWEST); state.opening = true; render(); hideSplash(); }
  const { v13, ...drawnFor } = state.caps;
  try{
    await connect(lastId);
    state.opening = false;
    handleReturn();
  }catch(err){
    state.opening = false;
    console.error(err);
    state.offline = true;
    state.pendingSync = (await pendingStudents()).length;
    toast('Could not reach the timetable server. Check your connection and reload.');
  }
  const { v13:_, ...real } = state.caps;
  if(isNew && !state.session && JSON.stringify(real) === JSON.stringify(drawnFor)){ // drawn right the first time: leave it, they may be typing
    const campus = document.getElementById('gateCampus');
    if(campus && !campus.options.length) campus.innerHTML = state.campuses.map(c=>`<option value="${esc(c.id)}" ${c.id === state.campusId ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
    renderStatus();
    startReminders();
    document.dispatchEvent(new CustomEvent('timetable:changed'));
    return;
  }
  show();
})();

const SESSION_KEY = /^sb-.+-auth-token/;
/** A staff sign-in is kept on this device (read without waiting for the Supabase library to refresh it). */
function hasSession(){ try{ return Object.keys(localStorage).some(k=>SESSION_KEY.test(k)); }catch{ return false; } }

/** Back online: send queued changes, reload everything, and say so. */
let reconnecting = false;
async function reconnect(){
  if(reconnecting || !sb) return;
  reconnecting = true;
  try{
    const queued = state.pendingSync;
    await connect(state.currentStudentId || readLocal('uneswa_last_student'));
    toast(queued ? "You're back online. Your changes are synced." : "You're back online.");
    render();
    document.dispatchEvent(new CustomEvent('timetable:changed'));
  }catch(err){ console.warn('Still offline', err); }
  finally{ reconnecting = false; }
}

window.addEventListener('online', reconnect);
window.addEventListener('offline', ()=>{ state.offline = true; renderStatus(); });

document.addEventListener('timetable:changed', ()=>{
  try{ localStorage.setItem('uneswa_campus', state.campusId); }catch{}
  renderStatus();
  saveSnapshot(); // the campus copy is only rewritten after a fresh load
  if(!state.offline && !state.syncing && state.currentStudent) savePdfLater();
});

// The university's PDF can be several megabytes: wait until the app has settled, and skip it on a slow or metered connection.
let pdfTimer = null;
function savePdfLater(){
  const net = navigator.connection;
  if(net?.saveData || /2g|3g/.test(net?.effectiveType || '')) return;
  clearTimeout(pdfTimer); pdfTimer = setTimeout(keepPdfOnDevice, PDF_WAIT_MS);
}

// Installed app: double-clicking a saved calendar (.ics) file opens the app and imports it (manifest file_handlers).
if('launchQueue' in window) window.launchQueue.setConsumer(async params=>{
  for(const h of params.files || []){ try{ await openCalendarFile(await h.getFile()); }catch{ toast('Could not read that file'); } }
});

/* Several devices: when the app comes back into view, or every minute while it is open, fetch the student's own
   record and use it if another device saved something newer (tasks, grades, appearance and so on). */
let lastPull = 0;
async function pullOwnRecord({ now = false } = {}){
  if(!sb || state.offline || state.syncing || !state.currentStudentId || (!now && (document.hidden || Date.now() - lastPull < 20000))) return;
  try{
    if((await pendingStudents()).length) return; // our own unsent changes come first
    lastPull = Date.now();
    const s = await fetchStudent(state.currentStudentId), cur = state.currentStudent;
    if(s && cur && s.id === cur.id && (s.updated_at || '') > (cur.updated_at || '')){
      Object.assign(cur, s); // in place: the page on screen keeps working on the same record
      applyPrefs(s.extras?.prefs);
      redrawWhenIdle();
    }
  }catch{}
}
document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) pullOwnRecord(); });
window.addEventListener('focus', pullOwnRecord);
document.addEventListener('app:sync-now', async ()=>{ await pullOwnRecord({ now:true }); toast('Up to date'); redrawWhenIdle(); });
/* While the live connection is up, changes arrive through it and this is only a safety net. Without one (the free
   plan has room for 200) the app asks every few minutes. Each device keeps its own time, so 1,000 open phones
   are a steady trickle and not a wave. */
const MINUTE = 60000, spread = 0.75 + Math.random() / 2;
let lastCheck = Date.now();
setInterval(()=>{
  if(!sb || document.hidden || state.offline || state.syncing) return;
  if(Date.now() - lastPull > (meLive ? 15 : 3) * MINUTE * spread) pullOwnRecord();
  if(!state.live && !state.staff && state.caps.v13 && state.loaded === 'feed' && Date.now() - lastCheck > 4 * MINUTE * spread){ lastCheck = Date.now(); refreshAndRender(); }
}, 30000);

/* Live between devices: after each save this device sends a bare "changed" signal on a channel named
   from a hash of the student number. The signal carries no data; the other devices fetch the record
   through the usual signed-in path, so nothing private travels on the channel. */
const DEVICE = Math.random().toString(36).slice(2);
let meChannel = null, meFor = null, meLive = false;
async function channelName(id){
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('uneswa-student:' + id)));
  return 'me-' + [...bytes.slice(0, 12)].map(b=>b.toString(16).padStart(2, '0')).join('');
}
async function joinMeChannel(){
  const id = state.currentStudentId;
  if(!sb || !id || meFor === id || !crypto?.subtle) return;
  if(meChannel){ try{ sb.removeChannel(meChannel); }catch{} meChannel = null; }
  meFor = id;
  meChannel = sb.channel(await channelName(id), { config:{ broadcast:{ self:false } } })
    .on('broadcast', { event:'changed' }, ({ payload })=>{ if(payload?.device !== DEVICE) pullOwnRecord({ now:true }); })
    .subscribe(status=>{ meLive = status === 'SUBSCRIBED'; });
}
document.addEventListener('student:saved', ()=>{
  joinMeChannel().then(()=>meChannel?.send({ type:'broadcast', event:'changed', payload:{ device:DEVICE } })).catch(()=>{});
});
setInterval(joinMeChannel, 5000);

/* Confirmed your email in another tab or on another device: carry on here without asking again. */
if(sb) sb.auth.onAuthStateChange((event, session)=>{
  if(event === 'SIGNED_IN' && session && !state.session && document.getElementById('verifyCard')) afterSignIn(session);
});
