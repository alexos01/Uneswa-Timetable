import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coursesOfStudent, searchModules, mergeSessions, subjectOf } from '../../js/lib/modules.js';

const slot = (id, code, day, start, end, venue='S.2.55', programme_id='bsc')=>({ id, code, day, start_time:start, end_time:end, venue, programme_id });

test('back-to-back hour slots become one block that keeps every row id', ()=>{
  const r = mergeSessions([
    slot('a','CHE301','Tuesday','13:00','13:50'), slot('b','CHE301','Tuesday','12:00','12:50'),
    slot('c','CHE301','Tuesday','14:00','14:50'), slot('d','CHE301','Tuesday','16:00','16:50'),
  ]);
  assert.deepEqual(r.map(b=>[b.start_time, b.end_time]), [['12:00','14:50'], ['16:00','16:50']]);
  assert.deepEqual(r[0].ids, ['b','a','c']);
  assert.equal(r[0].id, 'b');
});

test('a gap, another day, another venue or another course is never merged', ()=>{
  assert.equal(mergeSessions([slot('a','X101','Monday','08:00','08:50'), slot('b','X101','Monday','10:00','10:50')]).length, 2);
  assert.equal(mergeSessions([slot('a','X101','Monday','08:00','08:50'), slot('b','X101','Tuesday','09:00','09:50')]).length, 2);
  assert.equal(mergeSessions([slot('a','X101','Monday','08:00','08:50','G.1'), slot('b','X101','Monday','09:00','09:50','G.2')]).length, 2);
  assert.equal(mergeSessions([slot('a','X101','Monday','08:00','08:50','G.1','p1'), slot('b','X101','Monday','09:00','09:50','G.1','p2')]).length, 2);
});

test('duplicate rows and a TBC venue collapse into one class with the real venue', ()=>{
  const r = mergeSessions([slot('a','SWK403','Wednesday','10:00','10:50','TBC'), slot('b','SWK403','Wednesday','10:00','10:50','A3.1'), slot('c','SWK403','Wednesday','10:00','10:50','A3.1')]);
  assert.equal(r.length, 1);
  assert.equal(r[0].venue, 'A3.1');
  assert.deepEqual(r[0].ids, ['a','b','c']);
});

test('blocks come back in weekday then time order, and the input is not changed', ()=>{
  const input = [slot('a','X1','Friday','08:00','08:50'), slot('b','X1','Monday','11:00','11:50'), slot('c','X2','Monday','08:00','08:50')];
  const copy = JSON.stringify(input);
  assert.deepEqual(mergeSessions(input).map(b=>b.id), ['c','b','a']);
  assert.equal(JSON.stringify(input), copy);
  assert.deepEqual(mergeSessions([]), []);
});

test('subjectOf reads the letters of a module code', ()=>{
  assert.equal(subjectOf('CHE301'), 'CHE');
  assert.equal(subjectOf('acs111'), 'ACS');
  assert.equal(subjectOf(''), '');
  assert.equal(subjectOf(null), '');
});

const mods = [
  { id:'a', code:'CSC111', day:'Wednesday', start_time:'10:00', programme_id:'cs' },
  { id:'b', code:'CSC111', day:'Monday', start_time:'08:00', programme_id:'cs' },
  { id:'c', code:'CSC111', day:'Friday', start_time:'11:00', programme_id:'bcom' },
  { id:'d', code:'ACF111', day:'Monday', start_time:'08:00', programme_id:'bcom' },
];

test('search stays inside the chosen course by default', ()=>{
  const r = searchModules(mods, 'csc', { programmeId:'cs' });
  assert.equal(r.length, 1);
  assert.deepEqual(r[0].sessions.map(s=>s.id), ['b','a'], 'sessions sorted by weekday');
});

test('electives mode lists the same code once per course, never merged', ()=>{
  const r = searchModules(mods, 'CSC111', { programmeId:'cs', allCourses:true });
  assert.deepEqual(r.map(g=>[g.programme_id, g.sessions.length]), [['bcom',1],['cs',2]]);
});

test('no course chosen searches everything loaded', ()=>{
  assert.equal(searchModules(mods, 'acf').length, 1);
  assert.deepEqual(searchModules(mods, '   '), []);
});

test('a student\'s course is the one most of their modules come from', ()=>{
  assert.deepEqual(coursesOfStudent(['a','b','c','d'], mods), ['bcom','cs'], 'bcom has two codes, cs one');
  assert.deepEqual(coursesOfStudent(['a','b'], mods), ['cs'], 'two sessions of one code count once');
  assert.deepEqual(coursesOfStudent([], mods), []);
  assert.deepEqual(coursesOfStudent(['gone'], mods), [], 'sessions deleted since are ignored');
});
