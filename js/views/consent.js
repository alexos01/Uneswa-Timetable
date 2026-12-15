import { CONSENT_KEY, allowsExternal, consentValue, parseConsent } from '../lib/consent.js';
import { esc } from '../util.js';

/* The cookie and storage notice: shown once, and again from "Cookie settings". */
export const readChoice = ()=>{ try{ return parseConsent(localStorage.getItem(CONSENT_KEY)); }catch{ return null; } };
export const externalAllowed = ()=>allowsExternal(readChoice());

function save(choice){
  try{ localStorage.setItem(CONSENT_KEY, consentValue(choice)); }catch{}
  if(choice === 'all'){
    const s = document.createElement('script'); s.src = 'consent-fonts.js'; document.head.appendChild(s); // loads the fonts now
  }
  document.dispatchEvent(new CustomEvent('consent:changed'));
}

export function showConsent({ force = false } = {}){
  if(document.getElementById('consentBar')) return;
  if(!force && readChoice()) return;
  const bar = document.createElement('section');
  bar.id = 'consentBar'; bar.className = 'consent'; bar.setAttribute('role', 'dialog'); bar.setAttribute('aria-label', 'Cookies and storage');
  const now = readChoice()?.choice;
  bar.innerHTML = `<div class="consentbody">
      <b>Cookies and storage</b>
      <p>We keep what the app needs on your device: your sign-in, your timetable and your settings. That is always on. If you allow optional content, we also load fonts from Google and photos from uneswa.ac.sz, which tells those sites that you visited.
        <a href="cookies.html" target="_blank" rel="noopener">Read the cookie policy</a></p>
    </div>
    <div class="consentbtns">
      <button class="btn secondary" id="consentEssential">Essential only${now === 'essential' ? ' (current)' : ''}</button>
      <button class="btn" id="consentAll">Allow optional content${now === 'all' ? ' (current)' : ''}</button>
    </div>`;
  const done = choice=>{ save(choice); bar.remove(); };
  bar.querySelector('#consentEssential').onclick = ()=>done('essential');
  bar.querySelector('#consentAll').onclick = ()=>done('all');
  document.body.appendChild(bar);
}
export const cookieLinkHtml = ()=>`<button class="linkbtn" type="button" id="cookieSettings">${esc('Cookie settings')}</button>`;
