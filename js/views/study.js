import { state } from '../state.js';
import { esc } from '../util.js';
import { moodleOf, focusOf } from '../lib/extras.js';
import { minutesOn } from '../lib/focus.js';
import { studyNudges } from '../lib/nudges.js';
import { myExams } from './student.js';
import { goToPage } from './subnav.js';
import { todayIso } from './tasks.js';

/* Study reminders for the signed-in student: what is coming up, and a nudge to study for it. */
export function currentNudges(student = state.currentStudent){
  if(!student || !state.caps.v5) return [];
  const today = todayIso();
  return studyNudges({
    today, exams:myExams(student), tests:state.caps.v7 ? moodleOf(student).tests || [] : [],
    tasks:student.tasks || [], studiedToday:state.caps.v7 ? minutesOn(focusOf(student), today) > 0 : true,
  });
}

/** A card on the Timetable page, only when something is coming up. */
export function renderStudyCard(student){
  const items = currentNudges(student);
  if(!items.length) return null;
  const card = document.createElement('section'); card.className = 'card studycard'; card.id = 'studyCard';
  card.innerHTML = `<h3>Time to study</h3>
    <div class="nudges">${items.map(n=>`<div class="nudge ${esc(n.level)}"><b>${esc(n.title)}</b>${n.body ? `<span class="muted"> ${esc(n.body)}</span>` : ''}</div>`).join('')}</div>
    ${state.caps.v7 ? '<div class="row" style="margin-top:8px;"><button class="btn small" id="studyGo">Start a focus session</button></div>' : ''}`;
  card.querySelector('#studyGo')?.addEventListener('click', ()=>goToPage('progress'));
  return card;
}

/** While the app is open: a device notification for anything due today or tomorrow, once per day per item,
    only if the student allowed notifications. (Reminders when the app is closed need push, which is separate.) */
export function remindNow(student){
  try{
    if(typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const key = 'uneswa_nudged:' + student.id;
    const seen = new Set(JSON.parse(localStorage.getItem(key) || '[]'));
    const fresh = currentNudges(student).filter(n=>n.level === 'now' && !seen.has(n.id));
    if(!fresh.length) return;
    for(const n of fresh.slice(0, 2)) new Notification(n.title, { body:n.body || 'Time to study.', tag:n.id, icon:'icons/icon-192.png' });
    localStorage.setItem(key, JSON.stringify([...seen, ...fresh.map(n=>n.id)].slice(-60)));
  }catch{}
}
