// @ts-nocheck  (plain JavaScript helpers are shared with the unit tests, so they carry no type annotations)
// moodle-calendar: fetches a student's calendar export from the university's Moodle and returns it.
//
// A browser cannot read learn.uneswa.ac.sz directly (Moodle sends no CORS headers), so the app asks
// this function to. The address is only fetched if it is exactly Moodle's calendar export link on
// learn.uneswa.ac.sz; redirects are not followed and the answer is capped, so the function cannot be
// pointed at anything else. The address contains the student's calendar token, so it is never logged.
//
// POST { url } -> { ics } or { error }.
// Deploy: Edge Functions -> Deploy a new function, name it exactly `moodle-calendar`, paste this file, Deploy.
// Or from a terminal: supabase functions deploy moodle-calendar
// Self-contained on purpose: it can be pasted into the Supabase dashboard's function editor as one file.
// The block between the markers is kept identical to ../_shared/moodle-url.js by a test.
// --- shared start
const MOODLE_HOST = 'learn.uneswa.ac.sz';
const MAX_BYTES = 2_000_000;

/** The calendar export address if it is exactly Moodle's export link on the university's Moodle, else ''. */
function allowedMoodleUrl(input){
  try{
    const u = new URL(String(input || '').trim());
    if(u.protocol !== 'https:' || u.hostname !== MOODLE_HOST || u.port || u.username || u.password) return '';
    if(u.pathname !== '/calendar/export_execute.php') return '';
    if(!u.searchParams.get('userid') || !u.searchParams.get('authtoken')) return '';
    return u.toString();
  }catch{ return ''; }
}
const looksLikeCalendar = text=>/^\s*BEGIN:VCALENDAR/i.test(text || '');
// --- shared end

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return reply({ error: 'Use POST' }, 405);

  let url = '';
  try { url = allowedMoodleUrl((await req.json())?.url); } catch { /* handled below */ }
  if (!url) return reply({ error: 'That is not a Moodle calendar link from learn.uneswa.ac.sz' }, 400);

  let res: Response;
  try {
    res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(10_000), headers: { accept: 'text/calendar, text/plain' } });
  } catch {
    return reply({ error: 'Could not reach Moodle. Try again in a minute.' }, 502);
  }
  if (res.status >= 300 && res.status < 400) return reply({ error: 'Moodle did not accept that link. Export a new one from Moodle.' }, 502);
  if (!res.ok) return reply({ error: `Moodle answered with an error (${res.status}). Export a new link from Moodle.` }, 502);

  // Read at most MAX_BYTES.
  const reader = res.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_BYTES) { await reader.cancel(); return reply({ error: 'That calendar is too big to import' }, 413); }
      chunks.push(value);
    }
  }
  const text = new TextDecoder().decode(new Uint8Array(chunks.flatMap((c) => [...c])));
  if (!looksLikeCalendar(text)) return reply({ error: 'Moodle did not send a calendar. Export a new link from Moodle.' }, 502);
  return reply({ ics: text });
});
