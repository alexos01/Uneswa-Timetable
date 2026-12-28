import { state } from '../state.js';
import { esc, toast } from '../util.js';
import { GRADE_KINDS, KIND_LABEL, addGrade, bandFor, cleanScale, effectiveScale, effectiveSchemes, gpaEstimate, maxPoint, overallAverage, percent, removeGrade, subjectStats, trend, validateScale, degreeClass } from '../lib/grades.js';
import { CALENDAR_EDITION, courseInfo, courseworkShare } from '../lib/courses.js';
import { FOCUS_PRESETS, byCode, clock, isFinished, logSession, minutesOn, nextTimer, remainingMs, startTimer, streak } from '../lib/focus.js';
import { focusOf, gradesOf, gradingOf } from '../lib/extras.js';
import { bindSchemeFields, checkScheme, readScale, scaleFields, schemeFields, setByText, weightsText } from './grading.js';
import { colorOf } from '../lib/subjects.js';
import { formatDay } from '../lib/notices.js';
import { openCount } from '../lib/tasks.js';
import { saveExtras } from './extras.js';
import { todayIso } from './tasks.js';

/* Progress: a focus timer and a grades book. */
const TIMER_KEY = 'uneswa_focus';
const readTimer = ()=>{ try{ return JSON.parse(localStorage.getItem(TIMER_KEY) || 'null'); }catch{ return null; } };
const writeTimer = t=>{ try{ t ? localStorage.setItem(TIMER_KEY, JSON.stringify(t)) : localStorage.removeItem(TIMER_KEY); }catch{} };
const hours = m=>m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
const bar = (pct, color)=>`<span class="bar"><i style="width:${Math.max(2, Math.min(100, pct))}%;background:${color}"></i></span>`;

export function renderFocus(student, { colors, codes }){
  const card = document.createElement('div'); card.className = 'card'; card.id = 'focusCard';
  const sessions = focusOf(student), today = todayIso();
  const openTasks = (student.tasks || []).filter(t=>!t.done);
  const preset = id=>FOCUS_PRESETS.find(p=>p.id === id) || FOCUS_PRESETS[0];
  let timer = readTimer(), tick = null;

  const stats = `<div class="statrow"><div><b>${hours(minutesOn(sessions, today))}</b><span>Today</span></div>
      <div><b>${streak(sessions, today)}</b><span>Day streak</span></div><div><b>${sessions.length}</b><span>Sessions</span></div></div>`;
  const week = byCode(sessions, today, 7), top = week[0]?.minutes || 1;
  const weekRows = week.map(w=>`<div class="fcrow"><span class="fccode">${esc(w.code)}</span>${bar(w.minutes / top * 100, colorOf(colors, w.code).line)}<span class="muted">${hours(w.minutes)}</span></div>`).join('');

  const finish = async ()=>{
    clearInterval(tick);
    const t = timer;
    if(!t) return;
    if(t.phase === 'work'){
      const minutes = t.durationMs / 60000;
      timer = nextTimer(t); writeTimer(timer);
      notify('Focus session done', `Nice work. Take a ${preset(t.preset).rest} minute break.`);
      await saveExtras(student, { focus:logSession(sessions, { code:t.code, taskId:t.taskId, minutes }) });
    }else{
      timer = null; writeTimer(null);
      notify('Break over', 'Ready for another session?');
      draw();
    }
  };
  function notify(title, body){
    toast(`${title}. ${body}`);
    try{ navigator.vibrate?.([200, 100, 200]); }catch{}
    try{ if(window.Notification?.permission === 'granted') new Notification(title, { body, icon:'icons/icon-192.png' }); }catch{}
  }

  function draw(){
    clearInterval(tick);
    if(timer && isFinished(timer)){ finish(); return; }
    card.innerHTML = `<h2><span class="htitle">Focus</span></h2>
      ${timer ? `<div class="timerbox ${timer.phase}"><div class="timerphase">${timer.phase === 'work' ? 'Focus' : 'Break'}${timer.code ? ` · ${esc(timer.code)}` : ''}</div>
          <div class="timerclock" id="fcClock" role="timer" aria-live="off">${clock(remainingMs(timer))}</div>
          <button class="btn secondary" id="fcStop">${timer.phase === 'work' ? 'Stop (not counted)' : 'Skip break'}</button></div>`
      : `<div class="field"><label for="fcPreset">Session</label><select id="fcPreset">${FOCUS_PRESETS.map(p=>`<option value="${p.id}">${p.label} minutes (focus / break)</option>`).join('')}</select></div>
         <div class="row"><div class="field" style="flex:1;min-width:140px;"><label for="fcCode">Subject</label><select id="fcCode"><option value="">Any subject</option>${codes.map(c=>`<option>${esc(c)}</option>`).join('')}</select></div>
           ${openCount(student.tasks) ? `<div class="field" style="flex:1;min-width:140px;"><label for="fcTask">Working on</label><select id="fcTask"><option value="">Nothing in particular</option>${openTasks.map(t=>`<option value="${esc(t.id)}" data-code="${esc(t.code)}">${esc(t.title)}</option>`).join('')}</select></div>` : ''}</div>
         <button class="btn terracotta" id="fcStart" style="width:100%;">Start focus session</button>`}
      ${stats}${weekRows ? `<div class="subhead">Last 7 days</div>${weekRows}` : '<div class="muted" style="margin-top:10px;">Finished sessions show up here, and a streak builds when you focus on consecutive days.</div>'}`;
    const q = s=>card.querySelector(s);
    q('#fcTask')?.addEventListener('change', e=>{ const c = e.target.selectedOptions[0]?.dataset.code; if(c) q('#fcCode').value = c; });
    q('#fcStart')?.addEventListener('click', async ()=>{
      timer = startTimer({ preset:preset(q('#fcPreset').value), code:q('#fcCode').value, taskId:q('#fcTask')?.value || '' });
      writeTimer(timer);
      try{ if(window.Notification?.permission === 'default') await Notification.requestPermission(); }catch{}
      draw();
    });
    q('#fcStop')?.addEventListener('click', ()=>{ timer = null; writeTimer(null); draw(); });
    if(timer){
      tick = setInterval(()=>{
        if(!document.body.contains(card)){ clearInterval(tick); return; }
        if(isFinished(timer)){ finish(); return; }
        const c = card.querySelector('#fcClock'); if(c) c.textContent = clock(remainingMs(timer));
      }, 500);
    }
  }
  draw();
  return card;
}

