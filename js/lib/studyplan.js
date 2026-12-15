// A student's personal study plan: blocks of { id, title, day, start, end, note }.
// Pure helpers, unit tested. The plan is stored on the student record (study_plan).
import { WEEKDAYS } from './modules.js';

export const MAX_BLOCKS = 200;
const toMin = t=>{ const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? Number(m[1])*60 + Number(m[2]) : null; };

/** Returns an error message for a bad block, or '' when it is fine. */
export function validateBlock(b){
  if(!b || !(b.title || '').trim()) return 'Give the study block a title';
  if(b.title.trim().length > 80) return 'Keep the title under 80 characters';
  if(!WEEKDAYS.includes(b.day)) return 'Pick a day';
  const s = toMin(b.start), e = toMin(b.end);
  if(s == null || e == null) return 'Set a start and end time';
  if(e <= s) return 'The end time must be after the start time';
  if((b.note || '').length > 300) return 'Keep the note under 300 characters';
  return '';
}

/** Weekday then start-time order. */
export function sortPlan(plan){
  return [...(plan || [])].sort((a, b)=>WEEKDAYS.indexOf(a.day) - WEEKDAYS.indexOf(b.day) || (toMin(a.start) ?? 0) - (toMin(b.start) ?? 0));
}

/** Classes (rows with day, start_time, end_time) that overlap this block. */
export function clashesWith(block, sessions){
  const s = toMin(block.start), e = toMin(block.end);
  return (sessions || []).filter(x=>{
    if(x.day !== block.day) return false;
    const xs = toMin(x.start_time), xe = toMin(x.end_time) ?? (xs == null ? null : xs + 60);
    return xs != null && xs < e && xe > s;
  });
}

/** Adds a block (with an id) to the plan. Throws a message string on bad input or a full plan. */
export function addBlock(plan, block, makeId = ()=>Math.random().toString(36).slice(2, 10)){
  const err = validateBlock(block);
  if(err) throw new Error(err);
  if((plan || []).length >= MAX_BLOCKS) throw new Error(`A plan holds at most ${MAX_BLOCKS} blocks`);
  const clean = { id: makeId(), title: block.title.trim(), day: block.day, start: block.start, end: block.end, note: (block.note || '').trim() };
  return sortPlan([...(plan || []), clean]);
}
export const removeBlock = (plan, id)=>(plan || []).filter(b=>b.id !== id);

/** Total planned study time in minutes. */
export function plannedMinutes(plan){
  return (plan || []).reduce((n, b)=>n + Math.max(0, (toMin(b.end) ?? 0) - (toMin(b.start) ?? 0)), 0);
}

/** Replaces the fields of one block (validated) and returns the plan in order. Throws a message string on bad input. */
export function updateBlock(plan, id, patch){
  const old = (plan || []).find(b=>b.id === id);
  if(!old) throw new Error('That study block no longer exists');
  const next = { ...old, ...patch };
  const err = validateBlock(next);
  if(err) throw new Error(err);
  return sortPlan((plan || []).map(b=>b.id === id ? { id, title: next.title.trim(), day: next.day, start: next.start, end: next.end, note: (next.note || '').trim() } : b));
}
