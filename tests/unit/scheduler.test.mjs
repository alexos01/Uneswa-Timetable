import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classesFrom, fillLecturers, findClashes, fixClashes, lecturerRows, lecturerWeek, nextSemester, parseAway, awayText, publishDiff, rowsFrom, suggestSlots, toggleAway } from '../../js/lib/scheduler.js';

const row = (code, day, h, venue, programme_id = 'p1', extra = {})=>({ id:`${code}-${day}-${h}-${programme_id}`, code, day, start_time:`${String(h).padStart(2, '0')}:00`, end_time:`${String(h).padStart(2, '0')}:50`, venue, programme_id, ...extra });
const cls = (id, code, day, start, end, venue, lecturer = '', progs = ['p1'])=>({ id, code, day, start, end, venue, lecturer, auto:true, progs });
const L = (name, codes, busy = [])=>({ id:name, name, codes, busy });
const strip = rows=>rows.map(({ id, lecturer, ...r })=>r).sort((a, b)=>JSON.stringify(a) < JSON.stringify(b) ? -1 : 1);

test('hourly rows of several courses become one class, and back again without loss', ()=>{
  const rows = [row('CHE111', 'Monday', 14, 'CH2.1'), row('CHE111', 'Monday', 15, 'CH2.1'), row('CHE111', 'Monday', 14, 'CH2.1', 'p2'), row('CHE111', 'Monday', 15, 'CH2.1', 'p2'),
    row('CHE111', 'Monday', 16, 'Other room'), { ...row('LAW101', 'Friday', 11, 'A1'), end_time:'06:50' }];
  const c = classesFrom(rows);
  assert.deepEqual(c.map(x=>[x.code, x.start, x.end, x.progs]), [['LAW101', '11:00', '06:50', ['p1']], ['CHE111', '14:00', '15:50', ['p1', 'p2']], ['CHE111', '16:00', '16:50', ['p1']]]);
  assert.deepEqual(strip(rowsFrom(c)), strip(rows));
});

test('the other semester swaps modules for their partners and sets the rest aside', ()=>{
  const c = [cls('1', 'LAW303', 'Monday', '08:00', '08:50', 'A'), cls('2', 'PHY101(B)', 'Monday', '09:00', '09:50', 'A'), cls('3', 'CSC499', 'Monday', '10:00', '10:50', 'A'), cls('4', 'CSC211', 'Monday', '11:00', '11:50', 'A')];
  const known = x=>['LAW304', 'PHY102', 'LAW303'].includes(x);
  assert.deepEqual(nextSemester(c, known).map(x=>[x.code, !!x.skip]), [['LAW304', false], ['PHY102(B)', false], ['CSC499', false], ['CSC211', true]]);
  assert.equal(nextSemester([cls('1', 'LAW304', 'Monday', '08:00', '08:50', 'A')], known)[0].code, 'LAW303', 'and back, from second to first');
  assert.equal(rowsFrom(nextSemester(c, known)).length, 3, 'a class set aside is not published');
});

test('clashes: a lecturer in two places, a room used twice, a lecturer away', ()=>{
  const list = [cls('1', 'CSC111', 'Monday', '08:00', '09:50', 'A', 'Dr X'), cls('2', 'CSC211', 'Monday', '09:00', '09:50', 'B', 'dr x '), cls('3', 'MAT111', 'Monday', '08:00', '08:50', 'a', 'Dr Y'),
    cls('4', 'BIO111', 'Friday', '08:00', '08:50', 'TBC', 'Dr Z'), cls('5', 'BIO113', 'Friday', '08:00', '08:50', 'TBC')];
  const staff = [L('Dr Z', ['BIO111'], [{ day:'Friday', start:'07:00', end:'12:00' }])];
  assert.deepEqual(findClashes(list, staff).map(c=>[c.type, c.a.code, c.b?.code]).sort(), [['away', 'BIO111', undefined], ['lecturer', 'CSC211', 'CSC111'], ['room', 'MAT111', 'CSC111']]);
  const keys = findClashes(list, staff).map(c=>c.key);
  assert.equal(findClashes(list, staff, keys).length, 0, 'accepted ones are not shown again');
  assert.equal(findClashes([cls('1', 'PHY101(A)', 'Monday', '08:00', '08:50', 'A', 'Dr X'), cls('2', 'PHY101(B)', 'Monday', '08:00', '08:50', 'A', 'Dr X')], []).length, 0, 'streams taught together');
  assert.equal(findClashes([cls('1', 'A111', 'Monday', '08:00', '08:50', 'A'), cls('2', 'B111', 'Monday', '09:00', '09:50', 'A')], []).length, 0, 'back to back');
});

test('lecturers are filled in: those who teach it, the free one first, hand-picked ones kept', ()=>{
  const list = [cls('1', 'CSC111', 'Monday', '08:00', '08:50', 'A'), cls('2', 'CSC111(B)', 'Monday', '08:00', '08:50', 'B'), { ...cls('3', 'CSC111', 'Tuesday', '08:00', '08:50', 'A', 'Dr Chosen'), auto:false }, cls('4', 'XYZ111', 'Monday', '08:00', '08:50', 'C')];
  const out = fillLecturers(list, [L('Dr A', ['CSC111']), L('Dr B', ['CSC111'])]);
  assert.deepEqual(new Set(out.slice(0, 2).map(c=>c.lecturer)), new Set(['Dr A', 'Dr B']), 'two at once need two people');
  assert.deepEqual(out.slice(2).map(c=>c.lecturer), ['Dr Chosen', '']);
});

