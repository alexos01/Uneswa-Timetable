// Scores and grades. Pure, unit tested. Stored on the student record (extras.grades).
export const MAX_GRADES = 300;
export const GRADE_KINDS = [
  { id:'test', label:'Test' }, { id:'assignment', label:'Assignment' }, { id:'exam', label:'Exam' },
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

/** Per subject: count, weighted average %, best and lowest %. Sorted by code. */
export function subjectStats(grades){
  const by = new Map();
  for(const g of grades || []) (by.get(g.code) || by.set(g.code, []).get(g.code)).push(g);
  return [...by].map(([code, list])=>({ code, count:list.length, average:r1(wmean(list)), best:r1(Math.max(...list.map(percent))), worst:r1(Math.min(...list.map(percent))) }))
    .sort((a, b)=>a.code.localeCompare(b.code));
}
/** Average over every subject, each subject counting once. 0 when there are no grades. */
export function overallAverage(grades){
  const s = subjectStats(grades);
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
/** A generic 4.0 scale for an estimate only. Faculties differ, so the app says so. */
export function gradePoint(pct){
  return pct >= 80 ? 4 : pct >= 75 ? 3.7 : pct >= 70 ? 3.3 : pct >= 65 ? 3 : pct >= 60 ? 2.7 : pct >= 55 ? 2.3 : pct >= 50 ? 2 : pct >= 45 ? 1.3 : pct >= 40 ? 1 : 0;
}
export const gpaEstimate = grades=>{
  const s = subjectStats(grades);
  return s.length ? Math.round(s.reduce((n, x)=>n + gradePoint(x.average), 0) / s.length * 100) / 100 : 0;
};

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
