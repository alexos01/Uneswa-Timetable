// Light, dark, or follow the device. Pure, unit tested.
export const THEME_KEY = 'uneswa_theme';
export const THEMES = [{ id:'auto', label:'Match my device' }, { id:'light', label:'Light' }, { id:'dark', label:'Dark' }];
export const cleanTheme = v=>['light', 'dark', 'auto'].includes(v) ? v : 'auto';
export const resolveTheme = (pref, prefersDark)=>{ const p = cleanTheme(pref); return p === 'auto' ? (prefersDark ? 'dark' : 'light') : p; };
