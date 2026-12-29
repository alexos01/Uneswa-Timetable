// Writes two lists that must match the files: which modules index.html fetches up front, and the
// fingerprint of every file in sw.js. Run `npm run files` after changing anything the app loads;
// tests/unit/sw.test.mjs fails until you do.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const TEXT = /\.(js|mjs|css|html|webmanifest|json|svg)$/;
/** File contents with "\n" line ends, as GitHub Pages serves them (a Windows checkout has "\r\n"). */
const read = f=>{ const b = readFileSync(path.join(root, f)); return TEXT.test(f) ? Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n')) : b; };
const walk = dir=>readdirSync(path.join(root, dir), { withFileTypes:true }).flatMap(e=>e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);

/** Every module js/main.js needs before it can run: following `import ... from`, not import(). */
export function startModules(){
  const seen = [];
  (function add(f){
    if(seen.includes(f)) return;
    seen.push(f);
    for(const m of read(f).toString().matchAll(/^\s*(?:import|export)\s[^;]*?from\s*'([^']+)'|^\s*import\s*'([^']+)'/gm)) add(path.posix.join(path.posix.dirname(f), m[1] || m[2]));
  })('js/main.js');
  return seen;
}

// Fetched after the app is up, so they never hold up the first visit.
const LATER = /^(img|icons\/icon-(512|maskable))|^vendor\/jspdf/;
export function appFiles(){
  const all = ['index.html', 'terms.html', 'privacy.html', 'cookies.html', 'consent-fonts.js', 'theme-boot.js', 'manifest.webmanifest',
    ...['css', 'js', 'icons', 'img'].flatMap(walk), ...walk('vendor').filter(f=>f.endsWith('.js'))].sort();
  const print = f=>[f, createHash('sha256').update(read(f)).digest('hex').slice(0, 10)];
  return { first:all.filter(f=>!LATER.test(f)).map(print), later:all.filter(f=>LATER.test(f)).map(print) };
}

const between = (text, name, body)=>{
  const a = text.indexOf('\n', text.indexOf(`${name}:start`)) + 1, b = text.lastIndexOf('\n', text.indexOf(`${name}:end`)) + 1;
  if(!a || !b || b < a) throw new Error(`No ${name}:start and ${name}:end lines`);
  return text.slice(0, a) + body + '\n' + text.slice(b);
};
export const newIndex = text=>between(text, 'preload', startModules().map(f=>`<link rel="modulepreload" href="${f}">`).join('\n'));
export function newWorker(text){
  const { first, later } = appFiles(), list = l=>l.map(([f, h])=>`  '${f}': '${h}',`).join('\n');
  return between(between(text, 'first', list(first)), 'later', list(later));
}

if(process.argv[1] === fileURLToPath(import.meta.url)){
  // index.html first: sw.js holds its fingerprint.
  for(const [f, make] of [['index.html', newIndex], ['sw.js', newWorker]]) writeFileSync(path.join(root, f), make(read(f).toString()));
  console.log(`${startModules().length} modules up front, ${appFiles().first.length} files kept offline`);
}
