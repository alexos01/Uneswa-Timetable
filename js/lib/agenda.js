import { meetsOn } from './rotation.js';
// Everything on a given date, for the Day, Agenda and Month views and the Today card.
// Pure helpers, unit tested.
import { WEEKDAYS } from './modules.js';
import { dateOf, isoOf, addDays, toMin } from './weekview.js';
import { daysBetween } from './tasks.js';

export const weekdayOf = iso=>WEEKDAYS[(dateOf(iso).getDay() + 6) % 7];
const DEFAULT_EXAM_MIN = 120, DEFAULT_CLASS_MIN = 50;

/**
 * The events on one date: tasks due (no time of day), then everything with a time in
 * order. Classes and study blocks repeat weekly; exams and tasks have their own date.
 */
export function eventsOnDate({ classes = [], plan = [], exams = [], tasks = [], external = [], rotation = null, iso, layers = {} }){
  const day = weekdayOf(iso), out = [];
  const on = k=>layers[k] !== false;
  if(on('tasks')) for(const t of tasks) if(!t.done && t.due === iso) out.push({ kind:'task', id:t.id, title:t.title, code:t.code, start:t.time ? toMin(t.time) : null, end:null, sub:t.type, task:t });
  if(on('classes')) for(const c of classes){
    const s = toMin(c.start_time); if(c.day !== day || s == null) continue;
    if(rotation?.on && !meetsOn(c.id, rotation, iso)) continue;
    const e = toMin(c.end_time);
    out.push({ kind:'class', id:c.id, title:c.code, code:c.code, start:s, end:e != null && e > s ? e : s + DEFAULT_CLASS_MIN, sub:c.venue || 'TBC', extra:c.lecturer || '' });
  }
  if(on('study')) for(const b of plan){
    const s = toMin(b.start), e = toMin(b.end); if(b.day !== day || s == null || e == null) continue;
    out.push({ kind:'study', id:b.id, title:b.title, start:s, end:e, sub:b.note || '' });
  }
  if(on('exams')) for(const x of exams){
    const s = toMin(x.start_time); if(x.exam_date !== iso || s == null) continue;
    const e = toMin(x.end_time);
    out.push({ kind:'exam', id:x.id, title:x.code, code:x.code, start:s, end:e != null && e > s ? e : s + DEFAULT_EXAM_MIN, sub:x.venue || 'Venue TBC' });
  }
  if(on('moodle')) for(const m of external){
    const s = toMin(m.start); if(m.date !== iso || s == null) continue;
    const e = toMin(m.end);
    out.push({ kind:'moodle', id:m.id, title:m.title, code:m.code, start:s, end:e != null && e > s ? e : s + DEFAULT_CLASS_MIN, sub:m.code || 'Moodle' });
  }
  const rank = e=>e.kind === 'task' && e.start == null ? 0 : 1;
  return out.sort((a, b)=>rank(a) - rank(b) || (a.start ?? 0) - (b.start ?? 0) || a.title.localeCompare(b.title));
}

/** The next `days` days from `startIso` that have anything on them: [{ iso, events }]. */
export function agendaFrom(data, startIso, days = 14){
  const start = dateOf(startIso), out = [];
  for(let i = 0; i < days; i++){
    const iso = isoOf(addDays(start, i)), events = eventsOnDate({ ...data, iso });
    if(events.length) out.push({ iso, events });
  }
  return out;
}

/** Calendar cells for a month, Monday first, padded to whole weeks: [{ iso, inMonth }]. */
export function monthCells(year, month){
  const first = new Date(year, month, 1), lead = (first.getDay() + 6) % 7;
  const total = Math.ceil((lead + new Date(year, month + 1, 0).getDate()) / 7) * 7;
  return Array.from({ length: total }, (_, i)=>{ const d = addDays(first, i - lead); return { iso:isoOf(d), inMonth:d.getMonth() === month }; });
}

/** What a month cell shows: how many classes, and whether an exam or task falls on it. */
export function dayMarks({ classes = [], exams = [], tasks = [], iso }){
  const day = weekdayOf(iso);
  return {
    classes: new Set(classes.filter(c=>c.day === day).map(c=>c.code)).size,
    exams: exams.filter(e=>e.exam_date === iso).length,
    tasks: tasks.filter(t=>!t.done && t.due === iso).length,
  };
}

/** "Today", "Tomorrow", "In 12 days", "2 days ago". */
export function countdown(iso, today){
  const n = daysBetween(today, iso);
  if(n === 0) return 'Today';
  if(n === 1) return 'Tomorrow';
  return n > 0 ? `In ${n} days` : `${-n} day${n === -1 ? '' : 's'} ago`;
}
/** The soonest exam on or after `today`, or null. `exams` already deduped. */
export const nextExam = (exams, today)=>(exams || []).find(e=>e.exam_date >= today) || null;
