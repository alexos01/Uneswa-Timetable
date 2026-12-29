import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isBusy, patientFetch } from '../../js/lib/patient-fetch.js';
import { isNetworkError } from '../../js/sync.js';

const API = 'https://x.supabase.co/rest/v1/';
function server(...statuses){
  const waits = []; let calls = 0;
  const go = patientFetch(async ()=>({ status:statuses[Math.min(calls++, statuses.length - 1)] }), async ms=>{ waits.push(ms); });
  return { go, waits, calls:()=>calls };
}

test('a busy answer is asked again after a random wait', async ()=>{
  const s = server(504, 503, 200);
  assert.equal((await s.go(API + 'rpc/student_sign_in', { method:'POST' })).status, 200);
  assert.equal(s.calls(), 3);
  assert.ok(s.waits[0] >= 500 && s.waits[0] <= 1500);
});

test('a server that stays busy counts as unreachable, so a save waits on the device', async ()=>{
  const s = server(504);
  const err = await s.go(API + 'rpc/student_save', { method:'POST' }).catch(e=>e);
  assert.equal(s.calls(), 4);
  assert.ok(isBusy(err) && isNetworkError(err));
});

test('a staff change is never sent twice, and other errors are passed on', async ()=>{
  const add = server(504), wrong = server(400);
  assert.equal((await add.go(API + 'modules', { method:'POST' })).status, 504);
  assert.equal((await wrong.go(API + 'modules?select=*')).status, 400);
  assert.equal(add.calls() + wrong.calls(), 2);
});
