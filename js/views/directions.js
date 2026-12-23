import { state } from '../state.js';
import { esc } from '../util.js';
import { findVenue, navAvailable, searchPlaces, PLACES, ROOMS } from '../lib/campus.js';

/* Finding a class: a "Find it" button beside a venue opens walking directions from the main gate,
   with photos and steps to tick off, and the room on the campus map. Kwaluseni only.
   Directions and photos come from uneswa-nav by Vezokuhle Simelane (Vehzaaa), MIT: see campus/README.md. */

const TIP_KEY = 'uneswa.navTipSeen';
/** The live GPS map that uneswa-nav opens ("Smart Map"): a separate website, opened in the browser. */
export const LIVE_MAP_URL = 'https://nav.inframap.online/';
const liveMapLink = ()=>`<a class="navlive" href="${LIVE_MAP_URL}" target="_blank" rel="noopener"><span class="navlivedot" aria-hidden="true"></span>
  <span><b>Live map with GPS</b><br><span class="muted">See where you are on a satellite map. Opens in your browser, needs internet.</span></span><span aria-hidden="true">↗</span></a>`;
const photo = name=>`campus/photos/${encodeURIComponent(name)}.webp`;
const tipSeen = ()=>{ try{ return localStorage.getItem(TIP_KEY) === '1'; }catch{ return false; } };
const hideTip = ()=>{ try{ localStorage.setItem(TIP_KEY, '1'); }catch{} };

/** A "Find it" button for a venue, or '' when the campus or venue is not one we know. */
export function findItButton(venue, { onDark = false } = {}){
  if(!navAvailable(state.campusId) || !findVenue(venue)) return '';
  return `<button type="button" class="findit${onDark ? ' ondark' : ''}" data-findvenue="${esc(venue)}" aria-label="Find ${esc(venue)} on campus">Find it</button>`;
}

/** A button that opens the list of every place, for anything not on the timetable. */
export const campusGuideButton = ({ onDark = false } = {})=>navAvailable(state.campusId)
  ? `<button type="button" class="findit${onDark ? ' ondark' : ''}" data-campusguide>Campus guide</button>` : '';

function sheet(){
  document.getElementById('navSheet')?.remove();
  const dlg = document.createElement('dialog'); dlg.id = 'navSheet'; dlg.className = 'sheet navsheet';
  dlg.setAttribute('aria-labelledby', 'navTitle');
  dlg.addEventListener('close', ()=>dlg.remove());
  dlg.addEventListener('click', e=>{ if(e.target === dlg) dlg.close(); });
  document.body.appendChild(dlg);
  return dlg;
}
const head = (title, back)=>`<form method="dialog" class="sheethead">
  ${back ? '<button type="button" class="btn secondary small" data-navback aria-label="All places">‹ All places</button>' : ''}
  <h2 id="navTitle">${esc(title)}</h2><button class="btn secondary small" value="close">Close</button></form>`;

function mapHtml(room, open){
  if(!room) return '';
  return `<details class="sheetsec navmapsec"${open ? ' open' : ''}><summary>On the campus map · ${esc(room.label)}</summary>
    <div class="navmap" tabindex="0" aria-label="Campus map, ${esc(room.label)} ${esc(room.name)} is marked">
      <div class="navmapin"><img src="campus/map.webp" alt="Kwaluseni campus map" loading="lazy">
        <span class="navpin" style="left:${room.x}%;top:${room.y}%"><span>${esc(room.label)}</span></span></div></div>
    <div class="muted">${esc(room.label)}: ${esc(room.name)}. The entrance is at the bottom right.</div></details>`;
}

