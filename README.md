# UNESWA Timetable

Personal class and exam timetable for University of Eswatini students. Pick your campus, faculty, course and year, tick your modules, and the weekly timetable builds itself. It exports to PDF and to your calendar, works offline, and reminds you before class and when a class is late, cancelled or moved. On the Kwaluseni campus, **Find it** beside a venue shows the way there from the main gate, with photos, steps to tick off and the room on the campus map (directions and photos from [uneswa-nav](https://github.com/Vehzaaa/uneswa-nav) by Vezokuhle Simelane; see [`campus/README.md`](campus/README.md)).

- **Web:** https://alexos01.github.io/Uneswa-Timetable/ (GitHub Pages, served straight from `main`). It can be installed from the browser and opens with no connection; changes made offline sync when the connection returns.
- **Android / iOS:** the same code inside a [Capacitor](https://capacitorjs.com) shell, with reminders that fire when the app is closed
- **Backend:** Supabase (Postgres, Auth, Realtime, and an Edge Function for Web Push)
- **Security checklist:** [`docs/security.md`](docs/security.md) (what was checked and what is still yours to do)
- **Installable app and Play Store:** see [`docs/pwa-android.md`](docs/pwa-android.md) (PWABuilder or Android Studio, hosting on uneswa.ac.sz)
- **System design:** [`docs/system-design.html`](docs/system-design.html)

This is a student-built app, not an official university service.

## Repository layout

```
index.html               app shell, shared by web and native
terms.html privacy.html  Terms and Conditions, Privacy Policy (linked from sign-up and the footer)
sw.js                    service worker (web only): offline app files, install, push messages
css/app.css
js/
  main.js                start-up: capability check, load, realtime, reconnect, first render
  config.js              Supabase URL + anon key, push key, default campus, footer contact links
  db.js                  every Supabase read/write, campus scoping, staff roles
  platform.js            web vs native: notifications, PDF/CSV share, back button, install
  reminders.js push.js   reminder scheduling, change alerts, Web Push subscription
  cache.js store.js      offline copy of the campus timetable (IndexedDB)
  sync.js                changes made offline, sent when back online
  student-token.js       the device's student sign-in token (never the password)
  timetable-pdf.js       the university's timetable PDF: upload, offline copy
  lib/                   pure logic (search, reminders, notices, CSV, announcements), unit tested
  views/                 student, announcements, sign-in, admin tabs, lecturer, class rep
vendor/                  pinned browser builds of supabase-js, jsPDF, autotable, @capacitor/core
supabase/migrations/     SQL to run once in the Supabase SQL editor
supabase/functions/      send-push Edge Function (Deno) and its setup
android/  ios/           native projects
assets/                  icon and splash sources (SVG); PNGs rendered from them
campus/                  building photos and campus map for Find it (credits in campus/README.md)
tests/unit  tests/ui  tests/db  tests/functions
```

There is no bundler. The browser loads `js/main.js` as an ES module, and GitHub Pages serves the repo as it is. `npm run build` only copies these files into `www/` for Capacitor.

## Local development

Needs Node 22+.

```sh
npm ci
npm run serve            # http://localhost:5173
```

The dev server talks to the live Supabase project in `js/config.js`. When you're trying out write flows, prefer the UI tests, which use an in-memory fake.

### Tests

| Command | What it checks | Needs |
| --- | --- | --- |
| `npm test` | Pure logic: search scoping, reminder and push planning, notices, CSV reading, the calendar file, the service worker's file list | Node |
| `npm run test:ui` | The real app in Chromium against an in-memory Supabase fake: sign-in, module picking, search, PDF, CSV and calendar export, offline start and sync, the service worker, push subscription, campuses, staff roles, lecturer and class rep tabs, late notices, announcements, CSV upload | Chromium or Chrome (set `CHROMIUM_PATH` if it isn't in `/usr/bin`) |
| `npm run test:db` | Applies the migrations twice to a throwaway Postgres and checks the row-level security rules, Storage rules and student sign-in functions | Docker |
| `npm run test:functions` | Runs the send-push Edge Function under Deno against a stand-in Supabase and push service, and decrypts what it sends | Deno, openssl |

CI runs all four on every push (`.github/workflows/mobile.yml`).

## Mobile apps

```sh
npm run sync             # copy web files to www/ and into android/ + ios/
npx cap open android     # Android Studio (JDK 21, Android SDK 36)
npx cap open ios         # Xcode, macOS only
```

Every push to `main` builds an **Android debug APK**: open the workflow run under *Actions* and download `uneswa-timetable-debug-apk`. CI also compiles the iOS app for the simulator, unsigned.

After editing `assets/*.svg`, run `node scripts/render-icons.mjs`, then `npx capacitor-assets generate --android --ios`.

### Releasing to the stores

- **Google Play:** a Play Console account (one-off US$25), an upload keystore kept out of the repo, `./gradlew bundleRelease`, a privacy policy and the data-safety form. The app stores a student number and name.
- **App Store:** an Apple Developer Program membership (US$99 a year), a Mac or a cloud macOS runner with signing certificates, and TestFlight for testers.
- The app id `io.github.alexos01.uneswatimetable` can't change after the first store release.

## Database

The live project was created by hand, so it has no migration history. The files in `supabase/migrations/` bring it up to date. They are idempotent, so running one twice is harmless.

1. **Before you start:** open *Authentication → Users*. Every account listed there becomes a **super admin** in step 2, so delete test accounts first.
2. Run `001_campuses_and_roles.sql` in *SQL Editor → New query*.
3. Run `002_announcements_and_notices.sql`.
4. Run `003_class_reps_late_notices_push.sql`.
5. Reload the app. Campuses, the Lecturer, Class rep and Staff tabs, announcements and "running late" notices switch on by themselves.
6. Then run `004` (student passwords), `005` (levels, study plan, official PDFs) and `006` (one login and role requests) in that order, then `007` and `008` (below).

Until the migrations run, the app works as it did before: one campus (Kwaluseni), and any login counts as admin. Each feature checks for its migration first, so running them one at a time is fine.

### One login and roles (migration 006)

After running `004`, `005` and then `006_role_requests.sql`, there is one sign-in page for everyone. A student number goes down the student path; an email asks for a password. After creating an account the person says what they are. Student works at once. Lecturer, class rep and admin are **requests**: a campus admin approves lecturer and class rep requests for their campus under **Admin → Approvals** (which also holds groups and staff timetables waiting for approval; **Admin → Overview** counts what is waiting), and only a super admin approves an admin request. Nobody can give themselves a role. A person with more than one role (for example a student who is a class rep) sees a switcher at the top of the page. Until `006` runs, the separate Student and Staff tabs stay.

### Grades, focus, Moodle, rotating weeks and dark mode (migration 007)

Run `007_student_extras.sql` after 006. It adds one saved document to each student (`students.extras`) holding grades, focus sessions, Moodle events and the rotating-week settings. That switches on the **Progress** page (focus timer with a streak, and a grades book with averages per subject and a GPA estimate on the UNESWA 6.0 scale) and the settings below. Tasks also gain steps and repeating (daily, weekly, monthly), which need only `005`. Dark mode needs no migration: Settings → Appearance.

**Moodle.** Settings → Moodle (and a prompt on the Timetable page). A student types their `learn.uneswa.ac.sz` username and password once. The `moodle-sync` function swaps them for a Moodle access key and forgets them (it never stores or logs a password); the app keeps only the key, on the student's own device. Then courses, assignment deadlines and quizzes arrive as tasks, quizzes also feed the study reminders, and a daily "Time to study" card, bell reminders and (if allowed) device notifications while the app is open nag about what is coming. **Marks are copied into Progress only if the student ticks "Also copy my marks"**, which is off by default; the function also refuses to return marks unless asked. Older options remain under "Other ways": paste the calendar export link (`moodle-calendar` function) or import a saved `.ics` file.

Deploy the functions (or paste each file's `index.ts` into Edge Functions in the dashboard; name them exactly `moodle-sync` and `moodle-calendar`):

```
supabase functions deploy moodle-sync
supabase functions deploy moodle-calendar
```

`moodle-sync` needs Moodle's mobile web service on (it is, on the university's Moodle at the time of writing). If it is switched off later, sign-in fails with a clear message and the calendar link and file options still work. Reminders while the app is closed would need push and are not part of this.

**Email confirmation and the 404 page.** When someone confirms their email, Supabase sends them to the *Site URL* from the dashboard (Authentication → URL Configuration). Set it to exactly where the app lives (for example `https://alexos01.github.io/Uneswa-Timetable/`, later `https://uneswa.ac.sz/...`) and add the same address under *Redirect URLs*. The app asks for that address itself when someone signs up, and it signs them in as soon as the link opens ("Email confirmed. You're signed in.") and then asks what they are. If the link lands on a page that does not exist, `404.html` (served by GitHub Pages for any missing address) sends them to the app and keeps the sign-in that came with the link. An expired or used link gets a plain explanation instead of a blank page. If someone confirms on their phone while the sign-up screen is still open on a laptop, the laptop carries on by itself.

**Several devices.** Light or dark and the colour choice are saved with the account (the student record, or the staff sign-in) and applied on every device. Lecturers and class reps have a Settings button in their header (appearance, change password, terms and privacy, sign out, sign out on all devices). For admins the same button opens **Admin → Settings**, which holds everything in one place: their account and appearance, the semester label and new-semester reset, the official timetable PDF, the other official PDFs (exam, room and faculty timetables, which used to have their own tab) and duplicate clean-up. A student's own record is re-fetched when the app comes back into view and every minute while open, so a task added on a phone shows on the laptop without a reload; unsent changes made offline are sent first.

**Colours.** Settings → Appearance → Colours: *UNESWA* uses the crest's navy, maroon and gold (with the crest in the header), *Timetable green* is the original look, and *Automatic* picks UNESWA when the app is served from `uneswa.ac.sz`. Light and dark both work for every role, including admin and lecturer screens. The colours live in the `[data-brand=uneswa]` block at the end of `css/app.css`, so changing them to the university's exact brand colours is a few lines.

**Install options.** `manifest.webmanifest` also sets `launch_handler` (re-use the open window), `edge_side_panel`, and a `.ics` file handler (installed app: opening a saved calendar file imports it). Also set: `protocol_handlers` (`web+uneswa:tasks`, `web+uneswa:exams` and so on open that page), `share_target` (sharing text or a link to the installed app opens Tasks with it typed in as a new task) and `note_taking` (a system "new note" opens Tasks ready to type). Not set, on purpose: `iarc_rating_id` (needs a real rating from IARC, which you get when you publish to the Play Store), `related_applications` (add your Play Store package id here once the Android app is published; it stays empty and `prefer_related_applications` is false until then) and `widgets` (Windows-only, needs a service-worker feature that reads the saved timetable, and cannot be tested here).

**Marking schemes and the GPA scale (migration 008).** Run `008_grading_rules.sql` after 007. Staff then have the final say on how marks count:

| Who | Sets | Where |
|---|---|---|
| Lecturer, class rep | Each of their modules' credits and how much assignments, quizzes, tests, exams and practicals count (adding up to 100%) | Marking schemes card on their page |
| Campus admin | The campus GPA scale (bands, letters, points), and any module's scheme | Admin → Settings |

A class rep can set a scheme first, but can't change or remove one a lecturer or admin set. The database enforces this and records who set each scheme, whatever the browser sends. On **Progress**, a student's subject averages weight each kind of work by the scheme (spread over the kinds marked so far), and the GPA uses the campus scale, weighted by module credits (a module with no credits set counts as the average of those that have them). Under **How your marks count**, a student sees each module's scheme and who set it, and can set their own scheme or scale only where staff haven't. Before 008, or where nothing is set, the UNESWA Calendar's rules apply (next paragraph).

**The UNESWA Calendar.** Course titles, weekly hours, credits and prerequisites come from the university's Calendar 2023/2024, the edition its 2026/2027 prospectus links to. So do the 6.0 grade-point scale and each department's split between coursework and exam. Students see the outline of their modules under **Modules → My registered courses**, can search modules by title, and get a GPA estimate under **Progress**. What a lecturer, class rep or admin sets always wins. When a new Calendar is published, see [`docs/uneswa-calendar.md`](docs/uneswa-calendar.md).

**One-time codes and push at scale (migration 009).** Run `009_student_codes_and_push_scale.sql` after 008, then redeploy `send-push` (`npx supabase@latest functions deploy send-push --no-verify-jwt`). An existing student record without a password can then only be opened with a one-time code from a campus admin, and the reminder check each minute reads only the students who are due. Students who already have a password notice nothing.

**School register (migration 010, switched off).** Run `010_school_register.sql` after 009. It adds a place for the university's student list and a switch, off by default, that limits student accounts to people on it who prove the number is theirs. Nothing changes until a super admin turns it on under **Admin → Students → School register**. See [`docs/school-register.md`](docs/school-register.md).

**Making a timetable (migration 011).** Run `011_make_timetable.sql` after 010. Admins get **Make timetable**: start from an earlier timetable, record who teaches what and when they are away, let the app fix clashes, and publish in one step. See [`docs/make-timetable.md`](docs/make-timetable.md).

**Safer sign-in (migration 012).** Run `012_sign_in_security.sql` after 011. New student passwords need 8 characters and common ones are refused; one internet connection cannot guess passwords or look up numbers without end; a device unused for 120 days is signed out; and students can change their password under **Settings → Password and devices**. Passwords people already have keep working. If the limits ever get in the way of a busy campus, they are the numbers passed to `too_many` in that file.

**Faster opening (migration 013).** Run `013_faster_loading.sql` after 012. The app then opens with one request (`app_start`) instead of about twelve, and downloads the timetable again only when it changed. It also adds missing indexes and accepts reminders only for real notification services. The app works before and after it. After changing any file the app loads, run `npm run files`: it updates the lists in `index.html` and `sw.js` (a test fails until you do).

**PDF designs.** **Export PDF** (and Settings → Download PDF, and a course's download under Modules) asks which design to use, and remembers the choice:

| Design | For |
|---|---|
| Colourful week | The week as a calendar, a colour per module, each class as long as it really is, with a module key (venues and lecturers). Exams follow as date cards with a countdown. |
| Ink saver | The same calendar in black and white with no shading, for the print shop. |
| Night | The calendar on dark pages, for reading on a phone at night. |
| Day by day | Each day as a list in time order on a tall A4 page, easy on a phone screen. |
| Large print | The day-by-day list in bigger, high-contrast type. |

Saturday and Sunday appear only when a class falls on them, the hours stretch to fit early and late classes, and classes that overlap sit side by side. Everything is drawn with jsPDF's own shapes and Helvetica (`js/pdf.js`, with the layout maths in `js/lib/pdf-layout.js`), so files are small and need no network.

**Rotating weeks.** Settings → Rotating weeks. The student says which week this is (A or B), then sets each class to every week, week A or week B under Modules.

### Notifications

The bell in the header shows how many announcements and class notices you have not read yet. Opening the page marks them read, per person, on that device.

### Cookies

The app sets no advertising or tracking cookies. A notice on first visit lets people allow optional content (Google Fonts) or choose essential only; `cookies.html` lists everything stored. Change `consent-fonts.js` and `js/lib/consent.js` together if you add another outside service, and bump `CONSENT_VERSION` so people are asked again.

### Push notifications (web)

The phone apps schedule reminders on the device. In a browser, reminders and late/cancelled/moved alerts arrive with the page closed only once Web Push is turned on: a VAPID key in `js/config.js`, the `send-push` Edge Function deployed, and `setup.sql` run. The steps are in [`supabase/functions/send-push/README.md`](supabase/functions/send-push/README.md). Until then, browser reminders arrive only while the page is open.

### Roles

| Role | Can do |
| --- | --- |
| Student | Sign in with student number and password (before migration 004: student number only); requests more roles from Settings, pick modules, read everything, download a course's timetable |
| Lecturer | Move sessions and post notices (running late, test, cancelled, moved…) for their assigned modules, for all their courses or one |
| Class rep | What a lecturer can do for their assigned modules, plus announcements to those modules' courses |
| Campus admin | Everything on their own campus: timetables, CSV and AI imports, the official timetable PDF, students and their passwords, semester reset, announcements, lecturers, class reps |
| Super admin | Every campus, all-campus announcements, creating admins |

To add staff, the person first opens **Staff → Create a staff account**. An admin then adds their email under **Staff → Staff & lecturers** and, for a lecturer or class rep, assigns module codes. Lecturers and class reps sign in under **Staff**, which then opens their own **Lecturer** or **Class rep** tab. Those tabs are hidden from everyone else.

### Uploading the official timetable

Under **Staff → Class timetable** (or **Exam timetable**), upload the timetable as a CSV file saved from Excel or Google Sheets. **Download CSV template** gives the columns: `Code, Day, Start, End, Venue, Course, Faculty` (`Date` instead of `Day` for exams). The app shows how many rows are ready and which lines it will skip before writing anything, and importing the same file twice adds nothing. When the university only publishes a PDF, use **AI Import**. Claude (`claude-opus-5-6`) reads the whole PDF and breaks it down into classes and exams, each with the group it is for. Everything goes into the timetable at once, with a summary per group. You can then fix any cell, ask Claude for a change in plain words ("Friday afternoon was missed"), or **Undo this import**. Each admin pastes their own Anthropic API key under **AI Import**. It is kept only in that browser, sent only to Anthropic, and the import uses the admin's API credit. Create the key in the Claude Console (platform.claude.com → API keys). The model needs the Anthropic organisation to keep 30-day data retention, which is the default. The SDK is bundled in `vendor/anthropic-sdk.mjs` by `npm run vendor`.

Upload the PDF itself under **Admin → Settings → Official timetable PDF** as well. Students find it at the bottom of **My Timetable**, and it opens offline.

### Student passwords

After migration 004, a student signs in with their student number and a password they choose; a new number is registered by the first person to use it. A record that already exists without a password needs a one-time code from a campus admin (migration 009; before it, the first password set on the number claims the record). The device keeps a sign-in token, never the password, so the app opens straight away on that phone and still works offline. Five wrong passwords lock the number for 15 minutes. A campus admin resets a forgotten password under **Staff → Students** and gets a one-time code, shown once and valid for 7 days, to give the student after checking who they are. Five wrong codes lock it for 15 minutes.

## Configuration

`js/config.js` holds the Supabase URL and anon key (public by design, with access enforced by RLS), the default campus, and the footer's contact details. A LinkedIn or Facebook link only appears once its URL is filled in.

## Contact

Questions or a wrong class time: Lwandile Dlamini, dlaminilwandile2005@gmail.com
