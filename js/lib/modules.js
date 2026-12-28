// Pure helpers for module sessions. No DOM or Supabase access, so they can be unit tested in Node.

export const WEEKDAYS = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];

export function sortSessions(sessions){
  return sessions.slice().sort((a,b)=>
    WEEKDAYS.indexOf(a.day)-WEEKDAYS.indexOf(b.day) || (a.start_time||'').localeCompare(b.start_time||''));
}

function toMinutes(hhmm){
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || '');
  return m ? Number(m[1])*60 + Number(m[2]) : null;
}
const hasVenue = v=>!!v && !/^\s*(tbc|tba|-|)\s*$/i.test(v);
const sameVenue = (a, b)=>!hasVenue(a) || !hasVenue(b) || a.trim().toLowerCase() === b.trim().toLowerCase();
/** Slots are stored one per hour (07:00-07:50, 08:00-08:50...), so a gap this small is still the same class. */
export const MAX_SLOT_GAP_MIN = 10;

/**
 * Collapses the one-row-per-hour timetable into the classes a student actually attends.
 * - rows that start at the same time on the same day for the same code are one class
 *   (a "TBC" venue gives way to a real one);
 * - back-to-back rows (12:00-12:50, 13:00-13:50) in the same venue become one block
 *   12:00-13:50.
 * Rows of different courses are never merged. Each block keeps every source row id in
 * `ids`, so ticking a block still selects all of its rows, and `id` is the first row's id.
 * Blocks come back in weekday, start-time order.
 */
export function mergeSessions(sessions){
  const groups = new Map();
  for(const s of sessions){
    const key = `${s.programme_id||''}|${s.code}|${s.day}`;
    if(!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  }
  const blocks = [];
  for(const rows of groups.values()){
    rows.sort((a,b)=>(toMinutes(a.start_time) ?? 0) - (toMinutes(b.start_time) ?? 0));
    let cur = null;
    for(const r of rows){
      const start = toMinutes(r.start_time);
      const end = toMinutes(r.end_time) ?? start;
      const joins = cur && start != null && cur.endMin != null
        && start - cur.endMin <= MAX_SLOT_GAP_MIN && sameVenue(cur.venue, r.venue);
      if(joins){
        cur.ids.push(r.id);
        if(end != null && end > cur.endMin){ cur.endMin = end; cur.end_time = r.end_time || cur.end_time; }
        if(!hasVenue(cur.venue) && hasVenue(r.venue)) cur.venue = r.venue;
      }else{
        cur = { ...r, ids:[r.id], endMin:end };
        blocks.push(cur);
      }
    }
  }
  return sortSessions(blocks.map(({ endMin, ...b })=>b));
}

/** The module code's subject: its letters ("CHE301" -> "CHE"). */
export function subjectOf(code){
  const m = /^[A-Za-z]+/.exec(code || '');
  return m ? m[0].toUpperCase() : '';
}

/**
 * Module search for the student picker.
 * By default only the chosen course is searched; `allCourses` widens it to every
 * course loaded for the campus (electives). Results are grouped per course + code,
 * so ticking a result never pulls in another stream's sessions of the same code.
 */
export function searchModules(modules, query, { programmeId = '', allCourses = false, limit = 40, titleOf = ()=>'' } = {}){
  const q = (query||'').trim().toLowerCase();
  if(!q) return [];
  const scoped = (programmeId && !allCourses) ? modules.filter(m=>m.programme_id===programmeId) : modules;
  const groups = new Map();
  for(const m of scoped){
    if(!(m.code||'').toLowerCase().includes(q) && !(q.length > 2 && titleOf(m.code).toLowerCase().includes(q))) continue;
    const key = `${m.programme_id||''}|${m.code}`;
    if(!groups.has(key)) groups.set(key, { code:m.code, programme_id:m.programme_id||null, sessions:[] });
    groups.get(key).sessions.push(m);
  }
  return [...groups.values()]
    .map(g=>({ ...g, sessions: sortSessions(g.sessions) }))
    .sort((a,b)=>a.code.localeCompare(b.code) || String(a.programme_id).localeCompare(String(b.programme_id)))
    .slice(0, limit);
}

/**
 * The courses a student's ticked sessions come from, the course with the most
 * module codes first. Students don't record a course, so this is what the staff
 * Students list shows. Ties keep the order the courses were first met.
 */
export function coursesOfStudent(moduleIds, modules){
  const ticked = new Set(moduleIds||[]);
  const codes = new Map();
  for(const m of modules){
    if(!ticked.has(m.id) || !m.programme_id) continue;
    if(!codes.has(m.programme_id)) codes.set(m.programme_id, new Set());
    codes.get(m.programme_id).add(m.code);
  }
  return [...codes.entries()].sort((a,b)=>b[1].size-a[1].size).map(([pid])=>pid);
}
