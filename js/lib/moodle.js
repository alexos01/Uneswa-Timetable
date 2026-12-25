// Bringing a Moodle calendar into the timetable. Pure, unit tested.
// The student copies the "calendar export" web address from Moodle (or saves the .ics file).
// We never ask for a Moodle password. Deadlines become tasks; timed events show on the timetable.
import { parseIcs } from './ical.js';

export const MOODLE_HOST = 'learn.uneswa.ac.sz';
export const MOODLE_URL_HELP = `https://${MOODLE_HOST}/calendar/export_execute.php?userid=…&authtoken=…`;
const CODE = /\b[A-Z]{2,5}\s?\d{3}\b/;
export const MAX_EVENTS = 300;

/** The calendar address if it is a Moodle export link on the university's Moodle, else ''. */
export function cleanMoodleUrl(input){
  try{
    const u = new URL(String(input || '').trim());
    if(u.protocol !== 'https:' || u.hostname !== MOODLE_HOST || u.port || u.username || u.password || u.pathname !== '/calendar/export_execute.php') return '';
    if(!u.searchParams.get('userid') || !u.searchParams.get('authtoken')) return '';
    return u.toString();
  }catch{ return ''; }
}

const codeOf = ev=>{
  const m = CODE.exec(ev.categories || '') || CODE.exec(ev.summary || '') || CODE.exec(ev.description || '');
  return m ? m[0].replace(/\s/g, '') : '';
};
/** Deadlines are events that end when they start (or have no end), such as "Assignment 1 is due". */
export const isDeadline = ev=>!ev.end || ev.end.ms === ev.start.ms || ev.start.allDay;
const title = ev=>(ev.summary || 'Moodle event').replace(/\s+is due$/i, '').replace(/\s+closes$/i, '').trim().slice(0, 100);

/** Splits a parsed feed into { tasks, events }, both with a stable id from the Moodle UID. */
export function fromFeed(text, { from = '', to = '' } = {}){
  const tasks = [], events = [], seen = new Set();
  for(const ev of parseIcs(text)){
    const id = 'mdl:' + (ev.uid || `${ev.summary}|${ev.start.iso}|${ev.start.time}`);
    if(seen.has(id)) continue;
    seen.add(id);
    if((from && ev.start.iso < from) || (to && ev.start.iso > to)) continue;
    const code = codeOf(ev);
    if(isDeadline(ev)) tasks.push({ uid:id, title:title(ev), code, type:/quiz|test/i.test(ev.summary) ? 'revision' : 'assignment', due:ev.start.iso, time:ev.start.time, note:'From Moodle', source:'moodle' });
    else events.push({ id, title:title(ev), code, date:ev.start.iso, start:ev.start.time, end:ev.end.time || '', sub:ev.url ? 'Moodle' : (ev.description || '').slice(0, 80) });
  }
  return { tasks, events: events.slice(0, MAX_EVENTS) };
}

/** Adds new Moodle deadlines to `tasks` and refreshes ones already imported (unless finished). Never deletes. */
export function mergeTasks(tasks, incoming, makeId = ()=>Math.random().toString(36).slice(2, 10)){
  const byUid = new Map((tasks || []).filter(t=>t.uid).map(t=>[t.uid, t]));
  const out = [...(tasks || [])];
  let added = 0, updated = 0;
  for(const inc of incoming){
    const have = byUid.get(inc.uid);
    if(!have){ out.push({ ...inc, id:makeId(), progress:0, done:false }); added++; continue; }
    if(have.done) continue;
    const i = out.indexOf(have);
    if(have.due !== inc.due || have.time !== inc.time || have.title !== inc.title){ out[i] = { ...have, due:inc.due, time:inc.time, title:inc.title }; updated++; }
  }
  return { tasks: out, added, updated };
}

/** Only events at or after `from`, soonest first, and no more than MAX_EVENTS. */
export const upcomingEvents = (events, from)=>(events || []).filter(e=>e.date >= from).sort((a, b)=>a.date.localeCompare(b.date) || a.start.localeCompare(b.start)).slice(0, MAX_EVENTS);

/* ---- The full connection (Moodle web services, through the moodle-sync function) ---- */
const pad = n=>String(n).padStart(2, '0');
const local = sec=>{ const d = new Date(sec * 1000); return { date:`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time:`${pad(d.getHours())}:${pad(d.getMinutes())}` }; };

/** The function's answer as { tasks, tests, grades }. Assignments and quizzes become tasks (with a stable id so a
    second sync never doubles them); quizzes are also listed as `tests` for the reminders. Marks only exist in the
    answer if the student agreed, and are turned into grade entries marked as coming from Moodle. */
export function fromApi(data, { from = '' } = {}){
  const tasks = [], tests = [], grades = [];
  for(const a of data?.assignments || []){
    const { date, time } = local(a.due);
    if(from && date < from) continue;
    tasks.push({ uid:'mdl:a' + a.id, title:a.title, code:a.code || '', type:'assignment', due:date, time, note:'From Moodle', source:'moodle' });
  }
  for(const q of data?.quizzes || []){
    const when = q.close || q.open, { date, time } = local(when);
    if(from && date < from) continue;
    tasks.push({ uid:'mdl:q' + q.id, title:q.title, code:q.code || '', type:'revision', due:date, time, note:'Quiz on Moodle', source:'moodle' });
    tests.push({ id:'mdl:q' + q.id, title:q.title, code:q.code || '', date, time });
  }
  for(const g of data?.grades || []){
    if(!g.code) continue;
    const kind = /exam/i.test(g.title) ? 'exam' : /quiz/i.test(g.title) ? 'quiz' : /test/i.test(g.title) ? 'test' : /prac|lab/i.test(g.title) ? 'practical' : 'assignment';
    grades.push({ uid:'mdl:g' + g.id, code:g.code, title:g.title || 'Moodle result', kind, score:g.score, outOf:g.outOf, weight:1, date:g.at ? local(g.at).date : '', note:'From Moodle', source:'moodle' });
  }
  return { tasks, tests: tests.sort((a, b)=>a.date.localeCompare(b.date)), grades };
}
