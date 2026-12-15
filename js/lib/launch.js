// Deep links from the installed app's shortcuts: ?tab=announcements, ?view=agenda.
// Pure, unit tested. Unknown values are ignored.
const TABS = ['student', 'announcements'];
const VIEWS = ['day', 'week', 'month', 'agenda'];
const PAGES = ['home', 'modules', 'tasks', 'progress', 'exams', 'settings'];

export function parseLaunch(search){
  const p = new URLSearchParams(search || '');
  const tab = p.get('tab'), view = p.get('view'), page = p.get('page');
  return { tab: TABS.includes(tab) ? tab : '', view: VIEWS.includes(view) ? view : '', page: PAGES.includes(page) ? page : '', source: p.get('source') || '' };
}
