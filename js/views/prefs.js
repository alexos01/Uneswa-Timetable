import { sb } from '../db.js';
import { state } from '../state.js';
import { BRAND_KEY, THEME_KEY, cleanBrand, cleanTheme } from '../lib/theme.js';
import { saveExtras } from './extras.js';

/* Appearance follows the person, not the device: it is saved with their account
   (the student record, or the staff sign-in) and applied on every device they use. */
const read = k=>{ try{ return localStorage.getItem(k); }catch{ return null; } };
const write = (k, v)=>{ try{ v === 'auto' ? localStorage.removeItem(k) : localStorage.setItem(k, v); }catch{} };

export const localPrefs = ()=>({ theme:cleanTheme(read(THEME_KEY)), brand:cleanBrand(read(BRAND_KEY)) });

/** Applies choices saved on the account. Returns true when something changed on this device. */
export function applyPrefs(p){
  if(!p || typeof p !== 'object') return false;
  const now = localPrefs();
  const next = { theme:p.theme == null ? now.theme : cleanTheme(p.theme), brand:p.brand == null ? now.brand : cleanBrand(p.brand) };
  if(next.theme === now.theme && next.brand === now.brand) return false;
  write(THEME_KEY, next.theme); write(BRAND_KEY, next.brand);
  window.__applyTheme?.();
  return true;
}

/** Chosen here: keep it on this device now, and save it to the account so other devices follow. */
export async function setPref(key, value){
  if(key === 'theme') write(THEME_KEY, cleanTheme(value)); else write(BRAND_KEY, cleanBrand(value));
  window.__applyTheme?.();
  const prefs = localPrefs();
  try{
    const student = state.currentStudent;
    if(student && state.caps.v7) await saveExtras(student, { prefs }, { redraw:false });
  }catch{}
  try{ if(state.session && sb.auth.updateUser) await sb.auth.updateUser({ data:{ prefs } }); }catch{}
}
