import { campusName, fetchAllRows, sb } from '../db.js';
import { courseCodes, courseInfo, courseTitle } from '../lib/courses.js';
import { parseCsv, templateHeader, timetableRows, toCsv } from '../lib/csv.js';
import { DAYS, HOURS, awayText, baseCode, classesFrom, fillLecturers, findClashes, fixClashes, isAway, lecturerRows, lecturerWeek, nextSemester, overlapNow, parseAway, publishDiff, rowsFrom, suggestSlots, teaches, toMin, toTime, toggleAway } from '../lib/scheduler.js';
import { saveText } from '../platform.js';
import { facName, progName, state } from '../state.js';
import { esc, toast } from '../util.js';

/* Make timetable (migration 011): an admin starts from an earlier timetable, says who teaches what and when
   they are away, sorts out the clashes, and publishes. Drafts are private to the campus's admins. */

// Kept here, not in the page: a live update elsewhere redraws the page, and the work must survive it.
const fresh = campus=>({ campus, plans:null, staff:[], plan:null, view:'clashes', dirty:false, undo:null, editing:null, week:null, edit:null, q:'', day:'', course:'', who:{ day:'Monday', start:'08:00', hours:1, code:'' }, diff:null, msg:'' });
let M = fresh('');
let box = null, timer = null, saving = Promise.resolve();

const n = (x, one, many = one + 's')=>`${Number(x).toLocaleString('en-GB')} ${x === 1 ? one : many}`;
const date = iso=>new Date(iso).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' });
const must = ({ data, error })=>{ if(error) throw error; return data; };
const courses = ()=>state.programmes.filter(p=>(p.kind || 'course') === 'course');
const isCourse = id=>courses().some(p=>p.id === id);
const active = ()=>M.plan.classes.filter(c=>!c.skip);
const clashes = ()=>findClashes(M.plan.classes, M.staff, M.plan.accepted);
const options = (list, picked)=>list.map(([v, label])=>`<option value="${esc(v)}" ${v === picked ? 'selected' : ''}>${esc(label)}</option>`).join('');
const same = x=>[x, x];
const input = 'style="padding:8px;border:1px solid var(--line);border-radius:8px;"';
const when = c=>`${c.day} ${c.start}–${c.end}`;
const titled = code=>`<b>${esc(code)}</b>${courseTitle(code) ? ` <span class="muted">${esc(courseTitle(code))}</span>` : ''}`;

addEventListener('beforeunload', e=>{ if(M.dirty) e.preventDefault(); });

async function load(){
  M = fresh(state.campusId);
  const [plans, staff] = await Promise.all([
    sb.from('timetable_plans').select('id,name,kind,rev,published_at,updated_at').eq('campus_id', M.campus).order('updated_at', { ascending:false }),
    fetchAllRows('teaching_staff', 'name', true, q=>q.eq('campus_id', M.campus)),
  ]);
  M.plans = must(plans); M.staff = staff;
}

/* Saving: a few seconds after the last change. `rev` stops two admins overwriting each other. */
function changed(){
  M.dirty = true; M.diff = null; M.msg = '';
  clearTimeout(timer); timer = setTimeout(save, 2500);
}
function save(){
  clearTimeout(timer);
  const m = M;
  saving = saving.then(async ()=>{
    if(!m.dirty || !m.plan) return true;
    m.dirty = false;
    try{
      const rows = must(await sb.from('timetable_plans').update({ data:{ classes:m.plan.classes, accepted:m.plan.accepted }, rev:m.plan.rev + 1, updated_at:new Date().toISOString() }).eq('id', m.plan.id).eq('rev', m.plan.rev).select('id'));
      if(!rows.length){ m.msg = 'Another admin changed this draft, so your last changes were not saved. Close it and open it again.'; draw(); return false; }
      m.plan.rev++; status(); return true;
    }catch(err){ m.dirty = true; m.msg = 'Not saved: ' + err.message; status(); return false; }
  });
  status();
  return saving;
}
function status(){
  const el = box?.querySelector('#mkSaved');
  if(el) el.textContent = M.msg || (M.dirty ? 'Saving soon…' : 'Saved');
}

/* Starting a draft */
async function sourceClasses(from, file){
  if(from === 'csv'){
    if(!file) throw new Error('Choose the CSV file first');
    const { rows, errors } = timetableRows(parseCsv(await file.text()), 'modules');
    const byName = new Map(courses().map(p=>[p.name.toLowerCase(), p.id])), unknown = new Set();
    const known = rows.filter(r=>byName.has(r.prog.toLowerCase()) || (unknown.add(r.prog), false));
    if(!known.length) throw new Error(rows.length ? 'None of the courses in that file are on this campus. Add them under Faculties & Courses first.' : 'No classes could be read from that file');
    return { classes:classesFrom(known.map(r=>({ code:r.code, day:r.a, start_time:r.start, end_time:r.end, venue:r.venue, lecturer:r.lecturer, programme_id:byName.get(r.prog.toLowerCase()) }))),
      note:[errors.length && `${n(errors.length, 'line')} could not be read`, unknown.size && `left out courses not on this campus: ${[...unknown].slice(0, 5).join(', ')}${unknown.size > 5 ? '…' : ''}`].filter(Boolean).join('; ') };
  }
  if(from === 'live' || from === 'next') return { classes:classesFrom(liveRows(state.modules)), note:'' };
  const { data } = must(await sb.from('timetable_plans').select('data').eq('id', from).single());
  return { classes:data.rows ? classesFrom(data.rows.filter(r=>isCourse(r.programme_id))) : structuredClone(data.classes || []), note:'' };
}
const liveRows = rows=>rows.filter(r=>isCourse(r.programme_id));

async function start(){
  const q = x=>box.querySelector(x), name = q('#mkName').value.trim(), swap = q('#mkSwap').checked;
  if(!name){ toast('Give the new timetable a name, such as Semester 2 2026/2027'); return; }
  try{
    let { classes, note } = await sourceClasses(q('#mkFrom').value, q('#mkFile').files[0]);
    if(!classes.length){ toast('There are no classes in that timetable'); return; }
    if(swap) classes = nextSemester(classes, c=>!!courseInfo(c));
    // Lecturers already named are treated as the app's own guess, so the lecturer list decides.
    if(M.staff.length) classes = fillLecturers(classes, M.staff);
    const row = must(await sb.from('timetable_plans').insert({ campus_id:M.campus, name, kind:'draft', data:{ classes, accepted:[] } }).select('id,name,kind,rev,published_at,updated_at').single());
    M.plans.unshift(row);
    M.plan = { ...row, rev:row.rev || 1, classes, accepted:[] }; M.undo = null; M.diff = null;
    M.view = classes.some(c=>c.skip) ? 'aside' : 'clashes';
    draw(); toast(note ? `Draft started; ${note}` : 'Draft started. Students can\'t see it until you publish.');
  }catch(err){ console.warn(err); toast('Could not start the draft: ' + err.message); }
}
async function open(id){
  try{
    const row = must(await sb.from('timetable_plans').select('*').eq('id', id).single());
    M.plan = { id:row.id, name:row.name, rev:row.rev, published_at:row.published_at, classes:row.data.classes || [], accepted:row.data.accepted || [] };
    M.view = 'clashes'; M.undo = null; M.diff = null; M.editing = null; M.msg = ''; draw();
  }catch(err){ toast('Could not open it: ' + err.message); }
}
async function removePlan(id){
  const p = M.plans.find(x=>x.id === id);
  if(!confirm(`Delete "${p.name}"? The live timetable is not affected, but this copy can't be brought back.`)) return;
  const { error } = await sb.from('timetable_plans').delete().eq('id', id);
  if(error){ toast('Could not delete it: ' + error.message); return; }
  M.plans = M.plans.filter(x=>x.id !== id); draw();
}

/* Drawing */
export async function renderAdminMake(){
  const el = document.createElement('div'); el.id = 'makeTimetable';
  if(M.campus !== state.campusId || !M.plans){
    if(M.dirty) await save();
    try{ await load(); }
    catch(err){ M.plans = null; el.innerHTML = `<div class="card"><div class="warnbox">Could not load the drafts: ${esc(err.message)}</div></div>`; return el; }
  }
  box = el; draw();
  return el;
}
function draw(){
  if(!box) return;
  const y = window.scrollY;
  box.innerHTML = `${M.plan ? planCard() : startCard()}${staffCard()}`;
  bind(); status();
  window.scrollTo(0, y);
}

function startCard(){
  const saved = M.plans.filter(p=>p.kind === 'saved'), drafts = M.plans.filter(p=>p.kind === 'draft');
  return `<div class="card"><h2><span class="htitle">Make a timetable</span></h2>
    <div class="muted" style="margin-bottom:12px;">Start from an earlier timetable instead of a blank page. Set who teaches what below, let the app sort out the clashes, then publish. Students see nothing until you do.</div>
    <div class="formgrid">
      <div class="field"><label for="mkFrom">Start from</label><select id="mkFrom">
        <option value="live">The timetable students see now${state.meta.semester ? ` (${esc(state.meta.semester)})` : ''}</option>
        ${options(M.plans.map(p=>[p.id, `${p.kind === 'saved' ? 'Earlier: ' : 'Draft: '}${p.name}`]), '')}
        <option value="csv">A CSV file of an old timetable</option></select></div>
      <div class="field"><label for="mkName">Name of the new timetable</label><input id="mkName" maxlength="80" placeholder="e.g. Semester 2 2026/2027"></div>
    </div>
    <div class="field" id="mkFileRow" hidden><label for="mkFile">CSV file</label><input id="mkFile" type="file" accept=".csv,text/csv"><div class="muted" style="margin-top:4px;">Columns: ${templateHeader('modules').join(', ')}, and Lecturer if you have it.</div></div>
    <label class="row" style="font-size:13px;margin-bottom:12px;"><input type="checkbox" id="mkSwap"> It is for the other semester: swap each module for its partner in the UNESWA Calendar (LAW303 becomes LAW304)</label>
    <button class="btn terracotta" id="mkStart" type="button">Start draft</button>
    ${drafts.length ? `<div class="subhead">Your drafts</div>${drafts.map(planLine).join('')}` : ''}
    ${saved.length ? `<div class="subhead">Earlier timetables</div>${saved.map(planLine).join('')}` : ''}</div>`;
}
const planLine = p=>`<div class="kv"><span><b>${esc(p.name)}</b><br><span class="muted">${p.published_at ? `Published ${date(p.published_at)}` : p.kind === 'saved' ? `Kept ${date(p.updated_at)}` : `Changed ${date(p.updated_at)}`}</span></span>
  <span class="row">${p.kind === 'draft' ? `<button class="btn small" data-open="${esc(p.id)}" type="button">Open</button>` : ''}<button class="btn small secondary danger" data-delplan="${esc(p.id)}" type="button">Delete</button></span></div>`;

