import { SUPABASE_URL, SUPABASE_ANON_KEY, DEFAULT_CAMPUS } from './config.js';
import { render, renderStatus } from './render.js';
import { state } from './state.js';
import { toast } from './util.js';
import { dropQueued, flushOutbox, isNetworkError, queueStudent, saveOwnRecord } from './sync.js';
import { isBusy, patientFetch } from './lib/patient-fetch.js';
import { clearToken, getToken, setToken } from './student-token.js';

export const sb = (SUPABASE_URL.includes('YOUR-PROJECT')) ? null : supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global:{ fetch: patientFetch((...a)=>fetch(...a)) } });

/* Capability detection
   New code is pushed to the live site before the migrations are run, so every
   feature that needs a new table checks for it first. Without migration 001 the
   app behaves exactly as it did with one campus and one admin login. */
/** Every feature up to a database version. */
export function setCaps(version){
  state.caps.campuses = state.caps.notices = true;
  for(const k of Object.keys(state.caps)) if(/^v\d+$/.test(k)) state.caps[k] = version >= Number(k.slice(1));
}

/** Opens the app with one request (migration 013): what the database can do, the campuses, and the campus's
    timetable and news, each only when it differs from the copy on this device. `light` leaves the timetable
    out. Resolves to false when the database has no such function yet. */
export async function startApp({ light = false } = {}){
  if(!state.campusId) state.campusId = DEFAULT_CAMPUS;
  const campus = state.campusId, have = state.feed?.campusId === campus ? state.feed : null;
  const { data:j, error } = await sb.rpc('app_start', { p_campus:campus, p_core:have?.core ?? null, p_news:have?.news ?? null, p_light:light });
  if(error){ if(error.code === 'PGRST202') return false; throw error; }
  setCaps(j.schema);
  state.campuses = j.campuses || [];
  if(state.campusId !== campus) return true; // another campus was chosen while this was on its way
  if(light){
    if(!state.loaded && j.semester) state.meta = { ...state.meta, ...j.semester };
    return true;
  }
  const { core, news } = j, now = Date.now();
  if(core){
    state.faculties = core.faculties; state.programmes = core.programmes; state.modules = core.modules; state.exams = core.exams;
    state.documents = core.documents; state.gradingScale = core.scale || null; state.moduleGrading = core.grading;
    state.meta = core.settings || { semester:'Not set yet', updated_at:null, semester_version:1 };
  }
  if(news){ state.announcements = news.announcements; state.notices = news.notices; }
  state.announcements = state.announcements.filter(x=>!x.expires_at || new Date(x.expires_at).getTime() > now);
  state.notices = state.notices.filter(n=>n.notice_date >= todayIso(-1));
  state.feed = { campusId:campus, core:j.core_version, news:j.news_version };
  state.loaded = 'feed';
  state.checkedAt = new Date().toISOString();
  if(core || news || !state.loadedAt){ state.loadedAt = state.checkedAt; state.loads++; }
  return true;
}

export async function detectCapabilities(){
  for(const k of Object.keys(state.caps)) state.caps[k] = false; // forget what was only assumed
  const c = await sb.from('campuses').select('*').order('sort');
  if(c.error && isNetworkError(c.error)) throw c.error;
  state.caps.campuses = !c.error;
  state.campuses = c.error ? [] : (c.data || []);
  if(state.caps.campuses){
    const a = await sb.from('announcements').select('id').limit(1);
    state.caps.notices = !a.error;
  }
  if(state.caps.notices){
    const v = await sb.rpc('app_schema_version');
    if(v.error && isNetworkError(v.error)) throw v.error;
    state.caps.v3 = !v.error && v.data >= 3; // class reps, late notices, push (migration 003)
    state.caps.v4 = !v.error && v.data >= 4; // notices for one course, timetable PDF, student passwords (migration 004)
    state.caps.v5 = !v.error && v.data >= 5; // levels, groups, study plan, official PDFs (migration 005)
    state.caps.v6 = !v.error && v.data >= 6; // one login, role requests (migration 006)
    state.caps.v7 = !v.error && v.data >= 7; // grades, focus, Moodle, rotating weeks (migration 007)
    state.caps.v8 = !v.error && v.data >= 8; // official marking schemes and GPA scale (migration 008)
    state.caps.v9 = !v.error && v.data >= 9; // one-time codes for setting a student password (migration 009)
    state.caps.v10 = !v.error && v.data >= 10; // the school register, off until switched on (migration 010)
    state.caps.v11 = !v.error && v.data >= 11; // making a timetable from an earlier one (migration 011)
    state.caps.v12 = !v.error && v.data >= 12; // safer sign-in, students change their own password (migration 012)
    state.caps.v13 = !v.error && v.data >= 13; // opening the app with one request (migration 013)
  }
  return state.caps;
}

