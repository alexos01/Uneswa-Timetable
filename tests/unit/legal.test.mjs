import test from 'node:test';
import assert from 'node:assert/strict';
import { TERMS_VERSION, hasAccepted, recordAcceptance, termsLabel } from '../../js/lib/legal.js';
import { parseLaunch } from '../../js/lib/launch.js';

const store = ()=>{ const m = new Map(); return { getItem:k=>m.has(k) ? m.get(k) : null, setItem:(k, v)=>m.set(k, v) }; };

test('acceptance is remembered for this version of the terms only', ()=>{
  const s = store();
  assert.equal(hasAccepted(s), false);
  recordAcceptance(s, new Date('2026-12-15T10:00:00Z'));
  assert.equal(hasAccepted(s), true);
  assert.equal(JSON.parse(s.getItem('uneswa_terms')).version, TERMS_VERSION);
  s.setItem('uneswa_terms', JSON.stringify({ version:'1999-01-01' }));
  assert.equal(hasAccepted(s), false, 'an older version must be accepted again');
  s.setItem('uneswa_terms', '{not json');
  assert.equal(hasAccepted(s), false);
  assert.equal(hasAccepted({ getItem(){ throw new Error('blocked'); } }), false);
});
test('the checkbox links to both pages', ()=>{
  const h = termsLabel('x');
  assert.match(h, /id="x"/); assert.match(h, /terms\.html/); assert.match(h, /privacy\.html/);
});
test('parseLaunch accepts known values only', ()=>{
  assert.deepEqual(parseLaunch('?tab=announcements&view=agenda&source=pwa'), { tab:'announcements', view:'agenda', page:'', source:'pwa', draft:'' });
  assert.deepEqual(parseLaunch('?tab=staff&view=hack'), { tab:'', view:'', page:'', source:'', draft:'' });
  assert.equal(parseLaunch('?page=tasks').page, 'tasks'); assert.equal(parseLaunch('?page=admin').page, '');
  assert.deepEqual(parseLaunch(''), { tab:'', view:'', page:'', source:'', draft:'' });
});
