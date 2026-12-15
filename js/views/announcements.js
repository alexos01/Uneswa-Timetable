import { campusName } from '../db.js';
import { progName, state, yearLabel } from '../state.js';
import { esc } from '../util.js';
import { visibleAnnouncements } from '../lib/announcements.js';
import { myModules } from './student.js';

/** What the student (or a visitor) sees: campus-wide posts and their own course's. */
export function studentAnnouncements(){
  return visibleAnnouncements(state.announcements, state.currentStudent ? myModules(state.currentStudent) : []);
}

/* Announcements, as students see them */
export function sortAnnouncements(list){
  return list.slice().sort((a,b)=>(b.pinned?1:0)-(a.pinned?1:0) || (b.created_at||'').localeCompare(a.created_at||''));
}

export function announcementCard(a, actionsHtml=''){
  const audience = a.programme_id ? `${progName(a.programme_id)}${a.year ? ' · '+yearLabel(a.year) : ''}`
    : a.campus_id ? `${campusName(a.campus_id)} campus` : 'All campuses';
  const date = a.created_at ? new Date(a.created_at).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' }) : '';
  return `<article class="announcement${a.pinned?' pinned':''}">
    <div class="anmeta">${a.pinned?'<span class="tag">Pinned</span> ':''}${esc(audience)} · ${esc(date)}${a.author_name?` · ${esc(a.author_name)}`:''}</div>
    <h3>${esc(a.title)}</h3>
    ${a.body ? `<div class="anbody">${esc(a.body).replace(/\n/g,'<br>')}</div>` : ''}
    ${actionsHtml}
  </article>`;
}

export function renderAnnouncements(){
  const wrap = document.createElement('div');
  wrap.className = 'card announcements';
  const list = sortAnnouncements(studentAnnouncements());
  wrap.innerHTML = `<h2><span class="htitle">Announcements</span>${list.length ? ` <span class="pill">${list.length}</span>` : ''}</h2>` +
    (list.length ? list.map(a=>announcementCard(a)).join('')
      : `<div class="empty-state">No announcements for ${esc(campusName(state.campusId))} right now.</div>`);
  return wrap;
}

/* Notifications: announcements and class notices in one feed, with what you have read marked off */
import { currentNudges } from './study.js';
import { todayIso } from './tasks.js';
import { ago, buildFeed, markRead, parseRead, serializeRead, unreadCount } from '../lib/feed.js';

const FILTERS = [['all', 'All'], ['unread', 'Unread'], ['changes', 'Class changes'], ['posts', 'Announcements']];
const KIND_ICON = {
  cancelled:'<path d="M6 6l12 12M18 6L6 18"/>', moved:'<path d="M5 12h14M13 6l6 6-6 6"/>', late:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  test:'<path d="M7 3h10v18H7zM10 8h4M10 12h4M10 16h2"/>', extra:'<path d="M12 5v14M5 12h14"/>', note:'<path d="M5 5h14v10H9l-4 4z"/>',
  announcement:'<path d="M4 13V9l12-5v14L4 13zM7 14l1 5h3l-1-4"/>', study:'<path d="M4 6c3-1 6-1 8 1 2-2 5-2 8-1v12c-3-1-6-1-8 1-2-2-5-2-8-1z M12 7v12"/>', pinned:'<path d="M12 17v5M8 3h8l-1 7 3 3H6l3-3z"/>',
};

const readKey = ()=>'uneswa_read:' + (state.currentStudentId ? 'student:' + state.currentStudentId : state.session ? 'user:' + state.session.user.id : 'guest');
const loadRead = ()=>{ try{ return parseRead(localStorage.getItem(readKey())); }catch{ return new Set(); } };
const saveRead = set=>{ try{ localStorage.setItem(readKey(), serializeRead(set)); }catch{} };

const audienceWords = a=>a.programme_id ? `${progName(a.programme_id)}${a.year ? ' · ' + yearLabel(a.year) : ''}`
  : a.campus_id ? `${campusName(a.campus_id)} campus` : 'All campuses';

export function currentFeed(){
  return buildFeed({
    announcements: state.announcements, notices: state.notices || [],
    sessions: state.currentStudent ? myModules(state.currentStudent) : [], audience: audienceWords,
    study: currentNudges(), today: todayIso(),
  });
}
export const unreadNow = ()=>state.caps.notices ? unreadCount(currentFeed(), loadRead()) : 0;

/** Refreshes the bell in the header without redrawing the page. */
export function updateBell(){
  const el = document.getElementById('bellBtn');
  if(!el) return;
  const n = unreadNow();
  el.classList.toggle('has', n > 0);
  const badge = el.querySelector('.bellbadge');
  badge.hidden = n === 0; badge.textContent = n > 99 ? '99+' : String(n);
  el.setAttribute('aria-label', n ? `Notifications, ${n} unread` : 'Notifications');
}

export function renderNotifications(){
  const wrap = document.createElement('div'); wrap.className = 'notifs';
  const feed = currentFeed();
  const read = loadRead();
  const fresh = new Set(feed.filter(i=>!read.has(i.id)).map(i=>i.id)); // what was new when this page opened
  let filter = state.notifFilter || 'all';
  const matches = i=>filter === 'all' || (filter === 'unread' && fresh.has(i.id))
    || (filter === 'changes' && i.type === 'notice') || (filter === 'posts' && i.type !== 'notice');

  const draw = ()=>{
    const list = feed.filter(matches);
    wrap.innerHTML = `<div class="pagehead"><div><h2 class="pagetitle">Notifications</h2>
        <p class="pagesub">${fresh.size ? `${fresh.size} new` : 'You are all caught up'}</p></div></div>
      <div class="chips" role="tablist" aria-label="Filter">${FILTERS.map(([id, label])=>`<button role="tab" data-f="${id}" aria-selected="${filter === id}" class="chip${filter === id ? ' on' : ''}">${label}${id === 'unread' && fresh.size ? ` <i>${fresh.size}</i>` : ''}</button>`).join('')}</div>
      <div class="notiflist">${list.length ? list.map(i=>`<article class="notif kind-${esc(i.kind)}${fresh.has(i.id) ? ' unread' : ''}" data-id="${esc(i.id)}">
          <span class="nicon" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${KIND_ICON[i.kind] || KIND_ICON.note}</svg></span>
          <div class="nmain"><div class="nhead"><h3>${esc(i.title)}</h3>${fresh.has(i.id) ? '<span class="newtag">New</span>' : ''}</div>
            <div class="nmeta">${esc([i.meta, ago(i.at)].filter(Boolean).join(' · '))}</div>
            ${i.body ? `<div class="nbody">${esc(i.body).replace(/\n/g, '<br>')}</div>` : ''}</div>
        </article>`).join('')
        : `<div class="empty-state">${filter === 'unread' ? 'Nothing new.' : 'No notifications for ' + esc(campusName(state.campusId)) + ' right now.'}</div>`}</div>`;
    wrap.querySelectorAll('[data-f]').forEach(b=>{ b.onclick = ()=>{ filter = b.dataset.f; state.notifFilter = filter; draw(); }; });
  };
  draw();

  // Looking at them is reading them: mark everything shown as read and update the bell.
  if(fresh.size){
    saveRead(markRead(read, [...fresh], feed.map(i=>i.id)));
    setTimeout(updateBell, 0);
  }
  return wrap;
}
