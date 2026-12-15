import { render } from '../render.js';
import { state } from '../state.js';
import { esc } from '../util.js';
import { pageFromHash, pagesFor, resolvePage } from '../lib/pages.js';
import { openCount } from '../lib/tasks.js';

/* Page navigation for a signed-in student: Timetable, Modules, Tasks, Exams, Settings.
   A bar under the header on a computer; a bar fixed to the bottom of the screen on a phone.
   The page is kept in the address (#/tasks), so the browser and Android back buttons work. */
const ICONS = {
  home:'<path d="M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>',
  modules:'<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11"/>',
  tasks:'<path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
  progress:'<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  exams:'<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
};

export const currentPage = hasModules=>{
  if(!state.page) state.page = resolvePage('', state.caps, hasModules);
  return resolvePage(state.page, state.caps, hasModules);
};

export function goToPage(id){
  if(location.hash === '#/' + id) { state.page = id; render(); return; }
  location.hash = '#/' + id; // hashchange renders
}

export function renderSubnav(page, student){
  const open = state.caps.v5 ? openCount(student.tasks) : 0;
  const nav = document.createElement('nav'); nav.className = 'subnav'; nav.setAttribute('aria-label', 'Pages');
  nav.innerHTML = pagesFor(state.caps).map(p=>`<button data-page="${p.id}" class="${p.id === page ? 'active' : ''}" ${p.id === page ? 'aria-current="page"' : ''}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[p.id]}</svg>
      <span>${esc(p.label)}</span>${p.id === 'tasks' && open ? `<i class="subbadge">${open}</i>` : ''}</button>`).join('');
  nav.querySelectorAll('[data-page]').forEach(b=>{ b.onclick = ()=>goToPage(b.dataset.page); });
  return nav;
}

/** Call once at start-up: follow the address when it changes (back button, shared link). */
export function initPageRouting(){
  const fromHash = ()=>pageFromHash(location.hash, state.caps);
  if(fromHash()) state.page = fromHash();
  window.addEventListener('hashchange', ()=>{
    state.page = fromHash() || state.page;
    if(state.tab === 'student'){ render(); window.scrollTo(0, 0); }
  });
}
