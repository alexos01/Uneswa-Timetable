import { sb } from '../db.js';
import { state } from '../state.js';
import { esc, toast } from '../util.js';
import { courseInfo } from '../lib/courses.js';
import { DEFAULT_SCALE, GRADE_KINDS, KIND_LABEL, canOverride, cleanScale, cleanWeights, validateCredits, validateScale, validateWeights } from '../lib/grades.js';

/* Marking schemes and the GPA scale. Staff have the final say: lecturers, class reps and admins set a
   module's credits and how much each kind of work counts; campus admins set the GPA scale. A student can
   set their own where staff have set nothing (Progress). The forms here are shared by both. */

const ROLE_NAME = { lecturer:'lecturer', class_rep:'class rep', campus_admin:'admin', super_admin:'admin' };
export const setByText = r=>r ? `${r.set_by_name || r.setBy || 'staff'}${ROLE_NAME[r.set_by_role || r.role] ? ` (${ROLE_NAME[r.set_by_role || r.role]})` : ''}` : '';
/** "Assignment 20% · Exam 80%" */
export const weightsText = w=>GRADE_KINDS.filter(k=>Number(w?.[k.id]) > 0).map(k=>`${k.label} ${Number(w[k.id])}%`).join(' · ');

/** The inputs for one scheme: credits and a weight per kind, with a running total. */
export function schemeFields(prefix, scheme = {}, { disabled = false, code = '' } = {}){
  const w = scheme.weights || {};
  const dis = disabled ? 'disabled' : '';
  return `<div class="schemegrid">
      <div class="field"><label for="${prefix}Credits">Credits</label><input id="${prefix}Credits" type="number" inputmode="decimal" min="0" max="60" step="any" value="${scheme.credits ?? ''}" placeholder="${courseInfo(code)?.credits ? `${courseInfo(code).credits} in the Calendar` : 'e.g. 3'}" ${dis}></div>
      ${GRADE_KINDS.map(k=>`<div class="field"><label for="${prefix}W-${k.id}">${k.label} %</label><input id="${prefix}W-${k.id}" data-kind="${k.id}" type="number" inputmode="decimal" min="0" max="100" step="any" value="${Number(w[k.id]) > 0 ? Number(w[k.id]) : ''}" ${dis}></div>`).join('')}
    </div>
    <div class="muted schemetotal" id="${prefix}Total" aria-live="polite"></div>`;
}
/** Reads the scheme inputs; keeps the total line up to date as the person types. */
export function bindSchemeFields(root, prefix){
  const read = ()=>{
    const weights = {};
    root.querySelectorAll(`[id^="${prefix}W-"]`).forEach(i=>{ if(i.value !== '') weights[i.dataset.kind] = Number(i.value); });
    return { credits:root.querySelector(`#${prefix}Credits`).value, weights };
  };
  const total = ()=>{
    const t = Object.values(read().weights).reduce((a, b)=>a + (Number(b) || 0), 0);
    const el = root.querySelector(`#${prefix}Total`);
    if(el){ el.textContent = `Total: ${Math.round(t * 10) / 10}%${Math.abs(t - 100) <= 0.5 ? ' ✓' : ' (must be 100%)'}`; el.classList.toggle('ok', Math.abs(t - 100) <= 0.5); }
  };
  root.querySelectorAll(`[id^="${prefix}W-"]`).forEach(i=>i.addEventListener('input', total));
  total();
  return read;
}
/** Validates what bindSchemeFields read. Returns { error } or { credits, weights }. */
export function checkScheme({ credits, weights }){
  const error = validateCredits(credits) || validateWeights(weights);
  return error ? { error } : { credits:credits === '' ? null : Number(credits), weights:cleanWeights(weights) };
}

