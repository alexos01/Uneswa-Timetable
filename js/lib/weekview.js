import { meetsOn } from './rotation.js';
// The weekly timetable as events on a time axis: classes, study blocks and exams.
// Pure helpers, unit tested. Times are minutes from midnight; days are weekday names.
import { WEEKDAYS } from './modules.js';

export const toMin = t=>{ const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? Number(m[1])*60 + Number(m[2]) : null; };
export const fmt = min=>`${String(Math.floor(min/60)).padStart(2, '0')}:${String(min%60).padStart(2, '0')}`;
export const SNAP = 15;
export const snap = (min, step = SNAP)=>Math.round(min / step) * step;
const DEFAULT_CLASS_MIN = 50, DEFAULT_EXAM_MIN = 120;

export const isoOf = d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dateOf = iso=>{ const [y, m, d] = iso.split('-').map(Number); return new Date(y, m-1, d); };
export function mondayOf(date){
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}
export const addDays = (date, n)=>{ const d = new Date(date); d.setDate(d.getDate() + n); return d; };
/** The seven days of the week starting at `monday`: { name, iso, date }. */
export const weekDays = monday=>WEEKDAYS.map((name, i)=>{ const date = addDays(monday, i); return { name, iso:isoOf(date), date }; });

/** Exam rows are often loaded once per hour slot; one exam is one (code, date, time, venue). */
export function dedupeExams(exams){
  const seen = new Set();
  return (exams || []).filter(e=>{
    const k = [e.code, e.exam_date, e.start_time, e.end_time, (e.venue || '').trim().toLowerCase()].join('|');
    if(seen.has(k)) return false;
    seen.add(k); return true;
  });
}

/** The student's own exams: same code on a course they take it on, each exam once, by date. */
export function examsFor(exams, modules){
  const mine = new Set(modules.map(m=>`${m.code}|${m.programme_id || ''}`));
  const codes = new Set(modules.map(m=>m.code));
  const ok = e=>e.programme_id ? mine.has(`${e.code}|${e.programme_id}`) : codes.has(e.code);
  return dedupeExams((exams || []).filter(ok))
    .sort((a, b)=>(a.exam_date || '').localeCompare(b.exam_date || '') || (a.start_time || '').localeCompare(b.start_time || ''));
}

/**
 * Everything to draw for one week. `layers` switches classes / study / exams on or off.
 * Study blocks repeat every week; exams appear only in the week that holds their date.
 */
export function buildEvents({ classes = [], plan = [], exams = [], external = [], rotation = null, monday, layers = { classes:true, study:true, exams:true, moodle:true } }){
  const days = weekDays(monday), byIso = Object.fromEntries(days.map(d=>[d.iso, d.name]));
  const out = [];
  if(layers.classes) for(const c of classes){
    const start = toMin(c.start_time); if(start == null || !WEEKDAYS.includes(c.day)) continue;
    if(rotation?.on && !meetsOn(c.id, rotation, days.find(d=>d.name === c.day).iso)) continue; // a week A or week B class in the other week
    const end = toMin(c.end_time);
    out.push({ kind:'class', id:c.id, day:c.day, start, end: end != null && end > start ? end : start + DEFAULT_CLASS_MIN, title:c.code, sub:c.venue || 'TBC', extra:c.lecturer || '' });
  }
  if(layers.study) for(const b of plan){
    const start = toMin(b.start), end = toMin(b.end);
    if(start == null || end == null || end <= start) continue;
    out.push({ kind:'study', id:b.id, day:b.day, start, end, title:b.title, sub:b.note || '', extra:'' });
  }
  if(layers.exams) for(const e of exams){
    const day = byIso[e.exam_date], start = toMin(e.start_time);
    if(!day || start == null) continue;
    const end = toMin(e.end_time);
    out.push({ kind:'exam', id:e.id, day, start, end: end != null && end > start ? end : start + DEFAULT_EXAM_MIN, title:e.code, sub:e.venue || 'Venue TBC', extra:'' });
  }
  if(layers.moodle !== false) for(const m of external){
    const day = byIso[m.date], start = toMin(m.start);
    if(!day || start == null) continue;
    const end = toMin(m.end);
    out.push({ kind:'moodle', id:m.id, day, start, end: end != null && end > start ? end : start + DEFAULT_CLASS_MIN, title:m.title, sub:m.code || 'Moodle', extra:'' });
  }
  return out;
}

/** Puts overlapping events side by side: sets `lane` and `lanes` (how many share the width). */
export function layoutDay(events){
  const list = events.map(e=>({ ...e })).sort((a, b)=>a.start - b.start || a.end - b.end);
  let cluster = [], clusterEnd = -1;
  const flush = ()=>{ const n = Math.max(0, ...cluster.map(e=>e.lane + 1)); cluster.forEach(e=>{ e.lanes = n; }); cluster = []; };
  for(const e of list){
    if(cluster.length && e.start >= clusterEnd) flush();
    const taken = new Set(cluster.filter(o=>o.end > e.start).map(o=>o.lane));
    e.lane = 0; while(taken.has(e.lane)) e.lane++;
    cluster.push(e); clusterEnd = Math.max(clusterEnd, e.end);
  }
  flush();
  return list;
}

/** Visible hours: at least `min`..`max`, widened to hold every event. Returns { from, to } in minutes, on the hour. */
export function timeRange(events, { min = 7*60, max = 18*60 } = {}){
  let from = min, to = max;
  for(const e of events){ from = Math.min(from, e.start); to = Math.max(to, e.end); }
  return { from: Math.floor(from / 60) * 60, to: Math.min(24*60, Math.ceil(to / 60) * 60) };
}

/** A study block moved to `day` and `start`, keeping its length and staying inside the day. */
export function moveBlock(block, { day, start }){
  const len = toMin(block.end) - toMin(block.start);
  const s = Math.max(0, Math.min(24*60 - len, snap(start)));
  return { ...block, day: WEEKDAYS.includes(day) ? day : block.day, start: fmt(s), end: fmt(s + len) };
}
/** A study block with a new end time, at least one snap step long. */
export function resizeBlock(block, end){
  const s = toMin(block.start);
  return { ...block, end: fmt(Math.min(24*60, Math.max(s + SNAP, snap(end)))) };
}
/** Study blocks of the plan that overlap a class or exam in the week (for the warning dot). */
export function clashingIds(events){
  const ids = new Set();
  const study = events.filter(e=>e.kind === 'study'), fixed = events.filter(e=>e.kind !== 'study');
  for(const s of study) if(fixed.some(f=>f.day === s.day && f.start < s.end && f.end > s.start)) ids.add(s.id);
  return ids;
}
