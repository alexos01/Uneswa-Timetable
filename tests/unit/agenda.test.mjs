import test from 'node:test';
import assert from 'node:assert/strict';
import { agendaFrom, countdown, dayMarks, eventsOnDate, monthCells, nextExam, weekdayOf } from '../../js/lib/agenda.js';
import { colorsFor, PALETTE } from '../../js/lib/subjects.js';

const data = {
  classes:[{ id:'c1', code:'CSC111', day:'Monday', start_time:'08:00', end_time:'09:50', venue:'G.1' }, { id:'c2', code:'MAT111', day:'Tuesday', start_time:'10:00', end_time:'10:50', venue:'M' }],
  plan:[{ id:'s1', title:'Revise', day:'Monday', start:'16:00', end:'17:00', note:'' }],
  exams:[{ id:'e1', code:'CSC111', exam_date:'2027-01-11', start_time:'14:00', end_time:null, venue:'Tent 2' }],
  tasks:[{ id:'t1', title:'Lab', code:'CSC111', due:'2027-01-11', time:'', done:false, type:'assignment' }, { id:'t2', title:'Old', due:'2027-01-11', done:true }],
};
test('weekdayOf', ()=>{ assert.equal(weekdayOf('2027-01-11'), 'Monday'); assert.equal(weekdayOf('2027-01-17'), 'Sunday'); });
test('eventsOnDate lists tasks first, then by time, each kind on its own rule', ()=>{
  const ev = eventsOnDate({ ...data, iso:'2027-01-11' });
  assert.deepEqual(ev.map(e=>[e.kind, e.title]), [['task', 'Lab'], ['class', 'CSC111'], ['exam', 'CSC111'], ['study', 'Revise']]);
  assert.equal(ev.find(e=>e.kind === 'exam').end, 14*60 + 120, 'an exam with no end time lasts 2 hours');
  assert.equal(eventsOnDate({ ...data, iso:'2027-01-12' }).length, 1, 'Tuesday has only MAT111, no exam, no task');
  assert.deepEqual(eventsOnDate({ ...data, iso:'2027-01-11', layers:{ exams:false, tasks:false, study:false } }).map(e=>e.kind), ['class']);
});
test('agendaFrom skips empty days', ()=>{
  const a = agendaFrom(data, '2027-01-11', 7);
  assert.deepEqual(a.map(d=>d.iso), ['2027-01-11', '2027-01-12']);
});
test('monthCells pads to whole Monday-first weeks', ()=>{
  const c = monthCells(2027, 0); // January 2027 starts on a Friday
  assert.equal(c.length % 7, 0);
  assert.deepEqual([c[0].iso, c[0].inMonth, c[4].iso, c[4].inMonth], ['2026-12-28', false, '2027-01-01', true]);
});
test('dayMarks counts distinct classes, exams and open tasks', ()=>{
  assert.deepEqual(dayMarks({ ...data, iso:'2027-01-11' }), { classes:1, exams:1, tasks:1 });
});
test('countdown and nextExam', ()=>{
  assert.equal(countdown('2027-01-11', '2027-01-11'), 'Today');
  assert.equal(countdown('2027-01-12', '2027-01-11'), 'Tomorrow');
  assert.equal(countdown('2027-01-23', '2027-01-11'), 'In 12 days');
  assert.equal(countdown('2027-01-09', '2027-01-11'), '2 days ago');
  assert.equal(nextExam([{ exam_date:'2026-12-01' }, { exam_date:'2027-01-11' }], '2026-12-15').exam_date, '2027-01-11');
  assert.equal(nextExam([], '2026-12-15'), null);
});
test('colorsFor gives each code its own colour, the same every time', ()=>{
  const codes = ['CSC111', 'MAT111', 'CHE301', 'PHY101', 'ACF111'];
  const m = colorsFor(codes);
  assert.equal(new Set([...m.values()]).size, 5);
  assert.deepEqual([...colorsFor([...codes].reverse()).entries()], [...m.entries()]);
  assert.equal(colorsFor(Array.from({ length:12 }, (_, i)=>'X' + i)).size, 12, 'more codes than colours still works');
  assert.ok(PALETTE.length >= 8);
});
