// Homework, assignments and revision with a due date. Pure helpers, unit tested.
// Stored on the student record (tasks). `today` arguments are ISO dates (YYYY-MM-DD).
export const MAX_TASKS = 300;
export const TASK_TYPES = [
  { id:'assignment', label:'Assignment' }, { id:'homework', label:'Homework' },
  { id:'revision', label:'Revision' },     { id:'project', label:'Project' },
];
export const TYPE_LABEL = Object.fromEntries(TASK_TYPES.map(t=>[t.id, t.label]));

const isIso = s=>/^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(Date.parse(s));
const isTime = s=>!s || /^\d{1,2}:\d{2}$/.test(s);
/** Whole days from iso `a` to iso `b` (positive when b is later). */
export const daysBetween = (a, b)=>{
  const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2-1, d2) - Date.UTC(y1, m1-1, d1)) / 86400000);
};

/** Error message for a task, or ''. */
export function validateTask(t){
  if(!(t?.title || '').trim()) return 'Give the task a title';
  if(t.title.trim().length > 100) return 'Keep the title under 100 characters';
  if(!isIso(t.due)) return 'Pick a due date';
  if(!isTime(t.time)) return 'The time is not valid';
  if(t.type && !TYPE_LABEL[t.type]) return 'Pick a type';
  if((t.note || '').length > 300) return 'Keep the note under 300 characters';
  return '';
}
const clean = (t, id)=>({ id, title:t.title.trim(), code:t.code || '', type:t.type || 'assignment', due:t.due, time:t.time || '',
  progress:Math.max(0, Math.min(100, Math.round(Number(t.progress) || 0))), done:!!t.done, note:(t.note || '').trim() });

/** Sorted so what is due first comes first, finished tasks last. */
export function sortTasks(tasks){
  return [...(tasks || [])].sort((a, b)=>(a.done - b.done) || (a.due || '').localeCompare(b.due || '') || (a.time || '').localeCompare(b.time || ''));
}
export function addTask(tasks, t, makeId = ()=>Math.random().toString(36).slice(2, 10)){
  const err = validateTask(t);
  if(err) throw new Error(err);
  if((tasks || []).length >= MAX_TASKS) throw new Error(`You can keep at most ${MAX_TASKS} tasks`);
  return sortTasks([...(tasks || []), clean(t, makeId())]);
}
export function updateTask(tasks, id, patch){
  const old = (tasks || []).find(t=>t.id === id);
  if(!old) throw new Error('That task no longer exists');
  const next = { ...old, ...patch };
  const err = validateTask(next);
  if(err) throw new Error(err);
  if(patch.done === true && patch.progress === undefined) next.progress = 100;
  return sortTasks(tasks.map(t=>t.id === id ? clean(next, id) : t));
}
export const removeTask = (tasks, id)=>(tasks || []).filter(t=>t.id !== id);

/** "Overdue by 2 days", "Due today", "Due tomorrow", "Due in 5 days". */
export function dueLabel(due, today){
  const n = daysBetween(today, due);
  if(n < 0) return `Overdue by ${-n} day${n === -1 ? '' : 's'}`;
  if(n === 0) return 'Due today';
  if(n === 1) return 'Due tomorrow';
  return `Due in ${n} days`;
}
/** Tasks split for the list: overdue, today, the next 7 days, later, done. */
export function groupTasks(tasks, today){
  const g = { overdue:[], today:[], week:[], later:[], done:[] };
  for(const t of sortTasks(tasks)){
    if(t.done){ g.done.push(t); continue; }
    const n = daysBetween(today, t.due);
    (n < 0 ? g.overdue : n === 0 ? g.today : n <= 7 ? g.week : g.later).push(t);
  }
  return g;
}
export const openCount = tasks=>(tasks || []).filter(t=>!t.done).length;
