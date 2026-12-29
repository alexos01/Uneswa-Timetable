/* Service worker for the web app (not used inside the Android/iOS shell).
   It keeps a copy of every file the app needs, so the site opens at once, also on a slow
   connection or none. Timetable data is not cached here: js/cache.js keeps that on the device.

   Files come from the copy first. The lists below hold a fingerprint of each file, so a deploy
   changes this script; the browser then fetches only the files that changed, in the background,
   and the new version takes over the next time the app is opened or left (js/platform.js).
   A visit never mixes files of two versions.

   Run `npm run files` after changing any file: tests/unit/sw.test.mjs fails until you do.
   Campus photos (campus/) are not listed: each is kept the first time a student opens
   directions to that place. */
const FIRST = { // needed to open the app
  // first:start (npm run files)
  'consent-fonts.js': 'b09896a21a',
  'cookies.html': '39a51691c9',
  'css/app.css': 'a2da346f30',
  'icons/apple-touch-icon.png': '4b2d44650e',
  'icons/favicon-32.png': '4b49270972',
  'icons/icon-192.png': '53d79715a1',
  'index.html': '5a86e1d1ed',
  'js/ai-import.js': 'aa9124f224',
  'js/cache.js': 'a098c2075c',
  'js/config.js': '01f73d5a9e',
  'js/db.js': '35f5736ebd',
  'js/lib/agenda.js': 'f41cb69ddc',
  'js/lib/announcements.js': '753595e0ca',
  'js/lib/calendar.js': '3e8441e973',
  'js/lib/campus-data.js': '762f4fc80f',
  'js/lib/campus.js': 'ea6369a982',
  'js/lib/consent.js': '26a7211f67',
  'js/lib/course-data.js': 'a1f98735e0',
  'js/lib/courses.js': 'c79a4faf15',
  'js/lib/csv.js': 'd54ab0281a',
  'js/lib/documents.js': 'ca7f200516',
  'js/lib/extras.js': 'd0e9f20669',
  'js/lib/feed.js': 'b71bd088d8',
  'js/lib/focus.js': '3ecc4768a6',
  'js/lib/grades.js': '4c22324376',
  'js/lib/groups.js': '9413789a05',
  'js/lib/ical.js': '7441503da2',
  'js/lib/launch.js': '2e6321ba1e',
  'js/lib/legal.js': '4dac665190',
  'js/lib/levels.js': '1d08de0961',
  'js/lib/modules.js': '5178516477',
  'js/lib/moodle.js': 'a6a237545a',
  'js/lib/notices.js': 'bdc0c18a38',
  'js/lib/nudges.js': '176dae81a9',
  'js/lib/pages.js': '07bca149e5',
  'js/lib/password.js': 'c7eacf7bf4',
  'js/lib/patient-fetch.js': '6224a6ac76',
  'js/lib/pdf-layout.js': '801b821456',
  'js/lib/register.js': '1c7eb565ae',
  'js/lib/reminders.js': '64bccc45f8',
  'js/lib/rotation.js': '3cd8c23370',
  'js/lib/scheduler.js': '410aae0f1e',
  'js/lib/site.js': 'a03320e9ff',
  'js/lib/studyplan.js': '5b0c21822d',
  'js/lib/subjects.js': '311da09f2a',
  'js/lib/tasks.js': '9a75b62131',
  'js/lib/theme.js': '2592157a6b',
  'js/lib/weekview.js': '3d21e72bdb',
  'js/lib/workspaces.js': '5cbec2d7e9',
  'js/main.js': 'fd55eeb7b0',
  'js/pdf.js': '98c5a3e15f',
  'js/platform.js': '73b0136926',
  'js/push.js': '8dce2a950e',
  'js/reminders.js': '3e3b4dc69b',
  'js/render.js': 'd2d7cf02c0',
  'js/state.js': 'bca79852a5',
  'js/store.js': '7002ddf150',
  'js/student-token.js': '589fe89b9c',
  'js/sync.js': '345ebc469d',
  'js/timetable-pdf.js': 'b9cdf106aa',
  'js/util.js': '2f99bd8a4a',
  'js/views/admin-entries.js': '67981d5cb6',
  'js/views/admin-make.js': '707db2ece6',
  'js/views/admin-notices.js': '915534acf6',
  'js/views/admin-overview.js': 'c463d4f893',
  'js/views/admin-register.js': 'b5bdb95d8f',
  'js/views/admin-requests.js': '2c970bba7e',
  'js/views/admin-settings.js': '14a1231627',
  'js/views/admin-staff.js': 'f645ced10b',
  'js/views/admin-students.js': '6e911a4755',
  'js/views/admin.js': '20f3343e34',
  'js/views/announcements.js': '8bfe2a4cd4',
  'js/views/consent.js': 'ec145a2e4a',
  'js/views/directions.js': '02dbbd1182',
  'js/views/documents.js': '877c42aae0',
  'js/views/extras.js': 'adc1da48d2',
  'js/views/footer.js': 'e37cedc78c',
  'js/views/grading.js': '2e4bc8401e',
  'js/views/groups.js': 'ce432b3e41',
  'js/views/landing.js': '7b1cf11d39',
  'js/views/lecturer.js': 'a986d8fb47',
  'js/views/moodle.js': '29a9003c92',
  'js/views/notices.js': 'c21e4ff048',
  'js/views/onboarding.js': 'e4b0fd507c',
  'js/views/planner.js': '9bdbe091b5',
  'js/views/prefs.js': '5987bd59eb',
  'js/views/progress.js': 'f38a264302',
  'js/views/rep.js': '5e246d14ef',
  'js/views/settings.js': '64ff3612f2',
  'js/views/staff-settings.js': '3bf2221b75',
  'js/views/staff.js': 'ac19517c16',
  'js/views/student-session.js': 'e90585fb6f',
  'js/views/student.js': '091a86fbf1',
  'js/views/study-plan.js': '3de4543b83',
  'js/views/study.js': '6ba6090dbd',
  'js/views/subnav.js': '1d34044f55',
  'js/views/tasks.js': '56ca892f5d',
  'js/views/today.js': 'db45d54e40',
  'js/views/week-view.js': '1238e20565',
  'manifest.webmanifest': '4fa1da693e',
  'privacy.html': '32c27d21e4',
  'terms.html': 'effe1d5b0f',
  'theme-boot.js': 'd2977657af',
  'vendor/capacitor-core.js': 'ff26656120',
  'vendor/supabase.js': '59d39487c3',
  // first:end
};
const LATER = { // fetched once the app is up
  // later:start (npm run files)
  'icons/icon-512.png': '660664e135',
  'icons/icon-maskable-192.png': '3b8a4f4dc3',
  'icons/icon-maskable-512.png': '192f061a66',
  'img/uneswa/crest.png': 'b7cdbd2598',
  'img/uneswa/distance.webp': '5975ef981c',
  'img/uneswa/hero.webp': '3e16a0ec33',
  'img/uneswa/postgraduate.webp': '210d4d843d',
  'img/uneswa/research.webp': '4dbc9ae9a6',
  'img/uneswa/undergraduate.webp': '5f10a6be21',
  'vendor/jspdf.plugin.autotable.min.js': 'a65dff2c6a',
  'vendor/jspdf.umd.min.js': 'e6551fcdc3',
  // later:end
};
const FILES = { ...FIRST, ...LATER };
const PREFIX = 'uneswa-app-';
const CACHE = PREFIX + fingerprint(JSON.stringify(FILES));
const FONT_CACHE = 'uneswa-fonts-v1';
const PHOTO_CACHE = 'uneswa-photos-v1';
const LIST = '__files.json'; // kept in each cache: the fingerprints of what it holds

