import { studentSignOut } from '../db.js';
import { state } from '../state.js';

/** Forgets the student on this device (and tells the server, so the saved sign-in stops working). */
export async function signOutStudent(){
  const s = state.currentStudent;
  if(!s) return;
  if(state.caps.v4) await studentSignOut(s.id);
  state.currentStudentId = null; state.currentStudent = null; state.page = '';
  try{ localStorage.removeItem('uneswa_last_student'); }catch{}
  history.replaceState(null, '', location.pathname + location.search);
  document.dispatchEvent(new CustomEvent('timetable:changed')); // clears this student's reminders
}
