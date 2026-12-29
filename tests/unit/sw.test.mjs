import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { appFiles, newIndex, newWorker, startModules } from '../../scripts/app-files.mjs';

const read = f=>readFileSync(fileURLToPath(new URL('../../' + f, import.meta.url)), 'utf8').replace(/\r\n/g, '\n');

test('the file lists are up to date', ()=>{
  assert.equal(read('index.html'), newIndex(read('index.html')), 'run `npm run files`');
  assert.equal(read('sw.js'), newWorker(read('sw.js')), 'run `npm run files`');
  assert.ok(read('index.html').includes('<link rel="modulepreload" href="js/views/student.js">'));
  assert.match(read('sw.js'), /'js\/main\.js': '\w{10}'/);
  assert.match(read('sw.js'), /'vendor\/jspdf\.umd\.min\.js': '\w{10}'/);
});

test('every file the app needs to open is in the offline copy', ()=>{
  const { first } = appFiles(), kept = new Set(first.map(([f])=>f));
  for(const f of [...startModules(), 'index.html', 'css/app.css', 'vendor/supabase.js', 'js/lib/course-data.js', 'js/views/admin.js']) assert.ok(kept.has(f), f);
});

test('a student\'s first visit does not wait for staff pages, the course list or the PDF tool', ()=>{
  const up = startModules().join(' ');
  for(const f of ['admin.js', 'admin-make.js', 'ai-import.js', 'lecturer.js', 'scheduler.js', 'course-data.js']) assert.ok(!up.includes(f), `${f} is fetched up front`);
  assert.doesNotMatch(read('index.html'), /jspdf/);
});
