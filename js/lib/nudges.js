// Study reminders: what is coming up and a nudge to study for it. Pure, unit tested.
// Built from the student's own data (exams, Moodle quizzes, tests and assignments) so it works offline.
const dayNum = iso=>{ const [y, m, d] = iso.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
export const daysUntil = (iso, today)=>dayNum(iso) - dayNum(today);
const when = n=>n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
const WINDOW = 7;

/** Reminders, most urgent first. Each is { id, level:'now'|'soon'|'info', title, body, code }.
    The id carries the date so a reminder shows once per day and is new again tomorrow. */
export function studyNudges({ today, exams = [], tests = [], tasks = [], studiedToday = false } = {}){
  const items = [];
  const push = (kind, key, date, code, label, extra = '')=>{
    const n = daysUntil(date, today);
    if(n < 0 || n > WINDOW) return;
    items.push({ n, id:`study:${today}:${kind}:${key}`, code, level:n <= 1 ? 'now' : 'soon',
      title:`${label} ${when(n)}${code ? ' · ' + code : ''}`, body:extra });
  };
  for(const e of exams) push('exam', e.id || `${e.code}${e.exam_date}`, e.exam_date, e.code, 'Exam', 'Plan your revision: a short session each day beats one long night.');
  for(const t of tests) push('test', t.id, t.date, t.code, t.title || 'Test', 'Start going through your notes and past questions.');
  for(const t of tasks) if(!t.done && t.due && t.type !== 'revision' && t.source !== 'moodle-test') push('task', t.id, t.due, t.code, t.title, t.progress ? `${t.progress}% done so far.` : 'Not started yet.');
  items.sort((a, b)=>a.n - b.n);
  const out = items.slice(0, 6);
  if(items.length && !studiedToday) out.push({ id:`study:${today}:today`, level:'info', code:'', title:'No study time logged today', body:'Start a focus session from the Progress page, even 25 minutes helps.' });
  return out;
}