let howOpen = false; // "How your marks count" stays open across redraws
export function renderGrades(student, { colors, codes }){
  const card = document.createElement('div'); card.className = 'card'; card.id = 'gradesCard';
  const grades = gradesOf(student), own = gradingOf(student);
  const allCodes = [...new Set([...codes, ...grades.map(g=>g.code)])].sort();
  // Staff's marking schemes and campus scale win; the student's own fill the gaps.
  const schemes = effectiveSchemes(allCodes, state.caps.v8 ? state.moduleGrading : [], own.modules, c=>({ credits:courseInfo(c)?.credits, coursework:courseworkShare(c) }));
  const scale = effectiveScale(state.caps.v8 ? state.gradingScale : null, own.scale);
  const stats = subjectStats(grades, schemes), avg = overallAverage(grades, schemes), tr = trend(grades);
  const gpa = gpaEstimate(grades, { scale:scale.bands, schemes }), top = maxPoint(scale.bands);
  const scaleNote = scale.source === 'staff' ? `GPA out of ${top} on the campus scale set by ${esc(scale.setBy || 'your campus admin')}, weighted by module credits.`
    : scale.source === 'own' ? `GPA out of ${top} on your own scale, weighted by module credits.`
    : `GPA out of ${top} on the UNESWA scale, weighted by module credits (Calendar ${CALENDAR_EDITION}).${degreeClass(gpa) ? ` ${degreeClass(gpa)} range for a Bachelor's degree, if your cumulative GPA stays here.` : ' Below 2.00: at this level a semester brings an academic warning.'} An estimate from the marks you entered, not an official result.`;
  const arrow = { up:'<span class="trend up" title="Improving">▲ Improving</span>', down:'<span class="trend down" title="Dropping">▼ Dropping</span>', flat:'<span class="trend">● Steady</span>' }[tr] || '';
  const sorted = [...grades].sort((a, b)=>(b.date || '').localeCompare(a.date || ''));
  card.innerHTML = `<h2><span class="htitle">Grades</span>${grades.length ? ` <span class="tag">${grades.length}</span>` : ''}</h2>
    ${grades.length ? `<div class="statrow"><div><b>${avg}%</b><span>Average</span></div><div><b id="grGpa">${gpa.toFixed(2)}</b><span>${scale.source === 'calendar' ? 'GPA estimate' : 'GPA'}</span></div><div>${arrow || '<b>-</b>'}<span>Trend</span></div></div>
      <div class="muted" id="grScaleNote" style="margin:-4px 0 10px;">${scaleNote}</div>
      ${stats.map(s=>`<div class="fcrow" data-subject="${esc(s.code)}"><span class="fccode">${esc(s.code)}</span>${bar(s.average, colorOf(colors, s.code).line)}<b>${s.average}%${bandFor(s.average, scale.bands).letter ? ` <span class="tag">${esc(bandFor(s.average, scale.bands).letter)}</span>` : ''}</b></div>`).join('')}
      ${stats.length > 1 ? `<div class="muted" style="margin:6px 0 10px;">Strongest: <b>${esc([...stats].sort((a, b)=>b.average - a.average)[0].code)}</b> · Needs most work: <b>${esc([...stats].sort((a, b)=>a.average - b.average)[0].code)}</b></div>` : ''}` : ''}
    <div class="subhead">Add a result</div>
    <div class="formgrid">
      <div class="field"><label for="grCode">Subject</label><select id="grCode"><option value="">Choose…</option>${codes.map(c=>`<option>${esc(c)}</option>`).join('')}</select></div>
      <div class="field"><label for="grTitle">Name</label><input id="grTitle" maxlength="60" placeholder="e.g. Test 1"></div>
      <div class="field"><label for="grKind">Type</label><select id="grKind">${GRADE_KINDS.map(k=>`<option value="${k.id}">${k.label}</option>`).join('')}</select></div>
      <div class="field"><label for="grScore">Your mark</label><input id="grScore" type="number" inputmode="decimal" min="0" step="any"></div>
      <div class="field"><label for="grOutOf">Out of</label><input id="grOutOf" type="number" inputmode="decimal" min="1" step="any" value="100"></div>
      <div class="field"><label for="grWeight">Weight (%)</label><input id="grWeight" type="number" inputmode="decimal" min="1" max="100" step="any" placeholder="optional"></div>
      <div class="field"><label for="grDate">Date</label><input id="grDate" type="date" value="${todayIso()}"></div>
    </div>
    <button class="btn" id="grAdd">Add result</button>
    ${sorted.length ? `<div id="grList" style="margin-top:14px;">${sorted.map(g=>`<div class="grrow" data-grade="${esc(g.id)}"><div><b>${esc(g.code)}</b> ${esc(g.title)} <span class="tag">${esc(KIND_LABEL[g.kind] || '')}</span>
        <div class="muted">${g.date ? esc(formatDay(g.date)) + ' · ' : ''}${g.score}/${g.outOf}${g.weight !== 1 ? ` · counts ${g.weight}%` : ''}</div></div>
        <b class="grpct">${Math.round(percent(g) * 10) / 10}%</b><button class="btn small danger" data-delgrade="${esc(g.id)}" aria-label="Delete ${esc(g.title)}">×</button></div>`).join('')}</div>`
      : '<div class="muted" style="margin-top:10px;">Add a mark as you get it back and see your average per subject.</div>'}
    ${allCodes.length ? `<details class="howcount" id="howCount" ${howOpen ? 'open' : ''}><summary>How your marks count</summary>
      <div class="muted" style="margin:6px 0 8px;">What each kind of work is worth and each module’s credits. The UNESWA Calendar's credits and coursework-to-exam split are used unless your lecturer, class rep or admin has set something else.</div>
      ${allCodes.map(c=>{ const sc = schemes[c];
        return `<div class="schemerow" data-scheme="${esc(c)}"><div><b>${esc(c)}</b>${sc.credits ? ` · ${sc.credits} credits` : ''}
            <div class="muted">${sc.source === 'none' ? 'Not set: every mark counts the same' : sc.source === 'calendar' ? (sc.coursework ? `Coursework ${Math.round(sc.coursework)}% · Exam ${Math.round(100 - sc.coursework)}% (UNESWA Calendar)` : 'Every mark counts the same; credits from the UNESWA Calendar') : esc(weightsText(sc.weights))}</div></div>
          ${sc.source === 'staff' ? `<span class="tag locked" title="Set by staff">Set by ${esc(setByText(sc))}</span>`
            : `<button class="btn small secondary" type="button" data-editscheme="${esc(c)}">${sc.source === 'own' ? 'Edit mine' : 'Set my own'}</button>`}</div>`; }).join('')}
      <div id="ownScheme"></div>
      ${scale.source === 'staff' ? '' : `<div class="subhead">GPA scale</div>
        <div class="muted" style="margin-bottom:6px;">${scale.source === 'own' ? 'You are using your own scale.' : 'This is the UNESWA Calendar scale, out of 6.'} You can set another if your faculty uses one.</div>
        <button class="btn small secondary" type="button" id="ownScaleBtn">${scale.source === 'own' ? 'Edit my scale' : 'Set my own scale'}</button><div id="ownScale"></div>`}
    </details>` : ''}`;
  const q = s=>card.querySelector(s);
  q('#grAdd').onclick = ()=>{
    try{ saveExtras(student, { grades:addGrade(grades, { code:q('#grCode').value, title:q('#grTitle').value, kind:q('#grKind').value, score:q('#grScore').value, outOf:q('#grOutOf').value, weight:q('#grWeight').value, date:q('#grDate').value }) }); }
    catch(e){ toast(e.message); }
  };
  card.querySelectorAll('[data-delgrade]').forEach(b=>{ b.onclick = ()=>saveExtras(student, { grades:removeGrade(grades, b.dataset.delgrade) }); });
  q('#howCount')?.addEventListener('toggle', e=>{ howOpen = e.target.open; });
  const saveGrading = patch=>saveExtras(student, { grading:{ ...own, ...patch } });
  card.querySelectorAll('[data-editscheme]').forEach(b=>{ b.onclick = ()=>{
    const code = b.dataset.editscheme, mine = own.modules?.[code] || {};
    const box = q('#ownScheme');
    box.innerHTML = `<div class="subhead">Your scheme for ${esc(code)}</div>${schemeFields('own', mine, { code })}
      <div class="row" style="margin-top:8px;"><button class="btn small" type="button" id="ownSave">Save</button>${own.modules?.[code] ? '<button class="btn small secondary danger" type="button" id="ownDel">Remove mine</button>' : ''}</div>`;
    const read = bindSchemeFields(box, 'own');
    box.querySelector('#ownSave').onclick = ()=>{
      const sc = checkScheme(read());
      if(sc.error){ toast(sc.error); return; }
      saveGrading({ modules:{ ...own.modules, [code]:{ credits:sc.credits, weights:sc.weights } } });
    };
    box.querySelector('#ownDel')?.addEventListener('click', ()=>{ const m = { ...own.modules }; delete m[code]; saveGrading({ modules:m }); });
    box.querySelector('input')?.focus();
  }; });
  q('#ownScaleBtn')?.addEventListener('click', ()=>{
    let bands = cleanScale(own.scale || scale.bands);
    const box = q('#ownScale');
    const draw = ()=>{
      box.innerHTML = scaleFields('osc', bands) + `<div class="row" style="margin-top:8px;"><button class="btn small secondary" type="button" id="oscAdd">Add band</button>
        <button class="btn small" type="button" id="oscSave">Save my scale</button>${own.scale ? '<button class="btn small secondary danger" type="button" id="oscDel">Use the UNESWA scale</button>' : ''}</div>`;
      box.querySelectorAll('[data-delband]').forEach(x=>{ x.onclick = ()=>{ bands = readScale(box, 'osc'); bands.splice(Number(x.dataset.delband), 1); draw(); }; });
      box.querySelector('#oscAdd').onclick = ()=>{ bands = [...readScale(box, 'osc'), { min:'', letter:'', point:'' }]; draw(); };
      box.querySelector('#oscSave').onclick = ()=>{ const b = readScale(box, 'osc'), err = validateScale(b); if(err){ toast(err); return; } saveGrading({ scale:cleanScale(b) }); };
      box.querySelector('#oscDel')?.addEventListener('click', ()=>saveGrading({ scale:null }));
    };
    draw();
  });
  return card;
}
