import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { parseLaunch } from '../../js/lib/launch.js';

// The checks PWABuilder, Chrome's install prompt and the Play Store (via a Trusted Web Activity) make.
const manifest = JSON.parse(readFileSync(new URL('../../manifest.webmanifest', import.meta.url), 'utf8'));
const file = p=>new URL('../../' + p, import.meta.url);
const pngSize = p=>{ const b = readFileSync(file(p)); assert.equal(b.toString('latin1', 1, 4), 'PNG', `${p} is a PNG`); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`; };

test('has the identity and display fields an installable app needs', ()=>{
  for(const k of ['id', 'name', 'short_name', 'description', 'lang', 'start_url', 'scope', 'background_color', 'theme_color'])
    assert.ok(manifest[k], `${k} is set`);
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.short_name.length <= 12, 'short_name fits under a home-screen icon');
  assert.ok(manifest.name.length <= 45);
  assert.equal(manifest.prefer_related_applications, false);
  assert.ok(manifest.categories.includes('education'));
});
test('start_url and every shortcut sit inside the scope', ()=>{
  const base = new URL('https://example.test/app/');
  const scope = new URL(manifest.scope, base), inScope = u=>new URL(u, base).href.startsWith(scope.href);
  assert.ok(inScope(manifest.start_url));
  for(const s of manifest.shortcuts) assert.ok(inScope(s.url), s.url);
  assert.equal(new URL(manifest.id, new URL(manifest.start_url, base)).origin, base.origin, 'id is same-origin');
});
test('icons: 192 and 512, both "any" and "maskable", files exist at the declared size', ()=>{
  for(const purpose of ['any', 'maskable']) for(const size of ['192x192', '512x512']){
    const icon = manifest.icons.find(i=>i.sizes === size && i.purpose === purpose);
    assert.ok(icon, `${purpose} ${size}`);
    assert.equal(pngSize(icon.src), size, icon.src);
  }
});
test('screenshots: wide and narrow, real files at the declared size, with labels', ()=>{
  const shots = manifest.screenshots;
  assert.ok(shots.filter(s=>s.form_factor === 'wide').length >= 2 && shots.filter(s=>s.form_factor === 'narrow').length >= 2);
  for(const s of shots){ assert.equal(pngSize(s.src), s.sizes, s.src); assert.ok(s.label); }
});
test('shortcuts open real views of the app', ()=>{
  assert.ok(manifest.shortcuts.length >= 2 && manifest.shortcuts.length <= 4);
  for(const s of manifest.shortcuts){
    assert.ok(s.name && s.short_name);
    const q = parseLaunch(new URL(s.url, 'https://example.test/').search);
    assert.ok(q.tab || q.view || q.page, `${s.url} sets a tab, a view or a page`);
  }
});
test('the page is wired to the manifest, theme colour and apple touch icon, and the legal pages exist', ()=>{
  const html = readFileSync(file('index.html'), 'utf8');
  assert.match(html, /rel="manifest" href="manifest\.webmanifest"/);
  assert.match(html, new RegExp(`name="theme-color" content="${manifest.theme_color}"`, 'i'));
  assert.match(html, /rel="apple-touch-icon"/);
  assert.match(html, /name="viewport"[^>]*viewport-fit=cover/);
  for(const p of ['terms.html', 'privacy.html', 'robots.txt']) assert.ok(existsSync(file(p)), p);
});
