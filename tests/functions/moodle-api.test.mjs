import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const shared = readFileSync('supabase/functions/_shared/moodle-api.js', 'utf8').replace(/\r\n/g, '\n');
const block = t=>t.replace(/\r\n/g, '\n').split('// --- shared start\n')[1].split('// --- shared end')[0].trim();
const dir = mkdtempSync(join(tmpdir(), 'moodle-api-'));
writeFileSync(join(dir, 'm.mjs'), block(shared) + '\nexport { courseCode, shapeSync };');
const { courseCode, shapeSync } = await import(pathToFileURL(join(dir, 'm.mjs')).href);

test('the function file carries the same helpers as the shared module and stands alone', ()=>{
  const fn = readFileSync('supabase/functions/moodle-sync/index.ts', 'utf8');
  assert.equal(block(fn), block(shared));
  assert.ok(!/from '\.\.\/_shared/.test(fn));
  assert.ok(/learn\.uneswa\.ac\.sz/.test(fn) && !/console\.(log|error|warn)/.test(fn), 'one host only, and nothing is logged');
});

test('course codes come from the short or full course name', ()=>{
  assert.equal(courseCode({ shortname:'CSC111-2026S1' }), 'CSC111');
  assert.equal(courseCode({ shortname:'X', fullname:'Intro to Computing (csc 211)' }), 'CSC211');
  assert.equal(courseCode({ shortname:'Welcome', fullname:'Orientation' }), '');
});

const raw = {
  site:{ userid:7, fullname:'Nomvula <b>Dlamini</b>' },
  courses:[{ id:1, shortname:'CSC111-26', fullname:'Computing I' }, { id:2, shortname:'ORIENT', fullname:'Orientation' }],
  assignments:{ courses:[{ id:1, assignments:[{ id:10, name:'Lab 1', duedate:1800000000 }, { id:11, name:'No due date', duedate:0 }] }] },
  quizzes:{ quizzes:[{ id:20, course:1, name:'Quiz 1', timeopen:1800100000, timeclose:1800103600 }] },
  grades:[{ usergrades:[{ courseid:1, gradeitems:[
    { id:30, itemtype:'mod', itemname:'Lab 1', graderaw:42, grademax:50, gradedategraded:1800200000 },
    { id:31, itemtype:'mod', itemname:'Not marked', graderaw:null, grademax:50 },
    { id:32, itemtype:'course', itemname:'Course total', graderaw:70, grademax:100 },
  ] }] }],
};

test('without consent no marks leave the function', ()=>{
  const out = shapeSync(raw, false);
  assert.deepEqual(out.grades, []);
  assert.equal(out.name, 'Nomvula Dlamini');
  assert.deepEqual(out.assignments.map(a=>[a.code, a.title, a.due]), [['CSC111', 'Lab 1', 1800000000]]);
  assert.deepEqual(out.quizzes.map(q=>[q.code, q.title, q.close]), [['CSC111', 'Quiz 1', 1800103600]]);
});

test('with consent only marked activities come back, not the course total', ()=>{
  const out = shapeSync(raw, true);
  assert.deepEqual(out.grades, [{ id:30, code:'CSC111', title:'Lab 1', score:42, outOf:50, at:1800200000 }]);
});

test('guessing is slowed: only a few tries per key in the window, then allowed again', async ()=>{
  writeFileSync(join(dir, 'l.mjs'), block(shared) + '\nexport { makeLimiter };');
  const { makeLimiter } = await import(pathToFileURL(join(dir, 'l.mjs')).href + '?l');
  let t = 0; const ok = makeLimiter(3, 1000, ()=>t);
  assert.deepEqual([ok('a'), ok('a'), ok('a'), ok('a')], [true, true, true, false]);
  assert.equal(ok('b'), true, 'another key is not affected');
  t = 1001; assert.equal(ok('a'), true, 'allowed again after the window');
  const fn = readFileSync('supabase/functions/moodle-sync/index.ts', 'utf8');
  assert.ok(/perPerson\(ip/.test(fn) && /429/.test(fn), 'the login path is rate limited');
});