/** Rows of a GPA scale: from %, letter, grade point. */
export function scaleFields(prefix, bands){
  return `<div class="tablewrap"><table class="admintbl scaletbl" id="${prefix}Table"><thead><tr><th>From %</th><th>Letter</th><th>Points</th><th></th></tr></thead><tbody>
    ${bands.map((b, i)=>`<tr data-band="${i}"><td><input aria-label="Band ${i + 1} starts at %" data-f="min" type="number" min="0" max="100" step="any" value="${b.min}"></td>
      <td><input aria-label="Band ${i + 1} letter" data-f="letter" maxlength="4" value="${esc(b.letter || '')}"></td>
      <td><input aria-label="Band ${i + 1} grade points" data-f="point" type="number" min="0" max="10" step="any" value="${b.point}"></td>
      <td><button class="btn small secondary" type="button" data-delband="${i}" aria-label="Remove band ${i + 1}">×</button></td></tr>`).join('')}
    </tbody></table></div>`;
}
export const readScale = (root, prefix)=>[...root.querySelectorAll(`#${prefix}Table tbody tr`)].map(tr=>({
  min:tr.querySelector('[data-f=min]').value, letter:tr.querySelector('[data-f=letter]').value, point:tr.querySelector('[data-f=point]').value }));

const myRole = ()=>['campus_admin', 'super_admin'].includes(state.staff?.role) || state.staff?.legacy ? 'campus_admin' : state.staff?.role;

/** Staff: set the marking scheme of each of `codes`. Lecturers and reps see their own modules, admins every module. */
export function renderSchemeEditor(codes, { id = 'schemeEditor', intro = '' } = {}){
  const card = document.createElement('div'); card.className = 'card'; card.id = id;
  if(!state.caps.v8){
    card.innerHTML = `<h2><span class="htitle">Marking schemes</span></h2><div class="infobox">Marking schemes switch on once <code>supabase/migrations/008_grading_rules.sql</code> has been run in the Supabase SQL editor.</div>`;
    return card;
  }
  const list = [...new Set(codes)].sort();
  let picked = list.includes(card.dataset.picked) ? card.dataset.picked : list[0];
  const draw = ()=>{
    const rows = new Map(state.moduleGrading.map(r=>[r.code, r]));
    const row = rows.get(picked);
    const locked = row && !canOverride(myRole(), row.set_by_role);
    card.innerHTML = `<h2><span class="htitle">Marking schemes</span> <span class="pill">${list.filter(c=>rows.has(c)).length}/${list.length}</span></h2>
      <div class="muted" style="margin-bottom:10px;">${intro || 'How much each kind of work counts, and the module’s credits for the GPA. Students on the module see it in Progress, and it replaces anything they set themselves.'}</div>
      ${list.length ? `<div class="field"><label for="${id}Code">Module</label><select id="${id}Code">${list.map(c=>`<option value="${esc(c)}" ${c === picked ? 'selected' : ''}>${esc(c)}${rows.has(c) ? ' ✓' : ''}</option>`).join('')}</select></div>
        ${row ? `<div class="infobox" style="margin-bottom:10px;">Set by ${esc(setByText(row))}${locked ? '. Only a lecturer or admin can change it.' : '.'}</div>` : ''}
        ${schemeFields(id, row || {}, { disabled:locked, code:picked })}
        <div class="row" style="margin-top:10px;"><button class="btn" id="${id}Save" type="button" ${locked ? 'disabled' : ''}>Save scheme</button>
          ${row && !locked ? `<button class="btn secondary danger" id="${id}Clear" type="button">Remove</button>` : ''}</div>
        ${rows.size ? `<div class="subhead">Set so far</div>${list.filter(c=>rows.has(c)).map(c=>`<div class="kv"><span><b>${esc(c)}</b>${rows.get(c).credits ? ` · ${rows.get(c).credits} credits` : ''}</span><span class="muted">${esc(weightsText(rows.get(c).weights))}</span></div>`).join('')}` : ''}`
      : `<div class="empty-state">No modules yet.</div>`}`;
    if(!list.length) return;
    const q = s=>card.querySelector(s);
    q(`#${id}Code`).onchange = e=>{ picked = card.dataset.picked = e.target.value; draw(); };
    const read = bindSchemeFields(card, id);
    q(`#${id}Save`).onclick = async e=>{
      const s = checkScheme(read());
      if(s.error){ toast(s.error); return; }
      e.target.disabled = true;
      const { data, error } = await sb.from('module_grading').upsert({ campus_id:state.campusId, code:picked, credits:s.credits, weights:s.weights }, { onConflict:'campus_id,code' }).select().single();
      e.target.disabled = false;
      if(error){ toast(error.message); return; }
      state.moduleGrading = [...state.moduleGrading.filter(r=>r.code !== picked), data];
      toast(`${picked} marking scheme saved`); draw();
    };
    q(`#${id}Clear`)?.addEventListener('click', async ()=>{
      if(!confirm(`Remove the ${picked} marking scheme? Students go back to their own settings.`)) return;
      const { error } = await sb.from('module_grading').delete().eq('campus_id', state.campusId).eq('code', picked);
      if(error){ toast(error.message); return; }
      state.moduleGrading = state.moduleGrading.filter(r=>r.code !== picked);
      toast('Marking scheme removed'); draw();
    });
  };
  draw();
  return card;
}

