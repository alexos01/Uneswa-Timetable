/* Loads the site fonts only if the visitor accepted optional content. Plain script, no imports,
   so the static pages (terms, privacy, cookies) can use it too. */
(function(){
  try{
    var c = JSON.parse(localStorage.getItem('uneswa_consent') || 'null');
    if(!c || c.choice !== 'all' || c.v !== 1) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:wght@400;600;700&family=Bricolage+Grotesque:opsz,wght@12..96,600..800&display=swap';
    document.head.appendChild(l);
  }catch(e){}
})();
