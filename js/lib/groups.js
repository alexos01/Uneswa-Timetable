// Proposing a student-group or staff timetable. Pure helpers, unit tested.
// The rules mirror migration 005: a proposal starts pending, has no faculty, and every
// session names its lecturer.
import { WEEKDAYS } from './modules.js';

/** Error message for a proposed group/staff timetable header, or ''. */
export function validateProposal({ name, kind }){
  if(!(name || '').trim()) return 'Give the timetable a name';
  if(name.trim().length > 140) return 'Keep the name under 140 characters';
  if(!['group', 'staff'].includes(kind)) return 'Choose student group or staff timetable';
  return '';
}

/** Error message for one session of a group/staff timetable, or ''. */
export function validateGroupSession(s){
  if(!(s.code || '').trim()) return 'Give the session a code or title';
  if(!WEEKDAYS.includes(s.day)) return 'Pick a day';
  if(!s.start_time) return 'A session needs a start time';
  if(s.end_time && s.end_time <= s.start_time) return 'The end time must be after the start time';
  if(!(s.lecturer || '').trim()) return 'Name the lecturer for every session';
  return '';
}

/** The row to insert for a proposal. */
export function proposalRow({ name, kind, note }, { campusId, userId }){
  return { name: name.trim(), kind, status: 'pending', faculty_id: null, campus_id: campusId, created_by: userId, note: (note || '').trim() || null };
}

/** Programmes still waiting for an admin, newest first. */
export const pendingProposals = programmes=>(programmes || []).filter(p=>p.status === 'pending');
