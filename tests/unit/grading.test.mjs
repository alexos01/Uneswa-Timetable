import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SCALE, bandFor, canOverride, effectiveScale, effectiveSchemes, gpaEstimate, gradePoint, subjectAverage, subjectStats, validateScale, validateWeights } from '../../js/lib/grades.js';

const g = (code, kind, score, outOf = 100)=>({ code, kind, score, outOf, weight:1 });

test('a scheme weights each kind of work; kinds with no marks yet are left out fairly', ()=>{
  const list = [g('CSC111', 'assignment', 80), g('CSC111', 'assignment', 60), g('CSC111', 'exam', 40)];
  assert.equal(subjectAverage(list), 60, 'no scheme: every mark the same');
  assert.equal(subjectAverage(list, { assignment:40, exam:60 }), 70 * 0.4 + 40 * 0.6);
  // Mid-semester: only assignments marked, so they stand for the whole average.
  assert.equal(subjectAverage(list.slice(0, 2), { assignment:40, exam:60 }), 70);
  // Marks only in kinds the scheme ignores: shown plainly rather than as 0.
  assert.equal(subjectAverage([g('X', 'other', 50)], { exam:100 }), 50);
});

test('GPA uses the scale and weights modules by credits', ()=>{
  const grades = [g('A', 'exam', 85), g('B', 'exam', 52)];
  assert.equal(gpaEstimate(grades), 3.75, 'the UNESWA scale, equal credits');
  assert.equal(gpaEstimate(grades, { schemes:{ A:{ credits:24 }, B:{ credits:8 } } }), 4.63, 'weighted by credits');
  assert.equal(gpaEstimate(grades, { schemes:{ A:{ credits:12 }, B:{ credits:null } } }), 3.75, 'no credits set: counts as the average of the others');
  const five = [{ min:70, point:5, letter:'A' }, { min:50, point:3, letter:'C' }, { min:0, point:0, letter:'F' }];
  assert.equal(gpaEstimate(grades, { scale:five }), 4);
  assert.equal(bandFor(52, five).letter, 'C');
  assert.equal(gradePoint(81), 5); assert.equal(gradePoint(34), 0);
  assert.deepEqual(subjectStats(grades, { A:{ weights:{ exam:100 } } }).map(s=>s.average), [85, 52]);
});

test('weights must be known kinds adding up to 100; scales must make sense', ()=>{
  assert.equal(validateWeights({ assignment:40, exam:60 }), '');
  assert.match(validateWeights({ assignment:40, exam:50 }), /90%, not 100%/);
  assert.match(validateWeights({}), /at least one/);
  assert.match(validateWeights({ bonus:100 }), /Unknown/);
  assert.equal(validateScale(DEFAULT_SCALE), '');
  assert.match(validateScale([{ min:50, point:2 }, { min:60, point:1 }]), /start at 0/);
  assert.match(validateScale([{ min:0, point:3 }, { min:50, point:1 }]), /fewer points/);
  assert.match(validateScale([{ min:0, point:0 }, { min:0, point:1 }]), /same mark/);
});

test('staff schemes and the campus scale win over the student’s own', ()=>{
  const official = [{ code:'CSC111', credits:12, weights:{ exam:100 }, set_by_name:'Dr Mamba', set_by_role:'lecturer' }];
  const own = { CSC111:{ weights:{ assignment:100 } }, MAT111:{ credits:8, weights:{ test:50, exam:50 } } };
  const s = effectiveSchemes(['CSC111', 'MAT111', 'PHY101'], official, own);
  assert.equal(s.CSC111.source, 'staff'); assert.deepEqual(s.CSC111.weights, { exam:100 }); assert.equal(s.CSC111.setBy, 'Dr Mamba');
  assert.equal(s.MAT111.source, 'own'); assert.equal(s.PHY101.source, 'none');
  assert.equal(effectiveScale({ bands:[{ min:0, point:0 }, { min:50, point:5 }] }, DEFAULT_SCALE).source, 'staff');
  assert.equal(effectiveScale(null, DEFAULT_SCALE).source, 'own');
  assert.equal(effectiveScale(null, null).source, 'calendar');
});

test('a class rep cannot overrule a lecturer or admin; lecturers and admins can overrule each other', ()=>{
  assert.equal(canOverride('class_rep', null), true);
  assert.equal(canOverride('class_rep', 'class_rep'), true);
  assert.equal(canOverride('class_rep', 'lecturer'), false);
  assert.equal(canOverride('class_rep', 'campus_admin'), false);
  assert.equal(canOverride('lecturer', 'campus_admin'), true);
  assert.equal(canOverride('campus_admin', 'lecturer'), true);
});
