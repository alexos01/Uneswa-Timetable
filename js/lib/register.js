// Reading the university's student list from a CSV file. Pure functions, unit tested.
// The list goes to the school_register table (migration 010), never to this device's storage.

const HEADERS = {
  student_number: ['student number', 'student no', 'student id', 'studentid', 'id number (student)', 'number', 'reg no', 'registration number'],
  full_name: ['full name', 'name', 'student name', 'names'],
  surname: ['surname', 'last name'],
  first_name: ['first name', 'first names', 'forename'],
  campus: ['campus'],
  programme: ['programme', 'program', 'course'],
  status: ['status'],
  proof: ['private detail', 'proof', 'national id', 'national id number', 'id number', 'pin', 'personal id'],
};
const STATUS = { active:'active', registered:'active', current:'active', enrolled:'active', suspended:'suspended', deferred:'suspended', left:'left', withdrawn:'left', graduated:'left', completed:'left', deregistered:'left' };

export const REGISTER_TEMPLATE = ['Student number', 'Full name', 'Campus', 'Programme', 'Status', 'Private detail'];

/** Excel turns long numbers into 9.90102E+12, which loses digits. */
const mangled = v=>/^\d+([.,]\d+)?e\+?\d+$/i.test(v);

/** A parsed CSV as register rows: { rows, errors:[{ line, message }], missing } — missing names a column that has to be there. */
export function registerRows(table){
  const head = (table[0] || []).map(h=>h.toLowerCase().replace(/[._]/g, ' ').replace(/\s+/g, ' ').trim());
  const at = {};
  for(const [field, names] of Object.entries(HEADERS)){ const i = head.findIndex(h=>names.includes(h)); if(i >= 0) at[field] = i; }
  if(at.student_number == null) return { rows:[], errors:[], missing:'Student number' };
  const rows = [], errors = [], seen = new Map();
  table.slice(1).forEach((r, i)=>{
    const line = i + 2, get = f=>at[f] == null ? '' : (r[at[f]] || '').trim();
    const student_number = get('student_number').replace(/\s+/g, '').toUpperCase(), proof = get('proof');
    const status = STATUS[(get('status') || 'active').toLowerCase()];
    const clean = proof.replace(/[^0-9A-Za-z]/g, '');
    const problem = mangled(student_number) || mangled(proof) ? 'Excel shortened a long number. Format that column as Text and save again'
      : !/^[0-9A-Z]{4,20}$/.test(student_number) ? `"${get('student_number')}" is not a student number`
      : !status ? `"${get('status')}" is not a status (use active, suspended or left)`
      : clean && (clean.length < 4 || clean.length > 40) ? 'the private detail must be 4 to 40 letters or digits'
      : seen.has(student_number) ? `${student_number} is already on line ${seen.get(student_number)}` : null;
    if(problem){ errors.push({ line, message:problem }); return; }
    seen.set(student_number, line);
    const full_name = get('full_name') || [get('first_name'), get('surname')].filter(Boolean).join(' ');
    const row = { student_number, status };
    for(const [k, v] of Object.entries({ full_name, campus:get('campus'), programme:get('programme'), proof })) if(v) row[k] = v;
    rows.push(row);
  });
  return { rows, errors, missing:null };
}