test('suggestions keep the lecturer and the room free and avoid the students’ other modules', ()=>{
  const list = [cls('1', 'CSC111', 'Monday', '08:00', '09:50', 'A', 'Dr X'), cls('2', 'CSC113', 'Monday', '10:00', '10:50', 'A', 'Dr Y'), cls('3', 'MAT111', 'Monday', '12:00', '12:50', 'B', 'Dr M')];
  const staff = [L('Dr X', ['CSC111'], [{ day:'Tuesday', start:'07:00', end:'18:00' }])];
  const s = suggestSlots(list, staff, list[0], 60);
  assert.ok(s.length > 5 && s.every(x=>x.day !== 'Tuesday'));
  assert.ok(!s.some(x=>x.day === 'Monday' && ['09:00', '10:00'].includes(x.start)), 'room A is taken at 10');
  assert.ok(s.every(x=>x.end <= '17:50' && x.venue === 'A'));
  assert.equal(s.find(x=>x.day === 'Monday' && x.start === '12:00').overlap, 1);
  assert.equal(s[0].overlap, 0);
});

test('fixing clashes never makes a new one or a new overlap for students', ()=>{
  const list = [cls('1', 'CSC111', 'Monday', '08:00', '08:50', 'A', 'Dr X'), cls('2', 'CSC211', 'Monday', '08:00', '08:50', 'B', 'Dr X'), cls('3', 'CSC311', 'Monday', '08:00', '08:50', 'A', 'Dr Z'), cls('4', 'CSC411', 'Friday', '08:00', '08:50', 'A', 'Dr W')];
  const staff = [L('Dr W', ['CSC411'], [{ day:'Friday', start:'07:00', end:'18:00' }]), L('Dr V', ['CSC411'])];
  const r = fixClashes(list, staff);
  assert.equal(findClashes(r.classes, staff).length, 0);
  assert.equal(r.classes[3].lecturer, 'Dr V', 'another free lecturer is better than moving the class');
  assert.equal(list[0].day + list[3].lecturer, 'MondayDr W', 'the draft it was given is untouched');
  const stuck = [cls('1', 'CSC111', 'Monday', '08:00', '08:50', 'A', 'Dr X')], never = [L('Dr X', ['CSC111'], ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map(day=>({ day, start:'07:00', end:'18:00' })))];
  assert.equal(fixClashes(stuck, never).changes.length, 0);
});

test('times away: typed, shown and toggled by the hour', ()=>{
  const { busy, bad } = parseAway('Mon 08:00-12:00; thurs 14h00 to 16h00; Fri; Someday');
  assert.deepEqual(busy, [{ day:'Monday', start:'08:00', end:'12:00' }, { day:'Thursday', start:'14:00', end:'16:00' }, { day:'Friday', start:'07:00', end:'18:00' }]);
  assert.deepEqual(bad, ['Someday']);
  assert.equal(awayText(busy), 'Mon 08:00-12:00; Thu 14:00-16:00; Fri');
  const less = toggleAway(busy, 'Monday', '09:00');
  assert.deepEqual(less.slice(0, 2), [{ day:'Monday', start:'08:00', end:'09:00' }, { day:'Monday', start:'10:00', end:'12:00' }]);
  assert.deepEqual(toggleAway(less, 'Monday', '09:00'), busy);
  const week = lecturerWeek(L('Dr X', [], busy), [cls('1', 'CSC111', 'Tuesday', '08:00', '09:50', 'A', 'Dr X')]);
  assert.deepEqual([week['Monday|08:00'].away, week['Monday|12:00'].away, week['Tuesday|09:00'].classes[0].code, week['Tuesday|10:00'].classes.length], [true, false, 'CSC111', 0]);
});

test('the filled-in module list becomes one entry per lecturer', ()=>{
  const { lecturers, errors } = lecturerRows([['Module', 'Title', 'Lecturer', 'Not available'], ['csc 111', '', 'Dr X; Dr Y', 'Fri'], ['CSC211', '', 'dr x', ''], ['MAT111', '', '', ''], ['BIO111', '', 'Dr Z', 'whenever']]);
  assert.deepEqual(lecturers.map(l=>[l.name, l.codes, l.busy.length]), [['Dr X', ['CSC111', 'CSC211'], 1], ['Dr Y', ['CSC111'], 1], ['Dr Z', ['BIO111'], 0]]);
  assert.match(errors[0], /Line 5.*whenever/);
  assert.match(lecturerRows([['a', 'b']]).errors[0], /Module and Lecturer/);
});

test('publishing keeps the ids of classes that stay or move', ()=>{
  const live = [row('CSC111', 'Monday', 8, 'A'), row('CSC111', 'Wednesday', 8, 'A'), row('MAT111', 'Friday', 8, 'B'), row('OLD111', 'Friday', 9, 'B')];
  const want = [row('CSC111', 'Monday', 8, 'A'), row('CSC111', 'Thursday', 10, 'A'), row('MAT111', 'Friday', 8, 'C'), row('NEW111', 'Friday', 9, 'B')].map(({ id, ...r })=>r);
  const d = publishDiff(live, want);
  assert.equal(d.same, 1);
  assert.deepEqual(d.update.map(u=>[u.id, u.day, u.venue]), [['MAT111-Friday-8-p1', 'Friday', 'C'], ['CSC111-Wednesday-8-p1', 'Thursday', 'A']].sort((a, b)=>d.update.findIndex(u=>u.id === a[0]) - d.update.findIndex(u=>u.id === b[0])));
  assert.deepEqual([d.insert.map(x=>x.code), d.remove], [['NEW111'], ['OLD111-Friday-9-p1']]);
});
