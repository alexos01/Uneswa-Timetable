import { sb, withCampus } from '../db.js';
import { render } from '../render.js';
import { state } from '../state.js';
import { esc, toast } from '../util.js';
import { WEEKDAYS, sortSessions } from '../lib/modules.js';
import { KIND_LABEL, STATUS_LABEL, kindOf, statusOf } from '../lib/levels.js';
import { pendingProposals, proposalRow, validateGroupSession, validateProposal } from '../lib/groups.js';

/* Other groups & staff timetables.
   Lecturers and class reps propose a student group or a staff timetable and fill in its
   sessions (each names its lecturer). It stays hidden from students until a campus admin
   approves it. */

const sessionsOf = id=>sortSessions(state.modules.filter(m=>m.programme_id === id));
const sessionLine = s=>`${esc(s.code)} · ${esc(String(s.day || '').slice(0,3))} ${esc(s.start_time)}${s.end_time ? '–' + esc(s.end_time) : ''} · ${esc(s.venue || 'TBC')} · ${esc(s.lecturer || '')}`;

/** Staff: propose a group or staff timetable, and manage the ones you proposed. */
export function renderMyGroups(){
  const wrap = document.createElement('div');
  if(!state.caps.v5) return wrap;
  const mine = state.programmes.filter(p=>p.created_by === state.session.user.id && kindOf(p) !== 'course');

  const form = document.createElement('div'); form.className = 'card';
  form.innerHTML = `<h2><span class="htitle">Propose a group or staff timetable</span></h2>
    <div class="muted" style="margin-bottom:10px;">For a student group, a repeat class or your own week. Students see it once a campus admin approves it.</div>
    <div class="field"><label for="grName">Name</label><input id="grName" maxlength="140" placeholder="e.g. Repeat group, Chemistry practicals"></div>
    <div class="field"><label for="grKind">Type</label><select id="grKind"><option value="group">${KIND_LABEL.group}</option><option value="staff">${KIND_LABEL.staff}</option></select></div>
    <div class="field"><label for="grNote">Note for the admin (optional)</label><input id="grNote" maxlength="500"></div>
    <button class="btn" id="grCreate">Create</button>`;
  form.querySelector('#grCreate').onclick = async ()=>{
    const input = { name:form.querySelector('#grName').value, kind:form.querySelector('#grKind').value, note:form.querySelector('#grNote').value };
    const err = validateProposal(input);
    if(err){ toast(err); return; }
    const { data, error } = await sb.from('programmes').insert(proposalRow(input, { campusId:state.campusId, userId:state.session.user.id })).select().single();
    if(error){ toast('Could not create: ' + error.message); return; }
    state.programmes.push(data); toast('Created. Add its sessions below.'); render();
  };
  wrap.appendChild(form);

  const list = document.createElement('div'); list.className = 'card';
  list.innerHTML = `<h2><span class="htitle">Your groups and staff timetables</span> <span class="pill">${mine.length}</span></h2>` +
    (mine.length ? mine.map(p=>groupBlock(p)).join('') : '<div class="empty-state">Nothing proposed yet.</div>');
  mine.forEach(p=>wireGroup(list, p));
  wrap.appendChild(list);
  return wrap;
}

function groupBlock(p){
  const status = statusOf(p), editable = status !== 'approved';
  return `<div class="coursegroup" data-group="${esc(p.id)}">
    <div class="cgtitle">${esc(p.name)} <span class="tag">${esc(KIND_LABEL[kindOf(p)])}</span> <span class="tag">${esc(STATUS_LABEL[status])}</span></div>
    ${p.note ? `<div class="muted">${esc(p.note)}</div>` : ''}
    ${sessionsOf(p.id).map(s=>`<div class="row" style="justify-content:space-between;margin:4px 0;"><span>${sessionLine(s)}</span>
      ${status === 'pending' ? `<button class="btn small danger" data-delsess="${esc(s.id)}">Remove</button>` : ''}</div>`).join('') || '<div class="muted">No sessions yet.</div>'}
    ${status === 'pending' ? `<div class="row" style="margin-top:8px;">
      <input data-f="code" placeholder="Code or title" aria-label="Code or title" style="width:130px;">
      <select data-f="day" aria-label="Day">${WEEKDAYS.slice(0, 6).map(d=>`<option>${d}</option>`).join('')}</select>
      <input data-f="start_time" type="time" aria-label="Start"><input data-f="end_time" type="time" aria-label="End">
      <input data-f="venue" placeholder="Venue" aria-label="Venue" style="width:110px;">
      <input data-f="lecturer" placeholder="Lecturer (required)" aria-label="Lecturer" style="width:150px;">
      <button class="btn small" data-addsess>Add session</button></div>` : ''}
    ${editable ? `<div class="row" style="margin-top:8px;"><button class="btn small danger" data-withdraw>${status === 'pending' ? 'Withdraw' : 'Delete'}</button></div>` : ''}
  </div>`;
}

