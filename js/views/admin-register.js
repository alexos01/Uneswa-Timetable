import { isSuperAdmin, resetStudentPassword, sb } from '../db.js';
import { parseCsv, toCsv } from '../lib/csv.js';
import { REGISTER_TEMPLATE, registerRows } from '../lib/register.js';
import { saveText } from '../platform.js';
import { render } from '../render.js';
import { state } from '../state.js';
import { esc, toast } from '../util.js';

/* School register (migration 010): the university's list of students, and the switch that limits
   the app to them. Off until a super admin turns it on. */
const CHUNK = 100; // each private detail is hashed on the server, so a request stays well under its time limit

async function call(fn, args){
  const { data, error } = await sb.rpc(fn, args);
  if(error) throw error;
  return data;
}
const n = (x, one, many = one + 's')=>`${Number(x).toLocaleString('en-GB')} ${x === 1 ? one : many}`;

export async function renderAdminRegister(){
  const card = document.createElement('div'); card.className = 'card'; card.id = 'schoolRegister';
  let s;
  try{ s = await call('school_register_summary'); }
  catch(err){ card.innerHTML = `<h2><span class="htitle">School register</span></h2><div class="warnbox">Could not load it: ${esc(err.message)}</div>`; return card; }
  const boss = isSuperAdmin();
  card.innerHTML = `<h2><span class="htitle">School register</span> <span class="pill" id="regState">${s.enforced ? 'On' : 'Off'}</span></h2>
    <div class="${s.enforced ? 'infobox' : 'muted'}" style="margin-bottom:10px;">${s.enforced
      ? 'Only students on the university\'s list can use student accounts.'
      : 'The app is open: anyone can sign up with a student number. Turn this on when the university supplies its student list.'}</div>
    <div id="regCounts">${s.active || s.inactive ? `${n(s.active, 'student')} on the list${s.inactive ? `, ${n(s.inactive, 'student')} suspended or left` : ''}. Last updated ${new Date(s.updated_at).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' })}.` : 'No list uploaded yet.'}</div>
    ${s.no_proof ? `<div class="warnbox">${n(s.no_proof, 'student has', 'students have')} no private detail on the list, so each needs a one-time code from an admin to sign up.</div>` : ''}
    ${boss ? `<div class="divider"></div>
    <h3 style="margin:0 0 8px;">Upload the list</h3>
    <div class="muted" style="margin-bottom:8px;">A CSV file with at least a <b>Student number</b> column. <b>Private detail</b> is something only the student knows, such as their national ID number. It is scrambled when saved and can't be read back. <button class="linkbtn" type="button" id="regTemplate">Download a template</button></div>
    <div class="field"><label for="regFile">Student list (CSV)</label><input id="regFile" type="file" accept=".csv,text/csv"></div>
    <label class="row" style="font-size:13px;margin-bottom:10px;"><input type="checkbox" id="regFull"> This is the whole university's list: mark anyone missing from it as left</label>
    <button class="btn" id="regUpload" type="button">Upload list</button>
    <div id="regStatus" role="status" style="margin-top:8px;"></div>
    <div class="divider"></div>
    <h3 style="margin:0 0 8px;">Who can use the app</h3>
    <div class="field"><label for="regLabel">What students are asked for</label><input id="regLabel" maxlength="60" value="${esc(s.proof_label)}"></div>
    <button class="btn ${s.enforced ? 'danger' : 'terracotta'}" id="regSwitch" type="button" ${!s.enforced && !s.active ? 'disabled' : ''}>${s.enforced ? 'Turn off: let anyone sign up' : 'Turn on: registered students only'}</button>
    ${!s.enforced && !s.active ? '<div class="infobox" id="regWhy" style="margin-top:8px;">You can turn this on after you upload the university\'s student list above. Without a list, every student would be locked out.</div>' : ''}` : ''}
    ${s.active || s.inactive ? `<div class="divider"></div>
    <h3 style="margin:0 0 8px;">Help a student sign up</h3>
    <form class="row" id="regFind"><input id="regNumber" aria-label="Student number" placeholder="Student number" style="flex:1;min-width:160px;padding:9px;border:1px solid var(--line);border-radius:9px;"><button class="btn secondary">Look up</button></form>
    <div id="regFound" style="margin-top:8px;"></div>` : ''}`;
  const q = x=>card.querySelector(x);
  const status = (html, bad)=>{ q('#regStatus').className = bad ? 'warnbox' : 'infobox'; q('#regStatus').innerHTML = html; };

  q('#regTemplate')?.addEventListener('click', ()=>saveText(toCsv([REGISTER_TEMPLATE, ['202100123', 'Nomvula Dlamini', state.campuses[0]?.name || 'Kwaluseni', 'B.Sc. Computer Science', 'active', '']]), 'school-register-template.csv'));

  q('#regUpload')?.addEventListener('click', async ()=>{
    const file = q('#regFile').files[0], btn = q('#regUpload'), full = q('#regFull').checked;
    if(!file){ toast('Choose the CSV file first'); return; }
    btn.disabled = true;
    try{
      const { rows, errors, missing } = registerRows(parseCsv(await file.text()));
      if(missing){ status(`The first row needs a column called <b>${esc(missing)}</b>.`, true); return; }
      const sync = crypto.randomUUID();
      const bad = errors.map(e=>`Line ${e.line}: ${e.message}`);
      let saved = 0;
      for(let i = 0; i < rows.length; i += CHUNK){
        status(`Uploading ${Math.min(i + CHUNK, rows.length).toLocaleString('en-GB')} of ${n(rows.length, 'student')}. Keep this page open.`);
        const r = await call('import_school_register', { p_rows: rows.slice(i, i + CHUNK), p_sync: sync });
        saved += r.saved;
        bad.push(...r.skipped.map(x=>`${x.student_number}: ${x.reason}`));
      }
      let gone = 0;
      if(full && bad.length) bad.unshift('Nobody was marked as left, because some lines were skipped. Fix them and upload again.');
      else if(full && saved){
        gone = await call('finish_school_register', { p_sync: sync });
        if(gone && confirm(`${n(gone, 'student is', 'students are')} not in this file. Mark them as left?${s.enforced ? ' They will be signed out.' : ''}`)) await call('finish_school_register', { p_sync: sync, p_apply: true });
        else gone = 0;
      }
      const msg = `<b>${n(saved, 'student')} saved.</b>${gone ? ` ${n(gone, 'student')} marked as left.` : ''}${bad.length ? ` ${n(bad.length, 'problem')}:<br>${bad.slice(0, 10).map(esc).join('<br>')}${bad.length > 10 ? `<br>and ${bad.length - 10} more` : ''}` : ''}`;
      const fresh = await renderAdminRegister(); // the new counts
      card.replaceWith(fresh);
      const out = fresh.querySelector('#regStatus');
      if(out){ out.className = bad.length ? 'warnbox' : 'infobox'; out.innerHTML = msg; }
    }catch(err){ status(`Stopped: ${esc(err.message)}. Upload the file again; students already saved are not duplicated.`, true); }
    finally{ btn.disabled = false; }
  });

  q('#regSwitch')?.addEventListener('click', async ()=>{
    const label = q('#regLabel').value.trim();
    const text = s.enforced ? 'Turn this off? Anyone will be able to sign up with any student number again.'
      : `Turn this on?\n\n- Every student is signed out and must enter their ${label || s.proof_label} once.\n- ${n(s.not_on_list, 'account')} of ${s.accounts} not on the list will be locked out (nothing is deleted).${s.no_proof ? `\n- ${n(s.no_proof, 'student')} will need a one-time code from an admin.` : ''}`;
    if(!confirm(text)) return;
    try{ await call('set_school_access', { p_enforced: !s.enforced, p_proof_label: label || null }); toast(s.enforced ? 'Anyone can sign up again' : 'Only registered students can use the app now'); render(); }
    catch(err){ toast('Could not change it: '+err.message); }
  });

  q('#regFind')?.addEventListener('submit', async e=>{
    e.preventDefault();
    const id = q('#regNumber').value.trim().toUpperCase(), out = q('#regFound');
    if(!id) return;
    try{
      const r = await call('school_register_lookup', { p_number: id });
      if(!r){ out.innerHTML = '<div class="warnbox">Not on your campus\'s list.</div>'; return; }
      out.innerHTML = `<div class="infobox"><b>${esc(r.full_name || r.student_number)}</b> · ${esc(r.student_number)}${r.programme ? ` · ${esc(r.programme)}` : ''} · ${esc(r.status)}<br>${r.account === 'password' ? 'Has an account. To help them back in, use Reset password above.' : 'No account yet.'}
        ${r.account !== 'password' && r.status === 'active' ? '<div style="margin-top:8px;"><button class="btn small" type="button" id="regCode">Give a one-time code</button></div>' : ''}</div>`;
      out.querySelector('#regCode')?.addEventListener('click', async ()=>{
        if(!confirm(`Have you checked that this is ${r.full_name || r.student_number}? The code lets them set a password for ${r.student_number}.`)) return;
        try{ state.studentCode = { id:r.student_number, code: await resetStudentPassword(r.student_number) }; render(); }
        catch(err){ toast('Could not make a code: '+err.message); }
      });
    }catch(err){ toast('Could not look them up: '+err.message); }
  });
  return card;
}
