// Cookie and storage choice. Essential storage (your sign-in, your timetable, your settings) is always on.
// Optional: fonts from Google and photos from uneswa.ac.sz, which make a request to those sites.
// Pure, unit tested.
export const CONSENT_KEY = 'uneswa_consent';
export const CONSENT_VERSION = 1;

export const FONTS_URL = 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:wght@400;600;700&family=Bricolage+Grotesque:opsz,wght@12..96,600..800&display=swap';

/** The saved choice, or null if none was made (or it was made for an older notice). */
export function parseConsent(raw){
  try{
    const c = JSON.parse(raw || 'null');
    if(c && c.v === CONSENT_VERSION && (c.choice === 'all' || c.choice === 'essential')) return c;
  }catch{}
  return null;
}
export const consentValue = (choice, now = new Date())=>JSON.stringify({ v:CONSENT_VERSION, choice, at:now.toISOString() });
export const allowsExternal = c=>c?.choice === 'all';
