import test from 'node:test';
import assert from 'node:assert/strict';
import { addBlock, clashesWith, plannedMinutes, removeBlock, sortPlan, validateBlock, MAX_BLOCKS } from '../../js/lib/studyplan.js';

const ok = { title:'Revise CHE301', day:'Tuesday', start:'14:00', end:'16:00', note:'' };

test('validateBlock accepts a good block and explains a bad one', ()=>{
  assert.equal(validateBlock(ok), '');
  assert.match(validateBlock({ ...ok, title:' ' }), /title/);
  assert.match(validateBlock({ ...ok, day:'Funday' }), /day/);
  assert.match(validateBlock({ ...ok, end:'13:00' }), /after/);
  assert.match(validateBlock({ ...ok, start:'' }), /start/);
});
test('addBlock keeps the plan in weekday and time order', ()=>{
  let p = addBlock([], { ...ok, day:'Wednesday' }, ()=>'a');
  p = addBlock(p, ok, ()=>'b');
  p = addBlock(p, { ...ok, start:'08:00', end:'09:00' }, ()=>'c');
  assert.deepEqual(p.map(b=>b.id), ['c', 'b', 'a']);
});
test('addBlock refuses a full plan and bad input', ()=>{
  assert.throws(()=>addBlock([], { ...ok, title:'' }), /title/);
  assert.throws(()=>addBlock(Array(MAX_BLOCKS).fill(ok), ok), /at most/);
});
test('removeBlock and plannedMinutes', ()=>{
  const p = [{ ...ok, id:'a' }, { ...ok, id:'b', start:'09:00', end:'10:30' }];
  assert.equal(plannedMinutes(p), 210);
  assert.deepEqual(removeBlock(p, 'a').map(b=>b.id), ['b']);
});
test('clashesWith finds classes that overlap but not ones that only touch', ()=>{
  const classes = [
    { code:'A', day:'Tuesday', start_time:'15:00', end_time:'15:50' },
    { code:'B', day:'Tuesday', start_time:'16:00', end_time:'16:50' },
    { code:'C', day:'Monday',  start_time:'15:00', end_time:'15:50' },
  ];
  assert.deepEqual(clashesWith(ok, classes).map(c=>c.code), ['A']);
});
test('sortPlan does not change its input', ()=>{
  const p = [{ ...ok, day:'Friday' }, ok];
  sortPlan(p);
  assert.equal(p[0].day, 'Friday');
});

import { updateBlock } from '../../js/lib/studyplan.js';
test('updateBlock changes one block, validates, and keeps order', ()=>{
  const plan = [{ ...ok, id:'a' }, { ...ok, id:'b', day:'Friday' }];
  const r = updateBlock(plan, 'b', { day:'Monday', start:'08:00', end:'09:00', note:' ch 3 ' });
  assert.deepEqual(r.map(b=>b.id), ['b', 'a']);
  assert.equal(r[0].note, 'ch 3');
  assert.throws(()=>updateBlock(plan, 'a', { end:'13:00' }), /after/);
  assert.throws(()=>updateBlock(plan, 'zzz', {}), /no longer/);
});