export function campusName(id){
  const c = state.campuses.find(x=>x.id===id);
  return c ? c.name : (id || '');
}

/** Adds the current campus to a row being inserted (no-op before migration 001). */
export function withCampus(row){
  return state.caps.campuses ? { ...row, campus_id: state.campusId } : row;
}
/** Restricts a query to the current campus (no-op before migration 001). */
export function scoped(q){
  return state.caps.campuses ? q.eq('campus_id', state.campusId) : q;
}

/* Data loading */
export async function fetchAllRows(table, orderCol, ascending, filter){
  let all = [], from = 0;
  const pageSize = 1000;
  while(true){
    let q = sb.from(table).select('*').range(from, from+pageSize-1);
    if(filter) q = filter(q);
    if(orderCol) q = q.order(orderCol, { ascending: ascending!==false });
    q = q.order('id'); // many rows share a code: without a tie-break, a row could fall between two pages
    const { data, error } = await q;
    if(error){ console.error('fetchAllRows', table, error); throw error; }
    all = all.concat(data);
    if(!data || data.length < pageSize) break;
    from += pageSize;
  }
  return all;
}
export function countDuplicates(list, keyFn){
  const seen = new Set();
  let dupes = 0;
  for(const item of list){
    const k = keyFn(item);
    if(seen.has(k)) dupes++; else seen.add(k);
  }
  return dupes;
}
export async function removeDuplicates(statusEl){
  const modKeyFn = m=>[m.code,m.day,m.start_time,m.end_time,m.venue,m.programme_id].join('|');
  const examKeyFn = e=>[e.code,e.exam_date,e.start_time,e.end_time,e.venue,e.programme_id].join('|');
  let totalRemoved = 0;
  for(const [table, list, keyFn] of [['modules', state.modules, modKeyFn], ['exams', state.exams, examKeyFn]]){
    const seen = new Map(); // key -> id to keep
    const toDelete = [];
    for(const item of list){
      const k = keyFn(item);
      if(seen.has(k)) toDelete.push(item.id); else seen.set(k, item.id);
    }
    for(let i=0;i<toDelete.length;i+=200){
      const batch = toDelete.slice(i, i+200);
      if(statusEl) statusEl.textContent = `Removing duplicates from ${table}… ${Math.min(i+200,toDelete.length)} of ${toDelete.length}`;
      const { error } = await sb.from(table).delete().in('id', batch);
      if(error) console.error(error); else totalRemoved += batch.length;
    }
  }
  await loadAll();
  return totalRemoved;
}

function todayIso(offsetDays=0){
  const d = new Date(); d.setDate(d.getDate()+offsetDays);
  return d.toISOString().slice(0,10);
}

let loading = null; // the load under way, so a sign-in in the meantime can wait for it
/** Loads the campus's timetable. Staff read the tables, which also hold what only they may see (groups waiting for approval). */
export function loadAll(){
  const run = (async ()=>{ if(!(state.caps.v13 && !state.staff && await startApp())) await loadTables(); })();
  loading = run;
  return run.finally(()=>{ if(loading === run) loading = null; });
}
async function loadTables(){
  if(!state.campusId) state.campusId = DEFAULT_CAMPUS;
  const byCampus = state.caps.campuses ? (q=>q.eq('campus_id', state.campusId)) : null;
  const settingsQuery = state.caps.campuses
    ? sb.from('campus_settings').select('*').eq('campus_id', state.campusId).maybeSingle()
    : sb.from('settings').select('*').eq('id',1).single();
  const [f,p,m,e,s] = await Promise.all([
    scoped(sb.from('faculties').select('*')).order('name'),
    scoped(sb.from('programmes').select('*')).order('name'),
    fetchAllRows('modules','code', true, byCampus),
    fetchAllRows('exams','exam_date', true, byCampus),
    settingsQuery
  ]);
  if(f.error || p.error) throw (f.error || p.error);
  // Never guess the semester when its request fails: a wrong version looks like a new semester and clears modules.
  if(s.error && s.error.code !== 'PGRST116') throw s.error; // PGRST116: there is no settings row yet
  state.faculties = f.data || [];
  state.programmes = p.data || [];
  state.modules = m || [];
  state.exams = e || [];
  state.meta = s.data || { semester:'Not set yet', updated_at:null, semester_version:1 };
  if(state.caps.notices){
    const [a, n] = await Promise.all([
      sb.from('announcements').select('*').or(`campus_id.is.null,campus_id.eq.${state.campusId}`).order('created_at', { ascending:false }).limit(100),
      sb.from('class_notices').select('*').eq('campus_id', state.campusId).gte('notice_date', todayIso(-1)).order('notice_date').limit(500),
    ]);
    const now = Date.now();
    state.announcements = (a.data || []).filter(x=>!x.expires_at || new Date(x.expires_at).getTime() > now);
    state.notices = n.data || [];
  }
  if(state.caps.v5){
    const d = await sb.from('official_documents').select('*').eq('campus_id', state.campusId).order('created_at', { ascending:false });
    if(d.error && isNetworkError(d.error)) throw d.error;
    state.documents = d.data || [];
  } else state.documents = [];
  await loadGrading();
  state.loadedAt = state.checkedAt = new Date().toISOString();
  state.loaded = 'tables'; state.feed = null; state.loads++;
}

