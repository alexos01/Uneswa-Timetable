import { sb } from '../db.js';
import { render } from '../render.js';
import { state } from '../state.js';
import { esc, toast } from '../util.js';
import { MOODLE_HOST, MOODLE_URL_HELP, cleanMoodleUrl, fromApi, fromFeed, mergeTasks, upcomingEvents } from '../lib/moodle.js';
import { mergeGrades } from '../lib/grades.js';
import { gradesOf, moodleOf } from '../lib/extras.js';
import { goToPage } from './subnav.js';
import { saveExtras } from './extras.js';
import { todayIso } from './tasks.js';

/* Moodle: bring the courses, deadlines, quizzes and (only if the student agrees) marks from learn.uneswa.ac.sz.
   Connecting: the student types their Moodle username and password once. They go only to our moodle-sync function,
   which swaps them for an access token at Moodle and forgets them. Only the token is kept, on this device.
   Older ways still work: the calendar export link (also kept on this device only) or a saved .ics file. */
const urlKey = id=>'uneswa_moodle_url:' + id;
const tokenKey = id=>'uneswa_moodle_token:' + id;
const readToken = id=>{ try{ return localStorage.getItem(tokenKey(id)) || ''; }catch{ return ''; } };
const writeToken = (id, v)=>{ try{ v ? localStorage.setItem(tokenKey(id), v) : localStorage.removeItem(tokenKey(id)); }catch{} };
export const moodleConnected = id=>!!(readToken(id) || readUrl(id));
const PROMPT_KEY = 'uneswa_moodle_prompt';
const readUrl = id=>{ try{ return localStorage.getItem(urlKey(id)) || ''; }catch{ return ''; } };
const writeUrl = (id, v)=>{ try{ v ? localStorage.setItem(urlKey(id), v) : localStorage.removeItem(urlKey(id)); }catch{} };
const daysAgo = n=>{ const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Fetches the calendar through our server function (Moodle does not allow browsers to read it directly). */
async function fetchFeed(url){
  const { data, error } = await sb.functions.invoke('moodle-calendar', { body:{ url } });
  if(error) throw new Error(/not.*found|404/i.test(error.message || '') ? 'The Moodle sync is not switched on for this site yet. Save your calendar as a file and import it instead.' : (error.message || 'Could not reach Moodle'));
  if(data?.error) throw new Error(data.error);
  if(!data?.ics) throw new Error('Moodle sent nothing back');
  return data.ics;
}

/** Calls the moodle-sync function. An expired key is reported as `expired` so the app can ask to connect again. */
async function callSync(body){
  const { data, error } = await sb.functions.invoke('moodle-sync', { body });
  if(error){
    let msg = error.message || 'Could not reach Moodle';
    try{ const j = await error.context.json(); if(j?.error) msg = j.error; }catch{}
    if(/not.*found|404/i.test(msg)) msg = 'The Moodle connection is not switched on for this site yet. You can still import a saved calendar file.';
    throw Object.assign(new Error(msg), { expired:msg === 'expired' });
  }
  if(data?.error) throw Object.assign(new Error(data.error), { expired:data.error === 'expired' });
  return data;
}

/** Signs in once with the student's Moodle details, keeps only the access token, then syncs. */
export async function connectMoodle(student, { username, password, marks }){
  const { token } = await callSync({ action:'login', username, password });
  if(!token) throw new Error('Moodle did not give a key. Try again.');
  writeToken(student.id, token);
  await saveExtras(student, { moodle:{ ...moodleOf(student), marks:!!marks } }, { redraw:false });
  return syncApi(student);
}

/** Courses, assignments, quizzes and (if agreed) marks into tasks, tests and grades. */
export async function syncApi(student, { quiet = false } = {}){
  const token = readToken(student.id);
  if(!token) return null;
  const m = moodleOf(student), marks = !!m.marks;
  let data;
  try{ data = await callSync({ action:'sync', token, grades:marks }); }
  catch(e){
    if(e.expired){ writeToken(student.id, ''); toast('Your Moodle connection ran out. Connect again in Settings to keep syncing.'); render(); return null; }
    throw e;
  }
  const got = fromApi(data, { from:daysAgo(14) });
  const merged = mergeTasks(student.tasks || [], got.tasks);
  student.tasks = merged.tasks;
  const patch = { moodle:{ ...moodleOf(student), name:data.name || '', courses:(data.courses || []).filter(c=>c.code).map(c=>({ code:c.code, name:c.name })), tests:got.tests.filter(t=>t.date >= todayIso()),
    syncedAt:new Date().toISOString(), marks } };
  let marksAdded = 0;
  if(marks){ const g = mergeGrades(gradesOf(student), got.grades); marksAdded = g.added; patch.grades = g.grades; }
  await saveExtras(student, patch, { redraw:!quiet });
  if(!quiet || merged.added || marksAdded) toast(`Moodle: ${merged.added} new deadline${merged.added === 1 ? '' : 's'}${marks ? `, ${marksAdded} new mark${marksAdded === 1 ? '' : 's'}` : ''}`);
  return { merged, marksAdded };
}

/** Imports an .ics text: new deadlines become tasks, timed events show on the timetable. */
export async function importFeed(student, text, { quiet = false } = {}){
  const { tasks, events } = fromFeed(text, { from:daysAgo(30) });
  if(!tasks.length && !events.length){ if(!quiet) toast('No events found in that calendar'); return null; }
  const merged = mergeTasks(student.tasks || [], tasks);
  student.tasks = merged.tasks;
  await saveExtras(student, { moodle:{ ...moodleOf(student), events:upcomingEvents(events, todayIso()), syncedAt:new Date().toISOString(), tasks:tasks.length } }, { redraw:!quiet });
  if(!quiet || merged.added) toast(`Imported from Moodle: ${merged.added} new deadline${merged.added === 1 ? '' : 's'}, ${events.length} event${events.length === 1 ? '' : 's'}`);
  return merged;
}

export async function syncMoodle(student, { quiet = false } = {}){
  try{
    if(readToken(student.id)) await syncApi(student, { quiet });
    const url = readUrl(student.id);
    if(url) await importFeed(student, await fetchFeed(url), { quiet });
  }catch(e){ if(!quiet) toast(e.message); }
}
/** Keeps Moodle up to date on its own: on opening the app, on coming back to it, and every
    AUTO_SYNC_MS while it is open. Another device's sync arrives through the student's own record,
    so only a device holding a Moodle connection asks Moodle itself. The page is redrawn once the
    student has stopped tapping (app:redraw-idle), never under their finger. */
export const AUTO_SYNC_MS = 20 * 60 * 1000;
export function autoSync(student, { force = false } = {}){
  if(!student || !state.caps.v7 || state.offline || !moodleConnected(student.id) || autoSync.busy) return;
  const at = Date.parse(moodleOf(student).syncedAt) || 0;
  if(!force && Date.now() - at < AUTO_SYNC_MS) return;
  autoSync.busy = true;
  syncMoodle(student, { quiet:true }).finally(()=>{ autoSync.busy = false; document.dispatchEvent(new CustomEvent('app:redraw-idle')); });
}
if(typeof document !== 'undefined'){
  const tick = ()=>{ if(!document.hidden && state.currentStudent) autoSync(state.currentStudent); };
  document.addEventListener('visibilitychange', tick);
  setInterval(tick, 60 * 1000);
}

/** The card in Settings: connect with a Moodle account, choose whether to share marks, sync, disconnect. */
export function renderMoodleCard(student){
  const card = document.createElement('section'); card.className = 'card'; card.id = 'set-moodle';
  const m = moodleOf(student), url = readUrl(student.id), token = readToken(student.id), on = !!(token || url);
  const synced = m.syncedAt ? new Date(m.syncedAt).toLocaleString('en-GB', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' }) : '';
  card.innerHTML = `<h2><span class="htitle">Moodle</span>${on ? ' <span class="tag">Connected</span>' : ''}</h2>
    ${token ? `<p class="muted" style="margin-top:0;">Connected${m.name ? ' as <b>' + esc(m.name) + '</b>' : ''}. Your courses, assignment deadlines and quizzes come in on their own, and you get reminders to study before they are due.</p>
      ${synced ? `<div class="kv"><span>Last synced</span><b>${esc(synced)}</b></div>` : ''}
      <div class="muted" style="margin:2px 0 6px;">Syncs by itself when you open the app and every 20 minutes while it is open.</div>
      ${(m.courses || []).length ? `<div class="kv"><span>Courses found</span><b>${esc(m.courses.map(c=>c.code).join(', '))}</b></div>` : ''}
      <label class="check"><input type="checkbox" id="mdMarks" ${m.marks ? 'checked' : ''}> Also copy my marks from my Moodle modules into Progress</label>
      <div class="muted" style="margin:2px 0 8px;">${m.marks ? 'Marks are copied each time you sync. Untick to stop; marks already copied stay until you delete them.' : 'Off. Your marks are not read from Moodle.'}</div>
      <div class="row"><button class="btn secondary" id="mdSync">Sync now</button><button class="btn secondary danger" id="mdOff">Disconnect</button></div>`
    : `<p class="muted" style="margin-top:0;">Connect your <b>${esc(MOODLE_HOST)}</b> account and the app brings in your courses, assignment deadlines and quizzes, then reminds you to study before they come up.</p>
      <div class="field"><label for="mdUser">Moodle username</label><input id="mdUser" autocomplete="off" autocapitalize="none" spellcheck="false"></div>
      <div class="field"><label for="mdPass">Moodle password</label><input id="mdPass" type="password" autocomplete="off"></div>
      <label class="check"><input type="checkbox" id="mdMarks"> Also copy my marks from my Moodle modules into Progress (optional)</label>
      <div class="muted" style="margin:6px 0 10px;">Your password is sent once, only to Moodle through our connection service, to get an access key. It is never saved. The key stays on this device, and Disconnect forgets it. Marks are copied only if you tick the box.</div>
      <div class="row"><button class="btn" id="mdLogin">Connect Moodle</button></div>
      ${url ? `${synced ? `<div class="kv" style="margin-top:10px;"><span>Calendar last synced</span><b>${esc(synced)}</b></div>` : ''}<div class="muted" style="margin:6px 0;">Your calendar syncs by itself when you open the app and every 20 minutes while it is open.</div><div class="row" style="margin-top:6px;"><button class="btn secondary" id="mdSync">Sync calendar now</button></div>` : ''}`}
    <details ${on && !token ? 'open' : ''} class="faq"><summary>Other ways: calendar link or file</summary>
      <p class="muted" style="margin:6px 0;">This only brings in deadlines and online sessions, and needs no password. In Moodle open <b>Calendar</b>, <b>Import or export calendars</b>, <b>Export calendar</b>, then copy the address (<code>${esc(MOODLE_URL_HELP)}</code>).</p>
      <div class="field"><label for="mdUrl">Calendar address</label><input id="mdUrl" type="url" autocomplete="off" placeholder="https://${esc(MOODLE_HOST)}/calendar/export_execute.php?..." value="${esc(url)}"></div>
      <div class="row"><button class="btn secondary" id="mdConnect">${url ? 'Save and sync' : 'Use this link'}</button>${url ? '<button class="btn secondary danger" id="mdOffLink">Forget link</button>' : ''}</div>
      <div class="field" style="margin-top:10px;"><label for="mdFile">Or import a saved calendar file (.ics)</label><input id="mdFile" type="file" accept=".ics,text/calendar"></div></details>
    <div class="muted" style="margin-top:8px;">Deadlines already added stay in your tasks if you disconnect.</div>`;
  const q = s=>card.querySelector(s);
  q('#mdLogin')?.addEventListener('click', async e=>{
    const username = q('#mdUser').value.trim(), password = q('#mdPass').value;
    if(!username || !password){ toast('Enter your Moodle username and password'); return; }
    e.target.disabled = true; e.target.textContent = 'Connecting...';
    try{
      const r = await connectMoodle(student, { username, password, marks:q('#mdMarks').checked });
      q('#mdPass').value = '';
      if(r) toast(`Connected. ${r.merged.added} new deadline${r.merged.added === 1 ? '' : 's'} found.`);
    }catch(err){ toast(err.message); }
    render();
  });
  q('#mdMarks')?.addEventListener('change', async e=>{
    if(!token) return;
    await saveExtras(student, { moodle:{ ...moodleOf(student), marks:e.target.checked } }, { redraw:false });
    toast(e.target.checked ? 'Marks will be copied on the next sync' : 'Marks will not be copied from Moodle');
    render();
  });
  q('#mdSync')?.addEventListener('click', async e=>{ e.target.disabled = true; await syncMoodle(student); e.target.disabled = false; });
  q('#mdOff')?.addEventListener('click', async ()=>{
    writeToken(student.id, '');
    await saveExtras(student, { moodle:{ ...moodleOf(student), name:'', courses:[], tests:[], marks:false } });
    toast('Disconnected from Moodle');
  });
  q('#mdConnect').onclick = async e=>{
    const clean = cleanMoodleUrl(q('#mdUrl').value);
    if(!clean){ toast(`Paste the calendar address from Moodle. It starts with https://${MOODLE_HOST}/calendar/export_execute.php`); return; }
    e.target.disabled = true;
    writeUrl(student.id, clean);
    await syncMoodle(student);
    e.target.disabled = false;
    render();
  };
  q('#mdOffLink')?.addEventListener('click', async ()=>{
    writeUrl(student.id, '');
    await saveExtras(student, { moodle:{ ...moodleOf(student), events:[] } });
    toast('Calendar link forgotten');
  });
  q('#mdFile').onchange = async e=>{
    const f = e.target.files[0]; if(!f) return;
    if(f.size > 2_000_000){ toast('That file is too big'); return; }
    await importFeed(student, await f.text());
  };
  return card;
}

/** A small card on the Timetable page that asks once whether to connect Moodle. */
export function renderMoodlePrompt(student){
  if(!state.caps.v7 || moodleConnected(student.id) || moodleOf(student).syncedAt) return null;
  let saved = '';
  try{ saved = localStorage.getItem(PROMPT_KEY) || ''; }catch{}
  if(saved === 'never' || (saved && Date.now() < Number(saved))) return null;
  const card = document.createElement('section'); card.className = 'card moodleprompt'; card.id = 'moodlePrompt';
  card.innerHTML = `<div><h3>Connect your Moodle?</h3>
      <p class="muted" style="margin:2px 0 0;">Link your ${esc(MOODLE_HOST)} account and your courses, assignment deadlines and quizzes appear here by themselves, with reminders to study before each one. Copying your marks is optional and your choice.</p></div>
    <div class="row"><button class="btn" id="mpYes">Connect Moodle</button><button class="btn secondary" id="mpLater">Not now</button><button class="linkbtn" id="mpNever">Don't ask again</button></div>`;
  const hide = v=>{ try{ localStorage.setItem(PROMPT_KEY, v); }catch{} card.remove(); };
  card.querySelector('#mpYes').onclick = ()=>{ goToPage('settings'); setTimeout(()=>document.getElementById('set-moodle')?.scrollIntoView({ behavior:'smooth' }), 150); };
  card.querySelector('#mpLater').onclick = ()=>hide(String(Date.now() + 7 * 86400000));
  card.querySelector('#mpNever').onclick = ()=>hide('never');
  return card;
}

/** A calendar file opened from the device (installed app): imported for the signed-in student. */
export async function openCalendarFile(file){
  const student = state.currentStudent;
  if(!student || !state.caps.v7){ toast('Sign in as a student first, then open the file again'); return; }
  if(file.size > 2_000_000){ toast('That file is too big'); return; }
  await importFeed(student, await file.text());
}
