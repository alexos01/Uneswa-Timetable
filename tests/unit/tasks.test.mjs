import test from 'node:test';
import assert from 'node:assert/strict';
import { addTask, daysBetween, dueLabel, groupTasks, removeTask, sortTasks, updateTask, validateTask, MAX_TASKS } from '../../js/lib/tasks.js';

const ok = { title:'Lab report', code:'CSC111', type:'assignment', due:'2026-12-20', time:'', progress:0, done:false, note:'' };
test('validateTask', ()=>{
  assert.equal(validateTask(ok), '');
  assert.match(validateTask({ ...ok, title:' ' }), /title/);
  assert.match(validateTask({ ...ok, due:'soon' }), /due date/);
  assert.match(validateTask({ ...ok, due:'2026-13-45' }), /due date/);
  assert.match(validateTask({ ...ok, type:'nap' }), /type/);
});
test('daysBetween and dueLabel', ()=>{
  assert.equal(daysBetween('2026-12-15', '2026-12-20'), 5);
  assert.equal(daysBetween('2026-12-28', '2027-01-02'), 5);
  assert.equal(dueLabel('2026-12-15', '2026-12-15'), 'Due today');
  assert.equal(dueLabel('2026-12-16', '2026-12-15'), 'Due tomorrow');
  assert.equal(dueLabel('2026-12-20', '2026-12-15'), 'Due in 5 days');
  assert.equal(dueLabel('2026-12-14', '2026-12-15'), 'Overdue by 1 day');
  assert.equal(dueLabel('2026-12-10', '2026-12-15'), 'Overdue by 5 days');
});
test('addTask cleans, sorts and limits', ()=>{
  let t = addTask([], { ...ok, title:' B ', due:'2026-12-22' }, ()=>'b');
  t = addTask(t, ok, ()=>'a');
  assert.deepEqual(t.map(x=>x.id), ['a', 'b']);
  assert.equal(t[1].title, 'B');
  assert.throws(()=>addTask([], { ...ok, title:'' }), /title/);
  assert.throws(()=>addTask(Array(MAX_TASKS).fill(ok), ok), /at most/);
});
test('updateTask: marking done sets progress to 100 and sends it to the end', ()=>{
  const t = [{ ...ok, id:'a' }, { ...ok, id:'b', due:'2026-12-25' }];
  const r = updateTask(t, 'a', { done:true });
  assert.deepEqual(r.map(x=>[x.id, x.done, x.progress]), [['b', false, 0], ['a', true, 100]]);
  assert.equal(updateTask(t, 'a', { progress:150 })[0].progress, 100);
  assert.throws(()=>updateTask(t, 'zzz', {}), /no longer/);
  assert.deepEqual(removeTask(t, 'a').map(x=>x.id), ['b']);
});
test('groupTasks', ()=>{
  const t = [['o','2026-12-10'], ['t','2026-12-15'], ['w','2026-12-22'], ['l','2027-01-30']].map(([id, due])=>({ ...ok, id, due }))
    .concat([{ ...ok, id:'d', due:'2026-12-01', done:true }]);
  const g = groupTasks(t, '2026-12-15');
  assert.deepEqual(Object.fromEntries(Object.entries(g).map(([k, v])=>[k, v.map(x=>x.id)])), { overdue:['o'], today:['t'], week:['w'], later:['l'], done:['d'] });
  assert.equal(sortTasks(null).length, 0);
});
