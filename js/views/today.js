import { esc } from '../util.js';
import { eventsOnDate, countdown, nextExam } from '../lib/agenda.js';
import { dueLabel } from '../lib/tasks.js';
import { colorOf } from '../lib/subjects.js';
import { fmt } from '../lib/weekview.js';
import { formatDay } from '../lib/notices.js';
import { taskChip, todayIso, toggleTask } from './tasks.js';
import { findItButton } from './directions.js';

/* Today: what is on now, what is due soon and how far away the next exam is. */
export function renderToday({ student, classes, exams, tasks, plan, external = [], rotation = null, colors, tasksEnabled }){
  const card = document.createElement('section'); card.className = 'todaycard'; card.setAttribute('aria-label', 'Today');
  const now = new Date(), iso = todayIso(), nowMin = now.getHours() * 60 + now.getMinutes();
  const events = eventsOnDate({ classes, plan, exams, tasks, external, rotation, iso, layers:{ tasks:false } });
  const nextIdx = events.findIndex(e=>e.start > nowMin);
  const schedule = events.map((e, i)=>{
    const live = e.start <= nowMin && nowMin < e.end, next = i === nextIdx && !events.some(x=>x.start <= nowMin && nowMin < x.end);
    const c = e.kind === 'class' || e.kind === 'exam' ? colorOf(colors, e.code) : null;
    const line = e.kind === 'exam' ? '#C1552E' : e.kind === 'study' ? '#6E9C7B' : e.kind === 'moodle' ? '#F98012' : c.line;
    return `<div class="tcrow${live ? ' live' : ''}" style="border-left-color:${line}"><span class="tctime">${fmt(e.start)}<br><span class="muted">${fmt(e.end)}</span></span>
      <span><b>${esc(e.title)}${e.kind === 'exam' ? ' exam' : ''}</b>${live ? ' <span class="tag now">Now</span>' : next ? ' <span class="tag">Next</span>' : ''}
      <br><span class="muted">${esc(e.sub)}</span>${e.kind === 'class' || e.kind === 'exam' ? findItButton(e.sub) : ''}</span></div>`;
  }).join('');
  const soon = tasksEnabled ? tasks.filter(t=>!t.done && t.due <= addDaysIso(iso, 3)).sort((a, b)=>a.due.localeCompare(b.due)).slice(0, 5) : [];
  const exam = nextExam(exams, iso);
  card.innerHTML = `<div class="tccol"><h3>Today <span class="muted">${esc(now.toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long' }))}</span></h3>
      ${schedule || '<div class="muted">Nothing scheduled today.</div>'}</div>
    ${tasksEnabled ? `<div class="tccol"><h3>Due soon</h3>${soon.map(t=>`<label class="tcrow task ${t.due < iso ? 'late' : ''}"><input type="checkbox" data-tdone="${esc(t.id)}" aria-label="Mark ${esc(t.title)} done">
        <span><b>${esc(t.title)}</b> ${taskChip(t, colors)}<br><span class="muted">${esc(dueLabel(t.due, iso))}</span></span></label>`).join('') || '<div class="muted">Nothing due in the next 3 days.</div>'}</div>` : ''}
    <div class="tccol"><h3>Next exam</h3>${exam ? `<div class="examcount"><div class="bignum">${esc(countdown(exam.exam_date, iso))}</div>
      <b>${esc(exam.code)}</b><br><span class="muted">${esc(formatDay(exam.exam_date))} · ${esc(exam.start_time || '')} · ${esc(exam.venue || 'Venue TBC')}</span>${findItButton(exam.venue)}</div>` : '<div class="muted">No exams ahead.</div>'}</div>`;
  card.querySelectorAll('[data-tdone]').forEach(c=>{ c.onchange = ()=>toggleTask(student, c.dataset.tdone, true); });
  return card;
}
function addDaysIso(iso, n){ const [y, m, d] = iso.split('-').map(Number); const x = new Date(y, m-1, d + n); return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }
