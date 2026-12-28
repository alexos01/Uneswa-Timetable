import { SLOTS } from './config.js';
import { sb, withCampus, refreshAndRender } from './db.js';
import { render } from './render.js';
import { state } from './state.js';
import { esc, toast } from './util.js';
import { resolveProgrammeId } from './views/admin-entries.js';

/* AI Import with Claude.
   The admin uploads the released timetable PDF (or pastes text). Claude reads the whole
   document, breaks it down into classes and exams, each marked with the group it is for,
   and the app adds everything straight away. The admin can then correct rows in the table,
   ask Claude for changes in plain words, or undo the whole import in one click.
   The Anthropic key is the admin's own, kept only in this browser. */

export const MODEL = 'claude-opus-5-6';
const KEY = 'uneswa_admin_anthropic_key';
const INSTRUCTION_KEY = 'uneswa_ai_instruction';
const LAST_KEY = 'uneswa_ai_last_import';
const MAX_PDF_BYTES = 30 * 1024 * 1024;
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function getAnthropicKey(){ try{ return localStorage.getItem(KEY) || ''; }catch{ return ''; } }
function setAnthropicKey(v){ try{ v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); }catch{} }

/** The standing instruction: what Claude is asked to do with every timetable. */
export const DEFAULT_INSTRUCTION = `Break down everything in this timetable into clean entries the timetable app can publish.

For every class session give the module code, the day, the start and end time (24-hour HH:MM), the venue, the lecturer if one is shown, and the group it is directed to: the course or programme, with the year or stream when the timetable gives one (for example "Bachelor of Commerce Year 2"). When one session is shared by several groups, list it once for each group. When a page names a single group at the top, every entry on that page belongs to it.

For every exam give the module code, the date (YYYY-MM-DD), the start and end time, the venue and the group.

A session that runs across several time slots is one entry, from the start of the first slot to the end of the last. Leave out anything that is not a class or an exam, such as headings, legends and notes. If something cannot be read with confidence, leave it out and say what it was in "unclear". In "summary", tell the administrator in two or three plain sentences what you found.`;

export function getInstruction(){ try{ return localStorage.getItem(INSTRUCTION_KEY) || DEFAULT_INSTRUCTION; }catch{ return DEFAULT_INSTRUCTION; } }

const str = { type:'string' };
const classItem = { type:'object', additionalProperties:false,
  required:['code', 'group', 'faculty', 'day', 'start', 'end', 'venue', 'lecturer'],
  properties:{ code:str, group:str, faculty:str, day:{ type:'string', enum:DAYS }, start:str, end:str, venue:str, lecturer:str } };
const examItem = { type:'object', additionalProperties:false,
  required:['code', 'group', 'faculty', 'date', 'start', 'end', 'venue'],
  properties:{ code:str, group:str, faculty:str, date:str, start:str, end:str, venue:str } };
/** The shape Claude must answer in (structured outputs), so the reply is always valid JSON. */
export const IMPORT_SCHEMA = { type:'object', additionalProperties:false,
  required:['summary', 'classes', 'exams', 'unclear'],
  properties:{ summary:str, classes:{ type:'array', items:classItem }, exams:{ type:'array', items:examItem }, unclear:{ type:'array', items:str } } };

/** Context Claude needs that is not in the document: course names already in use, slots, a default group. */
export function contextText({ programmes = [], defaultGroup = '', defaultFaculty = '', today = new Date().toISOString().slice(0, 10) } = {}){
  const names = [...new Set(programmes.map(p=>p.name).filter(Boolean))].slice(0, 300);
  return [
    `Today is ${today}.`,
    `The usual teaching slots are ${SLOTS.join(', ')}.`,
    names.length ? `Courses and groups already in the app (use the same name when one fits, so the entries land on the right course): ${names.join('; ')}.` : '',
    defaultGroup ? `If the document does not say which group an entry is for, use "${defaultGroup}".` : '',
    defaultFaculty ? `If no faculty is shown, use "${defaultFaculty}".` : '',
  ].filter(Boolean).join('\n');
}

const HHMM = /^([01]?\d|2[0-3]):([0-5]\d)$/;
const pad = t=>{ const m = HHMM.exec((t || '').trim()); return m ? `${m[1].padStart(2, '0')}:${m[2]}` : ''; };
const cleanCode = c=>(c || '').toUpperCase().replace(/\s+/g, '').trim();
const isDate = d=>/^\d{4}-\d{2}-\d{2}$/.test(d || '') && !Number.isNaN(Date.parse(d));

/** Turns Claude's answer into rows that are safe to publish, and lists what had to be left out. */
export function cleanResult(result, { defaultGroup = '' } = {}){
  const skipped = [];
  const one = (o, isClass)=>{
    const row = { code:cleanCode(o.code), group:(o.group || defaultGroup || '').trim(), faculty:(o.faculty || '').trim(), start:pad(o.start), end:pad(o.end), venue:(o.venue || '').trim() };
    if(isClass){ row.day = DAYS.find(d=>d.toLowerCase() === (o.day || '').trim().toLowerCase()) || ''; row.lecturer = (o.lecturer || '').trim(); }
    else row.date = (o.date || '').trim();
    const why = !row.code ? 'no module code' : isClass && !row.day ? 'no day' : !isClass && !isDate(row.date) ? 'no valid date'
      : !row.start || !row.end ? 'no clear time' : row.end <= row.start ? 'ends before it starts' : !row.group ? 'no group' : '';
    if(why){ skipped.push(`${row.code || '?'} ${isClass ? row.day : row.date} ${row.start}: ${why}`.replace(/\s+/g, ' ')); return null; }
    return row;
  };
  const seen = new Set();
  const dedupe = (rows, key)=>rows.filter(r=>r && !seen.has(key(r)) && seen.add(key(r)));
  const classes = dedupe((result?.classes || []).map(o=>one(o, true)), r=>['c', r.code, r.day, r.start, r.end, r.venue, r.group].join('|'));
  const exams = dedupe((result?.exams || []).map(o=>one(o, false)), r=>['e', r.code, r.date, r.start, r.end, r.venue, r.group].join('|'));
  return { classes, exams, skipped, summary:(result?.summary || '').trim(), unclear:(result?.unclear || []).filter(Boolean) };
}

/** Entries per group, for the summary after an import. */
export function byGroup({ classes = [], exams = [] }){
  const m = new Map();
  const add = (g, k)=>{ const e = m.get(g) || { group:g, classes:0, exams:0 }; e[k]++; m.set(g, e); };
  classes.forEach(r=>add(r.group, 'classes'));
  exams.forEach(r=>add(r.group, 'exams'));
  return [...m.values()].sort((a, b)=>a.group.localeCompare(b.group));
}

/* The conversation with Claude, kept in memory for this admin session only. */
function ai(){
  if(!state.ai) state.ai = { messages:[], log:[], busy:false, status:'', file:null, draft:'' };
  return state.ai;
}

let sdk = null;
async function client(){
  const key = getAnthropicKey();
  if(!key) throw new Error('Save your Anthropic API key first.');
  if(!sdk) sdk = (await import('../vendor/anthropic-sdk.mjs')).default;
  // The key belongs to this admin and never leaves their browser except to Anthropic.
  return new sdk({ apiKey:key, dangerouslyAllowBrowser:true, maxRetries:2 });
}

function friendlyError(e){
  const status = e?.status;
  const msg = e?.error?.error?.message || e?.message || 'Something went wrong';
  if(status === 401) return 'Anthropic did not accept that API key. Check it in the Claude Console and save it again.';
  if(status === 403) return 'That API key is not allowed to use this model. ' + msg;
  if(status === 429) return 'Anthropic is busy or the key reached its limit. Wait a minute and try again.';
  if(/credit|billing/i.test(msg)) return 'Your Anthropic account has no API credit left. Add credit under Billing in the Claude Console.';
  if(/retention/i.test(msg)) return `${MODEL} needs 30-day data retention on your Anthropic organisation. ${msg}`;
  if(e?.name === 'APIConnectionError' || /fetch|network/i.test(msg)) return 'Could not reach Anthropic from this browser. Check the connection and try again.';
  return msg;
}

/** One turn with Claude: streams the answer (a full timetable is long) and returns the parsed breakdown. */
async function askClaude(messages, onProgress){
  const c = await client();
  const stream = c.beta.messages.stream({
    model:MODEL,
    max_tokens:64000,
    betas:['server-side-fallback-2026-07-01'],
    fallbacks:'default', // if the request is declined, Anthropic retries it on a suitable model
    output_config:{ effort:'high', format:{ type:'json_schema', schema:IMPORT_SCHEMA } },
    system:'You turn university timetables into structured data for the University of Eswatini timetable app. Be exact: a wrong time or venue sends students to the wrong place.',
    messages,
  });
  let chars = 0;
  stream.on('text', t=>{ chars += t.length; onProgress?.(chars); });
  const msg = await stream.finalMessage();
  if(msg.stop_reason === 'refusal') throw new Error('Claude declined to read this document.');
  if(msg.stop_reason === 'schema_enforcement_failed') throw new Error('Claude\'s answer came back incomplete. Try again.');
  if(msg.stop_reason === 'max_tokens') throw new Error('This timetable is too long to read in one go. Upload it a few pages at a time.');
  const text = msg.content.filter(b=>b.type === 'text').map(b=>b.text).join('');
  let result;
  try{ result = JSON.parse(text); }catch{ throw new Error('Claude\'s answer could not be read. Try again.'); }
  return { result, content:msg.content };
}

/* The last import, remembered in this browser so Undo still works after a reload. */
export function lastImport(){ try{ return JSON.parse(localStorage.getItem(LAST_KEY) || 'null'); }catch{ return null; } }
function saveLast(v){ try{ v ? localStorage.setItem(LAST_KEY, JSON.stringify(v)) : localStorage.removeItem(LAST_KEY); }catch{} }

const keyOf = (r, isMod)=>[r.code, isMod ? r.day : r.exam_date, r.start_time, r.end_time, r.venue || '', r.programme_id || ''].join('|');

/** Writes Claude's breakdown to the timetable. A follow-up replaces this import's rows with the new
    breakdown, changing only what differs. Rows already in the timetable from elsewhere are left alone. */
async function applyBreakdown(clean){
  const prev = lastImport() || { modules:[], exams:[], programmes:[] };
  const before = new Set(state.programmes.map(p=>p.id));
  const progIds = new Map();
  for(const r of [...clean.classes, ...clean.exams]){
    if(!progIds.has(r.group)) progIds.set(r.group, await resolveProgrammeId(r.group, r.faculty));
  }
  const created = state.programmes.filter(p=>!before.has(p.id)).map(p=>p.id);
  const want = {
    modules:clean.classes.map(r=>withCampus({ code:r.code, day:r.day, start_time:r.start, end_time:r.end, venue:r.venue, programme_id:progIds.get(r.group), ...(state.caps.v5 && r.lecturer ? { lecturer:r.lecturer.slice(0, 140) } : {}) })),
    exams:clean.exams.map(r=>withCampus({ code:r.code, exam_date:r.date, start_time:r.start, end_time:r.end, venue:r.venue, programme_id:progIds.get(r.group) })),
  };
  const out = { at:new Date().toISOString(), modules:[], exams:[], programmes:[...new Set([...(prev.programmes || []), ...created])], added:0, removed:0, kept:0, already:0 };
  for(const table of ['modules', 'exams']){
    const isMod = table === 'modules';
    const all = isMod ? state.modules : state.exams;
    const mine = new Set(prev[table] || []);
    const ours = new Map(all.filter(r=>mine.has(r.id)).map(r=>[keyOf(r, isMod), r.id]));
    const others = new Set(all.filter(r=>!mine.has(r.id)).map(r=>keyOf(r, isMod)));
    const wantKeys = new Set(want[table].map(r=>keyOf(r, isMod)));
    const drop = [...ours].filter(([k])=>!wantKeys.has(k)).map(([, id])=>id);
    if(drop.length){ const { error } = await sb.from(table).delete().in('id', drop); if(!error) out.removed += drop.length; }
    const fresh = [], seen = new Set();
    for(const r of want[table]){
      const k = keyOf(r, isMod);
      if(seen.has(k)) continue; seen.add(k);
      if(ours.has(k)){ out[table].push(ours.get(k)); out.kept++; continue; }
      if(others.has(k)){ out.already++; continue; }
      fresh.push(r);
    }
    for(let i = 0; i < fresh.length; i += 500){
      const { data, error } = await sb.from(table).insert(fresh.slice(i, i + 500)).select('id');
      if(error) throw new Error('Could not save to the timetable: ' + error.message);
      (data || []).forEach(d=>out[table].push(d.id));
      out.added += (data || []).length;
    }
  }
  saveLast(out);
  return out;
}

/** Removes everything the last import added, and any course it had to create that is now empty. */
export async function undoImport(){
  const last = lastImport();
  if(!last) return 0;
  let n = 0;
  for(const table of ['modules', 'exams']){
    const ids = last[table] || [];
    for(let i = 0; i < ids.length; i += 500){
      const { error } = await sb.from(table).delete().in('id', ids.slice(i, i + 500));
      if(error) throw new Error('Could not undo: ' + error.message);
      n += ids.slice(i, i + 500).length;
    }
  }
  const gone = new Set([...(last.modules || []), ...(last.exams || [])]);
  const inUse = new Set([...state.modules, ...state.exams].filter(r=>!gone.has(r.id)).map(r=>r.programme_id));
  const empty = (last.programmes || []).filter(id=>!inUse.has(id));
  if(empty.length) await sb.from('programmes').delete().in('id', empty);
  saveLast(null);
  ai().messages = [];
  return n;
}

function readFileBase64(file){
  return new Promise((resolve, reject)=>{
    const r = new FileReader();
    r.onload = ()=>resolve(String(r.result).split(',')[1] || '');
    r.onerror = ()=>reject(new Error('Could not read that file'));
    r.readAsDataURL(file);
  });
}

/** Sends the admin's turn: the first one carries the document and the standing instruction,
    later ones carry the admin's words and the rows as they now stand (with any hand edits). */
async function send(card, words){
  const a = ai();
  if(a.busy) return;
  const first = !a.messages.length;
  const pasted = card.querySelector('#aiPaste')?.value.trim() || '';
  if(first && !a.file && pasted.length < 10){ toast('Upload the timetable PDF or paste its text first'); return; }
  if(!first && !words){ toast('Type what Claude should change'); return; }
  const defaultGroup = card.querySelector('#aiProg')?.value.trim() || '';
  const defaultFaculty = card.querySelector('#aiFac')?.value.trim() || '';
  let content;
  if(first){
    content = [];
    if(a.file) content.push({ type:'document', source:{ type:'base64', media_type:'application/pdf', data:a.file.data }, title:a.file.name, cache_control:{ type:'ephemeral' } });
    content.push({ type:'text', text:[getInstruction(), contextText({ programmes:state.programmes, defaultGroup, defaultFaculty }), pasted ? `Timetable text:\n"""\n${pasted}\n"""` : '', words ? `The administrator adds: ${words}` : ''].filter(Boolean).join('\n\n') });
    a.log.push({ who:'you', text:words || (a.file ? `Read ${a.file.name}` : 'Read the pasted timetable') });
  }else{
    content = [{ type:'text', text:`${words}\n\nAnswer with the complete updated breakdown, every class and exam, not only the changes. These are the rows from this import as they stand now in the timetable, including any corrections made by hand:\n${JSON.stringify(currentRows())}` }];
    a.log.push({ who:'you', text:words });
  }
  const turn = [...a.messages, { role:'user', content }];
  a.ask = '';
  a.busy = true; a.status = 'Claude is reading the timetable…'; render();
  const started = Date.now();
  try{
    const { result, content:reply } = await askClaude(turn, chars=>{
      const line = card.isConnected ? document.getElementById('aiStatus') : null;
      if(line) line.textContent = `Claude is writing the breakdown… ${Math.round(chars / 1000)}k characters, ${Math.round((Date.now() - started) / 1000)}s`;
    });
    a.messages = [...turn, { role:'assistant', content:reply }];
    const clean = cleanResult(result, { defaultGroup });
    a.status = 'Saving to the timetable…'; render();
    const done = await applyBreakdown(clean);
    a.log.push({ who:'claude', text:clean.summary, groups:byGroup(clean), unclear:[...clean.unclear, ...clean.skipped], done });
    a.status = '';
    toast(first ? `Added ${done.added} entries to the timetable. You can edit or undo them below.` : `Updated: ${done.added} added, ${done.removed} removed`);
    a.busy = false; // before the redraw, so the Send button comes back enabled
    await refreshAndRender();
  }catch(e){
    console.error(e);
    a.busy = false; a.status = '';
    a.log.push({ who:'error', text:friendlyError(e) });
    render();
  }finally{ a.busy = false; }
}

/** This import's rows as they are now, for showing and for telling Claude about hand edits. */
function currentRows(){
  const last = lastImport();
  if(!last) return { classes:[], exams:[] };
  const name = id=>state.programmes.find(p=>p.id === id)?.name || '';
  const ids = t=>new Set(last[t] || []);
  const m = ids('modules'), e = ids('exams');
  return {
    classes:state.modules.filter(r=>m.has(r.id)).map(r=>({ id:r.id, code:r.code, group:name(r.programme_id), day:r.day, start:r.start_time, end:r.end_time, venue:r.venue || '', lecturer:r.lecturer || '' })),
    exams:state.exams.filter(r=>e.has(r.id)).map(r=>({ id:r.id, code:r.code, group:name(r.programme_id), date:r.exam_date, start:r.start_time, end:r.end_time, venue:r.venue || '' })),
  };
}

function rowsTable(rows, isMod){
  if(!rows.length) return '';
  const cell = (r, f, w)=>`<td><input class="aicell" data-id="${esc(r.id)}" data-t="${isMod ? 'modules' : 'exams'}" data-f="${f}" value="${esc(r[{ code:'code', day:'day', exam_date:'date', start_time:'start', end_time:'end', venue:'venue' }[f]])}" style="width:${w}px;"></td>`;
  return `<div class="tablewrap"><table class="admintbl"><thead><tr><th>Code</th><th>${isMod ? 'Day' : 'Date'}</th><th>Start</th><th>End</th><th>Venue</th><th></th></tr></thead><tbody>
    ${rows.map(r=>`<tr>${cell(r, 'code', 90)}${cell(r, isMod ? 'day' : 'exam_date', 100)}${cell(r, 'start_time', 64)}${cell(r, 'end_time', 64)}${cell(r, 'venue', 120)}
      <td><button class="btn small secondary danger" data-airemove="${esc(r.id)}" data-t="${isMod ? 'modules' : 'exams'}" aria-label="Remove ${esc(r.code)}">Remove</button></td></tr>`).join('')}
  </tbody></table></div>`;
}

function importedHtml(){
  const last = lastImport();
  if(!last) return '';
  const rows = currentRows();
  const groups = [...new Set([...rows.classes, ...rows.exams].map(r=>r.group))].sort();
  if(!groups.length) return `<div class="infobox" style="margin-top:14px;">The last import has no rows left. <button class="btn small secondary" id="aiForget">Clear</button></div>`;
  return `<section id="aiImported" style="margin-top:16px;">
    <h3 style="margin:0 0 6px;">In the timetable from this import <span class="pill outline">${rows.classes.length} classes · ${rows.exams.length} exams</span></h3>
    <div class="muted" style="margin-bottom:8px;">Students see these now. Fix a cell and it saves by itself, or ask Claude below.</div>
    ${groups.map(g=>{
      const c = rows.classes.filter(r=>r.group === g), e = rows.exams.filter(r=>r.group === g);
      return `<details class="faq aigroup" data-group="${esc(g)}"><summary><b>${esc(g || 'No group')}</b> <span class="muted">${c.length ? `${c.length} class${c.length === 1 ? '' : 'es'}` : ''}${c.length && e.length ? ' · ' : ''}${e.length ? `${e.length} exam${e.length === 1 ? '' : 's'}` : ''}</span></summary>
        ${rowsTable(state.modules.filter(r=>c.some(x=>x.id === r.id)), true)}${rowsTable(state.exams.filter(r=>e.some(x=>x.id === r.id)), false)}</details>`;
    }).join('')}
    <div class="row" style="margin-top:10px;"><button class="btn secondary danger" id="aiUndo">Undo this import</button></div>
  </section>`;
}

function logHtml(){
  const a = ai();
  return a.log.map(m=>{
    if(m.who === 'you') return `<div class="aimsg you"><b>You</b><div>${esc(m.text)}</div></div>`;
    if(m.who === 'error') return `<div class="aimsg err warnbox"><b>Could not finish</b><div>${esc(m.text)}</div></div>`;
    const d = m.done;
    return `<div class="aimsg claude"><b>Claude</b><div>${esc(m.text)}</div>
      ${m.groups?.length ? `<ul class="aigroups">${m.groups.map(g=>`<li><b>${esc(g.group)}</b>: ${g.classes ? `${g.classes} class${g.classes === 1 ? '' : 'es'}` : ''}${g.classes && g.exams ? ', ' : ''}${g.exams ? `${g.exams} exam${g.exams === 1 ? '' : 's'}` : ''}</li>`).join('')}</ul>` : ''}
      ${d ? `<div class="muted">${d.added} added${d.removed ? `, ${d.removed} removed` : ''}${d.kept ? `, ${d.kept} unchanged` : ''}${d.already ? `, ${d.already} were already in the timetable` : ''}.</div>` : ''}
      ${m.unclear?.length ? `<details class="faq"><summary>${m.unclear.length} thing${m.unclear.length === 1 ? '' : 's'} left out, to check by hand</summary><ul>${m.unclear.map(u=>`<li>${esc(u)}</li>`).join('')}</ul></details>` : ''}</div>`;
  }).join('');
}

export function renderAiImport(){
  const a = ai();
  const card = document.createElement('div'); card.className = 'card'; card.id = 'aiImport';
  const hasKey = !!getAnthropicKey();
  const started = a.messages.length > 0;
  card.innerHTML = `<h2><span class="htitle">AI Import</span> <span class="tag">Claude</span></h2>
    <div class="infobox">Upload the released timetable PDF. Claude reads the whole document, breaks it down into classes and exams for each group, and adds them to the timetable straight away. You can then fix any row, ask Claude for changes, or undo the whole import.</div>

    <details class="faq" ${hasKey ? '' : 'open'} id="aiKeyBox"><summary>Anthropic API key ${hasKey ? '<span class="tag">Saved</span>' : ''}</summary>
      <div class="field"><label for="aiKey">Your Anthropic API key</label>
        <input id="aiKey" type="password" autocomplete="off" placeholder="${hasKey ? 'Saved. Paste a new key to replace it' : 'sk-ant-...'}"></div>
      <div class="row"><button class="btn small secondary" id="aiSaveKey">Save key</button>${hasKey ? '<button class="btn small secondary danger" id="aiForgetKey">Forget key</button>' : ''}</div>
      <div class="muted" style="margin-top:6px;">Kept only in this browser and sent only to Anthropic. Create one in the Claude Console (platform.claude.com) under API keys; each import uses a little API credit on your account. It uses ${MODEL}, which needs your Anthropic organisation to keep 30-day data retention.</div>
    </details>

    ${started ? '' : `<div class="row" style="margin-top:12px;">
      <div class="field" style="flex:1;"><label for="aiFac">Faculty (if the PDF does not say)</label><input id="aiFac" placeholder="e.g. Faculty of Commerce" value="${esc(state.aiImportFaculty || '')}"></div>
      <div class="field" style="flex:1;"><label for="aiProg">Group (if the PDF does not say)</label><input id="aiProg" placeholder="e.g. Bachelor of Commerce" value="${esc(state.aiImportProgramme || '')}"></div>
    </div>
    <div class="field"><label for="aiPdf">Timetable PDF</label><input type="file" id="aiPdf" accept="application/pdf">${a.file ? `<div class="muted" style="margin-top:4px;">Ready: <b>${esc(a.file.name)}</b></div>` : ''}</div>
    <details class="faq"><summary>No PDF? Paste the timetable text instead</summary>
      <textarea id="aiPaste" style="min-height:120px;" placeholder="Paste the timetable text here">${esc(a.draft || '')}</textarea></details>
    <details class="faq"><summary>The instruction Claude follows</summary>
      <textarea id="aiInstruction" style="min-height:180px;">${esc(getInstruction())}</textarea>
      <div class="row"><button class="btn small secondary" id="aiResetInstruction">Back to the standard instruction</button></div></details>`}

    <div id="aiLog" class="ailog">${logHtml()}</div>
    <div id="aiStatus" class="muted" style="margin:8px 0;font-weight:600;" role="status">${esc(a.status)}</div>
    <div class="row aiask">
      <input id="aiAsk" placeholder="${started ? 'Ask for a change, e.g. "Friday afternoon was missed" or "CSC111 is in MPH"' : 'Anything Claude should know (optional)'}" value="${esc(a.ask || '')}" style="flex:1;">
      <button class="btn terracotta" id="aiSend" ${a.busy ? 'disabled' : ''}>${started ? 'Send' : 'Read and add to timetable'}</button>
    </div>
    ${started ? '<div class="row" style="margin-top:6px;"><button class="btn small secondary" id="aiNew">Start a new import</button></div>' : ''}
    ${importedHtml()}`;

  const q = s=>card.querySelector(s);
  q('#aiSaveKey').onclick = ()=>{
    const v = q('#aiKey').value.trim();
    if(!/^sk-ant-/.test(v)){ toast('That does not look like an Anthropic key (it starts with sk-ant-)'); return; }
    setAnthropicKey(v); toast('Key saved in this browser'); render();
  };
  q('#aiForgetKey')?.addEventListener('click', ()=>{ setAnthropicKey(''); toast('Key removed from this browser'); render(); });
  q('#aiFac')?.addEventListener('input', e=>{ state.aiImportFaculty = e.target.value; });
  q('#aiProg')?.addEventListener('input', e=>{ state.aiImportProgramme = e.target.value; });
  q('#aiPaste')?.addEventListener('input', e=>{ a.draft = e.target.value; });
  q('#aiInstruction')?.addEventListener('change', e=>{
    try{ const v = e.target.value.trim(); v && v !== DEFAULT_INSTRUCTION ? localStorage.setItem(INSTRUCTION_KEY, v) : localStorage.removeItem(INSTRUCTION_KEY); }catch{}
  });
  q('#aiResetInstruction')?.addEventListener('click', ()=>{ try{ localStorage.removeItem(INSTRUCTION_KEY); }catch{} q('#aiInstruction').value = DEFAULT_INSTRUCTION; });
  q('#aiPdf')?.addEventListener('change', async e=>{
    const f = e.target.files[0]; if(!f) return;
    if(f.size > MAX_PDF_BYTES){ toast('That PDF is over 30 MB. Split it and import the parts.'); e.target.value = ''; return; }
    try{ a.file = { name:f.name, data:await readFileBase64(f) }; render(); }catch(err){ toast(err.message); }
  });
  const go = ()=>{ const w = q('#aiAsk').value.trim(); send(card, w); };
  q('#aiAsk').addEventListener('input', e=>{ a.ask = e.target.value; }); // kept when a background refresh redraws the page
  q('#aiSend').onclick = go;
  q('#aiAsk').addEventListener('keydown', e=>{ if(e.key === 'Enter'){ e.preventDefault(); go(); } });
  q('#aiNew')?.addEventListener('click', ()=>{ a.messages = []; a.log = []; a.file = null; a.draft = ''; a.ask = ''; saveLast(null); render(); });
  q('#aiForget')?.addEventListener('click', ()=>{ saveLast(null); render(); });
  q('#aiUndo')?.addEventListener('click', async e=>{
    if(!confirm('Remove everything this import added to the timetable?')) return;
    e.target.disabled = true;
    try{ const n = await undoImport(); a.log.push({ who:'claude', text:`Undone: ${n} entr${n === 1 ? 'y' : 'ies'} removed from the timetable.` }); toast('Import undone'); await refreshAndRender(); }
    catch(err){ toast(err.message); e.target.disabled = false; }
  });
  card.querySelectorAll('.aicell').forEach(inp=>inp.addEventListener('change', async e=>{
    const { id, t, f } = e.target.dataset;
    let v = e.target.value.trim();
    if(f === 'start_time' || f === 'end_time'){ v = pad(v); if(!v){ toast('Use a time like 08:00'); return; } }
    if(f === 'day'){ v = DAYS.find(d=>d.toLowerCase() === v.toLowerCase()) || ''; if(!v){ toast('Use a day like Monday'); return; } }
    if(f === 'exam_date' && !isDate(v)){ toast('Use a date like 2026-12-05'); return; }
    if(f === 'code') v = cleanCode(v);
    const { error } = await sb.from(t).update({ [f]:v }).eq('id', id);
    if(error){ toast('Could not save: ' + error.message); return; }
    const row = (t === 'modules' ? state.modules : state.exams).find(r=>r.id === id);
    if(row) row[f] = v;
    e.target.value = v;
    toast('Saved');
  }));
  card.querySelectorAll('[data-airemove]').forEach(b=>b.addEventListener('click', async ()=>{
    const id = b.dataset.airemove, t = b.dataset.t;
    const { error } = await sb.from(t).delete().eq('id', id);
    if(error){ toast('Could not remove: ' + error.message); return; }
    const last = lastImport();
    if(last){ last[t] = (last[t] || []).filter(x=>x !== id); saveLast(last); }
    await refreshAndRender();
  }));
  return card;
}
