import test from 'node:test';
import assert from 'node:assert/strict';
import { pageFromHash, pagesFor, resolvePage } from '../../js/lib/pages.js';

test('Tasks only exists once the database has it', ()=>{
  assert.deepEqual(pagesFor({}).map(p=>p.id), ['home', 'modules', 'exams', 'settings']);
  assert.deepEqual(pagesFor({ v5:true }).map(p=>p.id), ['home', 'modules', 'tasks', 'exams', 'settings']);
  assert.deepEqual(pagesFor({ v5:true, v7:true }).map(p=>p.id), ['home', 'modules', 'tasks', 'progress', 'exams', 'settings']);
});
test('pageFromHash reads known pages only', ()=>{
  assert.equal(pageFromHash('#/exams', {}), 'exams');
  assert.equal(pageFromHash('#settings', {}), 'settings');
  assert.equal(pageFromHash('#/tasks', {}), '', 'tasks not available yet');
  assert.equal(pageFromHash('#/tasks', { v5:true }), 'tasks');
  assert.equal(pageFromHash('#/nope', {}), '');
  assert.equal(pageFromHash('', {}), '');
});
test('resolvePage: chosen page, else home, else Modules for a student with none', ()=>{
  assert.equal(resolvePage('exams', {}, true), 'exams');
  assert.equal(resolvePage('', {}, true), 'home');
  assert.equal(resolvePage('', {}, false), 'modules');
  assert.equal(resolvePage('tasks', {}, true), 'home', 'a page that does not exist falls back');
});
