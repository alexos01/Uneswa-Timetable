// Light, dark, or follow the device. Pure, unit tested.
export const THEME_KEY = 'uneswa_theme';
export const BRAND_KEY = 'uneswa_brand';
export const BRANDS = [{ id:'auto', label:'Automatic (UNESWA colours on uneswa.ac.sz)' }, { id:'uneswa', label:'UNESWA: navy, maroon and gold' }, { id:'app', label:'Timetable green' }];
export const cleanBrand = v=>['uneswa', 'app', 'auto'].includes(v) ? v : 'auto';
export const THEMES = [{ id:'auto', label:'Match my device' }, { id:'light', label:'Light' }, { id:'dark', label:'Dark' }];
export const cleanTheme = v=>['light', 'dark', 'auto'].includes(v) ? v : 'auto';
export const resolveTheme = (pref, prefersDark)=>{ const p = cleanTheme(pref); return p === 'auto' ? (prefersDark ? 'dark' : 'light') : p; };
