// The focus timer: work sessions with breaks, and the habit around them. Pure, unit tested.
export const FOCUS_PRESETS = [
  { id:'25', label:'25 / 5', work:25, rest:5 },
  { id:'50', label:'50 / 10', work:50, rest:10 },
  { id:'15', label:'15 / 3', work:15, rest:3 },
];
export const MAX_SESSIONS = 300;

/** A running timer: { phase:'work'|'rest', startedAt, durationMs, preset, code, taskId }. */
export function startTimer({ phase = 'work', preset = FOCUS_PRESETS[0], code = '', taskId = '', now = Date.now() } = {}){
  const minutes = phase === 'work' ? preset.work : preset.rest;
  return { phase, startedAt:now, durationMs:minutes * 60000, preset:preset.id, code, taskId };
}
export const remainingMs = (t, now = Date.now())=>Math.max(0, t.startedAt + t.durationMs - now);
export const isFinished = (t, now = Date.now())=>remainingMs(t, now) === 0;
export function clock(ms){
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
/** The break (or the next work block) that follows a finished timer. */
export const nextTimer = (t, now = Date.now())=>startTimer({ phase:t.phase === 'work' ? 'rest' : 'work', preset:FOCUS_PRESETS.find(p=>p.id === t.preset) || FOCUS_PRESETS[0], code:t.code, taskId:t.taskId, now });

const dayOf = ms=>{ const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Adds a finished work session (minutes ≥ 1). Keeps the newest MAX_SESSIONS. */
export function logSession(sessions, { code = '', taskId = '', minutes, at = Date.now() }, makeId = ()=>Math.random().toString(36).slice(2, 10)){
  const m = Math.round(minutes);
  if(!(m >= 1)) return sessions || [];
  return [...(sessions || []), { id:makeId(), code, taskId, minutes:m, day:dayOf(at), at }].slice(-MAX_SESSIONS);
}
export const minutesOn = (sessions, iso)=>(sessions || []).filter(s=>s.day === iso).reduce((n, s)=>n + s.minutes, 0);
/** Days in a row with at least one session, ending today (or yesterday, so the day is not lost before you study). */
export function streak(sessions, todayIso){
  const days = new Set((sessions || []).map(s=>s.day));
  const step = iso=>{ const [y, m, d] = iso.split('-').map(Number); return dayOf(new Date(y, m - 1, d - 1).getTime()); };
  let day = days.has(todayIso) ? todayIso : step(todayIso), n = 0;
  while(days.has(day)){ n++; day = step(day); }
  return n;
}
/** Minutes per subject over the last `days` days, biggest first. */
export function byCode(sessions, todayIso, days = 7){
  const [y, m, d] = todayIso.split('-').map(Number);
  const from = dayOf(new Date(y, m - 1, d - (days - 1)).getTime());
  const by = {};
  for(const s of sessions || []) if(s.day >= from && s.day <= todayIso) by[s.code || 'Other'] = (by[s.code || 'Other'] || 0) + s.minutes;
  return Object.entries(by).map(([code, minutes])=>({ code, minutes })).sort((a, b)=>b.minutes - a.minutes);
}
