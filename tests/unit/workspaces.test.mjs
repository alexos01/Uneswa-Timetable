import test from 'node:test';
import assert from 'node:assert/strict';
import { homeTabFor, roleLabel, workspacesFor } from '../../js/lib/workspaces.js';

test('a student has one workspace; a class rep who is also a student has two', ()=>{
  assert.deepEqual(workspacesFor({ student:{ id:'1' } }), [{ tab:'student', label:'Student' }]);
  assert.deepEqual(workspacesFor({ student:{ id:'1' }, staffRole:'class_rep' }).map(w=>w.tab), ['student', 'rep']);
  assert.deepEqual(workspacesFor({ staffRole:'lecturer' }).map(w=>w.label), ['Student', 'Lecturer']);
  assert.deepEqual(workspacesFor({ staffRole:'campus_admin' }).map(w=>w.tab), ['student', 'staff']);
  assert.deepEqual(workspacesFor({ staffRole:'super_admin' }).map(w=>w.label), ['Student', 'Admin']);
});
test('a signed-in email account with no role gets a way to ask for one', ()=>{
  assert.deepEqual(workspacesFor({ needsRole:true }).map(w=>w.label), ['Student', 'Get a role']);
  assert.deepEqual(workspacesFor({ needsRole:true, pending:true }).map(w=>w.label), ['Student', 'Role request']);
  assert.deepEqual(workspacesFor({ staffRole:'lecturer', needsRole:true }).map(w=>w.tab), ['student', 'lecturer'], 'a role replaces it');
});
test('nobody signed in, or an older database, has no workspaces', ()=>{
  assert.deepEqual(workspacesFor({}), []);
  assert.deepEqual(workspacesFor({ student:{ id:'1' }, unified:false }), []);
});
test('landing tab and role words', ()=>{
  assert.equal(homeTabFor('class_rep'), 'rep'); assert.equal(homeTabFor('super_admin'), 'staff'); assert.equal(homeTabFor(''), 'student');
  assert.equal(roleLabel('campus_admin'), 'Admin'); assert.equal(roleLabel('x'), 'x');
});
