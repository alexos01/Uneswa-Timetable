import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { passwordProblem } from '../../js/lib/password.js';

test('short, common and personal passwords are refused, ordinary ones are not', ()=>{
  assert.match(passwordProblem('maize12'), /at least 8/);
  assert.match(passwordProblem(''), /at least 8/);
  for(const p of ['password', 'Password123!', 'Uneswa2026', 'student1', '12345678', '87654321', 'aaaaaaaa', 'abc12345', 'qwerty2026']) assert.match(passwordProblem(p), /easy to guess/, p);
  assert.match(passwordProblem('my202100123', '202100123'), /student number/);
  for(const p of ['maize river goat', 'maizeriver1', 'secretgarden9x', '20260719x']) assert.equal(passwordProblem(p, '202100123'), '', p);
});

test('the database refuses the same common words', ()=>{
  const words = s=>s.match(/'[^']+'/g).sort().join();
  const js = readFileSync('js/lib/password.js', 'utf8').match(/COMMON = \[(.*?)\]/)[1];
  const sql = readFileSync('supabase/migrations/012_sign_in_security.sql', 'utf8').match(/array\[(.*?)\] as common/)[1];
  assert.equal(words(sql), words(js));
});
