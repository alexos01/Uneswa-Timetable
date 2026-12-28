// Scores and grades. Pure, unit tested. Stored on the student record (extras.grades).
export const MAX_GRADES = 300;
export const GRADE_KINDS = [
  { id:'test', label:'Test' }, { id:'assignment', label:'Assignment' }, { id:'quiz', label:'Quiz' }, { id:'exam', label:'Exam' },
  { id:'practical', label:'Practical' }, { id:'other', label:'Other' },
];
export const KIND_LABEL = Object.fromEntries(GRADE_KINDS.map(k=>[k.id, k.label]));
const isIso = s=>!s || (/^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)));
const num = v=>(v === '' || v == null ? NaN : Number(v));

export function validateGrade(g){
  if(!(g?.code || '').trim()) return 'Choose a subject';
  if(!(g.title || '').trim()) return 'Give it a name, such as Test 1';
  if(g.title.trim().length > 60) return 'Keep the name under 60 characters';
  const score = num(g.score), outOf = num(g.outOf);
  if(!(outOf > 0) || outOf > 10000) return 'Enter what it was marked out of';
  if(!(score >= 0) || score > outOf * 2) return 'Enter your score';
  const w = g.weight === '' || g.weight == null ? 1 : Number(g.weight);
  if(!(w > 0) || w > 100) return 'Weight must be between 0 and 100';
  if(!isIso(g.date)) return 'The date is not valid';
  if(g.kind && !KIND_LABEL[g.kind]) return 'Pick a type';
  return '';
}
const clean = (g, id)=>({ id, code:g.code.trim(), title:g.title.trim(), kind:g.kind || 'test', score:num(g.score), outOf:num(g.outOf),
  weight:g.weight === '' || g.weight == null ? 1 : Number(g.weight), date:g.date || '', note:(g.note || '').trim().slice(0, 200) });

export function addGrade(grades, g, makeId = ()=>Math.random().toString(36).slice(2, 10)){
  const err = validateGrade(g);
  if(err) throw new Error(err);
  if((grades || []).length >= MAX_GRADES) throw new Error(`You can keep at most ${MAX_GRADES} grades`);
  return [...(grades || []), clean(g, makeId())];
}
export const removeGrade = (grades, id)=>(grades || []).filter(g=>g.id !== id);

export const percent = g=>g.outOf > 0 ? (g.score / g.outOf) * 100 : 0;
const wmean = list=>{ const w = list.reduce((s, g)=>s + g.weight, 0); return w ? list.reduce((s, g)=>s + percent(g) * g.weight, 0) / w : 0; };
const r1 = n=>Math.round(n * 10) / 10;

/* Marking schemes. A module's scheme says how much each kind of work counts (weights, in % adding to 100)
   and how much the module counts towards the GPA (credits). Lecturers, class reps and admins set the
   official one; a student may set their own, which applies only where staff have set nothing. */

/** A subject's average. With `weights`, each kind is averaged first and the kinds are combined by their
    weights, spread over the kinds that have marks so far (so a mid-semester average is still fair).
    Without weights, `coursework` (the Calendar's share for everything but the exam, in %) is used. */
export function subjectAverage(list, weights, coursework = null){
  if(!weights || !Object.keys(weights).length){
    const exam = list.filter(g=>g.kind === 'exam'), work = list.filter(g=>g.kind !== 'exam');
    if(!coursework || !exam.length || !work.length) return wmean(list);
    return (wmean(work) * coursework + wmean(exam) * (100 - coursework)) / 100;
  }
  const byKind = new Map();
  for(const g of list) (byKind.get(g.kind) || byKind.set(g.kind, []).get(g.kind)).push(g);
  let sum = 0, w = 0;
  for(const [kind, items] of byKind){
    const kw = Number(weights[kind]) || 0;
    if(kw > 0){ sum += wmean(items) * kw; w += kw; }
  }
  return w ? sum / w : wmean(list); // marks only in kinds the scheme doesn't count: show them plainly
}

