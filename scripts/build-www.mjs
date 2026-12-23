// Copies the static web app into www/ for Capacitor (npx cap sync copies www/ into
// the Android and iOS projects). The web app itself needs no build: GitHub Pages
// serves the repo root as-is.
import { cp, mkdir, rm, stat } from 'node:fs/promises';

const entries = ['index.html', '404.html', 'terms.html', 'privacy.html', 'cookies.html', 'consent-fonts.js', 'theme-boot.js', 'manifest.webmanifest', 'css', 'js', 'vendor', 'icons', 'screenshots', 'img', 'campus'];
const copied = [];
await rm('www', { recursive: true, force: true });
await mkdir('www');
for (const e of entries) {
  if (!(await stat(e).catch(() => null))) continue;
  await cp(e, `www/${e}`, { recursive: true });
  copied.push(e);
}
console.log('Built www/ from', copied.join(', '));
