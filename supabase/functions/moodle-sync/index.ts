// @ts-nocheck  (plain JavaScript helpers are shared with the unit tests, so they carry no type annotations)
// moodle-sync: connects a student to the university's Moodle (learn.uneswa.ac.sz) and brings back their
// courses, assignment deadlines, quizzes and, only if the student agreed, their marks.
//
// POST { action:'login', username, password } -> { token }   (Moodle swaps the password for an access token)
// POST { action:'sync', token, grades:boolean } -> { name, courses, assignments, quizzes, grades }
//
// The password is used for that single request to Moodle and is never stored or logged; the app keeps only
// the token, on the student's own device. This function only ever talks to learn.uneswa.ac.sz.
// Deploy: Edge Functions -> Deploy a new function, name it exactly `moodle-sync`, paste this file, Deploy.
// Or from a terminal: supabase functions deploy moodle-sync
// The block between the markers is kept identical to ../_shared/moodle-api.js by a test.
// --- shared start
const MOODLE_ORIGIN = 'https://learn.uneswa.ac.sz';
const CODE_RE = /\b([A-Z]{2,5})\s?(\d{3})\b/;
const MAX_COURSES = 40;

/** "CSC111" from a Moodle course such as "CSC111-2026S1" or "Intro to Computing (CSC 111)", else ''. */
function courseCode(c){
  for(const text of [c?.shortname, c?.fullname]){
    const m = CODE_RE.exec(String(text || '').toUpperCase());
    if(m) return m[1] + m[2];
  }
  return '';
}
const clip = (s, n)=>String(s == null ? '' : s).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const secs = v=>{ const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; };

/** Turns the raw answers of Moodle's web services into the small, plain shape the app stores.
    Marks are included only when `withGrades` is true (the student agreed to share them). */
function shapeSync({ site = {}, courses = [], assignments = {}, quizzes = {}, grades = [] } = {}, withGrades = false){
  const list = (Array.isArray(courses) ? courses : []).slice(0, MAX_COURSES);
  const byId = new Map(list.map(c=>[Number(c.id), { id:Number(c.id), code:courseCode(c), name:clip(c.fullname || c.shortname, 80) }]));
  const label = id=>byId.get(Number(id))?.code || '';
  const out = { name:clip(site.fullname, 80), courses:[...byId.values()], assignments:[], quizzes:[], grades:[] };
  for(const c of assignments.courses || []) for(const a of c.assignments || []){
    const due = secs(a.duedate);
    if(due) out.assignments.push({ id:Number(a.id), code:label(c.id), course:clip(byId.get(Number(c.id))?.name, 80), title:clip(a.name, 100), due });
  }
  for(const q of quizzes.quizzes || []){
    const open = secs(q.timeopen), close = secs(q.timeclose);
    if(open || close) out.quizzes.push({ id:Number(q.id), code:label(q.course), course:clip(byId.get(Number(q.course))?.name, 80), title:clip(q.name, 100), open, close });
  }
  if(withGrades) for(const g of grades) for(const u of g?.usergrades || []) for(const it of u.gradeitems || []){
    const score = it.graderaw, outOf = Number(it.grademax);
    if(it.itemtype !== 'mod' || score == null || score === '' || !(outOf > 0) || !Number.isFinite(Number(score))) continue;
    out.grades.push({ id:Number(it.id), code:label(u.courseid), title:clip(it.itemname, 60), score:Number(score), outOf, at:secs(it.gradedategraded) });
  }
  return out;
}

/** A brake on guessing: at most `max` tries per `windowMs` for each key, remembered in memory.
    A restarted function forgets, so this slows guessing down rather than guaranteeing a stop. */
function makeLimiter(max, windowMs, now = ()=>Date.now()){
  const hits = new Map();
  return key=>{
    const t = now(), list = (hits.get(key) || []).filter(x=>t - x < windowMs);
    if(list.length >= max){ hits.set(key, list); return false; }
    list.push(t); hits.set(key, list);
    if(hits.size > 5000) hits.clear();
    return true;
  };
}
// --- shared end

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const reply = (body, status = 200)=>new Response(JSON.stringify(body), { status, headers:{ ...CORS, 'content-type':'application/json' } });

