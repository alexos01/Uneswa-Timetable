/* Applies the saved light/dark choice before the page paints, so there is no flash.
   Plain script with no imports, so the static pages (terms, privacy, cookies) can use it too. */
(function(){
  var KEY = 'uneswa_theme';
  function pref(){ try{ var v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'auto'; }catch(e){ return 'auto'; } }
  function apply(){
    var dark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
    var t = pref() === 'auto' ? (dark ? 'dark' : 'light') : pref();
    document.documentElement.setAttribute('data-theme', t);
    var m = document.querySelector('meta[name=theme-color]');
    if(m) m.setAttribute('content', t === 'dark' ? '#0E1A14' : '#1F3D2E');
  }
  apply();
  try{ matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply); }catch(e){}
  window.__applyTheme = apply;
})();
