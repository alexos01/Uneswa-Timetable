import test from 'node:test';
import assert from 'node:assert/strict';
import { allowedMoodleUrl, looksLikeCalendar } from '../../supabase/functions/_shared/moodle-url.js';
import { cleanMoodleUrl } from '../../js/lib/moodle.js';

const ok = 'https://learn.uneswa.ac.sz/calendar/export_execute.php?userid=12&authtoken=abc&preset_what=all';
const bad = [
  'http://learn.uneswa.ac.sz/calendar/export_execute.php?userid=1&authtoken=a',
  'https://learn.uneswa.ac.sz:8443/calendar/export_execute.php?userid=1&authtoken=a',
  'https://user:pw@learn.uneswa.ac.sz/calendar/export_execute.php?userid=1&authtoken=a',
  'https://evil.example/calendar/export_execute.php?userid=1&authtoken=a',
  'https://learn.uneswa.ac.sz.evil.example/calendar/export_execute.php?userid=1&authtoken=a',
  'https://learn.uneswa.ac.sz/calendar/export_execute.php/../../admin?userid=1&authtoken=a',
  'https://learn.uneswa.ac.sz/my/?userid=1&authtoken=a',
  'https://learn.uneswa.ac.sz/calendar/export_execute.php?userid=1',
  'https://169.254.169.254/calendar/export_execute.php?userid=1&authtoken=a',
  'file:///etc/passwd', '', null, undefined, 42,
];

test('the function fetches only the university Moodle calendar export link', ()=>{
  assert.equal(allowedMoodleUrl(ok), ok);
  for(const b of bad) assert.equal(allowedMoodleUrl(b), '', String(b));
});
test('the app and the function agree on which links are allowed', ()=>{
  assert.equal(cleanMoodleUrl(ok), allowedMoodleUrl(ok));
  for(const b of bad.filter(x=>typeof x === 'string')) assert.equal(!!cleanMoodleUrl(b), !!allowedMoodleUrl(b), b);
});
test('only a calendar answer is passed on', ()=>{
  assert.equal(looksLikeCalendar('BEGIN:VCALENDAR\r\nEND:VCALENDAR'), true);
  assert.equal(looksLikeCalendar('<html>Log in</html>'), false);
  assert.equal(looksLikeCalendar(''), false);
});

test('the function file carries the same address check as the shared module', async ()=>{
  const { readFileSync } = await import('node:fs');
  const block = t=>t.replace(/\r\n/g, '\n').split('// --- shared start\n')[1].split('// --- shared end')[0].replace(/^export /gm, '').trim();
  const shared = readFileSync('supabase/functions/_shared/moodle-url.js', 'utf8');
  const fn = readFileSync('supabase/functions/moodle-calendar/index.ts', 'utf8');
  assert.equal(block(fn), block(shared));
  assert.ok(!/from '\.\.\/_shared/.test(fn), 'one file, so it can be pasted into the dashboard');
});