/** Opens directions to a place and/or map room. `venue` is what the timetable said, shown for reference. */
export function openPlace({ place, room, code = '' }, { venue = '', back = false } = {}){
  const dlg = sheet();
  const title = place ? place.short : room.label;
  const steps = place?.steps || [];
  const sub = [room && place ? `${room.label} · ${room.name}` : '', code ? `Room ${code} is in this building` : '', venue && venue.trim() !== code && normalDiffers(venue, place, room) ? `Timetable says “${venue}”` : ''].filter(Boolean).join(' · ');
  dlg.innerHTML = head(title, back) + (place ? `
    <section class="sheetsec"><h3 class="navname">${esc(place.name)}</h3>
      <div class="muted">${esc(place.desc)}</div>${sub ? `<div class="muted navsub">${esc(sub)}</div>` : ''}</section>
    ${place.photos.length ? `<div class="navphotos" tabindex="0" aria-label="Photos of ${esc(place.name)}, scroll sideways">${place.photos.map((p, i)=>
      `<img src="${photo(p)}" alt="${esc(place.name)}, photo ${i + 1} of ${place.photos.length}" loading="${i < 2 ? 'eager' : 'lazy'}" decoding="async">`).join('')}</div>` : ''}
    ${tipSeen() ? '' : '<div class="navtip"><span>Tap each step as you walk it.</span><button type="button" class="btn secondary small" data-navtip>Got it</button></div>'}
    <section class="sheetsec"><h3>From the main gate</h3>
      <ol class="navsteps">${steps.map((s, i)=>`<li><button type="button" aria-pressed="false" data-step="${i}"><span class="navnum" aria-hidden="true">${i + 1}</span><span>${esc(s)}</span></button></li>`).join('')}</ol></section>
    ${mapHtml(room || ROOMS.find(r=>r.place === place.id), false)}
    <div class="sheetsec">${liveMapLink()}</div>
    <div class="navprogress" role="status"><span class="navbar"><span style="width:0%"></span></span><b>Step 0 of ${steps.length}</b></div>`
  : `<section class="sheetsec"><h3 class="navname">${esc(room.name)}</h3>
      <div class="muted">There are no walking directions to ${esc(room.label)} yet. It is marked on the map below.</div></section>
    ${mapHtml(room, true)}<div class="sheetsec">${liveMapLink()}</div>`) + `<p class="navcredit muted">Directions and photos: <a href="https://github.com/Vehzaaa/uneswa-nav" target="_blank" rel="noopener">uneswa-nav</a> by Vezokuhle Simelane</p>`;

  const done = new Set();
  const bar = dlg.querySelector('.navbar span'), label = dlg.querySelector('.navprogress b');
  dlg.querySelectorAll('[data-step]').forEach(b=>{ b.onclick = ()=>{
    const i = +b.dataset.step;
    done.has(i) ? done.delete(i) : done.add(i);
    b.setAttribute('aria-pressed', String(done.has(i)));
    b.closest('li').classList.toggle('done', done.has(i));
    bar.style.width = `${Math.round(done.size / steps.length * 100)}%`;
    label.textContent = done.size === steps.length ? 'You are there' : `Step ${done.size} of ${steps.length}`;
  }; });
  dlg.querySelector('[data-navtip]')?.addEventListener('click', e=>{ hideTip(); e.target.closest('.navtip').remove(); });
  dlg.querySelector('[data-navback]')?.addEventListener('click', ()=>openGuide());
  const details = dlg.querySelector('.navmapsec');
  const centre = ()=>{ const pin = dlg.querySelector('.navpin'); if(pin && details.open) pin.scrollIntoView({ block:'center', inline:'center' }); };
  details?.addEventListener('toggle', centre);
  dlg.showModal();
  if(details?.open) dlg.querySelector('.navmap img').addEventListener('load', centre, { once:true });
}
const normalDiffers = (venue, place, room)=>![place?.short, place?.name, room?.label].some(x=>x && x.toLowerCase() === venue.trim().toLowerCase());

/** Every place, with a search box: for finding somewhere that is not on the timetable. */
export function openGuide(){
  const dlg = sheet();
  dlg.innerHTML = head('Campus guide') + `<section class="sheetsec"><input type="search" id="navSearch" placeholder="Search: MPH, Library, SLT, E6…" aria-label="Search places" autocomplete="off">${liveMapLink()}</section>
    <div class="navlist" id="navList"></div>`;
  const list = dlg.querySelector('#navList');
  const draw = q=>{
    const { places, rooms } = searchPlaces(q);
    list.innerHTML = places.map(p=>`<button type="button" class="navrow" data-place="${esc(p.id)}">
        ${p.photos.length ? `<img src="${photo(p.photos[p.photos.length - 1])}" alt="" loading="lazy">` : '<span class="navthumb"></span>'}
        <span><b>${esc(p.name)}</b><br><span class="muted">${esc(p.desc)}</span></span></button>`).join('')
      + rooms.map(r=>`<button type="button" class="navrow" data-room="${esc(r.label)}"><span class="navthumb">${esc(r.label)}</span>
        <span><b>${esc(r.name)}</b><br><span class="muted">On the map</span></span></button>`).join('')
      || '<div class="sheetsec muted">Nothing found. Try a building name such as Commerce, or a map code such as E6.</div>';
  };
  draw('');
  dlg.querySelector('#navSearch').oninput = e=>draw(e.target.value);
  list.onclick = e=>{
    const b = e.target.closest('.navrow'); if(!b) return;
    const place = PLACES.find(p=>p.id === b.dataset.place) || null;
    const room = place ? null : ROOMS.find(r=>r.label === b.dataset.room);
    openPlace({ place, room }, { back:true });
  };
  dlg.showModal();
}

document.addEventListener('click', e=>{
  const find = e.target.closest?.('[data-findvenue]');
  if(find){ e.preventDefault(); e.stopPropagation(); const hit = findVenue(find.dataset.findvenue); if(hit) openPlace(hit, { venue:find.dataset.findvenue }); return; }
  if(e.target.closest?.('[data-campusguide]')){ e.preventDefault(); openGuide(); }
});
