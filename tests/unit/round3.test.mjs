import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromApi } from '../../js/lib/moodle.js';
import { mergeGrades } from '../../js/lib/grades.js';
import { studyNudges, daysUntil } from '../../js/lib/nudges.js';

const unix = (iso, h = 12)=>Math.floor(new Date(`${iso}T${String(h).padStart(2, '0')}:00:00`).getTime() / 1000);

test('assignments and quizzes become tasks with stable ids, marks become grade entries', ()=>{
  const data = {
    assignments:[{ id:10, code:'CSC111', title:'Lab 1', due:unix('2026-12-20', 16) }],
    quizzes:[{ id:20, code:'CSC111', title:'Quiz 1', open:unix('2026-12-18'), close:unix('2026-12-18', 13) }],
    grades:[{ id:30, code:'CSC111', title:'Lab 1', score:42, outOf:50, at:unix('2026-12-10') }, { id:31, code:'', title:'Orphan', score:1, outOf:2, at:0 }],
  };
  const r = fromApi(data, { from:'2026-12-01' });
  assert.deepEqual(r.tasks.map(t=>[t.uid, t.type, t.due, t.time]), [['mdl:a10', 'assignment', '2026-12-20', '16:00'], ['mdl:q20', 'revision', '2026-12-18', '13:00']]);
  assert.deepEqual(r.tests.map(t=>[t.id, t.date]), [['mdl:q20', '2026-12-18']]);
  assert.deepEqual(r.grades.map(g=>[g.uid, g.kind, g.score, g.outOf, g.date, g.source]), [['mdl:g30', 'practical', 42, 50, '2026-12-10', 'moodle']], 'a mark with no subject is left out');
  assert.equal(fromApi({ assignments:[{ id:1, title:'Old', due:unix('2026-01-01') }] }, { from:'2026-12-01' }).tasks.length, 0, 'old work is skipped');
  assert.deepEqual(fromApi({}).grades, [], 'no consent, no marks');
});

test('merging marks adds new ones, updates a re-marked one, keeps typed ones and never deletes', ()=>{
  const typed = { id:'mine', code:'CSC111', title:'Test 1', kind:'test', score:30, outOf:50, weight:1, date:'' };
  const inc = [{ uid:'mdl:g1', code:'CSC111', title:'Lab 1', kind:'assignment', score:20, outOf:50, weight:1, date:'2026-12-01', source:'moodle' }];
  let r = mergeGrades([typed], inc, ()=>'n1');
  assert.deepEqual([r.added, r.updated, r.grades.length], [1, 0, 2]);
  r = mergeGrades(r.grades, [{ ...inc[0], score:25 }], ()=>'n2');
  assert.deepEqual([r.added, r.updated, r.grades.find(g=>g.uid).score], [0, 1, 25]);
  r = mergeGrades(r.grades, [], ()=>'n3');
  assert.equal(r.grades.length, 2);
  assert.equal(r.grades[0], typed);
});

test('study reminders: what is close, in order, once per day, and a nudge when nothing was studied', ()=>{
  assert.equal(daysUntil('2026-12-20', '2026-12-16'), 4);
  const n = studyNudges({ today:'2026-12-16',
    exams:[{ id:'e1', code:'CSC211', exam_date:'2026-12-22' }],
    tests:[{ id:'mdl:q20', code:'CSC111', title:'Quiz 1', date:'2026-12-17' }, { id:'far', code:'X', title:'Later', date:'2027-02-01' }],
    tasks:[{ id:'t1', title:'Lab 1', code:'CSC111', due:'2026-12-16', done:false, progress:40 }, { id:'t2', title:'Done one', due:'2026-12-16', done:true }, { id:'t3', title:'Quiz task', type:'revision', due:'2026-12-17' }],
    studiedToday:false });
  assert.deepEqual(n.map(x=>x.title), ['Lab 1 today · CSC111', 'Quiz 1 tomorrow · CSC111', 'Exam in 6 days · CSC211', 'No study time logged today']);
  assert.deepEqual(n.map(x=>x.level), ['now', 'now', 'soon', 'info']);
  assert.ok(n.every(x=>x.id.includes('2026-12-16')));
  assert.equal(n[0].body, '40% done so far.');
  assert.ok(!studyNudges({ today:'2026-12-16', exams:[{ id:'e', code:'A', exam_date:'2026-12-18' }], studiedToday:true }).some(x=>x.level === 'info'));
  assert.deepEqual(studyNudges({ today:'2026-12-16' }), [], 'nothing coming means no nagging');
});

import { readFileSync } from 'node:fs';
test('the install manifest carries the optional PWA fields we support', ()=>{
  const m = JSON.parse(readFileSync('manifest.webmanifest', 'utf8'));
  assert.deepEqual(m.launch_handler.client_mode, ['navigate-existing', 'auto']);
  assert.ok(m.edge_side_panel.preferred_width > 0);
  assert.deepEqual(m.file_handlers[0].accept['text/calendar'], ['.ics']);
  assert.equal(m.prefer_related_applications, false);
});

import { parseLaunch, protocolPage } from '../../js/lib/launch.js';
test('protocol links, shared text and "new note" open the right page', ()=>{
  assert.equal(protocolPage('web+uneswa:tasks'), 'tasks');
  assert.equal(protocolPage('web+uneswa://exams'), 'exams');
  assert.equal(protocolPage('web+uneswa:/Progress/'), 'progress');
  assert.equal(protocolPage('web+uneswa:admin'), '');
  assert.equal(protocolPage('https://evil.example/tasks'), '');
  assert.equal(parseLaunch('?protocol=web%2Buneswa%3Asettings').page, 'settings');
  const s = parseLaunch('?source=share&title=Read%20ch.%203&text=Read%20ch.%203%20for%20Monday&url=https%3A%2F%2Fx.example%2Fa');
  assert.deepEqual([s.page, s.draft], ['tasks', 'Read ch. 3 for Monday https://x.example/a']);
  assert.equal(parseLaunch('?source=share&text=' + 'x'.repeat(300)).draft.length, 100);
  assert.equal(parseLaunch('?title=Hello').draft, '', 'only a real share fills the box');
  assert.equal(parseLaunch('?page=tasks&new=1&source=note').page, 'tasks');
  const m = JSON.parse(readFileSync('manifest.webmanifest', 'utf8'));
  assert.equal(m.protocol_handlers[0].protocol, 'web+uneswa');
  assert.equal(m.share_target.method, 'GET');
  assert.ok(m.note_taking.new_note_url.includes('new=1'));
});
