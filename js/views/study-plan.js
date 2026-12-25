import { saveStudent } from '../db.js';
import { render } from '../render.js';
import { state } from '../state.js';
import { esc, toast } from '../util.js';
import { WEEKDAYS, mergeSessions } from '../lib/modules.js';
import { addBlock, clashesWith, plannedMinutes, removeBlock, sortPlan } from '../lib/studyplan.js';

/* My study plan: the student's own blocks of study time, kept on their record.
   A block that overlaps one of their classes is flagged but still allowed. */
export function renderStudyPlan(student){
  const card = document.createElement('div'); card.className = 'card'; card.id = 'studyPlanCard';
  const plan = sortPlan(student.study_plan || []);
  const classes = mergeSessions(state.modules.filter(m=>(student.module_ids || []).includes(m.id)));
  const hours = Math.round(plannedMinutes(plan) / 6) / 10;
  card.innerHTML = `<h2><span class="htitle">My study plan</span>${plan.length ? ` <span class="pill">${hours} h a week</span>` : ''}</h2>
    <div class="muted" style="margin-bottom:10px;">Block out time to study. It is yours alone and is not shown to anyone else. You can also drag blocks around the weekly timetable above.</div>
    <div class="field"><label for="spTitle">What will you study?</label><input id="spTitle" maxlength="80" placeholder="e.g. Revise CHE301 notes"></div>
    <div class="field"><label for="spNote">Note (optional)</label><input id="spNote" maxlength="300" placeholder="e.g. chapters 3 and 4"></div>
    <div class="row">
      <select id="spDay" aria-label="Day">${WEEKDAYS.map(d=>`<option>${d}</option>`).join('')}</select>
      <input id="spStart" type="time" aria-label="Start" value="16:00"><input id="spEnd" type="time" aria-label="End" value="17:00">
      <button class="btn" id="spAdd">Add block</button>
    </div>
    <div id="spList" style="margin-top:12px;">${plan.length ? plan.map(b=>{
      const clash = clashesWith(b, classes);
      return `<div class="modrow" data-block="${esc(b.id)}"><div><div class="code">${esc(b.title)}</div>
        <div class="meta">${esc(b.day)} ${esc(b.start)}–${esc(b.end)}${b.note ? ` · ${esc(b.note)}` : ''}</div>
        ${clash.length ? `<div class="warnbox" style="margin-top:6px;">Overlaps ${esc(clash.map(c=>c.code).join(', '))}</div>` : ''}</div>
        <button class="btn small danger" data-del="${esc(b.id)}" aria-label="Remove ${esc(b.title)}">Remove</button></div>`;
    }).join('') : '<div class="empty-state">No study blocks yet.</div>'}</div>`;
  const q = s=>card.querySelector(s);
  q('#spAdd').onclick = async ()=>{
    try{
      student.study_plan = addBlock(student.study_plan || [], { title:q('#spTitle').value, day:q('#spDay').value, start:q('#spStart').value, end:q('#spEnd').value, note:q('#spNote').value });
    }catch(e){ toast(e.message); return; }
    student.updated_at = new Date().toISOString();
    render(); toast('Study block added'); await saveStudent(student);
  };
  card.querySelectorAll('[data-del]').forEach(b=>{
    b.onclick = async ()=>{
      student.study_plan = removeBlock(student.study_plan || [], b.getAttribute('data-del'));
      student.updated_at = new Date().toISOString();
      render(); await saveStudent(student);
    };
  });
  return card;
}
