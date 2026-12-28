/* Changes made with no connection wait in an outbox on the device and are sent to
   Supabase when the connection is back. Only student records go through here:
   staff edits need a connection. The latest copy of each record wins. */
import { state } from './state.js';
import * as store from './store.js';
import { getToken } from './student-token.js';

const OUTBOX = 'outbox:students';

/** True when a Supabase error means "could not reach the server" rather than "refused". */
export function isNetworkError(err){
  return !!err && /failed to fetch|networkerror|load failed|network request failed|fetch failed/i.test(err.message || String(err));
}

/* Every change to the outbox reads it afresh and runs after the one before, so a change
   queued while another is being sent is never overwritten. */
let boxChain = Promise.resolve();
function changeBox(fn){
  const run = boxChain.then(async ()=>{
    const box = (await store.get(OUTBOX)) || {};
    fn(box);
    await store.set(OUTBOX, box);
    state.pendingSync = Object.keys(box).length;
  });
  boxChain = run.catch(()=>{});
  return run;
}

export const queueStudent = row=>changeBox(box=>{ box[row.id] = row; });
/** Forgets a queued record that is no newer than `row`, which the server now has. */
export const dropQueued = row=>changeBox(box=>{ if(box[row.id] && (box[row.id].updated_at || '') <= (row.updated_at || '')) delete box[row.id]; });

export async function pendingStudents(){
  return Object.values((await store.get(OUTBOX)) || {});
}

/** Saves a student's own record: through student_save() with the device token since
    migration 004, straight into the table before it. Resolves to { data, error } or
    { signedOut: true } when the token is missing or no longer valid. */
export async function saveOwnRecord(sb, row){
  if(!state.caps.v4) return sb.from('students').upsert(row).select().single();
  const token = getToken(row.id);
  if(!token) return { signedOut: true };
  const { data, error } = await sb.rpc('student_save', { p_token: token, p_student: row });
  if(error) return { data: null, error };
  if(data?.error) return { signedOut: true };
  return { data: data.student, error: null };
}

/** The database refused the data itself, so sending it again would fail the same way.
    (PGRST0xx is the API failing to reach the database, which passes.) */
const isRefused = err=>/^(22|23|42|P0|PGRST[1-9])/.test(err?.code || '');

/** Sends every queued record. Returns how many were sent; stops at the first error that may pass
    (no connection, server busy) and keeps the rest. Calls made while one is running share it. */
let flushing = null;
export function flushOutbox(sb){
  return flushing ||= flushNow(sb).finally(()=>{ flushing = null; });
}
async function flushNow(sb){
  let sent = 0;
  for(let pass = 0; pass < 5; pass++){ // again if something was queued meanwhile
    const rows = await pendingStudents();
    if(!rows.length) break;
    for(const row of rows){
      const { error, signedOut } = await saveOwnRecord(sb, row);
      if(error && !isRefused(error)) return sent;
      if(error || signedOut) console.error('Queued change rejected', row.id, error || 'signed out');
      else sent++;
      const was = JSON.stringify(row);
      await changeBox(box=>{ if(JSON.stringify(box[row.id]) === was) delete box[row.id]; }); // changed again meanwhile: stays queued
    }
  }
  return sent;
}
