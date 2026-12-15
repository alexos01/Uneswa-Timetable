// Terms and privacy acceptance. Pure helpers, unit tested.
// Bump TERMS_VERSION whenever terms.html or privacy.html change in a way people must agree to again.
export const TERMS_VERSION = '2026-12-15';
export const TERMS_URL = 'terms.html';
export const PRIVACY_URL = 'privacy.html';
const KEY = 'uneswa_terms';

/** Remember on this device that the current terms were accepted. */
export function recordAcceptance(storage = globalThis.localStorage, now = new Date()){
  try{ storage.setItem(KEY, JSON.stringify({ version: TERMS_VERSION, at: now.toISOString() })); }catch{}
}
/** True when the current version of the terms was accepted on this device. */
export function hasAccepted(storage = globalThis.localStorage){
  try{ return JSON.parse(storage.getItem(KEY) || 'null')?.version === TERMS_VERSION; }catch{ return false; }
}
/** The checkbox line shown when someone creates an account. */
export const termsLabel = id=>`<label class="termsrow" for="${id}"><input type="checkbox" id="${id}"> <span>I agree to the <a href="${TERMS_URL}" target="_blank" rel="noopener">Terms</a> and the <a href="${PRIVACY_URL}" target="_blank" rel="noopener">Privacy Policy</a>.</span></label>`;
