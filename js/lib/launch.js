// Deep links from the installed app's shortcuts: ?tab=announcements, ?view=agenda.
// Pure, unit tested. Unknown values are ignored.
const TABS = ['student', 'announcements'];
const VIEWS = ['day', 'week', 'month', 'agenda'];

export function parseLaunch(search){
  const p = new URLSearchParams(search || '');
  const tab = p.get('tab'), view = p.get('view');
  return { tab: TABS.includes(tab) ? tab : '', view: VIEWS.includes(view) ? view : '', source: p.get('source') || '' };
}
