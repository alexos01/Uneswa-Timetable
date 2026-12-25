import { saveStudent } from '../db.js';
import { render } from '../render.js';
import { withExtras } from '../lib/extras.js';

/** Saves a change to the student's extra data (grades, focus, Moodle, rotation) and redraws. */
export async function saveExtras(student, patch, { redraw = true } = {}){
  student.extras = withExtras(student, patch);
  student.updated_at = new Date().toISOString();
  if(redraw) render(); // show the change at once; the save happens behind it
  await saveStudent(student);
}
