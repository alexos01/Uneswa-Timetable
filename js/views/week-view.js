import { WEEKDAYS } from '../lib/modules.js';
import { SNAP, addDays, buildEvents, clashingIds, dateOf, fmt, isoOf, layoutDay, mondayOf, moveBlock, resizeBlock, snap, timeRange, toMin, weekDays } from '../lib/weekview.js';
import { addBlock, updateBlock, removeBlock, validateBlock } from '../lib/studyplan.js';
import { saveStudent } from '../db.js';
import { render } from '../render.js';
import { state } from '../state.js';
import { esc, toast } from '../util.js';

/* The weekly timetable: classes, exams and (after migration 005) study blocks on one
   time axis, one week at a time. Study blocks can be dragged to another day or time,
   stretched by their bottom edge, and edited with a note. Click an empty spot to add one. */
const PX = 1; // pixels per minute
const LAYER_LABEL = { classes:'Classes', study:'Study plan', exams:'Exams', moodle:'Moodle' };
const KIND_CLASS = { class:'cell-mod', study:'cell-study', exam:'cell-exam', moodle:'cell-moodle' };

export function renderWeekView({ student, classes, exams, tasks = [], external = [], rotation = null, studyEnabled, mode = 'week', colors = new Map() }){
  const wrap = document.createElement('div'); wrap.className = 'weekview';
  if(!state.weekMonday) state.weekMonday = isoOf(mondayOf(new Date()));
  const dayMode = mode === 'day';
  if(dayMode && !state.dayIso) state.dayIso = isoOf(new Date());
  const layerKeys = [...(studyEnabled ? ['classes', 'study', 'exams'] : ['classes', 'exams']), ...(external.length ? ['moodle'] : [])];
  const plan = ()=>student.study_plan || [];
  const monday = ()=>dayMode ? mondayOf(dateOf(state.dayIso)) : dateOf(state.weekMonday);

  function draw(){
    const mon = monday();
    const layers = { classes:true, study:studyEnabled, exams:true, moodle:true, ...state.weekLayers };
    if(!studyEnabled) layers.study = false;
    const all = buildEvents({ classes, plan:plan(), exams, external, rotation, monday:mon });
    const shown = buildEvents({ classes, plan:plan(), exams, external, rotation, monday:mon, layers });
    const clash = clashingIds(all);
    const days = weekDays(mon).filter((d, i)=>dayMode ? d.iso === state.dayIso : (i < 5 || all.some(e=>e.day === d.name)));
    const range = timeRange(shown, { min:7*60, max:(studyEnabled ? 19 : 18)*60 });
    const height = (range.to - range.from) * PX;
    const last = addDays(mon, 6);
    const fmtDay = d=>d.toLocaleDateString('en-GB', { day:'numeric', month:'short' });
    const examCount = shown.filter(e=>e.kind === 'exam').length;

    wrap.innerHTML = `<div class="weektools">
        <div class="row"><button class="btn small secondary" data-nav="-1" aria-label="Previous ${dayMode ? 'day' : 'week'}">‹</button>
          <button class="btn small secondary" data-nav="0">${dayMode ? 'Today' : 'This week'}</button>
          <button class="btn small secondary" data-nav="1" aria-label="Next ${dayMode ? 'day' : 'week'}">›</button>
          <b class="weeklabel">${dayMode ? esc(dateOf(state.dayIso).toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'short', year:'numeric' })) : `${esc(fmtDay(mon))} – ${esc(fmtDay(last))} ${last.getFullYear()}`}</b></div>
        <div class="row">${exams.length ? '<button class="btn small secondary" data-nextexam>Next exam</button>' : ''}
          ${layerKeys.map(k=>`<label class="layer layer-${k}"><input type="checkbox" data-layer="${k}" ${layers[k] ? 'checked' : ''}> ${LAYER_LABEL[k]}</label>`).join('')}</div>
      </div>
      <div class="tablewrap"><table class="grid weekgrid${dayMode ? ' dayview' : ''}"><thead><tr><th class="timecol">Time</th>${days.map(d=>{ const due = tasks.filter(t=>!t.done && t.due === d.iso);
          return `<th>${d.name}<span class="daynum">${d.date.getDate()} ${d.date.toLocaleDateString('en-GB', { month:'short' })}</span>${due.map(t=>`<span class="duechip" title="Due: ${esc(t.title)}">Due · ${esc(t.title)}</span>`).join('')}</th>`; }).join('')}</tr></thead>
        <tbody><tr><td class="timecol" style="height:${height}px;position:relative;padding:0;">${hourLabels(range, height)}</td>
          ${days.map(d=>`<td class="daycol" data-day="${d.name}" style="height:${height}px;background-size:100% ${60*PX}px;"></td>`).join('')}</tr></tbody></table></div>
      <div class="grid-note">${studyEnabled ? 'Drag a green study block to move it, pull its bottom edge to stretch it, or click it to add a note. Click an empty spot to add one.' : ''}
        ${shown.length === 0 ? 'Nothing this week.' : ''}${examCount ? '' : (exams.length && layers.exams ? ' No exams this week. Use “Next exam” to find them.' : '')}</div>`;

    const cols = {}; wrap.querySelectorAll('td.daycol').forEach(td=>{ cols[td.dataset.day] = td; });
    for(const d of days){
      for(const e of layoutDay(shown.filter(x=>x.day === d.name))){
        cols[d.name].appendChild(eventEl(e, range, clash.has(e.id) && e.kind === 'study'));
      }
    }
    wire(range, days);
    if(state.focusBlock){
      const el = wrap.querySelector(`.cell-study[data-id="${CSS.escape(state.focusBlock)}"]`);
      if(el) el.focus();
      state.focusBlock = null;
    }
  }

  function hourLabels(range, height){
    let out = '';
    for(let m = range.from; m < range.to; m += 60) out += `<span class="hourlabel" style="top:${(m - range.from) * PX}px">${fmt(m)}</span>`;
    return out;
  }

  function eventEl(e, range, clashing){
    const el = document.createElement('div');
    el.className = `wk-ev ${KIND_CLASS[e.kind]}${clashing ? ' clash' : ''}`;
    el.style.top = `${(e.start - range.from) * PX}px`;
    el.style.height = `${Math.max(18, (e.end - e.start) * PX - 2)}px`;
    el.style.left = `calc(${e.lane / e.lanes * 100}% + 1px)`;
    el.style.width = `calc(${100 / e.lanes}% - 3px)`;
    const times = `${fmt(e.start)}–${fmt(e.end)}`;
    if(e.kind === 'class'){ const c = colors.get(e.title); if(c){ el.style.background = c.bg; el.style.borderColor = c.line; el.style.borderLeft = `4px solid ${c.line}`; } }
    if(e.kind === 'class') el.innerHTML = `<b>${esc(e.title)}</b>${esc(times)} · ${esc(e.sub)}${e.extra ? `<br><span class="muted">${esc(e.extra)}</span>` : ''}`;
    else if(e.kind === 'exam') el.innerHTML = `<b>${esc(e.title)} exam</b>${esc(times)}<br>${esc(e.sub)}`;
    else if(e.kind === 'moodle') el.innerHTML = `<b>${esc(e.title)}</b>${esc(times)}<br><span class="muted">Moodle · ${esc(e.sub)}</span>`;
    else {
      el.dataset.id = e.id; el.tabIndex = 0; el.setAttribute('role', 'button');
      el.setAttribute('aria-label', `Study block ${e.title}, ${e.day} ${times}. Enter to edit, arrow keys to move.`);
      el.innerHTML = `<b>${esc(e.title)}</b>${esc(times)}${e.sub ? `<br><span class="note">${esc(e.sub)}</span>` : ''}${clashing ? '<span class="clashtag" title="Overlaps a class or exam" aria-label="Overlaps a class or exam">!</span>' : ''}<span class="rs" aria-hidden="true"></span>`;
    }
    return el;
  }

  async function savePlan(next, focusId){
    student.study_plan = next;
    student.updated_at = new Date().toISOString();
    state.focusBlock = focusId || null;
    render();
    await saveStudent(student);
  }

  function wire(range, days){
    wrap.querySelectorAll('[data-nav]').forEach(b=>{
      b.onclick = ()=>{
        const n = Number(b.dataset.nav);
        if(dayMode) state.dayIso = n === 0 ? isoOf(new Date()) : isoOf(addDays(dateOf(state.dayIso), n));
        else state.weekMonday = n === 0 ? isoOf(mondayOf(new Date())) : isoOf(addDays(monday(), 7 * n));
        draw();
      };
    });
    const ne = wrap.querySelector('[data-nextexam]');
    if(ne) ne.onclick = ()=>{
      const today = isoOf(new Date());
      const e = exams.find(x=>x.exam_date >= today) || exams[0];
      if(e?.exam_date){ state.weekMonday = isoOf(mondayOf(dateOf(e.exam_date))); state.dayIso = e.exam_date; state.weekLayers = { ...state.weekLayers, exams:true }; draw(); }
    };
    wrap.querySelectorAll('[data-layer]').forEach(c=>{
      c.onchange = ()=>{ state.weekLayers = { ...state.weekLayers, [c.dataset.layer]: c.checked }; draw(); };
    });
    if(!studyEnabled) return;

    const minuteAt = (td, clientY)=>range.from + (clientY - td.getBoundingClientRect().top) / PX;
    wrap.querySelectorAll('td.daycol').forEach(td=>{
      td.onclick = ev=>{
        if(ev.target !== td) return;
        const start = Math.min(range.to - 60, Math.max(range.from, Math.floor(minuteAt(td, ev.clientY) / SNAP) * SNAP));
        openEditor({ title:'', day:td.dataset.day, start:fmt(start), end:fmt(start + 60), note:'' });
      };
    });
    wrap.querySelectorAll('.cell-study').forEach(el=>{
      const block = plan().find(b=>b.id === el.dataset.id);
      if(!block) return;
      el.onpointerdown = ev=>{ if(ev.button === 0 || ev.pointerType === 'touch') startDrag(ev, el, block, range, ev.target.classList.contains('rs') ? 'resize' : 'move'); };
      el.onkeydown = ev=>{
        const step = { ArrowUp:-SNAP, ArrowDown:SNAP }[ev.key];
        if(ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault(); openEditor(block); return; }
        let next = null;
        if(step && ev.shiftKey) next = resizeBlock(block, toMin(block.end) + step);
        else if(step) next = moveBlock(block, { day:block.day, start:toMin(block.start) + step });
        else if(ev.key === 'ArrowLeft' || ev.key === 'ArrowRight'){
          const i = WEEKDAYS.indexOf(block.day) + (ev.key === 'ArrowLeft' ? -1 : 1);
          if(i >= 0 && i < 7) next = moveBlock(block, { day:WEEKDAYS[i], start:toMin(block.start) });
        }
        if(!next) return;
        ev.preventDefault();
        savePlan(updateBlock(plan(), block.id, next), block.id).catch(e=>toast(e.message));
      };
    });
  }

  function startDrag(ev, el, block, range, mode){
    ev.preventDefault();
    el.setPointerCapture?.(ev.pointerId);
    const cols = [...wrap.querySelectorAll('td.daycol')];
    const home = cols.find(c=>c.contains(el));
    const homeRect = home.getBoundingClientRect(), startMin = toMin(block.start), len = toMin(block.end) - startMin;
    const grab = ev.clientY - homeRect.top - (startMin - range.from) * PX; // where inside the block it was grabbed
    let moved = false, target = null;
    const onMove = m=>{
      if(!moved && Math.hypot(m.clientX - ev.clientX, m.clientY - ev.clientY) < 5) return;
      moved = true; el.classList.add('dragging');
      if(mode === 'resize'){
        target = resizeBlock(block, range.from + (m.clientY - homeRect.top) / PX);
        el.style.height = `${Math.max(18, (toMin(target.end) - startMin) * PX - 2)}px`;
      }else{
        const col = cols.find(c=>{ const r = c.getBoundingClientRect(); return m.clientX >= r.left && m.clientX < r.right; }) || home;
        const wanted = range.from + (m.clientY - col.getBoundingClientRect().top - grab) / PX;
        target = moveBlock(block, { day:col.dataset.day, start:Math.max(range.from, Math.min(range.to - len, wanted)) });
        el.style.transform = `translate(${col.getBoundingClientRect().left - homeRect.left}px, ${(toMin(target.start) - startMin) * PX}px)`;
      }
    };
    const onUp = ()=>{
      el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onCancel);
      el.classList.remove('dragging');
      if(!moved){ openEditor(block); return; }
      if(target) savePlan(updateBlock(plan(), block.id, target), block.id).catch(e=>toast(e.message));
    };
    const onCancel = ()=>{ el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onCancel); draw(); };
    el.addEventListener('pointermove', onMove); el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onCancel);
  }

  /** Add or edit one study block in a small dialog. `block.id` present means edit. */
  function openEditor(block){
    const editing = !!block.id;
    const dlg = document.createElement('dialog'); dlg.className = 'spdialog';
    dlg.innerHTML = `<form method="dialog" class="spform"><h3>${editing ? 'Edit study block' : 'New study block'}</h3>
      <div class="field"><label for="edTitle">What will you study?</label><input id="edTitle" maxlength="80" value="${esc(block.title)}"></div>
      <div class="row"><select id="edDay" aria-label="Day">${WEEKDAYS.map(d=>`<option ${d === block.day ? 'selected' : ''}>${d}</option>`).join('')}</select>
        <input id="edStart" type="time" aria-label="Start" value="${esc(block.start)}"><input id="edEnd" type="time" aria-label="End" value="${esc(block.end)}"></div>
      <div class="field"><label for="edNote">Note (optional)</label><textarea id="edNote" maxlength="300" style="min-height:70px;font-family:inherit;">${esc(block.note || '')}</textarea></div>
      <div class="row"><button class="btn" id="edSave" value="save">Save</button><button class="btn secondary" value="cancel">Cancel</button>
        ${editing ? '<button class="btn danger" id="edDelete" type="button" style="margin-left:auto;">Delete</button>' : ''}</div></form>`;
    document.body.appendChild(dlg);
    const q = s=>dlg.querySelector(s), close = ()=>{ dlg.close(); dlg.remove(); };
    dlg.addEventListener('cancel', ()=>dlg.remove());
    q('button[value=cancel]').onclick = e=>{ e.preventDefault(); close(); };
    q('#edSave').onclick = async e=>{
      e.preventDefault();
      const fields = { title:q('#edTitle').value, day:q('#edDay').value, start:q('#edStart').value, end:q('#edEnd').value, note:q('#edNote').value };
      try{
        const next = editing ? updateBlock(plan(), block.id, fields) : addBlock(plan(), fields);
        close(); await savePlan(next, editing ? block.id : null);
      }catch(err){ toast(err.message); }
    };
    const del = q('#edDelete');
    if(del) del.onclick = async ()=>{ close(); await savePlan(removeBlock(plan(), block.id)); };
    dlg.showModal(); q('#edTitle').focus();
  }

  draw();
  return wrap;
}