/** The campus GPA scale and the modules' official marking schemes (migration 008). */
export async function loadGrading(){
  if(!state.caps.v8){ state.gradingScale = null; state.moduleGrading = []; return; }
  const [g, m] = await Promise.all([
    sb.from('grading_scales').select('*').eq('campus_id', state.campusId).maybeSingle(),
    sb.from('module_grading').select('*').eq('campus_id', state.campusId),
  ]);
  if((g.error && isNetworkError(g.error)) || (m.error && isNetworkError(m.error))) throw (g.error || m.error);
  state.gradingScale = g.data || null;
  state.moduleGrading = m.data || [];
}

/** Switches the loaded campus (reloads data only if it changed, is not here yet, or staff need more of it). */
export async function ensureCampus(id){
  if(!state.caps.campuses || !id) return false;
  if(loading) await loading.catch(()=>{});
  if(id===state.campusId && state.loaded && !(state.staff && state.loaded === 'feed')) return false;
  const previous = state.campusId;
  state.campusId = id;
  state.pickLevel = ''; state.pickFaculty = ''; state.pickProgramme = ''; state.pickYear = ''; state.pickSubject = '';
  try{ await loadAll(); }
  catch(err){ state.campusId = previous; throw err; } // so trying again loads it, rather than using the other campus's data
  return true;
}

let refreshTimer = null;
const REFRESH_SPREAD_MS = 8000;
// Bulk imports fire one realtime event per row; coalesce them into a single reload.
// Students wait a random few seconds as well: otherwise every open phone would ask at the same moment.
export function scheduleRefresh(delay = state.staff ? 600 : 600 + Math.random() * REFRESH_SPREAD_MS){
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(()=>refreshAndRender(), delay);
}
let subscribed = false;
export function subscribeRealtime(){
  if(subscribed) return;
  subscribed = true;
  const ch = sb.channel('db-changes');
  const tables = ['faculties','programmes','modules','exams','settings'];
  if(state.caps.campuses) tables.push('campus_settings');
  if(state.caps.notices) tables.push('announcements','class_notices');
  if(state.caps.v5) tables.push('official_documents');
  if(state.caps.v8) tables.push('grading_scales', 'module_grading');
  for(const table of tables){
    ch.on('postgres_changes', {event:'*', schema:'public', table}, ()=>scheduleRefresh());
  }
  ch.subscribe(status=>{ state.live = status === 'SUBSCRIBED'; }); // the free plan allows 200 at once; the rest check now and then (js/main.js)
}
export async function refreshAndRender(){
  const prevVersion = state.meta.semester_version, prevLoads = state.loads;
  try{ await flushOutbox(sb); await loadAll(); state.offline = false; }catch(err){ console.error(err); return; }
  if(state.currentStudent && state.meta.semester_version !== prevVersion){
    const wasReset = checkSemesterReset(state.currentStudent);
    if(wasReset){ await saveStudent(state.currentStudent); state.resetNotice = true; }
  }
  if(state.loads === prevLoads){ renderStatus(); return; } // nothing new: leave the page alone
  render();
  document.dispatchEvent(new CustomEvent('timetable:changed'));
}