function wireGroup(root, p){
  const el = root.querySelector(`[data-group="${CSS.escape(p.id)}"]`);
  const add = el.querySelector('[data-addsess]');
  if(add) add.onclick = async ()=>{
    const s = {}; el.querySelectorAll('[data-f]').forEach(i=>{ s[i.getAttribute('data-f')] = i.value.trim(); });
    const err = validateGroupSession(s);
    if(err){ toast(err); return; }
    const { data, error } = await sb.from('modules').insert(withCampus({ ...s, end_time:s.end_time || null, venue:s.venue || null, programme_id:p.id })).select().single();
    if(error){ toast('Could not add: ' + error.message); return; }
    state.modules.push(data); render();
  };
  el.querySelectorAll('[data-delsess]').forEach(b=>{
    b.onclick = async ()=>{
      const id = b.getAttribute('data-delsess');
      const { error } = await sb.from('modules').delete().eq('id', id);
      if(error){ toast(error.message); return; }
      state.modules = state.modules.filter(m=>m.id !== id); render();
    };
  });
  const wd = el.querySelector('[data-withdraw]');
  if(wd) wd.onclick = async ()=>{
    if(!confirm('Delete this timetable and its sessions?')) return;
    const { error } = await sb.from('programmes').delete().eq('id', p.id);
    if(error){ toast(error.message); return; }
    state.programmes = state.programmes.filter(x=>x.id !== p.id);
    state.modules = state.modules.filter(m=>m.programme_id !== p.id); render();
  };
}

/** Admin: approve or reject what staff proposed. */
export function renderAdminApprovals(){
  const card = document.createElement('div'); card.className = 'card';
  if(!state.caps.v5){
    card.innerHTML = `<div class="infobox">Groups and staff timetables switch on once <code>supabase/migrations/005_levels_groups_study_documents.sql</code> has been run in the Supabase SQL editor.</div>`;
    return card;
  }
  const pending = pendingProposals(state.programmes);
  card.innerHTML = `<h2><span class="htitle">Groups &amp; staff timetables waiting for approval</span> <span class="pill">${pending.length}</span></h2>` +
    (pending.map(p=>`<div class="coursegroup">
      <div class="cgtitle">${esc(p.name)} <span class="tag">${esc(KIND_LABEL[kindOf(p)])}</span></div>
      ${p.note ? `<div class="muted">${esc(p.note)}</div>` : ''}
      ${sessionsOf(p.id).map(s=>`<div>${sessionLine(s)}</div>`).join('') || '<div class="warnbox">No sessions yet.</div>'}
      <div class="row" style="margin-top:8px;"><button class="btn small" data-approve="${esc(p.id)}">Approve</button>
        <button class="btn small danger" data-reject="${esc(p.id)}">Reject</button></div></div>`).join('')
      || '<div class="empty-state">Nothing is waiting.</div>');
  const decide = async (id, status)=>{
    const { data, error } = await sb.from('programmes').update({ status }).eq('id', id).select();
    if(error || !data?.length){ toast('Could not update: ' + (error?.message || 'not allowed')); return; }
    Object.assign(state.programmes.find(p=>p.id === id) || {}, data[0]);
    toast(status === 'approved' ? 'Approved. Students can now pick it.' : 'Rejected'); render();
  };
  card.querySelectorAll('[data-approve]').forEach(b=>b.onclick = ()=>decide(b.getAttribute('data-approve'), 'approved'));
  card.querySelectorAll('[data-reject]').forEach(b=>b.onclick = ()=>decide(b.getAttribute('data-reject'), 'rejected'));
  return card;
}