async function moodle(path, form){
  const res = await fetch(MOODLE_ORIGIN + path, {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(12000),
    headers:{ 'content-type':'application/x-www-form-urlencoded' }, body:new URLSearchParams(form),
  });
  if(!res.ok) throw new Error('Moodle is not answering right now');
  const text = await res.text();
  if(text.length > 3_000_000) throw new Error('Moodle sent too much data');
  return JSON.parse(text);
}
const perPerson = makeLimiter(5, 10 * 60000), perAddress = makeLimiter(20, 10 * 60000);
class Expired extends Error {}
async function ws(token, fn, params = {}){
  const data = await moodle('/webservice/rest/server.php', { wstoken:token, wsfunction:fn, moodlewsrestformat:'json', ...params });
  if(data && data.exception){
    if(/token/i.test(data.errorcode || '')) throw new Expired();
    throw new Error('Moodle refused part of the request');
  }
  return data;
}
const ids = (name, list)=>Object.fromEntries(list.map((id, i)=>[`${name}[${i}]`, String(id)]));

Deno.serve(async req=>{
  if(req.method === 'OPTIONS') return new Response(null, { status:204, headers:CORS });
  if(req.method !== 'POST') return reply({ error:'Use POST' }, 405);
  let body;
  try{ body = await req.json(); }catch{ return reply({ error:'Bad request' }, 400); }
  try{
    if(body?.action === 'login'){
      const username = String(body.username || '').trim(), password = String(body.password || '');
      if(!username || !password || username.length > 100 || password.length > 200) return reply({ error:'Enter your Moodle username and password' }, 400);
      // Our function must not become a way to guess Moodle passwords: a few tries per person and per address.
      const ip = (req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || 'unknown').split(',')[0].trim();
      if(!perPerson(ip + '|' + username.toLowerCase()) || !perAddress(ip)) return reply({ error:'Too many tries. Wait 10 minutes and try again.' }, 429);
      const data = await moodle('/login/token.php', { username, password, service:'moodle_mobile_app' });
      if(typeof data?.token === 'string' && /^[a-f0-9]{32}$/i.test(data.token)) return reply({ token:data.token });
      return reply({ error: data?.errorcode === 'invalidlogin' ? 'Moodle did not accept that username and password' : 'Moodle would not connect this account. Try again later.' }, 401);
    }
    if(body?.action === 'sync'){
      const token = String(body.token || '');
      if(!/^[a-f0-9]{32}$/i.test(token)) return reply({ error:'expired' }, 401);
      const site = await ws(token, 'core_webservice_get_site_info');
      const courses = await ws(token, 'core_enrol_get_users_courses', { userid:String(site.userid) });
      const mine = (Array.isArray(courses) ? courses : []).slice(0, MAX_COURSES);
      const cid = ids('courseids', mine.map(c=>c.id));
      const [assignments, quizzes] = await Promise.all([
        mine.length ? ws(token, 'mod_assign_get_assignments', cid).catch(e=>{ if(e instanceof Expired) throw e; return {}; }) : {},
        mine.length ? ws(token, 'mod_quiz_get_quizzes_by_courses', cid).catch(e=>{ if(e instanceof Expired) throw e; return {}; }) : {},
      ]);
      let grades = [];
      if(body.grades === true) grades = await Promise.all(mine.slice(0, 20).map(c=>
        ws(token, 'gradereport_user_get_grade_items', { courseid:String(c.id), userid:String(site.userid) }).catch(e=>{ if(e instanceof Expired) throw e; return null; })));
      return reply(shapeSync({ site, courses:mine, assignments, quizzes, grades:grades.filter(Boolean) }, body.grades === true));
    }
    return reply({ error:'Unknown request' }, 400);
  }catch(e){
    if(e instanceof Expired) return reply({ error:'expired' }, 401);
    return reply({ error: e?.message || 'Could not reach Moodle' }, 502);
  }
});
