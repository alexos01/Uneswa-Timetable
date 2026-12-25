import { campusName, countDuplicates, sb, scoped } from '../db.js';
import { render } from '../render.js';
import { state } from '../state.js';
import { esc } from '../util.js';
import { pendingProposals } from '../lib/groups.js';
import { lastImport } from '../ai-import.js';
import { timetablePdf } from '../timetable-pdf.js';

/* Admin overview: the campus at a glance, and what needs doing, each with a link to where it is done. */
export const pendingApprovals = ()=>(state.pendingRequests || 0) + (state.caps.v5 ? pendingProposals(state.programmes).length : 0);

/** What an admin should look at, most urgent first. Pure, so it can be tested on its own. */
export function todoItems({ requests = 0, groups = 0, dupes = 0, emptyCourses = 0, semester = '', hasPdf = true, modules = 0, lastImportAt = '' } = {}){
  const items = [];
  if(requests) items.push({ tab:'approvals', text:`${requests} role request${requests === 1 ? '' : 's'} waiting for you` });
  if(groups) items.push({ tab:'approvals', text:`${groups} group${groups === 1 ? '' : 's'} or staff timetable${groups === 1 ? '' : 's'} waiting for approval` });
  if(!modules) items.push({ tab:'aiimport', text:'No classes on the timetable yet. Import the released PDF with AI Import' });
  if(!semester) items.push({ tab:'settings', text:'The semester has no name yet' });
  if(dupes) items.push({ tab:'settings', text:`${dupes} duplicate entr${dupes === 1 ? 'y' : 'ies'} to clean up` });
  if(emptyCourses) items.push({ tab:'faculties', text:`${emptyCourses} course${emptyCourses === 1 ? ' has' : 's have'} no classes` });
  if(!hasPdf) items.push({ tab:'settings', text:'Students have no official timetable PDF to fall back on' });
  if(lastImportAt) items.push({ tab:'aiimport', text:`Check the last AI import (${new Date(lastImportAt).toLocaleString('en-GB', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' })}): fix or undo it there` });
  return items;
}

export function renderAdminOverview(){
  const card = document.createElement('div'); card.className = 'card'; card.id = 'adminOverview';
  const dupes = countDuplicates(state.modules, m=>[m.code, m.day, m.start_time, m.end_time, m.venue, m.programme_id].join('|'))
    + countDuplicates(state.exams, e=>[e.code, e.exam_date, e.start_time, e.end_time, e.venue, e.programme_id].join('|'));
  const used = new Set(state.modules.map(m=>m.programme_id));
  const courses = state.programmes.filter(p=>p.status !== 'pending');
  const items = todoItems({
    requests:state.pendingRequests || 0,
    groups:state.caps.v5 ? pendingProposals(state.programmes).length : 0,
    dupes, emptyCourses:courses.filter(p=>!used.has(p.id)).length,
    semester:state.meta.semester || '', hasPdf:!!timetablePdf() || !!(state.documents || []).length,
    modules:state.modules.length, lastImportAt:lastImport()?.at || '',
  });
  card.innerHTML = `<h2><span class="htitle">Overview${state.caps.campuses ? ` · ${esc(campusName(state.campusId))}` : ''}</span></h2>
    <div class="muted">${esc(state.meta.semester || 'Semester not named yet')}</div>
    <div class="statrow overviewstats">
      <div><b id="ovStudents">…</b><span>Students</span></div>
      <div><b>${state.modules.length}</b><span>Class sessions</span></div>
      <div><b>${state.exams.length}</b><span>Exams</span></div>
      <div><b>${courses.length}</b><span>Courses and groups</span></div>
      <div><b>${state.faculties.length}</b><span>Faculties</span></div>
      <div><b>${(state.announcements || []).length}</b><span>Announcements</span></div>
    </div>
    <h3 style="margin:14px 0 6px;">Needs your attention</h3>
    ${items.length ? `<ul class="todolist">${items.map(i=>`<li><button class="linkbtn" data-go="${i.tab}">${esc(i.text)}</button></li>`).join('')}</ul>`
      : '<div class="empty-state">Nothing waiting. The timetable is in good shape.</div>'}
    <div class="row" style="margin-top:12px;">
      <button class="btn" data-go="aiimport">Import a timetable PDF</button>
      ${state.caps.notices ? '<button class="btn secondary" data-go="notices">Post an announcement</button>' : ''}
      <button class="btn secondary" data-go="students">Find a student</button>
    </div>`;
  card.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click', ()=>{ state.adminTab = b.dataset.go; render(); }));
  scoped(sb.from('students').select('id', { count:'exact', head:true })).then(({ count, error })=>{
    const el = card.querySelector('#ovStudents');
    if(el) el.textContent = error || count == null ? '-' : String(count);
  });
  return card;
}
