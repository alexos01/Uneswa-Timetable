// Rotating timetables: some classes meet in week A, others in week B. Pure, unit tested.
// A student says which week this is; each session can be set to every week, week A or week B.
const MS_WEEK = 7 * 86400000;
const utc = iso=>{ const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const DEFAULT_ROTATION = { on:false, anchor:'', anchorLetter:'A', pattern:{} };

/** 'A' or 'B' for the week containing `iso`, given a Monday (`anchor`) known to be `anchorLetter`. */
export function weekLetter(iso, anchor, anchorLetter = 'A'){
  if(!anchor) return 'A';
  const mondayOf = s=>{ const [y, m, d] = s.split('-').map(Number); const wd = (new Date(y, m - 1, d).getDay() + 6) % 7; return Date.UTC(y, m - 1, d - wd); };
  const weeks = Math.round((mondayOf(iso) - mondayOf(anchor)) / MS_WEEK);
  const flip = ((weeks % 2) + 2) % 2 === 1;
  return flip ? (anchorLetter === 'A' ? 'B' : 'A') : anchorLetter;
}
/** Does this session meet in the week containing `iso`? With rotation off, always. */
export function meetsOn(sessionId, rotation, iso){
  if(!rotation?.on) return true;
  const want = rotation.pattern?.[sessionId];
  return !want || want === weekLetter(iso, rotation.anchor, rotation.anchorLetter);
}
export const filterClasses = (classes, rotation, iso)=>rotation?.on ? classes.filter(c=>meetsOn(c.id, rotation, iso)) : classes;
export function setPattern(rotation, sessionId, value){
  const pattern = { ...(rotation.pattern || {}) };
  if(value === 'A' || value === 'B') pattern[sessionId] = value; else delete pattern[sessionId];
  return { ...rotation, pattern };
}
