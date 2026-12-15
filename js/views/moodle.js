import { sb } from '../db.js';
import { render } from '../render.js';
import { state } from '../state.js';
import { esc, toast } from '../util.js';
import { MOODLE_HOST, MOODLE_URL_HELP, cleanMoodleUrl, fromFeed, mergeTasks, upcomingEvents } from '../lib/moodle.js';
import { moodleOf } from '../lib/extras.js';
import { goToPage } from './subnav.js';
import { saveExtras } from './extras.js';
import { todayIso } from './tasks.js';

/* Moodle: bring the deadlines and online sessions from learn.uneswa.ac.sz into the timetable.
   We never ask for a Moodle password. The student pastes the calendar export link from Moodle
   (kept on this device only, because it works like a password) or saves the .ics file. */
const urlKey = id=>'uneswa_moodle_url:' + id;
const PROMPT_KEY = 'uneswa_moodle_prompt';
const SIX_HOURS = 6 * 3600 * 1000;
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

/** Imports an .ics text: new deadlines become tasks, timed events show on the timetable. */
export async function importFeed(student, text, { quiet = false } = {}){
  const { tasks, events } = fromFeed(text, { from:daysAgo(30) });
  if(!tasks.length && !events.length){ if(!quiet) toast('No events found in that calendar'); return null; }
  const merged = mergeTasks(student.tasks || [], tasks);
  student.tasks = merged.tasks;
  await saveExtras(student, { moodle:{ events:upcomingEvents(events, todayIso()), syncedAt:new Date().toISOString(), tasks:tasks.length } }, { redraw:!quiet });
  if(!quiet) toast(`Imported from Moodle: ${merged.added} new deadline${merged.added === 1 ? '' : 's'}, ${events.length} event${events.length === 1 ? '' : 's'}`);
  return merged;
}

export async function syncMoodle(student, { quiet = false } = {}){
  const url = readUrl(student.id);
  if(!url) return;
  try{ await importFeed(student, await fetchFeed(url), { quiet }); }
  catch(e){ if(!quiet) toast(e.message); }
}
/** Refreshes in the background when the saved link is more than six hours old. */
export function autoSync(student){
  if(!state.caps.v7 || state.offline || !readUrl(student.id)) return;
  const at = Date.parse(moodleOf(student).syncedAt) || 0;
  if(Date.now() - at > SIX_HOURS && !autoSync.busy){ autoSync.busy = true; syncMoodle(student, { quiet:true }).finally(()=>{ autoSync.busy = false; render(); }); }
}

/** The card in Settings: connect, sync, import a file, disconnect. */
export function renderMoodleCard(student){
  const card = document.createElement('section'); card.className = 'card'; card.id = 'set-moodle';
  const m = moodleOf(student), url = readUrl(student.id);
  card.innerHTML = `<h2><span class="htitle">Moodle</span>${url ? ' <span class="tag">Connected</span>' : ''}</h2>
    <p class="muted" style="margin-top:0;">Bring deadlines and online sessions from <b>${esc(MOODLE_HOST)}</b> into your timetable. Your Moodle password is never needed.</p>
    ${m.syncedAt ? `<div class="kv"><span>Last synced</span><b>${esc(new Date(m.syncedAt).toLocaleString('en-GB', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' }))}</b></div>
      <div class="kv"><span>Events on your timetable</span><b>${m.events.length}</b></div>` : ''}
    <details ${url ? '' : 'open'} class="faq"><summary>How to connect</summary>
      <ol class="steps"><li>Open Moodle and go to <b>Calendar</b>, then <b>Import or export calendars</b>.</li>
        <li>Choose <b>Export calendar</b>, pick <b>All events</b> and <b>Recent and next 60 days</b>, then <b>Get calendar URL</b>.</li>
        <li>Copy the address (it looks like <code>${esc(MOODLE_URL_HELP)}</code>) and paste it below.</li></ol></details>
    <div class="field"><label for="mdUrl">Calendar address</label><input id="mdUrl" type="url" autocomplete="off" placeholder="https://${esc(MOODLE_HOST)}/calendar/export_execute.php?..." value="${esc(url)}"></div>
    <div class="row"><button class="btn" id="mdConnect">${url ? 'Save and sync' : 'Connect and sync'}</button>
      ${url ? '<button class="btn secondary" id="mdSync">Sync now</button><button class="btn secondary danger" id="mdOff">Disconnect</button>' : ''}</div>
    <div class="muted" style="margin:8px 0 4px;">This link works like a password for your calendar, so it is kept on this device only. Disconnecting forgets it. Deadlines already added stay in your tasks.</div>
    <div class="field" style="margin-top:10px;"><label for="mdFile">Or import a saved calendar file (.ics)</label><input id="mdFile" type="file" accept=".ics,text/calendar"></div>`;
  const q = s=>card.querySelector(s);
  q('#mdConnect').onclick = async e=>{
    const clean = cleanMoodleUrl(q('#mdUrl').value);
    if(!clean){ toast(`Paste the calendar address from Moodle. It starts with https://${MOODLE_HOST}/calendar/export_execute.php`); return; }
    e.target.disabled = true;
    writeUrl(student.id, clean);
    await syncMoodle(student);
    e.target.disabled = false;
    render();
  };
  q('#mdSync')?.addEventListener('click', async e=>{ e.target.disabled = true; await syncMoodle(student); e.target.disabled = false; });
  q('#mdOff')?.addEventListener('click', async ()=>{
    writeUrl(student.id, '');
    await saveExtras(student, { moodle:{ events:[], syncedAt:'' } });
    toast('Disconnected from Moodle');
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
  if(!state.caps.v7 || readUrl(student.id) || moodleOf(student).syncedAt) return null;
  let saved = '';
  try{ saved = localStorage.getItem(PROMPT_KEY) || ''; }catch{}
  if(saved === 'never' || (saved && Date.now() < Number(saved))) return null;
  const card = document.createElement('section'); card.className = 'card moodleprompt'; card.id = 'moodlePrompt';
  card.innerHTML = `<div><h3>Bring in your Moodle deadlines?</h3>
      <p class="muted" style="margin:2px 0 0;">Connect your calendar from ${esc(MOODLE_HOST)} and your assignment deadlines and online sessions appear here by themselves. No Moodle password needed.</p></div>
    <div class="row"><button class="btn" id="mpYes">Connect Moodle</button><button class="btn secondary" id="mpLater">Not now</button><button class="linkbtn" id="mpNever">Don't ask again</button></div>`;
  const hide = v=>{ try{ localStorage.setItem(PROMPT_KEY, v); }catch{} card.remove(); };
  card.querySelector('#mpYes').onclick = ()=>{ goToPage('settings'); setTimeout(()=>document.getElementById('set-moodle')?.scrollIntoView({ behavior:'smooth' }), 150); };
  card.querySelector('#mpLater').onclick = ()=>hide(String(Date.now() + 7 * 86400000));
  card.querySelector('#mpNever').onclick = ()=>hide('never');
  return card;
}
