// Which addresses the moodle-calendar Edge Function will fetch. Plain JavaScript with no Deno
// or Node APIs, so tests can import it. It must agree with cleanMoodleUrl() in js/lib/moodle.js.
// --- shared start
export const MOODLE_HOST = 'learn.uneswa.ac.sz';
export const MAX_BYTES = 2_000_000;

/** The calendar export address if it is exactly Moodle's export link on the university's Moodle, else ''. */
export function allowedMoodleUrl(input){
  try{
    const u = new URL(String(input || '').trim());
    if(u.protocol !== 'https:' || u.hostname !== MOODLE_HOST || u.port || u.username || u.password) return '';
    if(u.pathname !== '/calendar/export_execute.php') return '';
    if(!u.searchParams.get('userid') || !u.searchParams.get('authtoken')) return '';
    return u.toString();
  }catch{ return ''; }
}
export const looksLikeCalendar = text=>/^\s*BEGIN:VCALENDAR/i.test(text || '');
// --- shared end
