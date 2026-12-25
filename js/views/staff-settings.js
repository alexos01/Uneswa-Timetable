import { sb } from '../db.js';
import { state } from '../state.js';
import { esc, toast } from '../util.js';
import { BRANDS, BRAND_KEY, THEMES, THEME_KEY, cleanBrand, cleanTheme } from '../lib/theme.js';
import { ROLE_LABEL } from './admin-staff.js';
import { showConsent } from './consent.js';
import { setPref } from './prefs.js';

/* Settings for lecturers, class reps and admins: the same appearance choices students have, plus the account. */
const get = (k, clean)=>{ try{ return clean(localStorage.getItem(k)); }catch{ return 'auto'; } };

export const settingsButtonHtml = ()=>'<button class="btn secondary small" id="staffSettingsBtn" type="button">Settings</button>';

export function openStaffSettings(){
  document.getElementById('staffSettings')?.remove();
  const s = state.staff, email = s?.email || state.session?.user?.email || '';
  const dlg = document.createElement('dialog'); dlg.id = 'staffSettings'; dlg.className = 'sheet';
  dlg.setAttribute('aria-labelledby', 'ssTitle');
  const theme = get(THEME_KEY, cleanTheme), brand = get(BRAND_KEY, cleanBrand);
  dlg.innerHTML = `<form method="dialog" class="sheethead"><h2 id="ssTitle">Settings</h2><button class="btn secondary small" value="close" aria-label="Close settings">Close</button></form>
    <section class="sheetsec"><h3>Appearance</h3>
      <div class="field"><label for="ssTheme">Colour theme</label><select id="ssTheme">${THEMES.map(t=>`<option value="${t.id}" ${theme === t.id ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}</select></div>
      <div class="field"><label for="ssBrand">Colours</label><select id="ssBrand">${BRANDS.map(t=>`<option value="${t.id}" ${brand === t.id ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}</select></div>
      <div class="muted">Saved with your account, so your other devices look the same.</div></section>
    <section class="sheetsec"><h3>Account</h3>
      <div class="kv"><span>Email</span><b>${esc(email)}</b></div>
      ${s ? `<div class="kv"><span>Role</span><b>${esc(ROLE_LABEL[s.role] || s.role)}</b></div>` : ''}
      <div class="field"><label for="ssPass">New password</label><input id="ssPass" type="password" autocomplete="new-password" placeholder="At least 8 characters"></div>
      <div class="row"><button class="btn" id="ssSetPass" type="button">Change password</button></div></section>
    <section class="sheetsec"><h3>About and privacy</h3>
      <div class="row"><a class="btn secondary small" href="terms.html">Terms</a><a class="btn secondary small" href="privacy.html">Privacy</a><a class="btn secondary small" href="cookies.html">Cookies</a>
        <button class="btn secondary small" id="ssCookies" type="button">Cookie settings</button></div></section>
    <section class="sheetsec"><div class="row"><button class="btn secondary danger" id="ssOut" type="button">Sign out</button>
      <button class="btn secondary danger" id="ssOutAll" type="button">Sign out on all devices</button></div>
      <div class="muted" style="margin-top:6px;">Use this if you signed in on a shared or lost computer or phone.</div></section>`;
  document.body.appendChild(dlg);
  const q = x=>dlg.querySelector(x);
  q('#ssTheme').onchange = e=>setPref('theme', e.target.value);
  q('#ssBrand').onchange = e=>setPref('brand', e.target.value);
  q('#ssCookies').onclick = ()=>{ dlg.close(); showConsent({ force:true }); };
  q('#ssOut').onclick = ()=>{ dlg.close(); document.getElementById('signOutBtn')?.click() || document.getElementById('obSignOut')?.click(); };
  q('#ssOutAll').onclick = async ()=>{
    if(!confirm('Sign out everywhere, including this device?')) return;
    const { error } = await sb.auth.signOut({ scope:'global' });
    if(error){ toast(error.message); return; }
    dlg.close();
    document.getElementById('signOutBtn')?.click() || document.getElementById('obSignOut')?.click();
    toast('Signed out on all devices');
  };
  q('#ssSetPass').onclick = async e=>{
    const pw = q('#ssPass').value;
    if(pw.length < 8){ toast('Choose a password of at least 8 characters'); return; }
    e.target.disabled = true;
    const { error } = await sb.auth.updateUser({ password:pw });
    e.target.disabled = false;
    toast(error ? error.message : 'Password changed');
    if(!error) q('#ssPass').value = '';
  };
  dlg.addEventListener('close', ()=>dlg.remove());
  dlg.addEventListener('click', e=>{ if(e.target === dlg) dlg.close(); }); // a tap outside closes it
  dlg.showModal();
}

document.addEventListener('click', e=>{ if(e.target.closest?.('#staffSettingsBtn')) openStaffSettings(); });