function fingerprint(text){ let h = 5381; for(const c of text) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36); }

/** Copies files into this version's cache: from the version before when the fingerprint is the same, or the network. */
async function collect(files, { network = true } = {}){
  const cache = await caches.open(CACHE), older = [];
  for(const name of await caches.keys()){
    if(!name.startsWith(PREFIX) || name === CACHE) continue;
    const c = await caches.open(name), list = await c.match(LIST);
    if(list) older.push([c, await list.json()]);
  }
  const one = async ([file, print])=>{
    if(await cache.match(file)) return;
    for(const [c, list] of older) if(list[file] === print){ const kept = await c.match(file); if(kept) return cache.put(file, kept); }
    if(!network) return;
    // What the page just downloaded is used again. For some minutes after a deploy that can be the old file,
    // so the fingerprint decides: ask the server once more, and otherwise leave this version for a later try.
    for(const how of ['default', 'no-cache']){
      const res = await fetch(file, { cache:how });
      if(!res.ok) throw new Error(`${file}: ${res.status}`);
      if(await fileprint(file, res.clone()) === print) return cache.put(file, res);
    }
    throw new Error(`${file}: not the listed version yet`);
  };
  const queue = Object.entries(files); // a few at a time, to leave room for what the student is doing
  await Promise.all(Array.from({ length:4 }, async ()=>{ while(queue.length) await one(queue.shift()); }));
}

