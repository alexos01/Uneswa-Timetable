// Which workspaces (Student, Class rep, Lecturer, Admin) a signed-in person can open. Pure, unit tested.
const STAFF_TAB = { class_rep:['rep', 'Class rep'], lecturer:['lecturer', 'Lecturer'], campus_admin:['staff', 'Admin'], super_admin:['staff', 'Admin'] };

/** Everyone signed in has the Student workspace (a lecturer or admin can add a student number there too).
    A staff role adds its own. Nothing is listed for someone who is not signed in at all. */
export function workspacesFor({ student = null, staffRole = '', unified = true, needsRole = false, pending = false } = {}){
  if(!unified) return [];
  if(!student && !staffRole && !needsRole) return [];
  const out = [{ tab:'student', label:'Student' }];
  const s = STAFF_TAB[staffRole];
  if(s) out.push({ tab:s[0], label:s[1] });
  else if(needsRole) out.push({ tab:'onboarding', label: pending ? 'Role request' : 'Get a role' });
  return out;
}

/** Where to land right after signing in with an email: the role workspace if there is one. */
export const homeTabFor = staffRole=>STAFF_TAB[staffRole]?.[0] || 'student';

/** The words for a role request, for the person asking and for the admin reading it. */
export const REQUEST_ROLES = [
  { id:'lecturer',     label:'Lecturer',   help:'Post notices for the modules you teach.' },
  { id:'class_rep',    label:'Class rep',  help:'Post notices and announcements for your class.' },
  { id:'campus_admin', label:'Admin',      help:'Manage timetables and people on a campus. A super admin approves this.' },
];
export const roleLabel = id=>REQUEST_ROLES.find(r=>r.id === id)?.label || id;
