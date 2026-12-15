import test from 'node:test';
import assert from 'node:assert/strict';
import { allowsExternal, consentValue, parseConsent } from '../../js/lib/consent.js';

test('a saved choice reads back, and only a current valid one counts', ()=>{
  const now = new Date('2026-12-15T10:00:00Z');
  assert.deepEqual(parseConsent(consentValue('all', now)), { v:1, choice:'all', at:'2026-12-15T10:00:00.000Z' });
  assert.equal(parseConsent(consentValue('essential', now)).choice, 'essential');
  assert.equal(parseConsent(null), null);
  assert.equal(parseConsent('nope'), null);
  assert.equal(parseConsent('{"v":0,"choice":"all"}'), null, 'an older notice asks again');
  assert.equal(parseConsent('{"v":1,"choice":"maybe"}'), null);
});
test('only "all" allows fonts and photos from other sites', ()=>{
  assert.equal(allowsExternal({ choice:'all' }), true);
  assert.equal(allowsExternal({ choice:'essential' }), false);
  assert.equal(allowsExternal(null), false, 'no answer yet means no');
});