/** Like scripts/app-files.mjs: the start of the SHA-256, with "\n" line ends in text files. */
async function fileprint(file, res){
  const bytes = /\.(js|mjs|css|html|webmanifest|json|svg)$/.test(file) ? new TextEncoder().encode((await res.text()).replace(/\r\n/g, '\n')) : await res.arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...hash.slice(0, 5)].map(b=>b.toString(16).padStart(2, '0')).join('');
}

self.addEventListener('install', event=>{
  event.waitUntil((async ()=>{
    await collect(FIRST);
    await (await caches.open(CACHE)).put(LIST, new Response(JSON.stringify(FILES)));
    if(!self.registration.active) await self.skipWaiting(); // the first visit: nothing to replace
  })());
});

self.addEventListener('activate', event=>{
  event.waitUntil((async ()=>{
    // Take what is unchanged while the old copy is still there. Nothing is downloaded here: pages wait for this step.
    await collect(LATER, { network:false }).catch(()=>{});
    const keep = new Set([CACHE, FONT_CACHE, PHOTO_CACHE]);
    for(const name of await caches.keys()) if(!keep.has(name)) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener('message', event=>{
  if(event.data === 'use-new-version') self.skipWaiting();
  if(event.data === 'fetch-the-rest') event.waitUntil(collect(LATER).catch(()=>{}));
});

self.addEventListener('fetch', event=>{
  const req = event.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  if(url.origin === self.location.origin) event.respondWith(ownFile(req, url).then(whole));
  else if(url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') event.respondWith(cacheFirst(req, FONT_CACHE).then(whole));
  // Supabase and everything else goes straight to the network.
});

/** Reads a file completely before handing it over. A photo the page leaves half read (they load lazily) would
    otherwise count as unfinished work, and a new version could not take over; the next visit then hung. */
async function whole(res){
  if(res.type === 'opaque' || res.redirected || !res.body) return res;
  return new Response(await res.arrayBuffer(), { status:res.status, statusText:res.statusText, headers:res.headers });
}

async function ownFile(req, url){
  const file = decodeURIComponent(url.pathname.slice(new URL(self.registration.scope).pathname.length)) || 'index.html';
  const kept = await (await caches.open(CACHE)).match(file);
  if(kept) return kept;
  if(file.startsWith('campus/')) return cacheFirst(req, PHOTO_CACHE);
  return fetch(req);
}

async function cacheFirst(req, name){
  const cache = await caches.open(name);
  const cached = await cache.match(req);
  if(cached) return cached;
  const res = await fetch(req);
  if(res.ok || res.type === 'opaque') cache.put(req, res.clone());
  return res;
}

// Web Push from the send-push Edge Function: { title, body, tag }.
self.addEventListener('push', event=>{
  let data = {};
  try{ data = event.data ? event.data.json() : {}; }catch{ data = { body: event.data ? event.data.text() : '' }; }
  event.waitUntil(self.registration.showNotification(data.title || 'UNESWA Timetable', {
    body: data.body || '', tag: data.tag, icon:'icons/icon-192.png', badge:'icons/favicon-32.png',
  }));
});

// Tapping a notification brings the app forward, or opens it.
self.addEventListener('notificationclick', event=>{
  event.notification.close();
  event.waitUntil((async ()=>{
    const open = (await self.clients.matchAll({ type:'window', includeUncontrolled:true })).find(c=>'focus' in c);
    return open ? open.focus() : self.clients.openWindow('./');
  })());
});