/** Per subject: count, average %, best and lowest %. Sorted by code. `schemes` maps a code to { weights }. */
export function subjectStats(grades, schemes = {}){
  const by = new Map();
  for(const g of grades || []) (by.get(g.code) || by.set(g.code, []).get(g.code)).push(g);
  return [...by].map(([code, list])=>({ code, count:list.length, average:r1(subjectAverage(list, schemes[code]?.weights, schemes[code]?.coursework)), best:r1(Math.max(...list.map(percent))), worst:r1(Math.min(...list.map(percent))) }))
    .sort((a, b)=>a.code.localeCompare(b.code));
}
/** Average over every subject, each subject counting once. 0 when there are no grades. */
export function overallAverage(grades, schemes = {}){
  const s = subjectStats(grades, schemes);
  return s.length ? r1(s.reduce((n, x)=>n + x.average, 0) / s.length) : 0;
}
/** 'up', 'down' or 'flat' comparing the newest three dated grades with the three before; '' if too few. */
export function trend(grades){
  const dated = (grades || []).filter(g=>g.date).sort((a, b)=>a.date.localeCompare(b.date));
  if(dated.length < 4) return '';
  const n = Math.min(3, Math.floor(dated.length / 2));
  const last = wmean(dated.slice(-n)), before = wmean(dated.slice(-2 * n, -n));
  return last - before > 2 ? 'up' : before - last > 2 ? 'down' : 'flat';
}
/** The university's scale, out of 6 (UNESWA Calendar 2023/2024, regulation 011.11). Used until a campus admin sets another. */
export const DEFAULT_SCALE = [
  { min:90, point:6, letter:'A+' }, { min:85, point:5.5, letter:'A' }, { min:80, point:5, letter:'A-' }, { min:75, point:4.5, letter:'B+' },
  { min:70, point:4, letter:'B' }, { min:65, point:3.5, letter:'C+' }, { min:60, point:3, letter:'C' }, { min:55, point:2.5, letter:'D+' },
  { min:50, point:2, letter:'D' }, { min:45, point:1.5, letter:'E+' }, { min:40, point:1, letter:'E' }, { min:35, point:0.5, letter:'F+' },
  { min:0, point:0, letter:'F' },
];
/** The Bachelor's class a cumulative GPA on that scale falls in (regulation 014.11). */
export const degreeClass = gpa=>gpa >= 5 ? 'First Class' : gpa >= 4 ? 'Second Class, Upper Division' : gpa >= 3 ? 'Second Class, Lower Division' : gpa >= 2 ? 'Pass' : '';
const byMin = bands=>[...bands].sort((a, b)=>b.min - a.min);
/** The band a percentage falls in, on `scale` (highest `min` it reaches). */
export const bandFor = (pct, scale = DEFAULT_SCALE)=>byMin(scale).find(b=>pct >= b.min) || { min:0, point:0, letter:'F' };
export const gradePoint = (pct, scale = DEFAULT_SCALE)=>bandFor(pct, scale).point;
export const maxPoint = (scale = DEFAULT_SCALE)=>Math.max(...scale.map(b=>b.point));

/** GPA: each subject's grade point, weighted by its credits. A subject with no credits set counts as the
    average of those that have them, so it is neither ignored nor dominant; with none set, all count the same. */
export function gpaEstimate(grades, { scale = DEFAULT_SCALE, schemes = {} } = {}){
  const s = subjectStats(grades, schemes);
  const creditsOf = x=>Number(schemes[x.code]?.credits) || 0;
  const known = s.map(creditsOf).filter(c=>c > 0);
  const typical = known.length ? known.reduce((a, b)=>a + b, 0) / known.length : 1;
  let pts = 0, cr = 0;
  for(const x of s){ const c = creditsOf(x) || typical; pts += gradePoint(x.average, scale) * c; cr += c; }
  return cr ? Math.round(pts / cr * 100) / 100 : 0;
}

/** '' when `weights` is a valid scheme: known kinds, each 0–100, adding up to 100. */
export function validateWeights(weights){
  const entries = Object.entries(weights || {}).filter(([, v])=>v !== '' && v != null && Number(v) !== 0);
  if(!entries.length) return 'Give at least one kind of work a weight';
  for(const [k, v] of entries){
    if(!KIND_LABEL[k]) return 'Unknown kind of work';
    const n = Number(v);
    if(!(n > 0) || n > 100) return `${KIND_LABEL[k]} must be between 0 and 100%`;
  }
  const total = entries.reduce((t, [, v])=>t + Number(v), 0);
  if(Math.abs(total - 100) > 0.5) return `The weights add up to ${r1(total)}%, not 100%`;
  return '';
}
export const validateCredits = c=>(c === '' || c == null) ? '' : (Number(c) > 0 && Number(c) <= 60 ? '' : 'Credits must be between 0 and 60');
/** Keeps only the kinds that count, as numbers. */
export const cleanWeights = w=>Object.fromEntries(Object.entries(w || {}).filter(([k, v])=>KIND_LABEL[k] && Number(v) > 0).map(([k, v])=>[k, Number(v)]));

