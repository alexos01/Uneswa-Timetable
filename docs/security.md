# Security checklist

What was checked, what was changed, and what is still yours to do. Last reviewed with the Moodle and theme work.

| Item | Result |
| --- | --- |
| Remove unused packages | Every dependency is used (Capacitor plugins in `js/platform.js`, jsPDF and its table plugin vendored, Supabase client). `npm audit` reports 0 vulnerabilities after updating `dompurify`. |
| Check Git for secrets | Nothing found in tracked files. The only key in the repo is Supabase's **anon** key in `js/config.js`, which is meant to be public (row-level security protects the data); a test (`tests/unit/secrets.test.mjs`) fails if a service key or webhook secret is added. |
| Add rate limiting | Student passwords: 5 wrong tries lock the student number for 15 minutes (migration 004). One internet connection gets 600 wrong tries, 1,500 new accounts and 5,000 look-ups of unknown numbers every 15 minutes (migrations 012 and 013). The limits are wide because a campus can share one connection. New: the Moodle sign-in function allows 5 tries per person and 20 per address every 10 minutes, so it cannot be used to guess Moodle passwords. The limit is in memory, so it slows guessing but a restarted function forgets it. |
| Check user access / protect admin routes | Every table has row-level security; staff roles, campuses and approvals are enforced in the database, not only in the screens. All 24 `security definer` functions pin their `search_path`. The SQL tests in `tests/db` need Docker (`npm run test:db`) and could not be run in the last review. |
| Hash passwords properly | New student passwords need 8 characters, and common ones are refused (migration 012). Student passwords are stored with bcrypt (`crypt` / `gen_salt`). Staff passwords are handled by Supabase Auth. Moodle passwords are never stored or logged; only the Moodle access key is kept, on the student's device. |
| Hide my API keys | Admin AI keys live in that admin's browser only. No private keys in the repo or in the Edge Functions (secrets come from the Supabase dashboard). |
| Add proper authentication | Supabase Auth for staff, token sessions for students. A device unused for 120 days is signed out, and students can change their password or sign out every device (migration 012). |
| Update dependencies | Done with `npm audit fix`; rerun `npm audit` before each release. |
| Sanitize my forms / protect against XSS | Everything people type is escaped before it is shown. New test `tests/ui/security.test.mjs` plants script payloads in names, notices, venues, tasks, grades and Moodle text and opens every student, lecturer and admin screen. It found one unescaped line (group session lines in `js/views/groups.js`), now fixed. |
| Turn off debug mode | There are no `console.log`, `debugger` or debug flags in the app code. |
| Check environment variables | No `.env` files in the repo. The Edge Functions read secrets from Supabase's environment. |
| Check for exposed files | See "Still yours to do" below. |
| Secure API endpoints | The Edge Functions only talk to fixed hosts (`learn.uneswa.ac.sz`), do not follow redirects, cap the size of answers and never log addresses, tokens or passwords. |
| Check CORS settings | The two Moodle functions answer any origin, but still need Supabase's API key header; they hold nothing a stranger could use without a student's own Moodle details. |
| Add security headers | Every page has a Content Security Policy (scripts only from the app itself, no inline scripts, no plugins, forms only to itself; connections only to the app, Supabase and Anthropic) and a strict referrer policy. Every library is vendored in `vendor/` and served by the app; nothing is loaded from a CDN. |
| Secure database access | Row-level security on all tables; the browser only holds the public anon key. |
| Run a full security audit | This page is the audit. It is not a substitute for a penetration test before a wide launch. |

## Attack test, December 2026

Run on a private copy of the database with made-up students, never on the live site.

| Tried | Result |
| --- | --- |
| Reading and changing every table as a stranger, a login with no role, a class rep, a lecturer and another campus's admin | Only the public timetable can be read. Nothing outside their rights could be changed. |
| Made-up and altered login tokens, made-up student sessions, saving over another student | Refused |
| SQL typed into the sign-in form and web addresses, other database schemas | Refused |
| Guessing passwords: one account from many addresses, many accounts from one address | The account locks after 5; the address is stopped |
| Reminder addresses pointing at other servers | **Was open.** Any https address was accepted, so the server could be made to call it. Closed by migration 013 and in `send-push`. |
| One notification address that never answers | **Was open.** It could hold up everybody's reminders. `send-push` now gives up after 10 seconds. |
| Filling the database through one student's record | **Was open.** Records are now limited in size (migration 013). |

Known and still open: a stranger can ask the database for deliberately heavy combinations of the public tables. Each one is cut off after 3 seconds, but many at once would slow the site. Supabase's paid plans or a proxy with a rate limit in front are the answer to that.

## Still yours to do

* Migration 013 and the new `send-push` went live on 29 December 2026. On any other server, run them after 012: they close the three gaps marked in the attack test above.
* **Run migration 012** (after 011). It adds the sign-in limits, the password rules, and changing a password. Until then the app asks for better passwords but the database does not insist.
* **Run migration 009.** Until then, anyone who knows a student number with no password (never set, or just reset) can claim that record.
* **New student numbers are not verified.** The app has no list of real students, so someone can register a number nobody has used yet. The real owner then needs a campus admin to reset it. The school register (migration 010) closes this once the university supplies its list and a super admin turns it on: see [`school-register.md`](school-register.md).
* **Exposed files.** GitHub Pages serves the whole repository, so `tests/`, `supabase/`, `docs/` and the native projects are public. None contains secrets, but there is no reason to publish them. Serve only what `npm run build` puts in `www/` (for example with a small GitHub Actions workflow that deploys `www/`), and do the same on `uneswa.ac.sz`.
* **Real HTTP headers.** GitHub Pages cannot set headers. On the university's server add `Strict-Transport-Security`, `X-Content-Type-Options: nosniff` and `frame-ancestors 'none'` (the last one cannot be set from a page tag).
* **AI import keys.** An admin's Anthropic API key is kept in that admin's browser (`localStorage`) and sent only to `api.anthropic.com`, which is the only outside host besides Supabase in `connect-src`. Only the released timetable document goes to Anthropic, never student records. Forget key on the AI Import card removes it.
* **Supabase settings.** Turn on email confirmation, set the minimum password length to at least 8 and enable CAPTCHA or Supabase's built-in rate limits for sign-ups in the dashboard.
* **Penetration test and legal review** before many students use it.
