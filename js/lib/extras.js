// The student's extra saved data (students.extras): grades, focus, Moodle events, rotating weeks. Pure.
import { DEFAULT_ROTATION } from './rotation.js';
export const extrasOf = s=>(s?.extras && typeof s.extras === 'object' && !Array.isArray(s.extras)) ? s.extras : {};
export const gradesOf = s=>extrasOf(s).grades || [];
export const focusOf = s=>extrasOf(s).focus || [];
export const moodleOf = s=>({ events:[], syncedAt:'', ...(extrasOf(s).moodle || {}) });
/** The student's own marking schemes and scale: { modules:{ code:{ credits, weights } }, scale:[bands] }. */
export const gradingOf = s=>({ modules:{}, scale:null, ...(extrasOf(s).grading || {}) });
export const rotationOf = s=>({ ...DEFAULT_ROTATION, ...(extrasOf(s).rotation || {}) });
/** A copy of the student's extras with `patch` applied. */
export const withExtras = (s, patch)=>({ ...extrasOf(s), ...patch });
