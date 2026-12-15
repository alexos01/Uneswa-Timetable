// moodle-calendar: fetches a student's calendar export from the university's Moodle and returns it.
//
// A browser cannot read learn.uneswa.ac.sz directly (Moodle sends no CORS headers), so the app asks
// this function to. The address is only fetched if it is exactly Moodle's calendar export link on
// learn.uneswa.ac.sz; redirects are not followed and the answer is capped, so the function cannot be
// pointed at anything else. The address contains the student's calendar token, so it is never logged.
//
// POST { url } -> { ics } or { error }.  Deploy: supabase functions deploy moodle-calendar
import { MAX_BYTES, allowedMoodleUrl, looksLikeCalendar } from '../_shared/moodle-url.js';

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
