import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CALENDAR_EDITION, calendarPage, loadCourses, courseInfo, courseSummary, courseworkShare, totalCredits } from '../../js/lib/courses.js';
import { DEFAULT_SCALE, bandFor, degreeClass, effectiveSchemes, gpaEstimate } from '../../js/lib/grades.js';
import { searchModules } from '../../js/lib/modules.js';

import * as data from '../../js/lib/course-data.js';
await loadCourses();

test('courses.js names the same Calendar as the data', ()=>{
  assert.equal(CALENDAR_EDITION, data.CALENDAR_EDITION);
  assert.ok(calendarPage({ page:1 }).startsWith(data.CALENDAR_URL + '#'), 'copy CALENDAR_URL from course-data.js into courses.js');
});

test('courses match what the Calendar prints', ()=>{
  const c = courseInfo('CSC213');
  assert.deepEqual([c.title, c.lectures, c.practicals, c.credits, c.prerequisites], ['Computer Programming II', 3, 3, 4, ['CSC112']]);
  assert.equal(courseSummary(c), '3 h lectures and 3 h practicals a week · 4 credits');
  assert.match(calendarPage(c), /^https:\/\/www\.uneswa\.ac\.sz\/.+\.pdf#page=\d+$/);
  assert.equal(courseInfo('BIO101(A)').code, 'BIO101', 'a stream is the same course');
  assert.deepEqual(courseInfo('ECO301').prerequisites, ['ECO201', 'ECO210'], 'a list that runs on to a second line');
  assert.equal(courseInfo('XYZ999'), null);
});

test('credits that differ between programmes are not guessed', ()=>{
  const c = courseInfo('LAW405');
  assert.equal(c.credits, null);
  assert.match(courseSummary(c), /2 or 4 credits, depending on your programme/);
  assert.deepEqual(totalCredits(['CSC111(A)', 'CSC111(B)', 'MAT111', 'LAW405']), { total:7.7, unknown:['LAW405'] });
});

test('coursework and exam count as each department says', ()=>{
  assert.deepEqual(['CSC111', 'ACF111', 'SOC111', 'CSC101', 'PHY101'].map(courseworkShare), [40, 33.3, 50, 60, 60]);
  assert.deepEqual(['EFM499', 'CTE303', 'ACS111', 'XYZ999'].map(courseworkShare), [null, null, null, null], 'projects, coursework-only and unlisted courses');
});

test('the UNESWA scale is out of 6 and needs 50% to pass', ()=>{
  assert.deepEqual([90, 85, 80, 75, 70, 65, 60, 55, 50, 45, 40, 35, 34].map(p=>bandFor(p).point), [6, 5.5, 5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5, 0]);
  assert.equal(DEFAULT_SCALE.length, 13);
  assert.deepEqual([5, 4.99, 3, 2, 1.99].map(degreeClass), ['First Class', 'Second Class, Upper Division', 'Second Class, Lower Division', 'Pass', '']);
});

test('the Calendar fills in only what nobody has set', ()=>{
  const cal = c=>({ credits:courseInfo(c)?.credits, coursework:courseworkShare(c) });
  const s = effectiveSchemes(['CSC111', 'MAT111', 'XYZ999'], [{ code:'MAT111', credits:null, weights:{ exam:100 } }], {}, cal);
  assert.deepEqual([s.CSC111.source, s.CSC111.credits, s.CSC111.coursework], ['calendar', 4, 40]);
  assert.deepEqual([s.MAT111.source, s.MAT111.credits, s.MAT111.weights], ['staff', 3.7, { exam:100 }]);
  assert.equal(s.XYZ999.source, 'none');
  // CSC111: 80 x 40% + 60 x 60% = 68% (3.5 points); MAT111: exam only, 90% (6 points).
  const g = (code, kind, score)=>({ code, kind, score, outOf:100, weight:1 });
  assert.equal(gpaEstimate([g('CSC111', 'test', 80), g('CSC111', 'exam', 60), g('MAT111', 'test', 10), g('MAT111', 'exam', 90)], { schemes:s }), 4.7, '(3.5 x 4 + 6 x 3.7) / 7.7');
});

test('modules can be found by title', ()=>{
  const mods = [{ id:'1', code:'CSC213', programme_id:'p' }, { id:'2', code:'MAT111', programme_id:'p' }];
  const titleOf = c=>courseInfo(c)?.title || '';
  assert.deepEqual(searchModules(mods, 'programming', { titleOf }).map(m=>m.code), ['CSC213']);
  assert.deepEqual(searchModules(mods, 'mat', { titleOf }).map(m=>m.code), ['MAT111']);
});
