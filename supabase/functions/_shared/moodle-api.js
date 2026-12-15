// Moodle web-service helpers shared by the moodle-sync function and its tests.
// The block between the markers is copied into supabase/functions/moodle-sync/index.ts (a test keeps them identical)
// so that file can be pasted into the Supabase dashboard on its own.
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