/** Admin: the campus GPA scale. */
export function renderScaleEditor(){
  const card = document.createElement('div'); card.className = 'card'; card.id = 'scaleEditor';
  if(!state.caps.v8){ card.innerHTML = `<h2><span class="htitle">GPA scale</span></h2><div class="infobox">Run <code>supabase/migrations/008_grading_rules.sql</code> to set a GPA scale.</div>`; return card; }
  let bands = cleanScale(state.gradingScale?.bands || DEFAULT_SCALE);
  const draw = ()=>{
    const row = state.gradingScale;
    card.innerHTML = `<h2><span class="htitle">GPA scale</span></h2>
      <div class="muted" style="margin-bottom:10px;">Every student on this campus sees their GPA on this scale, in place of their own. ${row ? `Set by ${esc(row.updated_by_name || 'an admin')}.` : 'Not set yet: students see the UNESWA Calendar scale, out of 6.'}</div>
      ${scaleFields('sc', bands)}
      <div class="row" style="margin-top:10px;"><button class="btn secondary small" id="scAdd" type="button">Add band</button><button class="btn secondary small" id="scGeneric" type="button">Use the UNESWA Calendar scale</button></div>
      <div class="row" style="margin-top:10px;"><button class="btn" id="scSave" type="button">Save GPA scale</button>${row ? '<button class="btn secondary danger" id="scClear" type="button">Stop using a campus scale</button>' : ''}</div>`;
    const q = s=>card.querySelector(s);
    const keep = ()=>{ bands = readScale(card, 'sc'); };
    card.querySelectorAll('[data-delband]').forEach(b=>{ b.onclick = ()=>{ keep(); bands.splice(Number(b.dataset.delband), 1); draw(); }; });
    q('#scAdd').onclick = ()=>{ keep(); bands.push({ min:'', letter:'', point:'' }); draw(); };
    q('#scGeneric').onclick = ()=>{ bands = cleanScale(DEFAULT_SCALE); draw(); };
    q('#scSave').onclick = async e=>{
      keep();
      const err = validateScale(bands);
      if(err){ toast(err); return; }
      e.target.disabled = true;
      const { data, error } = await sb.from('grading_scales').upsert({ campus_id:state.campusId, bands:cleanScale(bands) }, { onConflict:'campus_id' }).select().single();
      e.target.disabled = false;
      if(error){ toast(error.message); return; }
      state.gradingScale = data; bands = cleanScale(data.bands);
      toast('GPA scale saved'); draw();
    };
    q('#scClear')?.addEventListener('click', async ()=>{
      if(!confirm('Stop using a campus GPA scale? Students go back to the UNESWA Calendar scale or their own.')) return;
      const { error } = await sb.from('grading_scales').delete().eq('campus_id', state.campusId);
      if(error){ toast(error.message); return; }
      state.gradingScale = null; toast('Campus GPA scale removed'); draw();
    });
  };
  draw();
  return card;
}

export { KIND_LABEL };
