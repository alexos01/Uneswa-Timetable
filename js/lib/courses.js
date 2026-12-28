// What the UNESWA Calendar says about each course: title, weekly hours, credits, prerequisites and
// how much the exam counts. Pure, unit tested. The data is made by scripts/calendar-courses.mjs.
import { CALENDAR_EDITION, CALENDAR_URL, COURSE_ROWS } from './course-data.js';

export { CALENDAR_EDITION };
let byCode = null;
const load = ()=>byCode ||= new Map(COURSE_ROWS.trim().split('\n').map(l=>{
  const [code, title, L, P, cr, page, pre] = l.split('|');
  const options = cr.split('/').map(Number);
  return [code, { code, title, lectures:Number(L), practicals:Number(P), credits:options.length === 1 && options[0] > 0 ? options[0] : null, creditOptions:options, page:Number(page), prerequisites:pre ? pre.split(' ') : [] }];
}));

/** The Calendar's entry for a module, or null. "BIO101(A)" is a stream of BIO101. */
export const courseInfo = code=>load().get(String(code || '').toUpperCase().replace(/\s+/g, '').replace(/\(.*\)$/, '')) || null;
/** Every module code in the Calendar. */
export const courseCodes = ()=>[...load().keys()];
export const courseTitle = code=>courseInfo(code)?.title || '';
export const calendarPage = info=>`${CALENDAR_URL}#page=${info.page}`;

/* Coursework's share of the final mark, in %, from each department's regulations (Calendar 2023/2024:
   Agriculture 140.42, Commerce 231.31, Consumer Sciences 250.42, Education 305.31, Humanities 441.24 and
   442.24, Science and Engineering pages 325 to 371, Social Sciences pages 383 to 397). */
const SHARE = {
  50: 'ABE AEM AEE CPR ASC ASD HRT CED TAD EFM CTE PED AED POL PAD SOC',
  40: 'BIO CHE CSC CSI GEP MAT ENG ALL HIS TRS JMC ECO STA DEM',
  33.3: 'ACF BUS LAW',
  60: 'SWK',
};
const shareOf = Object.fromEntries(Object.entries(SHARE).flatMap(([pct, list])=>list.split(' ').map(p=>[p, Number(pct)])));
const COURSEWORK_ONLY = new Set('AED111 AED207 AED212 CTE303 CTE302 CTE401 CTE403 CTE405 CTE450 CTE550 PED330'.split(' ')); // 305.32

/** Coursework's share of the mark in %, or null where the Calendar gives none for this kind of course. */
export function courseworkShare(code){
  const c = courseInfo(code);
  if(!c || !c.lectures || COURSEWORK_ONLY.has(c.code)) return null; // projects, practicals and placements have their own rules
  if(c.code === 'CSC101') return 60;
  const dept = c.code.replace(/\d+$/, '');
  if(dept === 'PHY' || dept === 'EEE') return c.practicals ? 60 : 50;
  return shareOf[dept] ?? null;
}

const r1 = n=>Math.round(n * 10) / 10;
export const creditText = info=>info.credits ? `${info.credits} credit${info.credits === 1 ? '' : 's'}` : info.creditOptions.some(c=>c > 0) ? `${info.creditOptions.join(' or ')} credits, depending on your programme` : '';
/** "3 h lectures and 3 h practicals a week · 4 credits" */
export function courseSummary(info){
  const h = [info.lectures && `${info.lectures} h lectures`, info.practicals && `${info.practicals} h practicals`].filter(Boolean).join(' and ');
  return [h && `${h} a week`, creditText(info)].filter(Boolean).join(' · ');
}
/** Credits of these modules, each counted once: { total, unknown:[codes the Calendar gives no single figure for] }. */
export function totalCredits(codes){
  const unique = [...new Set(codes.map(c=>c.replace(/\(.*\)$/, '')))];
  const known = unique.map(courseInfo).filter(c=>c?.credits);
  return { total:r1(known.reduce((t, c)=>t + c.credits, 0)), unknown:unique.filter(c=>!courseInfo(c)?.credits) };
}
