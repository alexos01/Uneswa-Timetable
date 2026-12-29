import { publicModules } from './lib/levels.js';

/* App state */
export const state = {
  faculties:[], programmes:[], modules:[], exams:[],
  meta:{semester:"Not set yet", updated_at:null, semester_version:null},
  caps:{ campuses:false, notices:false, v3:false, v4:false, v5:false, v6:false, v7:false, v8:false, v9:false, v10:false, v11:false, v12:false, v13:false }, campuses:[], campusId:'',
  session:null, staff:null, announcements:[], notices:[], documents:[], gradingScale:null, moduleGrading:[], loadedAt:null, checkedAt:null, loaded:'', loads:0, feed:null, live:false, opening:false, lastSyncedAt:null, offline:false, syncing:false, pendingSync:0, gateNotice:null,
  currentStudentId:null, currentStudent:null, resetNotice:false,
  page:'', notifFilter:'all', myRequest:null, pendingRequests:0, addingRole:false, weekMonday:'', weekLayers:{}, focusBlock:null, viewMode:'', dayIso:'', monthIso:'', agendaDays:14,
  pickLevel:'', pickFaculty:'', pickProgramme:'', pickYear:'', pickSubject:'', searchQuery:'', searchAllCourses:false,
  notif:{enabled:false, minutesBefore:10},
  tab:'student', adminTab:'overview',
  aiImportFaculty:'', aiImportProgramme:'', ai:null,
  studentSearch:'', editingStudentId:null, students:[]
};

/** Modules a student may browse: those of approved programmes (never a group still waiting for approval). */
export function browsableModules(){ return publicModules(state.modules, state.programmes); }
export function progName(id){ const p = state.programmes.find(x=>x.id===id); return p? p.name : 'Unassigned'; }
export function facName(id){ const f = state.faculties.find(x=>x.id===id); return f? f.name : 'No faculty'; }
export function programmesInFaculty(facId){ return state.programmes.filter(p=>p.faculty_id===facId); }
export function moduleYear(code){
  const m = (code||'').match(/[A-Z]{2,5}(\d)\d{2}/);
  return m ? Number(m[1]) : null;
}
export function yearLabel(y){
  if(y==null) return 'Other';
  const suffix = y===1?'st':y===2?'nd':y===3?'rd':'th';
  return `${y}${suffix} year`;
}