export function checkSemesterReset(student){
  const cur = state.meta.semester_version;
  if(cur == null) return false; // not loaded yet: unknown is not a new semester
  if(student.semester_version !== cur){
    student.history = student.history || [];
    if(student.module_ids && student.module_ids.length){
      student.history.push({semester_version:student.semester_version, module_ids:student.module_ids, archived_at:new Date().toISOString()});
    }
    student.module_ids = [];
    student.semester_version = cur;
    student.updated_at = new Date().toISOString();
    return true;
  }
  return false;
}
/** Saves a student record. With no connection the change is kept on the device
    and sent later (js/sync.js), so this still succeeds offline. */
// Saves run one after another, so a quick second change can't be overtaken by a slower first one.
let saveChain = Promise.resolve();
export function saveStudent(student){
  const run = saveChain.then(()=>saveStudentNow(student));
  saveChain = run.catch(()=>{});
  return run;
}
/** Takes in what the server sent back, unless the student changed something else while it was on its way.
    The record is updated in place, so the page that is showing it keeps working on the same object. */
function keepSaved(data, row){
  const cur = state.currentStudent;
  if(cur && cur.id === data.id){
    if((cur.updated_at || '') <= (row.updated_at || '') && cur !== data) Object.assign(cur, data);
    return cur;
  }
  state.currentStudent = data;
  return data;
}
async function saveStudentNow(student){
  const row = { ...student };
  if(state.caps.campuses) row.campus_id = row.campus_id || state.campusId;
  else delete row.campus_id;
  if(!state.caps.v7) delete row.extras; // the column arrives with migration 007; until then it stays on the device
  if(!state.caps.v5){ delete row.study_plan; delete row.tasks; } // the columns arrive with migration 005; until then they stay on the device
  if(!state.offline){
    const { data, error, signedOut } = await saveOwnRecord(sb, row);
    if(signedOut){ studentSignedOut(); return null; }
    if(!error) await dropQueued(row); // an older change still waiting must not be sent over this one
    if(!error){ state.lastSyncedAt = new Date().toISOString(); document.dispatchEvent(new CustomEvent('student:saved', { detail:data })); return keepSaved(data, row); }
    if(!isNetworkError(error)){ console.error(error); toast('Could not save: '+error.message); return null; }
    if(isBusy(error)) toast('The timetable is very busy. Your change is saved on this device and will be sent later.');
    else goneOffline();
  }
  await queueStudent(row);
  renderStatus(); // "1 change waiting to sync": the page itself was redrawn before the save
  return keepSaved(row, row);
}

/** Marks the app offline after a request could not reach the server. */
export function goneOffline(){
  if(state.offline) return;
  state.offline = true;
  toast("You're offline. Your changes are saved on this device and will sync when you're back online.");
}
/** Thrown by fetchStudent when this device is not (or no longer) signed in as the student. */
export class SignedOutError extends Error {
  constructor(hadToken){ super('Signed out'); this.name = 'SignedOutError'; this.hadToken = hadToken; }
}

export async function fetchStudent(id){
  if(state.caps.v4){
    const token = getToken(id);
    if(!token) throw new SignedOutError(false);
    const { data, error } = await sb.rpc('student_get', { p_token: token });
    if(error) throw error;
    if(data?.error){ clearToken(); throw new SignedOutError(true); }
    state.lastSyncedAt = new Date().toISOString();
    return data.student;
  }
  const { data, error } = await sb.from('students').select('*').eq('id', id).maybeSingle();
  if(error) throw error;
  return data;
}

/* Student passwords (migration 004) */
export const GATE_NOTICE = {
  passwords: 'Timetables now have passwords. Enter your student number to choose yours.',
  signedOut: 'You were signed out, perhaps because your password was reset. Sign in again.',
};

/** 'new', 'no_password' or 'password'. */
export async function studentAccountStatus(id){
  const { data, error } = await sb.rpc('student_account_status', { p_id: id });
  if(error) throw error;
  return data;
}

/** What the sign-in page needs for a number: { status, proof }. status can also be 'not_registered';
    proof names the private detail a new student is asked for, when the school register is switched on. */
export async function studentGate(id){
  if(!state.caps.v10) return { status: await studentAccountStatus(id), proof: null };
  const { data, error } = await sb.rpc('student_gate', { p_id: id });
  if(error) throw error;
  return data;
}

