import test from 'node:test';
import assert from 'node:assert/strict';
import { pendingProposals, proposalRow, validateGroupSession, validateProposal } from '../../js/lib/groups.js';

test('validateProposal', ()=>{
  assert.equal(validateProposal({ name:'Repeat group', kind:'group' }), '');
  assert.match(validateProposal({ name:' ', kind:'group' }), /name/);
  assert.match(validateProposal({ name:'x', kind:'course' }), /group or staff/);
});
test('every group session must name its lecturer', ()=>{
  const s = { code:'Tutorial', day:'Monday', start_time:'10:00', end_time:'11:00', lecturer:'Dr Dlamini' };
  assert.equal(validateGroupSession(s), '');
  assert.match(validateGroupSession({ ...s, lecturer:' ' }), /lecturer/);
  assert.match(validateGroupSession({ ...s, end_time:'09:00' }), /after/);
  assert.match(validateGroupSession({ ...s, day:'' }), /day/);
});
test('proposalRow is pending, has no faculty and records the author', ()=>{
  const r = proposalRow({ name:' Choir ', kind:'group', note:'' }, { campusId:'kwaluseni', userId:'u1' });
  assert.deepEqual(r, { name:'Choir', kind:'group', status:'pending', faculty_id:null, campus_id:'kwaluseni', created_by:'u1', note:null });
});
test('pendingProposals', ()=>{
  assert.equal(pendingProposals([{ status:'pending' }, { status:'approved' }, {}]).length, 1);
});
