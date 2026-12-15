// Study levels and the "other groups & staff" listing. Pure helpers, unit tested.
//
// Every programme has a level. A programme can also be a student group or a staff
// member's timetable ("kind"), and staff-proposed ones are hidden until approved
// ("status"). Rows from before migration 004 have none of these fields, which reads as
// an approved undergraduate course.

export const LEVELS = [
  { id:'certificate',   label:'Certificate' },
  { id:'diploma',       label:'Diploma' },
  { id:'undergraduate', label:'Undergraduate degree' },
  { id:'ide',           label:'IDE (distance education)' },
  { id:'postgraduate',  label:'Postgraduate diploma / PGCE' },
  { id:'masters',       label:"Master's" },
  { id:'phd',           label:'PhD' },
];
export const LEVEL_LABEL = Object.fromEntries(LEVELS.map(l=>[l.id, l.label]));

/** The value of the Faculty picker that lists groups and staff timetables instead of a faculty's courses. */
export const OTHER_GROUPS = '__other';

export const KIND_LABEL = { course:'Course', group:'Student group', staff:'Staff timetable' };
export const STATUS_LABEL = { pending:'Waiting for approval', approved:'Approved', rejected:'Not approved' };

export const levelOf  = p=>p?.level || 'undergraduate';
export const kindOf   = p=>p?.kind || 'course';
export const statusOf = p=>p?.status || 'approved';
export const isGroup  = p=>kindOf(p) !== 'course';

/** Programmes a student may pick: approved only. */
export function approvedProgrammes(programmes){
  return programmes.filter(p=>statusOf(p) === 'approved');
}

/** Modules on approved programmes only, so an unapproved group's sessions never reach a student. */
export function publicModules(modules, programmes){
  const ok = new Set(approvedProgrammes(programmes).map(p=>p.id));
  return modules.filter(m=>!m.programme_id || ok.has(m.programme_id));
}

/**
 * Programmes for the picker. `facultyId` is a faculty id, OTHER_GROUPS (groups and staff
 * timetables), or empty (nothing chosen yet). `level` narrows to one study level, or all.
 */
export function programmesFor(programmes, { facultyId = '', level = '' } = {}){
  const list = approvedProgrammes(programmes).filter(p=>!level || levelOf(p) === level);
  if(facultyId === OTHER_GROUPS) return list.filter(isGroup);
  if(!facultyId) return [];
  return list.filter(p=>!isGroup(p) && p.faculty_id === facultyId);
}

/** Faculties that have a course at `level` (all faculties when no level is chosen), plus whether groups exist there. */
export function facultyChoices(faculties, programmes, level = ''){
  const list = approvedProgrammes(programmes).filter(p=>!level || levelOf(p) === level);
  const used = new Set(list.filter(p=>!isGroup(p)).map(p=>p.faculty_id));
  return {
    faculties: level ? faculties.filter(f=>used.has(f.id)) : faculties,
    hasGroups: list.some(isGroup),
  };
}

/** How many approved courses sit at each level, for the level picker. */
export function levelCounts(programmes){
  const counts = Object.fromEntries(LEVELS.map(l=>[l.id, 0]));
  for(const p of approvedProgrammes(programmes)) if(!isGroup(p)) counts[levelOf(p)] = (counts[levelOf(p)] || 0) + 1;
  return counts;
}
