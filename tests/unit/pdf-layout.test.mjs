import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDF_DESIGNS, byDay, colourFor, countdown, daysShown, designById, hourRange, lanes } from '../../js/lib/pdf-layout.js';

test('five designs, each complete, and an unknown id falls back to the first', ()=>{
  assert.deepEqual(PDF_DESIGNS.map(d=>d.id), ['colour', 'print', 'night', 'list', 'large']);
  for(const d of PDF_DESIGNS){
    for(const k of ['name', 'who', 'layout', 'page', 'ink', 'muted', 'line', 'accent']) assert.ok(d[k], `${d.id}.${k}`);
    assert.ok(d.blocks.length >= 1);
    for(const b of d.blocks) for(const c of b) assert.match(c, /^#[0-9A-F]{6}$/i);
  }
  assert.equal(designById('nope').id, 'colour');
  assert.ok(designById('large').scale > 1, 'large print is bigger');
});

test('weekends appear only when used; hours stretch to fit early and late classes', ()=>{
  assert.deepEqual(daysShown([{ day:'Monday' }]), ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']);
  assert.equal(daysShown([{ day:'Saturday' }]).at(-1), 'Saturday');
  assert.deepEqual(hourRange([]), { from:8, to:17 });
  assert.deepEqual(hourRange([{ start_time:'07:30', end_time:'09:00' }, { start_time:'18:00', end_time:'19:50' }]), { from:7, to:20 });
});

test('overlapping classes share the column side by side; separate ones use the full width', ()=>{
  const out = lanes([
    { code:'A', start_time:'08:00', end_time:'10:00' },
    { code:'B', start_time:'09:00', end_time:'10:00' },
    { code:'C', start_time:'11:00', end_time:'12:00' },
  ]);
  const by = Object.fromEntries(out.map(o=>[o.session.code, o]));
  assert.equal(by.A.lanes, 2); assert.equal(by.B.lanes, 2);
  assert.notEqual(by.A.lane, by.B.lane);
  assert.equal(by.C.lanes, 1); assert.equal(by.C.lane, 0);
});

test('colours are stable per code; countdown reads naturally; days list in time order', ()=>{
  const d = designById('colour');
  const c = colourFor(d, ['MAT101', 'CSC111']);
  assert.notDeepEqual(c('CSC111'), c('MAT101'));
  assert.deepEqual(colourFor(d, ['CSC111', 'MAT101'])('CSC111'), c('CSC111'));
  assert.equal(countdown('2026-12-25', '2026-12-25'), 'today');
  assert.equal(countdown('2026-12-26', '2026-12-25'), 'tomorrow');
  assert.equal(countdown('2027-01-06', '2026-12-25'), 'in 12 days');
  assert.equal(countdown('2026-12-01', '2026-12-25'), '');
  const days = byDay([{ day:'Tuesday', code:'B', start_time:'14:00' }, { day:'Tuesday', code:'A', start_time:'08:00' }, { day:'Monday', code:'C', start_time:'10:00' }]);
  assert.deepEqual(days.map(x=>x.day), ['Monday', 'Tuesday']);
  assert.deepEqual(days[1].items.map(x=>x.code), ['A', 'B']);
});