/** '' when `bands` is a usable scale: 2–20 bands, distinct minimums 0–100, one starting at 0, points 0–10,
    higher marks never earning fewer points. */
export function validateScale(bands){
  if(!Array.isArray(bands) || bands.length < 2 || bands.length > 20) return 'A scale needs between 2 and 20 bands';
  for(const b of bands){
    if(!(Number(b.min) >= 0 && Number(b.min) <= 100)) return 'Each band starts between 0 and 100%';
    if(!(Number(b.point) >= 0 && Number(b.point) <= 10)) return 'Grade points must be between 0 and 10';
    if(String(b.letter || '').length > 4) return 'Keep letters to 4 characters';
  }
  const mins = bands.map(b=>Number(b.min));
  if(new Set(mins).size !== mins.length) return 'Two bands start at the same mark';
  if(!mins.includes(0)) return 'One band must start at 0%';
  const sorted = byMin(bands);
  for(let i = 1; i < sorted.length; i++) if(Number(sorted[i].point) > Number(sorted[i - 1].point)) return 'A higher mark cannot earn fewer points';
  return '';
}
export const cleanScale = bands=>byMin(bands).map(b=>({ min:Number(b.min), point:Number(b.point), letter:String(b.letter || '').trim().slice(0, 4) }));

/** The scheme that applies to each code: staff's where set (they have the final say), else the student's own.
    `official` is a list of module_grading rows; `own` is { code:{ credits, weights } }. `calendar(code)` gives the
    Calendar's { credits, coursework }, which fill whatever nobody has set. */
export function effectiveSchemes(codes, official = [], own = {}, calendar = ()=>null){
  const staff = new Map((official || []).map(r=>[r.code, r]));
  const out = {};
  for(const code of codes){
    const o = staff.get(code), mine = own?.[code], cal = calendar(code);
    if(o) out[code] = { credits:o.credits ?? cal?.credits ?? null, weights:o.weights || {}, source:'staff', setBy:o.set_by_name || '', role:o.set_by_role || '', updatedAt:o.updated_at || '' };
    else if(mine) out[code] = { credits:mine.credits ?? cal?.credits ?? null, weights:mine.weights || {}, source:'own' };
    else out[code] = { credits:cal?.credits ?? null, weights:{}, coursework:cal?.coursework ?? null, source:cal?.credits || cal?.coursework ? 'calendar' : 'none' };
  }
  return out;
}
/** The scale that applies: the campus's if an admin set one, else the student's own, else the Calendar's. */
export function effectiveScale(campusRow, own){
  if(campusRow?.bands?.length) return { bands:campusRow.bands, source:'staff', setBy:campusRow.updated_by_name || '' };
  if(own?.length) return { bands:own, source:'own' };
  return { bands:DEFAULT_SCALE, source:'calendar' };
}
/** A staff member's role may replace the scheme last set by `previousRole`? A class rep can't overrule a
    lecturer or admin; the database enforces the same. */
export const RANK = { class_rep:1, lecturer:2, campus_admin:3, super_admin:3 };
export const canOverride = (role, previousRole)=>!previousRole || (RANK[role] || 0) >= Math.min(2, RANK[previousRole] || 0);

/** Adds marks that came from Moodle and refreshes ones already imported (a mark can change when a lecturer re-marks).
    Never removes anything, and never touches results the student typed in. */
export function mergeGrades(grades, incoming, makeId = ()=>Math.random().toString(36).slice(2, 10)){
  const out = [...(grades || [])], byUid = new Map(out.filter(g=>g.uid).map(g=>[g.uid, g]));
  let added = 0, updated = 0;
  for(const inc of incoming || []){
    const have = byUid.get(inc.uid);
    if(!have){
      if(out.length >= MAX_GRADES) break;
      out.push({ ...inc, id:makeId() }); added++; continue;
    }
    if(have.score !== inc.score || have.outOf !== inc.outOf){ out[out.indexOf(have)] = { ...have, score:inc.score, outOf:inc.outOf, date:inc.date || have.date }; updated++; }
  }
  return { grades:out, added, updated };
}
