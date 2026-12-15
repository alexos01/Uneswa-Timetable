import { esc } from '../util.js';
import { state } from '../state.js';
import { renderWeekView } from './week-view.js';
import { agendaFrom, dayMarks, monthCells } from '../lib/agenda.js';
import { colorOf } from '../lib/subjects.js';
import { dateOf, fmt, isoOf, mondayOf } from '../lib/weekview.js';
import { dueLabel } from '../lib/tasks.js';
import { formatDay } from '../lib/notices.js';
import { toggleTask, todayIso } from './tasks.js';
import { savedView } from './settings.js';

/* The timetable in four views, like a diary: Day, Week, Month and Agenda. */
const MODES = [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['agenda', 'Agenda']];

export function renderPlanner({ student, classes, exams, tasks, external = [], rotation = null, studyEnabled, colors }){
  const wrap = document.createElement('div'); wrap.className = 'planner';
  if(!state.viewMode) state.viewMode = savedView() || (window.matchMedia?.('(max-width:700px)').matches ? 'day' : 'week');
  const data = ()=>({ classes, plan:student.study_plan || [], exams, tasks, external, rotation });

  function draw(){
    wrap.innerHTML = `<div class="viewtabs" role="tablist" aria-label="Timetable view">${MODES.map(([id, label])=>
      `<button role="tab" aria-selected="${state.viewMode === id}" class="${state.viewMode === id ? 'active' : ''}" data-mode="${id}">${label}</button>`).join('')}</div><div class="viewbody"></div>`;
    wrap.querySelectorAll('[data-mode]').forEach(b=>{
      b.onclick = ()=>{
        if(b.dataset.mode === 'week' && state.dayIso) state.weekMonday = isoOf(mondayOf(dateOf(state.dayIso)));
        if(b.dataset.mode === 'day' && !state.dayIso) state.dayIso = todayIso();
        state.viewMode = b.dataset.mode; draw();
      };
    });
    const body = wrap.querySelector('.viewbody');
    if(state.viewMode === 'day' || state.viewMode === 'week') body.appendChild(renderWeekView({ student, classes, exams, tasks, external, rotation, studyEnabled, mode:state.viewMode, colors }));
    else if(state.viewMode === 'month') body.appendChild(monthView());
    else body.appendChild(agendaView());
  }

  function monthView(){
    const el = document.createElement('div');
    if(!state.monthIso) state.monthIso = todayIso().slice(0, 7);
    const [y, m] = state.monthIso.split('-').map(Number), today = todayIso();
    const shift = n=>{ const d = new Date(y, m - 1 + n, 1); state.monthIso = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2, '0')}`; draw(); };
    const cells = monthCells(y, m - 1);
    el.innerHTML = `<div class="weektools"><div class="row"><button class="btn small secondary" data-m="-1" aria-label="Previous month">‹</button>
        <button class="btn small secondary" data-m="0">This month</button><button class="btn small secondary" data-m="1" aria-label="Next month">›</button>
        <b class="weeklabel">${esc(new Date(y, m-1, 1).toLocaleDateString('en-GB', { month:'long', year:'numeric' }))}</b></div></div>
      <div class="monthgrid" role="grid">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>`<div class="mh">${d}</div>`).join('')}${cells.map(c=>{
        const k = dayMarks({ ...data(), iso:c.iso }), d = dateOf(c.iso);
        return `<button class="mday${c.inMonth ? '' : ' out'}${c.iso === today ? ' today' : ''}" data-iso="${c.iso}" aria-label="${esc(d.toDateString())}: ${k.classes} classes, ${k.exams} exams, ${k.tasks} tasks due">
          <span class="dnum">${d.getDate()}</span>
          ${k.exams ? `<span class="mk exam">${k.exams > 1 ? k.exams + ' exams' : 'Exam'}</span>` : ''}${k.tasks ? `<span class="mk task">${k.tasks} due</span>` : ''}
          ${k.classes ? `<span class="mk cls">${k.classes} class${k.classes > 1 ? 'es' : ''}</span>` : ''}</button>`; }).join('')}</div>`;
    el.querySelectorAll('[data-m]').forEach(b=>{ b.onclick = ()=>{ const n = Number(b.dataset.m); if(n === 0){ state.monthIso = todayIso().slice(0, 7); draw(); } else shift(n); }; });
    el.querySelectorAll('[data-iso]').forEach(b=>{ b.onclick = ()=>{ state.dayIso = b.dataset.iso; state.viewMode = 'day'; draw(); }; });
    return el;
  }

  function agendaView(){
    const el = document.createElement('div'); el.className = 'agenda';
    const span = state.agendaDays || 14, today = todayIso();
    const days = agendaFrom(data(), today, span);
    el.innerHTML = (days.map(d=>`<div class="agday"><div class="aghead">${d.iso === today ? 'Today <span class="muted">' + esc(formatDay(d.iso)) + '</span>' : esc(formatDay(d.iso))}</div>
      ${d.events.map(e=>{
        const c = e.kind === 'exam' ? { line:'#C1552E' } : e.kind === 'study' ? { line:'#6E9C7B' } : e.kind === 'task' ? { line:'#1F3D2E' } : e.kind === 'moodle' ? { line:'#F98012' } : colorOf(colors, e.code);
        const time = e.kind === 'task' ? (e.start != null ? fmt(e.start) : 'All day') : `${fmt(e.start)}–${fmt(e.end)}`;
        return `<div class="agrow ${e.kind}" style="border-left-color:${c.line}"><span class="agtime">${time}</span>
          <span class="agmain"><b>${esc(e.title)}${e.kind === 'exam' ? ' exam' : ''}</b>${e.kind === 'task' ? ` <span class="tag">${esc(dueLabel(e.task.due, today))}</span>` : ''}${e.sub && e.kind !== 'task' ? `<br><span class="muted">${esc(e.sub)}</span>` : ''}</span>
          ${e.kind === 'task' ? `<input type="checkbox" data-agdone="${esc(e.id)}" aria-label="Mark ${esc(e.title)} done">` : ''}</div>`; }).join('')}</div>`).join('')
      || `<div class="empty-state">Nothing in the next ${span} days.</div>`)
      + `<div class="row" style="margin-top:8px;"><button class="btn small secondary" id="agMore">Show ${span + 14 > 28 ? 'more' : 'two more weeks'}</button></div>`;
    el.querySelector('#agMore').onclick = ()=>{ state.agendaDays = span + 14; draw(); };
    el.querySelectorAll('[data-agdone]').forEach(c=>{ c.onchange = ()=>toggleTask(student, c.dataset.agdone, true); });
    return el;
  }

  draw();
  return wrap;
}