function planCard(){
  const list = clashes(), on = active(), aside = new Set(M.plan.classes.filter(c=>c.skip).map(c=>baseCode(c.was || c.code))), none = on.filter(c=>!c.lecturer).length;
  const views = [['clashes', `Clashes (${list.length})`], ...(aside.size ? [['aside', `Modules to choose (${aside.size})`]] : []), ['classes', 'All classes'], ['publish', 'Publish']];
  if(!views.some(v=>v[0] === M.view)) M.view = 'clashes';
  return `<div class="card" id="mkPlan"><h2><span class="htitle">${esc(M.plan.name)}</span> <span class="muted" id="mkSaved" role="status"></span><span class="row"><button class="btn small secondary" id="mkClose" type="button">Close draft</button></span></h2>
    <div class="row" id="mkCounts" style="margin-bottom:12px;gap:18px;"><span><b>${n(on.length, 'class', 'classes')}</b></span><span><b>${list.length}</b> ${list.length === 1 ? 'clash' : 'clashes'}</span><span><b>${none}</b> without a lecturer</span></div>
    ${none && M.staff.length ? `<div class="infobox">${on.some(c=>!c.lecturer && M.staff.some(l=>teaches(l, c.code))) ? `${n(none, 'class has', 'classes have')} no lecturer. <button class="linkbtn" id="mkFill" type="button">Fill in from the lecturer list</button>` : `Nobody on the lecturer list teaches ${(x=>x.slice(0, 8).join(', ') + (x.length > 8 ? ` and ${x.length - 8} more` : ''))([...new Set(on.filter(c=>!c.lecturer).map(c=>baseCode(c.code)))].sort())}.`}</div>` : ''}
    <div class="admintabs">${views.map(([id, label])=>`<button data-view="${id}" type="button" class="${M.view === id ? 'active' : ''}">${label}</button>`).join('')}</div>
    ${M.view === 'aside' ? asideView() : M.view === 'classes' ? classesView() : M.view === 'publish' ? publishView(list) : clashView(list)}</div>`;
}