/** Signs in, or sets the first password. Resolves to { student } or { error, ... }; keeps the token on success. */
export async function studentSignIn(id, password, { name = null, campus = null, code = null, proof = null } = {}){
  const { data, error } = await sb.rpc('student_sign_in', { p_id: id, p_password: password, p_name: name, p_campus: campus, ...(state.caps.v9 ? { p_code: code } : {}), ...(state.caps.v10 ? { p_proof: proof } : {}) });
  if(error) throw error;
  if(data.token) setToken(id, data.token);
  return data;
}

/** Ends this device's sign-in. Offline, the token is only forgotten here. */
export async function studentSignOut(id){
  const token = getToken(id);
  clearToken();
  if(token && !state.offline) await sb.rpc('student_sign_out', { p_token: token }).catch(()=>{});
}

/** Changes the signed-in student's password and signs out their other devices. Resolves to {} or { error, ... }. */
export async function changeStudentPassword(id, oldPassword, newPassword){
  const { data, error } = await sb.rpc('change_student_password', { p_token: getToken(id), p_old: oldPassword, p_new: newPassword });
  if(error) throw error;
  return data;
}

/** Ends this student's sign-in on every device. */
export async function studentSignOutAll(id){
  const { error } = await sb.rpc('student_sign_out_all', { p_token: getToken(id) });
  if(error) throw error;
}

/** Clears a student's password. Resolves to the one-time code to give them ('' before migration 009). */
export async function resetStudentPassword(id){
  const { data, error } = await sb.rpc(state.caps.v9 ? 'issue_student_code' : 'reset_student_password', { p_id: id });
  if(error) throw error;
  return state.caps.v9 ? data : '';
}

/** The server no longer accepts this device's token: back to the sign-in screen. */
export function studentSignedOut(notice = GATE_NOTICE.signedOut){
  clearToken();
  state.currentStudent = null; state.currentStudentId = null;
  state.gateNotice = notice;
  try{ localStorage.removeItem('uneswa_last_student'); }catch{}
  document.dispatchEvent(new CustomEvent('timetable:changed')); // clears this student's reminders
  render();
}

/* Semester settings */
export async function updateSemester(fields){
  const row = { ...fields, updated_at: new Date().toISOString() };
  const q = state.caps.campuses
    ? sb.from('campus_settings').update(row).eq('campus_id', state.campusId)
    : sb.from('settings').update(row).eq('id', 1);
  const { error } = await q;
  if(error) throw error;
}

/* Staff */
/** Loads the signed-in account's staff row; before migration 001 any login is admin. */
export async function loadStaff(session){
  state.session = session || null;
  state.staff = null;
  if(!session) return null;
  if(!state.caps.campuses){
    state.staff = { user_id: session.user.id, role:'super_admin', campus_id:null, email: session.user.email, legacy:true };
    return state.staff;
  }
  const { data, error } = await sb.from('staff').select('*').eq('user_id', session.user.id).maybeSingle();
  if(error) console.error(error);
  state.staff = data || null;
  state.myRequest = null;
  if(!state.staff && state.caps.v6){
    const r = await sb.from('role_requests').select('*').eq('user_id', session.user.id).order('created_at', { ascending:false }).limit(1);
    state.myRequest = r.data?.[0] || null;
  }
  return state.staff;
}

/** Asks for a staff role; an admin approves it. Resolves to the saved request. */
export async function requestRole({ role, campus, name, studentId, note }){
  const { data, error } = await sb.rpc('request_role', { p_role: role, p_campus: campus, p_name: name || null, p_student_id: studentId || null, p_note: note || null });
  if(error) throw error;
  state.myRequest = data;
  return data;
}

/** Role requests an admin can decide (their campus's, or every campus for a super admin), newest first. */
export async function loadRoleRequests(){
  const { data, error } = await sb.from('role_requests').select('*').eq('status', 'pending').order('created_at', { ascending:false });
  if(error) throw error;
  return data || [];
}
export async function decideRoleRequest(id, approve){
  const { error } = await sb.rpc('decide_role_request', { p_id: id, p_approve: approve });
  if(error) throw error;
}
export function isAdmin(){ return !!state.staff && (state.staff.role==='super_admin' || state.staff.role==='campus_admin'); }
export function isSuperAdmin(){ return !!state.staff && state.staff.role==='super_admin'; }
export function isLecturer(){ return !!state.staff && state.staff.role==='lecturer'; }
export function isClassRep(){ return !!state.staff && state.staff.role==='class_rep'; }
