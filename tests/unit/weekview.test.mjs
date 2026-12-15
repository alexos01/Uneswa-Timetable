import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEvents, clashingIds, dedupeExams, examsFor, layoutDay, mondayOf, moveBlock, resizeBlock, timeRange, weekDays, isoOf } from '../../js/lib/weekview.js';

const monday = new Date(2027, 0, 11); // Mon 11 Jan 2027
const exam = (id, code, date, start, venue='Tent 2', extra={})=>({ id, code, exam_date:date, start_time:start, end_time:null, venue, ...extra });

test('mondayOf and weekDays', ()=>{
  assert.equal(isoOf(mondayOf(new Date(2027, 0, 17))), '2027-01-11'); // a Sunday
  assert.equal(isoOf(mondayOf(new Date(2027, 0, 11))), '2027-01-11');
  const d = weekDays(monday);
  assert.deepEqual([d[0].name, d[0].iso, d[6].name, d[6].iso], ['Monday', '2027-01-11', 'Sunday', '2027-01-17']);
});
test('dedupeExams keeps one row per exam', ()=>{
  const rows = [exam('a','CSC321','2027-01-11','14:00'), exam('b','CSC321','2027-01-11','14:00'), exam('c','CSC321','2027-01-11','14:00', 'tent 2'), exam('d','MAT311','2027-01-21','09:00')];
  assert.deepEqual(dedupeExams(rows).map(e=>e.id), ['a', 'd']);
});
test('examsFor keeps only exams of the course the student takes, once each, by date', ()=>{
  const mods = [{ code:'CSC321', programme_id:'p1' }, { code:'MAT311', programme_id:'p1' }];
  const rows = [exam('1','MAT311','2027-01-21','09:00','T',{ programme_id:'p1' }), exam('2','CSC321','2027-01-11','14:00','T',{ programme_id:'p1' }),
    exam('3','CSC321','2027-01-11','14:00','T',{ programme_id:'p1' }), exam('4','CSC321','2027-01-12','09:00','T',{ programme_id:'p2' }), exam('5','XXX101','2027-01-12','09:00')];
  assert.deepEqual(examsFor(rows, mods).map(e=>e.id), ['2', '1']);
  assert.deepEqual(examsFor([exam('6','CSC321','2027-01-11','14:00')], mods).map(e=>e.id), ['6'], 'an exam with no course applies to the code');
});
test('buildEvents places exams in their own week only, and respects the layers', ()=>{
  const args = { classes:[{ id:'c', code:'CSC111', day:'Monday', start_time:'08:00', end_time:'09:50', venue:'G.1' }],
    plan:[{ id:'s', title:'Revise', day:'Tuesday', start:'16:00', end:'18:30', note:'ch 3' }], exams:[exam('e','CSC321','2027-01-11','14:00')], monday };
  const all = buildEvents(args);
  assert.deepEqual(all.map(e=>[e.kind, e.day, e.start, e.end]), [['class','Monday',480,590], ['study','Tuesday',960,1110], ['exam','Monday',840,960]]);
  assert.equal(buildEvents({ ...args, monday:new Date(2027, 0, 18) }).filter(e=>e.kind === 'exam').length, 0);
  assert.deepEqual(buildEvents({ ...args, layers:{ classes:false, study:false, exams:true } }).map(e=>e.kind), ['exam']);
});
test('layoutDay puts overlapping events side by side and leaves others full width', ()=>{
  const r = layoutDay([{ id:'a', start:480, end:600 }, { id:'b', start:540, end:660 }, { id:'c', start:700, end:760 }]);
  assert.deepEqual(r.map(e=>[e.id, e.lane, e.lanes]), [['a',0,2], ['b',1,2], ['c',0,1]]);
});
test('timeRange widens to fit events', ()=>{
  assert.deepEqual(timeRange([]), { from:420, to:1080 });
  assert.deepEqual(timeRange([{ start:360, end:1170 }]), { from:360, to:1200 });
});
test('moveBlock keeps the length and snaps; resizeBlock keeps a minimum', ()=>{
  const b = { id:'x', title:'t', day:'Monday', start:'10:00', end:'11:30' };
  assert.deepEqual(moveBlock(b, { day:'Friday', start:14*60+7 }), { ...b, day:'Friday', start:'14:00', end:'15:30' });
  assert.equal(moveBlock(b, { day:'Monday', start:23*60 }).end, '24:00', 'cannot run past midnight');
  assert.equal(resizeBlock(b, 10*60).end, '10:15');
  assert.equal(resizeBlock(b, 13*60+4).end, '13:00');
});
test('clashingIds flags study blocks that overlap a class or exam', ()=>{
  const ev = [{ kind:'class', id:'c', day:'Monday', start:480, end:600 }, { kind:'study', id:'s1', day:'Monday', start:540, end:660 }, { kind:'study', id:'s2', day:'Monday', start:600, end:660 }];
  assert.deepEqual([...clashingIds(ev)], ['s1']);
});
