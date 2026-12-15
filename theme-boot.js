/* Applies the saved light/dark and colour choices before the page paints, so there is no flash.
   Plain script with no imports, so the static pages (terms, privacy, cookies) can use it too. */
(function(){
  /* Remember how we were opened before anything rewrites the address: an emailed link brings its sign-in
     (or its error) after the # or ?. The app reads this once, after it starts. */
  window.__landing = { hash: location.hash || '', search: location.search || '' };
  var KEY = 'uneswa_theme', BRAND = 'uneswa_brand';
  function read(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function pref(){ var v = read(KEY); return v === 'light' || v === 'dark' ? v : 'auto'; }
  /* Colours: "uneswa" (the crest: navy, maroon, gold) or "app" (green). Automatic means UNESWA when the app
     is served from uneswa.ac.sz, so it matches the university website once it is plugged in there. */
  function brand(){
    var v = read(BRAND);
    if(v === 'uneswa' || v === 'app') return v;
    return /(^|\.)uneswa\.ac\.sz$/i.test(location.hostname) ? 'uneswa' : 'app';
  }
  function apply(){
    var dark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
    var t = pref() === 'auto' ? (dark ? 'dark' : 'light') : pref(), b = brand();
    var root = document.documentElement;
    root.setAttribute('data-theme', t);
    if(b === 'uneswa') root.setAttribute('data-brand', 'uneswa'); else root.removeAttribute('data-brand');
    var m = document.querySelector('meta[name=theme-color]');
    if(m) m.setAttribute('content', b === 'uneswa' ? (t === 'dark' ? '#060E1A' : '#0B3A6F') : (t === 'dark' ? '#0E1A14' : '#1F3D2E'));
  }
  apply();
  try{ matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply); }catch(e){}
  window.__applyTheme = apply;
})();
