import { saveStudent } from '../db.js';
import { render } from '../render.js';
import { state } from '../state.js';
import { esc, toast } from '../util.js';
import { TASK_TYPES, TYPE_LABEL, addTask, dueLabel, groupTasks, openCount, removeTask, updateTask } from '../lib/tasks.js';
import { colorOf } from '../lib/subjects.js';
import { isoOf } from '../lib/weekview.js';
import { formatDay } from '../lib/notices.js';

/* Tasks: homework, assignments and revision with a due date and progress. */
export const todayIso = ()=>isoOf(new Date());

export async function saveTasks(student, next){
  student.tasks = next;
  student.updated_at = new Date().toISOString();
  await saveStudent(student);
  render();
}
/** Tick or untick a task. Used by the task list, the Today card and the Agenda. */
export function toggleTask(student, id, done){
  return saveTasks(student, updateTask(student.tasks || [], id, { done })).catch(e=>toast(e.message));
}

export function taskChip(t, colors){
  if(!t.code) return '';
  const c = colorOf(colors, t.code);
  return `<span class="subjchip" style="background:${c.bg};border-color:${c.line}">${esc(t.code)}</span>`;
}

const GROUPS = [['overdue', 'Overdue'], ['today', 'Due today'], ['week', 'Next 7 days'], ['later', 'Later']];

export function renderTasks(student, { colors, codes }){
  const card = document.createElement('div'); card.className = 'card'; card.id = 'tasksCard';
  const tasks = student.tasks || [], today = todayIso(), g = groupTasks(tasks, today);
  const row = t=>`<div class="taskrow${t.done ? ' done' : ''}" data-task="${esc(t.id)}">
      <input type="checkbox" data-done="${esc(t.id)}" ${t.done ? 'checked' : ''} aria-label="Mark ${esc(t.title)} done">
      <div class="taskmain"><div class="tasktitle">${esc(t.title)} ${taskChip(t, colors)}<span class="tag">${esc(TYPE_LABEL[t.type] || 'Task')}</span></div>
        <div class="meta ${!t.done && t.due < today ? 'late' : ''}">${t.done ? 'Done' : esc(dueLabel(t.due, today))} · ${esc(formatDay(t.due))}${t.time ? ' ' + esc(t.time) : ''}${t.note ? ` · ${esc(t.note)}` : ''}</div>
        ${t.done ? '' : `<label class="progressrow">Progress <input type="range" min="0" max="100" step="25" value="${t.progress}" data-progress="${esc(t.id)}"><b>${t.progress}%</b></label>`}</div>
      <button class="btn small danger" data-deltask="${esc(t.id)}" aria-label="Delete ${esc(t.title)}">×</button></div>`;
  card.innerHTML = `<h2><span class="htitle">Tasks</span>${openCount(tasks) ? ` <span class="pill">${openCount(tasks)} open</span>` : ''}</h2>
    <div class="field"><label for="tkTitle">What needs doing?</label><input id="tkTitle" maxlength="100" placeholder="e.g. Chemistry lab report"></div>
    <div class="row">
      <select id="tkType" aria-label="Type">${TASK_TYPES.map(t=>`<option value="${t.id}">${t.label}</option>`).join('')}</select>
      <select id="tkCode" aria-label="Subject"><option value="">No subject</option>${codes.map(c=>`<option>${esc(c)}</option>`).join('')}</select>
      <input id="tkDue" type="date" aria-label="Due date" value="${today}"><input id="tkTime" type="time" aria-label="Due time (optional)">
      <button class="btn" id="tkAdd">Add task</button></div>
    <div id="tkList" style="margin-top:12px;">${tasks.length ? GROUPS.filter(([k])=>g[k].length).map(([k, label])=>
      `<div class="taskgroup ${k}"><div class="tghead">${label} <span class="muted">${g[k].length}</span></div>${g[k].map(row).join('')}</div>`).join('')
      + (g.done.length ? `<details class="taskgroup"><summary class="tghead">Done <span class="muted">${g.done.length}</span></summary>${g.done.map(row).join('')}</details>` : '')
      : '<div class="empty-state">No tasks yet. Add homework or an assignment with its due date.</div>'}</div>`;
  const q = s=>card.querySelector(s);
  q('#tkAdd').onclick = ()=>{
    try{ saveTasks(student, addTask(student.tasks || [], { title:q('#tkTitle').value, type:q('#tkType').value, code:q('#tkCode').value, due:q('#tkDue').value, time:q('#tkTime').value })); }
    catch(e){ toast(e.message); }
  };
  card.querySelectorAll('[data-done]').forEach(c=>{ c.onchange = ()=>toggleTask(student, c.dataset.done, c.checked); });
  card.querySelectorAll('[data-progress]').forEach(r=>{
    r.oninput = ()=>{ r.nextElementSibling.textContent = r.value + '%'; };
    r.onchange = ()=>saveTasks(student, updateTask(student.tasks, r.dataset.progress, { progress:Number(r.value), done:Number(r.value) === 100 })).catch(e=>toast(e.message));
  });
  card.querySelectorAll('[data-deltask]').forEach(b=>{ b.onclick = ()=>saveTasks(student, removeTask(student.tasks || [], b.dataset.deltask)); });
  return card;
}