const WHY = { lecturer:c=>`${esc(c.a.lecturer)} is in two places`, room:c=>`${esc(c.a.venue)} is used twice`, away:c=>`${esc(c.a.lecturer)} is not available` };
function clashView(list){
  const shown = list.slice(0, 60);
  return `<div class="row" style="margin-bottom:10px;">
      ${list.length ? '<button class="btn terracotta" id="mkFix" type="button">Fix clashes for me</button>' : ''}
      ${M.undo ? `<button class="btn secondary" id="mkUndo" type="button">Undo the last fix (${n(M.undo.changes.length, 'change')})</button>` : ''}</div>
    ${M.undo ? `<details style="margin-bottom:12px;"><summary>What the last fix changed</summary>${M.undo.changes.slice(0, 200).map(c=>`<div class="muted"><b>${esc(c.code)}</b> ${esc(c.from)} → ${esc(c.to)}</div>`).join('')}</details>` : ''}
    ${list.length ? '' : `<div class="empty-state">No clashes.${M.staff.length ? '' : ' Add your lecturers below, so the app can also check that nobody is in two places.'}</div>`}
    ${shown.map(c=>`<div class="kv" data-clash="${esc(c.key)}"><span><b>${WHY[c.type](c)}</b> on ${esc(c.a.day)} at ${esc(c.a.start)}<br>
        <span class="muted">${[c.a, c.b].filter(Boolean).map(x=>`${esc(x.code)} (${esc(x.start)}–${esc(x.end)}, ${esc(x.venue || 'no room')})`).join(' and ')}</span></span>
      <span class="row">${[c.a, c.b].filter(Boolean).map(x=>`<button class="btn small secondary" data-edit="${x.id}" type="button">Move ${esc(x.code)}${c.b && c.a.code === c.b.code ? ` (${esc(x.venue || x.start)})` : ''}</button>`).join('')}<button class="linkbtn" data-accept="${esc(c.key)}" type="button">It's fine</button></span></div>${editorFor([c.a, c.b])}`).join('')}
    ${list.length > shown.length ? `<div class="muted" style="margin-top:8px;">and ${list.length - shown.length} more</div>` : ''}`;
}
function asideView(){
  const groups = new Map();
  for(const c of M.plan.classes) if(c.skip){ const k = baseCode(c.was || c.code); groups.set(k, (groups.get(k) || 0) + 1); }
  const have = new Set(M.plan.classes.map(c=>baseCode(c.code)));
  return `<div class="muted" style="margin-bottom:10px;">The Calendar has no direct partner for these, so their times and rooms are free for another module. Type the module that takes their place, or leave a line empty to drop it.</div>
    ${[...groups].sort().map(([code, count])=>{
      const m = /^([A-Z]+\d)/.exec(code), parity = Number(code.slice(-1)) % 2;
      const near = m ? courseCodes().filter(x=>x.startsWith(m[1]) && Number(x.slice(-1)) % 2 !== parity && !have.has(x)) : [];
      return `<form class="kv" data-aside="${esc(code)}"><span>${titled(code)}<br><span class="muted">${n(count, 'class', 'classes')} a week</span></span>
        <span class="row"><input ${input} size="9" list="near-${esc(code)}" aria-label="Module that replaces ${esc(code)}" placeholder="New code"><datalist id="near-${esc(code)}">${near.map(x=>`<option value="${esc(x)}">${esc(courseTitle(x))}</option>`).join('')}</datalist><button class="btn small">Use</button></span></form>`;
    }).join('')}`;
}
function classesView(){
  const q = M.q.trim().toLowerCase();
  const hit = active().filter(c=>(!M.day || c.day === M.day) && (!M.course || c.progs.includes(M.course))
    && (!q || [c.code, courseTitle(c.code), c.lecturer, c.venue].some(x=>String(x || '').toLowerCase().includes(q))))
    .sort((a, b)=>DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || a.start.localeCompare(b.start) || a.code.localeCompare(b.code));
  return `<div class="row" style="margin-bottom:10px;"><input ${input} id="mkQ" type="search" size="26" aria-label="Search classes" placeholder="Module, lecturer or room" value="${esc(M.q)}">
      <select ${input} id="mkDay" aria-label="Day"><option value="">Every day</option>${options(DAYS.map(same), M.day)}</select>
      <select ${input} id="mkCourse" aria-label="Course" style="max-width:240px;"><option value="">Every course</option>${options(courses().map(p=>[p.id, p.name]), M.course)}</select>
      <button class="btn small" data-edit="new" type="button">Add a class</button></div>
    ${M.editing === 'new' ? editor({ id:'new', code:'', day:'Monday', start:'08:00', end:'08:50', venue:'', lecturer:'', auto:true, progs:M.course ? [M.course] : [] }) : ''}
    <div class="muted" style="margin-bottom:6px;">${n(hit.length, 'class', 'classes')}${hit.length > 80 ? ', first 80 shown' : ''}</div>
    ${hit.slice(0, 80).map(c=>`<div class="kv"><span>${titled(c.code)}<br><span class="muted">${esc(when(c))} · ${esc(c.venue || 'no room')} · ${esc(c.lecturer || 'no lecturer')} · ${c.progs.length === 1 ? esc(progName(c.progs[0])) : n(c.progs.length, 'course')}</span></span><button class="btn small secondary" data-edit="${c.id}" type="button" aria-label="Change ${esc(c.code)}, ${esc(when(c))}">Change</button></div>${editorFor([c])}`).join('')}`;
}

/* Changing one class */
const editorFor = list=>{ const c = list.find(x=>x && x.id === M.editing); return c ? editor(c) : ''; };
function editor(c){
  if(!M.edit || M.edit.id !== c.id) M.edit = structuredClone(c);
  const e = M.edit, others = M.plan.classes, hours = Math.max(1, Math.round((toMin(e.end) - toMin(e.start) + 10) / 60));
  const teachers = [...M.staff].sort((a, b)=>teaches(b, e.code) - teaches(a, e.code) || a.name.localeCompare(b.name));
  const names = [...new Set([...teachers.map(l=>l.name), e.lecturer].filter(Boolean))];
  const free = name=>{ const l = M.staff.find(x=>x.name === name); return l && isAway(l, e) ? 'not available then' : findClashes([...others.filter(x=>x.id !== e.id && x.lecturer === name), { ...e, lecturer:name, skip:false }], []).some(x=>x.type === 'lecturer') ? 'teaching then' : 'free'; };
  const now = findClashes([...others.filter(x=>x.id !== e.id), { ...e, skip:false }], M.staff, M.plan.accepted).filter(x=>[x.a.id, x.b?.id].includes(e.id));
  const overlap = overlapNow(others, e), slots = e.code && e.progs.length ? suggestSlots(others, M.staff, e, 5) : [];
  return `<form class="card" id="mkEditor" style="margin:10px 0;background:var(--tint);">
    <div class="formgrid">
      ${c.id === 'new' ? `<div class="field"><label for="edCode">Module code</label><input id="edCode" value="${esc(e.code)}" placeholder="e.g. CSC112"></div>` : ''}
      <div class="field"><label for="edDay">Day</label><select id="edDay">${options((DAYS.includes(e.day) ? DAYS : [e.day, ...DAYS]).map(same), e.day)}</select></div>
      <div class="field"><label for="edStart">Starts</label><select id="edStart">${options((HOURS.includes(e.start) ? HOURS : [e.start, ...HOURS]).map(same), e.start)}</select></div>
      <div class="field"><label for="edHours">Hours</label><select id="edHours">${options([1, 2, 3, 4, 5].map(x=>[String(x), String(x)]), String(hours))}</select></div>
      <div class="field"><label for="edRoom">Room</label><input id="edRoom" list="edRooms" value="${esc(e.venue)}"><datalist id="edRooms">${[...new Set(others.map(x=>x.venue).filter(Boolean))].sort().map(v=>`<option value="${esc(v)}">`).join('')}</datalist></div>
      <div class="field"><label for="edLect">Lecturer</label><select id="edLect"><option value="">Nobody yet</option>${options(names.map(x=>[x, `${x} (${free(x)})${M.staff.some(l=>l.name === x && teaches(l, e.code)) ? ', teaches it' : ''}`]), e.lecturer)}</select></div>
    </div>
    <details ${c.id === 'new' ? 'open' : ''}><summary>Courses that take it (${e.progs.length})</summary><div style="max-height:180px;overflow:auto;margin:6px 0;">${courses().map(p=>`<label class="row" style="font-size:13px;"><input type="checkbox" data-prog="${esc(p.id)}" ${e.progs.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}</div></details>
    <div id="edState" role="status" class="${now.length ? 'warnbox' : 'infobox'}" style="margin-top:8px;">${now.length ? now.map(x=>WHY[x.type](x)).join('. ') + '.' : 'The lecturer and the room are free.'}${overlap ? ` Overlaps with ${n(overlap, 'other module')} of the same course and year.` : ''}</div>
    ${slots.length ? `<div class="subhead">Better times</div><div class="row">${slots.map((s, i)=>`<button class="btn small secondary" data-slot="${i}" type="button">${s.day.slice(0, 3)} ${s.start}, ${esc(s.venue || 'no room')}${s.overlap ? ` (${n(s.overlap, 'overlap')})` : ''}</button>`).join('')}</div>` : ''}
    <div class="row" style="margin-top:12px;"><button class="btn small">${c.id === 'new' ? 'Add class' : 'Save change'}</button><button class="btn small secondary" id="edCancel" type="button">Cancel</button>${c.id === 'new' ? '' : '<button class="btn small secondary danger" id="edRemove" type="button">Remove class</button>'}</div></form>`;
}
function readEditor(){
  const v = id=>box.querySelector(id)?.value ?? '', e = M.edit;
  if(e.id === 'new') e.code = v('#edCode').toUpperCase().replace(/\s+/g, '');
  const lecturer = v('#edLect');
  if(lecturer !== e.lecturer) e.auto = !lecturer; // chosen by hand: the app leaves it alone
  Object.assign(e, { day:v('#edDay'), venue:v('#edRoom').trim(), lecturer });
  if(e.start !== v('#edStart') || M.editHours !== v('#edHours')){ e.start = v('#edStart'); e.end = toTime(toMin(e.start) + Number(v('#edHours')) * 60 - 10); }
  e.progs = [...box.querySelectorAll('[data-prog]:checked')].map(x=>x.dataset.prog);
}

/* Publishing */
function publishView(list){
  const d = M.diff, aside = M.plan.classes.filter(c=>c.skip).length;
  return `<div class="row" style="margin-bottom:12px;"><button class="btn secondary" id="mkCheck" type="button">${d ? 'Check again' : 'See what will change'}</button><button class="btn secondary" id="mkCsv" type="button">Download as CSV</button></div>
    ${d ? `<div class="infobox" id="mkDiff"><b>Hourly sessions:</b> ${d.same.toLocaleString('en-GB')} stay the same, ${d.update.length.toLocaleString('en-GB')} change, ${d.insert.length.toLocaleString('en-GB')} are new and ${d.remove.length.toLocaleString('en-GB')} are removed.</div>
    ${list.length || aside ? `<div class="warnbox">${[list.length && `${n(list.length, 'clash', 'clashes')} still there`, aside && `${n(aside, 'class', 'classes')} without a module will not be published`].filter(Boolean).join('. ')}.</div>` : ''}
    <label class="row" style="font-size:13px;margin-bottom:8px;"><input type="checkbox" id="mkNew" ${d.insert.length > d.same + d.update.length ? 'checked' : ''}> This starts a new semester: students choose their modules again</label>
    <div class="field" style="max-width:340px;"><label for="mkLabel">Semester name</label><input id="mkLabel" maxlength="80" value="${esc(M.plan.name)}"></div>
    <div class="muted" style="margin-bottom:10px;">The timetable students see now is kept under Earlier timetables. The exam timetable and group timetables do not change. Lecturers' names show on the classes; when they are away does not.</div>
    <button class="btn terracotta" id="mkPublish" type="button">Publish to ${esc(campusName(M.campus))} students</button>` : ''}`;
}
async function check(){
  const live = liveRows(await fetchAllRows('modules', 'code', true, q=>q.eq('campus_id', M.campus)));
  M.diff = publishDiff(live, rowsFrom(M.plan.classes).filter(r=>isCourse(r.programme_id))); // a course deleted since is dropped
}
async function publish(){
  const label = box.querySelector('#mkNew').checked ? box.querySelector('#mkLabel').value.trim() : null, d = M.diff;
  if(label === ''){ toast('Enter the semester name'); return; }
  if(!d.same && !d.update.length && !d.insert.length){ toast('This draft has no classes to publish'); return; }
  if(!confirm(`Publish "${M.plan.name}"? Every ${campusName(M.campus)} student sees it straight away.${label ? '\n\nA new semester starts, so students choose their modules again.' : ''}`)) return;
  const btn = box.querySelector('#mkPublish'); btn.disabled = true;
  try{
    if(!await save()) return;
    must(await sb.rpc('publish_timetable', { p_plan:M.plan.id, p_insert:d.insert, p_update:d.update, p_remove:d.remove, p_semester:label }));
    toast('Published. Students can see the new timetable.');
    await load(); draw();
  }catch(err){ M.diff = null; draw(); toast('Not published, nothing changed: ' + err.message); }
}

/* Lecturers */
function staffCard(){
  const classes = M.plan ? active() : classesFrom(state.modules), w = M.who, slot = { day:w.day, start:w.start, end:toTime(toMin(w.start) + w.hours * 60 - 10) };
  const hours = l=>classes.filter(c=>c.lecturer === l.name).reduce((t, c)=>t + Math.max(1, Math.round((toMin(c.end) - toMin(c.start) + 10) / 60)), 0);
  const code = w.code.trim().toUpperCase().replace(/\s+/g, '');
  const free = M.staff.filter(l=>(!code || teaches(l, code)) && !isAway(l, slot) && !classes.some(c=>c.lecturer === l.name && c.day === slot.day && toMin(c.start) < toMin(slot.end) && toMin(slot.start) < toMin(c.end)));
  return `<div class="card" id="mkStaff"><h2><span class="htitle">Lecturers</span> <span class="pill">${M.staff.length}</span><span class="row"><button class="btn small" data-staff="new" type="button">Add lecturer</button></span></h2>
    <div class="muted" style="margin-bottom:10px;">Who teaches what, and when they can't. Only admins see this. The quickest way is to download the module list, fill in the lecturers in Excel, and upload it.</div>
    <div class="row" style="margin-bottom:12px;"><button class="btn small secondary" id="stTemplate" type="button">Download module list</button><label style="font-size:13px;font-weight:600;">Upload the filled list <input id="stFile" type="file" accept=".csv,text/csv"></label><button class="btn small secondary" id="stAccounts" type="button">Add lecturers with accounts</button></div>
    <div id="stMsg" role="status"></div>
    ${M.week === 'new' ? staffForm({ id:'new', name:'', codes:[], busy:[] }) : ''}
    ${M.staff.length ? `<div class="subhead">Who is free?</div><div class="row" id="stFree">
      <select ${input} id="whoDay" aria-label="Day">${options(DAYS.map(same), w.day)}</select><select ${input} id="whoStart" aria-label="Start time">${options(HOURS.map(same), w.start)}</select>
      <select ${input} id="whoHours" aria-label="Hours">${options([1, 2, 3].map(x=>[String(x), n(x, 'hour')]), String(w.hours))}</select><input ${input} id="whoCode" size="12" aria-label="Module" placeholder="Any module" value="${esc(w.code)}"></div>
      <div id="stFreeList" style="margin:8px 0 14px;">${free.length ? `<b>${free.length} free:</b> ${free.slice(0, 40).map(l=>esc(l.name)).join(', ')}${free.length > 40 ? '…' : ''}` : 'Nobody is free then.'}</div>` : '<div class="empty-state">No lecturers yet.</div>'}
    ${M.staff.map(l=>`<div class="kv"><span><b>${esc(l.name)}</b> <span class="muted">${n(hours(l), 'hour')} a week</span><br><span class="muted">${esc(l.codes.join(', ') || 'No modules yet')}${l.busy.length ? `<br>Not available: ${esc(awayText(l.busy))}` : ''}</span></span><button class="btn small secondary" data-staff="${esc(l.id)}" type="button" aria-expanded="${M.week === l.id}">${M.week === l.id ? 'Close' : 'Week and modules'}</button></div>${M.week === l.id ? weekGrid(l, classes) + staffForm(l) : ''}`).join('')}</div>`;
}
function weekGrid(l, classes){
  const week = lecturerWeek(l, classes);
  return `<div class="muted" style="margin:10px 0 6px;">Tap an hour to mark ${esc(l.name)} as not available, or available again.</div>
    <div class="tablewrap"><table class="freegrid"><thead><tr><th></th>${DAYS.map(d=>`<th>${d.slice(0, 3)}</th>`).join('')}</tr></thead><tbody>${HOURS.map(h=>`<tr><th>${h}</th>${DAYS.map(d=>{
      const s = week[d + '|' + h], codes = [...new Set(s.classes.map(c=>c.code))].join(', ');
      return `<td><button type="button" data-away="${d}|${h}" class="${s.away ? 'away' : codes ? 'busy' : ''}" aria-pressed="${s.away}" aria-label="${d} ${h}: ${s.away ? 'not available' : 'available'}${codes ? ', teaching ' + esc(codes) : ''}">${esc(codes) || (s.away ? 'Away' : 'Free')}</button></td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const staffForm = l=>`<form class="formgrid" id="stForm" data-id="${esc(l.id)}" style="margin:12px 0;">
  <div class="field"><label for="stName">Name</label><input id="stName" maxlength="140" value="${esc(l.name)}" placeholder="e.g. Dr N. Dlamini"></div>
  <div class="field"><label for="stCodes">Modules</label><input id="stCodes" value="${esc(l.codes.join(', '))}" placeholder="e.g. CSC112, CSC214"></div>
  <div class="field"><label for="stBusy">Not available</label><input id="stBusy" value="${esc(awayText(l.busy))}" placeholder="e.g. Mon 08:00-12:00; Fri"></div>
  <div class="row"><button class="btn small">Save lecturer</button>${l.id === 'new' ? '' : '<button class="btn small secondary danger" id="stRemove" type="button">Remove lecturer</button>'}</div></form>`;

async function saveStaff(rows){ // [{ id?, name, codes, busy }]
  const clean = rows.map(r=>({ ...(r.id ? { id:r.id } : {}), campus_id:M.campus, name:r.name, codes:r.codes, busy:r.busy, updated_at:new Date().toISOString() }));
  const old = clean.filter(r=>r.id), add = clean.filter(r=>!r.id);
  if(old.length) must(await sb.from('teaching_staff').upsert(old));
  if(add.length) must(await sb.from('teaching_staff').insert(add));
  M.staff = await fetchAllRows('teaching_staff', 'name', true, q=>q.eq('campus_id', M.campus));
}
const staffFail = err=>toast('Could not save: ' + (err.code === '23505' ? 'that lecturer is already on the list' : err.message));

async function uploadStaff(file){
  const { lecturers, errors } = lecturerRows(parseCsv(await file.text()));
  const known = new Map(M.staff.map(l=>[l.name.toLowerCase(), l]));
  // The file decides a lecturer's modules; their times away change only if the file gives some.
  if(lecturers.length) await saveStaff(lecturers.map(l=>{ const old = known.get(l.name.toLowerCase()); return { ...l, id:old?.id, name:old?.name || l.name, busy:l.busy.length ? l.busy : old?.busy || [] }; }));
  if(M.plan && lecturers.length){ M.plan.classes = fillLecturers(M.plan.classes, M.staff); changed(); }
  draw();
  const el = box.querySelector('#stMsg'); el.className = errors.length || !lecturers.length ? 'warnbox' : 'infobox';
  el.innerHTML = `<b>${n(lecturers.length, 'lecturer')} saved.</b>${errors.length ? '<br>' + errors.slice(0, 10).map(esc).join('<br>') : lecturers.length ? '' : ' The Lecturer column is empty.'}`;
}
function staffTemplate(){
  const codes = [...new Set((M.plan ? active() : liveRows(state.modules)).map(c=>baseCode(c.code)))].sort(), told = new Set(), rows = [];
  for(const code of codes){
    const who = M.staff.filter(l=>teaches(l, code));
    if(!who.length) rows.push([code, courseTitle(code), '', '']);
    for(const l of who){ rows.push([code, courseTitle(code), l.name, told.has(l.id) ? '' : awayText(l.busy)]); told.add(l.id); }
  }
  // Streams taught by particular people, and modules not on this timetable, stay in the file too.
  for(const l of M.staff) for(const code of l.codes) if(!codes.includes(code)){ rows.push([code, courseTitle(code), l.name, told.has(l.id) ? '' : awayText(l.busy)]); told.add(l.id); }
  return saveText(toCsv([['Module', 'Title', 'Lecturer', 'Not available'], ...rows]), 'who-teaches-what.csv');
}
async function addAccounts(){
  const [st, lm] = await Promise.all([sb.from('staff').select('*').eq('campus_id', M.campus).eq('role', 'lecturer'), sb.from('lecturer_modules').select('*').eq('campus_id', M.campus)]);
  const have = new Set(M.staff.map(l=>l.name.toLowerCase()));
  const add = must(st).filter(s=>s.display_name && !have.has(s.display_name.toLowerCase())).map(s=>({ name:s.display_name, codes:must(lm).filter(x=>x.user_id === s.user_id).map(x=>x.code), busy:[] }));
  if(!add.length){ toast('Every lecturer with an account and a name is already here'); return; }
  await saveStaff(add); draw(); toast(`${n(add.length, 'lecturer')} added`);
}

/* Events */
function bind(){
  const q = x=>box.querySelector(x), all = (x, f)=>box.querySelectorAll(x).forEach(f), click = (x, f)=>{ const el = q(x); if(el) el.onclick = f; };
  const slow = f=>async e=>{ const b = e.currentTarget; b.disabled = true; try{ await f(); }catch(err){ staffFail(err); } finally{ b.disabled = false; } };
  // Start
  const from = q('#mkFrom'); if(from) from.onchange = ()=>{ q('#mkFileRow').hidden = from.value !== 'csv'; };
  click('#mkStart', slow(start));
  all('[data-open]', b=>{ b.onclick = ()=>open(b.dataset.open); });
  all('[data-delplan]', b=>{ b.onclick = ()=>removePlan(b.dataset.delplan); });
  // Draft
  click('#mkClose', async ()=>{ if(!await save() && !confirm('The last changes are not saved. Close anyway?')) return; M.dirty = false; try{ await load(); draw(); }catch(err){ toast('Could not load the drafts: ' + err.message); } });
  all('[data-view]', b=>{ b.onclick = ()=>{ M.view = b.dataset.view; M.editing = null; M.edit = null; draw(); }; });
  click('#mkFill', ()=>{ M.plan.classes = fillLecturers(M.plan.classes, M.staff); changed(); draw(); });
  click('#mkFix', ()=>{
    const before = clashes().length, r = fixClashes(M.plan.classes, M.staff, M.plan.accepted);
    if(!r.changes.length){ toast('None of these can be fixed without causing another. Move them by hand.'); return; }
    M.undo = { classes:M.plan.classes, changes:r.changes }; M.plan.classes = r.classes; changed(); draw();
    toast(`${n(r.changes.length, 'class', 'classes')} changed. Clashes: ${before} before, ${clashes().length} now.`);
  });
  click('#mkUndo', ()=>{ M.plan.classes = M.undo.classes; M.undo = null; changed(); draw(); });
  all('[data-accept]', b=>{ b.onclick = ()=>{ M.plan.accepted.push(b.dataset.accept); changed(); draw(); }; });
  all('[data-aside]', f=>{ f.onsubmit = e=>{
    e.preventDefault();
    const code = f.querySelector('input').value.toUpperCase().replace(/\s+/g, ''), old = f.dataset.aside;
    if(!/^[A-Z]{2,5}\d{3}$/.test(code)){ toast('Enter a module code such as CSC212'); return; }
    M.plan.classes = M.plan.classes.map(c=>c.skip && baseCode(c.was || c.code) === old ? { ...c, code:code + (c.was || c.code).slice(old.length), skip:false } : c);
    M.plan.classes = fillLecturers(M.plan.classes, M.staff); changed(); draw();
  }; });
  const search = q('#mkQ'); if(search) search.onchange = ()=>{ M.q = search.value; draw(); };
  const day = q('#mkDay'); if(day) day.onchange = ()=>{ M.day = day.value; draw(); };
  const course = q('#mkCourse'); if(course) course.onchange = ()=>{ M.course = course.value; draw(); };
  // One class
  all('[data-edit]', b=>{ b.onclick = ()=>{ M.edit = null; M.editing = b.dataset.edit; draw(); q('#mkEditor')?.scrollIntoView({ block:'nearest' }); }; });
  const ed = q('#mkEditor');
  if(ed){
    M.editHours = q('#edHours').value;
    ed.onchange = ()=>{ readEditor(); draw(); };
    ed.onsubmit = e=>{
      e.preventDefault(); readEditor();
      const c = M.edit;
      if(!c.code || !c.progs.length){ toast(c.code ? 'Tick at least one course' : 'Enter the module code'); return; }
      M.undo = null;
      if(c.id === 'new') M.plan.classes.push({ ...c, id:'n' + crypto.randomUUID().slice(0, 8) });
      else M.plan.classes = M.plan.classes.map(x=>x.id === c.id ? { ...c } : x);
      M.editing = null; M.edit = null; changed(); draw();
    };
    ed.querySelectorAll('[data-slot]').forEach(b=>{ b.onclick = ()=>{ const s = suggestSlots(M.plan.classes, M.staff, M.edit, 5)[b.dataset.slot]; Object.assign(M.edit, { day:s.day, start:s.start, end:s.end, venue:s.venue }); draw(); }; });
    click('#edCancel', ()=>{ M.editing = null; M.edit = null; draw(); });
    click('#edRemove', ()=>{ if(!confirm(`Remove this ${M.edit.code} class from the draft?`)) return; M.undo = null; M.plan.classes = M.plan.classes.filter(x=>x.id !== M.edit.id); M.editing = null; M.edit = null; changed(); draw(); });
  }
  // Publish
  click('#mkCheck', async e=>{ e.currentTarget.disabled = true; try{ await check(); }catch(err){ toast('Could not check: ' + err.message); } draw(); });
  click('#mkCsv', ()=>saveText(toCsv([[...templateHeader('modules'), 'Lecturer'], ...rowsFrom(M.plan.classes).map(r=>{ const p = state.programmes.find(x=>x.id === r.programme_id); return [r.code, r.day, r.start_time, r.end_time, r.venue, p?.name || '', p?.faculty_id ? facName(p.faculty_id) : '', r.lecturer]; })]), `${M.plan.name.replace(/[^A-Za-z0-9]+/g, '-')}.csv`));
  click('#mkPublish', publish);
  // Lecturers
  click('#stTemplate', staffTemplate);
  click('#stAccounts', slow(addAccounts));
  const file = q('#stFile'); file.onchange = ()=>{ if(file.files[0]) uploadStaff(file.files[0]).catch(staffFail); };
  all('[data-staff]', b=>{ b.onclick = ()=>{ M.week = M.week === b.dataset.staff ? null : b.dataset.staff; draw(); }; });
  for(const [id, key] of [['#whoDay', 'day'], ['#whoStart', 'start'], ['#whoHours', 'hours'], ['#whoCode', 'code']]){ const el = q(id); if(el) el.onchange = ()=>{ M.who[key] = key === 'hours' ? Number(el.value) : el.value; draw(); }; }
  all('[data-away]', b=>{ b.onclick = async ()=>{
    const l = M.staff.find(x=>x.id === M.week), [d, h] = b.dataset.away.split('|');
    try{ await saveStaff([{ ...l, busy:toggleAway(l.busy, d, h) }]); M.diff = null; draw(); q(`[data-away="${d}|${h}"]`)?.focus(); }catch(err){ staffFail(err); }
  }; });
  const form = q('#stForm');
  if(form) form.onsubmit = async e=>{
    e.preventDefault();
    const name = q('#stName').value.trim().replace(/\s+/g, ' '), codes = [...new Set(q('#stCodes').value.toUpperCase().split(/[,;]/).map(c=>c.replace(/\s+/g, '')).filter(Boolean))], away = parseAway(q('#stBusy').value);
    if(!name){ toast('Enter the lecturer\'s name'); return; }
    if(away.bad.length){ toast(`"${away.bad[0]}" is not a time like Mon 08:00-12:00`); return; }
    const id = form.dataset.id === 'new' ? undefined : form.dataset.id, old = M.staff.find(l=>l.id === id);
    try{
      await saveStaff([{ id, name, codes, busy:away.busy }]);
      if(M.plan){ // keep their classes when the name changes, and give them the ones nobody had
        if(old && old.name !== name) M.plan.classes = M.plan.classes.map(c=>c.lecturer === old.name ? { ...c, lecturer:name } : c);
        M.plan.classes = fillLecturers(M.plan.classes, M.staff); changed();
      }
      M.week = null; draw(); toast('Lecturer saved');
    }catch(err){ staffFail(err); }
  };
  click('#stRemove', async ()=>{
    const l = M.staff.find(x=>x.id === M.week);
    if(!confirm(`Remove ${l.name}? Their classes in this draft go to another lecturer, or to nobody.`)) return;
    const { error } = await sb.from('teaching_staff').delete().eq('id', l.id);
    if(error){ staffFail(error); return; }
    M.staff = M.staff.filter(x=>x.id !== l.id); M.week = null;
    if(M.plan){ M.plan.classes = fillLecturers(M.plan.classes.map(c=>c.lecturer === l.name ? { ...c, lecturer:'', auto:true } : c), M.staff); changed(); }
    draw();
  });
}
