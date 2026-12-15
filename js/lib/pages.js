// The pages of a signed-in student and which one to show. Pure, unit tested.
export const PAGES = [
  { id:'home',     label:'Timetable' },
  { id:'modules',  label:'Modules' },
  { id:'tasks',    label:'Tasks', needs:'v5' },
  { id:'progress', label:'Progress', needs:'v7' },
  { id:'exams',    label:'Exams' },
  { id:'settings', label:'Settings' },
];

/** Pages this student can open, given the database features available (`caps`). */
export const pagesFor = caps=>PAGES.filter(p=>!p.needs || caps?.[p.needs]);

export function pageFromHash(hash, caps){
  const id = /^#\/?([a-z]+)/.exec(hash || '')?.[1];
  return pagesFor(caps).some(p=>p.id === id) ? id : '';
}
/** The page to show: the chosen one if it exists, else home, or Modules for someone with none picked yet. */
export function resolvePage(chosen, caps, hasModules){
  if(chosen && pagesFor(caps).some(p=>p.id === chosen)) return chosen;
  return hasModules ? 'home' : 'modules';
}
