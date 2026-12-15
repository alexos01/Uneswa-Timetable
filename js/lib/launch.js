// Deep links from the installed app's shortcuts: ?tab=announcements, ?view=agenda.
// Pure, unit tested. Unknown values are ignored.
const TABS = ['student', 'announcements'];
const VIEWS = ['day', 'week', 'month', 'agenda'];
const PAGES = ['home', 'modules', 'tasks', 'progress', 'exams', 'settings'];

/** web+uneswa:tasks, web+uneswa://exams and web+uneswa:/progress all name a page; anything else is ignored. */
export function protocolPage(value){
  const m = /^web\+uneswa:(?:\/\/|\/)?([a-z]+)\/?$/i.exec(String(value || '').trim());
  return m && PAGES.includes(m[1].toLowerCase()) ? m[1].toLowerCase() : '';
}
/** What another app shared to us (title, text, link) as one line for a new task, at most 100 characters. */
export function shareDraft(p){
  const text = [p.get('title'), p.get('text'), p.get('url')].map(x=>(x || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const keep = text.filter((t, i)=>!text.some((o, j)=>j !== i && (o.length > t.length || (o.length === t.length && j < i)) && o.includes(t)));
  return keep.join(' ').slice(0, 100);
}
export function parseLaunch(search){
  const p = new URLSearchParams(search || '');
  const tab = p.get('tab'), view = p.get('view'), source = p.get('source') || '';
  let page = PAGES.includes(p.get('page')) ? p.get('page') : protocolPage(p.get('protocol'));
  const draft = source === 'share' ? shareDraft(p) : '';
  // Sharing something to the app, or a "new note" from the system, opens Tasks ready to type.
  if(draft || p.get('new') === '1') page = 'tasks';
  return { tab: TABS.includes(tab) ? tab : '', view: VIEWS.includes(view) ? view : '', page, source, draft };
}
