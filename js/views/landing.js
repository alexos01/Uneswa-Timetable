import { esc } from '../util.js';
import { state } from '../state.js';
import { LIVE_MAP_URL } from './directions.js';
import { PLACES } from '../lib/campus.js';

/* The welcome page shown before anyone has signed in: a photo header with the sign-in
   form beside it, what the app does, who it is for, and common questions.
   Pictures are loaded from the University of Eswatini website (uneswa.ac.sz). Each one
   hides itself if it cannot load (offline, or the address changes), so nothing breaks. */
// Copies of photos from the University of Eswatini website (uneswa.ac.sz), kept in img/uneswa/
// so they always show, load fast, work offline and need no request to another site.
export const PHOTOS = {
  hero:          'img/uneswa/hero.webp',
  undergraduate: 'img/uneswa/undergraduate.webp',
  postgraduate:  'img/uneswa/postgraduate.webp',
  distance:      'img/uneswa/distance.webp',
  research:      'img/uneswa/research.webp',
};

const ICONS = {
  calendar:'<path d="M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>',
  exam:'<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5"/>',
  tasks:'<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
  bell:'<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0"/>',
  offline:'<path d="M12 4v10m0 0-4-4m4 4 4-4M5 18h14"/>',
  plan:'<path d="M4 6h16M4 12h10M4 18h6M17 14l3 3-3 3"/>',
  pin:'<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
};
const FEATURES = [
  ['calendar', 'Day, week, month and agenda', 'See your classes the way you plan your life. Every subject gets its own colour.'],
  ['exam', 'Exams on your timetable', 'Only your own exams, each one once, with a countdown to the next.'],
  ['tasks', 'Tasks and homework', 'Add due dates, track progress and see what is overdue on your Today card.'],
  ['plan', 'Study plan you can drag', 'Block out revision time, stretch it, move it and add notes.'],
  ['bell', 'Reminders and alerts', 'Get a nudge before class, and a message when a class is late, cancelled or moved.'],
  ['offline', 'Works without data', 'Install it on your phone. Your timetable opens even with no connection.'],
  ['pin', 'Find your class', 'Tap Find it beside a venue for photos and steps from the main gate. Kwaluseni campus.'],
];
const AUDIENCE = [
  ['undergraduate', 'Undergraduate', 'Degrees across every faculty, with your year and subjects filtered for you.'],
  ['postgraduate', 'Postgraduate and master\'s', 'Postgraduate diplomas, PGCE, master\'s and PhD timetables.'],
  ['distance', 'Distance education (IDE)', 'A timetable that follows you wherever you study from.'],
  ['research', 'Groups and staff', 'Repeat groups, societies and lecturers\' own weeks, added by staff and approved by an admin.'],
];
export const FAQ = [
  ['Is this the university\'s official timetable?', 'No. It is a student-built tool. Always check official notices from your department for changes.'],
  ['Does it cost anything?', 'No. It is free to use.'],
  ['Do I need data to use it?', 'You need a connection to sign in and to get updates. After that your timetable is saved on your phone and opens offline.'],
  ['I forgot my password', 'Ask your campus admin for a one-time code. Enter your student number, then the code, and choose a new password.'],
  ['Who can see my timetable?', 'Only you, using your student number and password. Campus admins can see the student list for their campus so they can help with problems. Read the Privacy Policy for the details.'],
];

const icon = name=>`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
// The photos come last: on a slow connection they would take room from the sign-in form and the timetable.
function showPhotos(page, tries = 0){
  if(!state.loaded && !state.offline && tries < 60){ setTimeout(()=>showPhotos(page, tries + 1), 250); return; }
  if(page.isConnected) for(const img of page.querySelectorAll('img[data-src]')){ img.src = img.dataset.src; img.removeAttribute('data-src'); }
}
const photo = (src, cls)=>`<img class="${cls}" data-src="${esc(src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;

/** Wraps the sign-in form (`gate`) in the welcome page. */
export function renderLanding(gate){
  const page = document.createElement('div'); page.className = 'landing';
  const campuses = state.campuses?.length ? state.campuses.map(c=>c.name).join(', ') : 'Kwaluseni, Luyengo and Mbabane';
  page.innerHTML = `<section class="hero">${photo(PHOTOS.hero, 'herobg')}<div class="heroshade"></div>
      <div class="herogrid"><div class="herohead">
        <span class="eyebrow">For University of Eswatini students and staff</span>
        <div class="herotitle" role="heading" aria-level="2">Your classes, exams and study time in one place</div></div>
      <div class="herogate" id="herogate"></div>
      <div class="herotext"><p>Pick your course, tick your modules and your week builds itself. Add your tasks, plan your revision and get reminded before class. It works on every campus: ${esc(campuses)}.</p>
        <p><a class="btn small secondary heroalt" href="#how">See how it works</a> <a class="btn small secondary heroalt" href="#findplace">Find a building</a></p>
      </div></div></section>
    <section class="lsection lfind" id="findplace"><div><h2>Lost on campus?</h2>
        <p>Photos and step-by-step directions from the main gate to ${PLACES.length} places on the Kwaluseni campus, from the MPH and SLT to the Library and Commerce. No sign-in needed.</p>
        <div class="row"><button type="button" class="btn" data-campusguide>Find a building</button>
          <a class="btn secondary" href="${LIVE_MAP_URL}" target="_blank" rel="noopener">Live map with GPS ↗</a></div>
        <p class="muted">Directions and photos: <a href="https://github.com/Vehzaaa/uneswa-nav" target="_blank" rel="noopener">uneswa-nav</a> by Vezokuhle Simelane</p></div>
      <div class="lfindpics" aria-hidden="true">${['mph_4', 'slt_5', 'library_11'].map(n=>photo(`campus/photos/${n}.webp`, 'lfindimg')).join('')}</div></section>
    <section class="lsection" id="features"><h2>What you get</h2>
      <div class="featuregrid">${FEATURES.map(([i, t, d])=>`<div class="feature"><span class="ficon">${icon(i)}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join('')}</div></section>
    <section class="lsection" id="who"><h2>For every kind of student</h2>
      <div class="audgrid">${AUDIENCE.map(([k, t, d])=>`<figure class="aud">${photo(PHOTOS[k], 'audimg')}<figcaption><b>${esc(t)}</b><span>${esc(d)}</span></figcaption></figure>`).join('')}</div>
      <p class="muted photocredit">Photos: <a href="https://www.uneswa.ac.sz" target="_blank" rel="noopener">uneswa.ac.sz</a></p></section>
    <section class="lsection" id="how"><h2>How it works</h2>
      <ol class="steps"><li><b>Create an account with your student number.</b><span>Choose a password only you know. It keeps your timetable yours.</span></li>
        <li><b>Pick your level, faculty and course.</b><span>Tick the modules you take. Subjects and years are filtered for you.</span></li>
        <li><b>Use it every day.</b><span>Check Today, tick off tasks, drag study blocks and turn on reminders.</span></li></ol></section>
    <section class="lsection" id="faq"><h2>Questions</h2>
      ${FAQ.map(([q, a])=>`<details class="faq"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>`;
  page.querySelector('#herogate').appendChild(gate);
  page.querySelectorAll('img').forEach(img=>img.addEventListener('error', ()=>{ img.hidden = true; img.parentElement?.classList.add('nophoto'); }));
  setTimeout(()=>showPhotos(page), 0);
  return page;
}
