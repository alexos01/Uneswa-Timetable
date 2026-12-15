// The notification feed: announcements and class notices in one list, newest first,
// with a read / unread mark that is kept per person on this device. Pure, unit tested.
import { visibleAnnouncements } from './announcements.js';
import { NOTICE_KINDS, describeNotice, noticesFor } from './notices.js';

const KEEP = 400; // read marks kept per person
const stamp = x=>x.created_at || x.notice_date || '';

/** One list for the notifications page. `sessions` are the student's ticked sessions
    (none for staff, who see the campus-wide posts). `audience(a)` words who an announcement is for. */
export function buildFeed({ announcements = [], notices = [], sessions = [], audience = ()=>'', study = [], today = '' } = {}){
  const items = [];
  for(const n of study) items.push({ id:n.id, type:'study', kind:'study', title:n.title, body:n.body || '', meta:'Study reminder', at:today ? today + 'T07:00:00' : '', pinned:n.level === 'now' });
  for(const a of visibleAnnouncements(announcements, sessions)){
    items.push({ id:'a:' + a.id, type:'announcement', kind:a.pinned ? 'pinned' : 'announcement',
      title:a.title, body:a.body || '', meta:[audience(a), a.author_name].filter(Boolean).join(' · '),
      at:stamp(a), pinned:!!a.pinned });
  }
  for(const n of sessions.length ? noticesFor(notices, sessions) : []){
    const d = describeNotice(n);
    items.push({ id:'n:' + n.id, type:'notice', kind:n.kind in NOTICE_KINDS ? n.kind : 'note',
      title:d.heading, body:n.details || '', meta:d.when, at:stamp(n), pinned:false });
  }
  return items.sort((a, b)=>(b.pinned - a.pinned) || b.at.localeCompare(a.at) || a.id.localeCompare(b.id));
}

export const parseRead = raw=>{
  try{ const v = JSON.parse(raw || '[]'); return new Set(Array.isArray(v) ? v.filter(x=>typeof x === 'string') : []); }
  catch{ return new Set(); }
};
export const serializeRead = set=>JSON.stringify([...set].slice(-KEEP));

export const unreadItems = (items, read)=>items.filter(i=>!read.has(i.id));
export const unreadCount = (items, read)=>unreadItems(items, read).length;

/** A new set with `ids` added; ids no longer in the feed are dropped so it cannot grow forever. */
export function markRead(read, ids, liveIds = null){
  const out = new Set([...read, ...ids]);
  if(liveIds){ const live = new Set(liveIds); for(const id of out) if(!live.has(id)) out.delete(id); }
  return out;
}

/** "Just now", "5 min ago", "Yesterday", "12 Oct": the time a notification arrived, in a few words. */
export function ago(iso, now = new Date()){
  const t = Date.parse(iso);
  if(!t) return '';
  const mins = Math.round((now.getTime() - t) / 60000);
  if(mins < 1) return 'Just now';
  if(mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if(hrs < 24) return `${hrs} h ago`;
  const days = Math.floor(hrs / 24);
  if(days === 1) return 'Yesterday';
  if(days < 7) return `${days} days ago`;
  return new Date(t).toLocaleDateString('en-GB', { day:'numeric', month:'short' });
}
