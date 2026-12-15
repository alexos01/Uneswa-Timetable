import test from 'node:test';
import assert from 'node:assert/strict';
import { fileSize, groupDocuments, storagePath, validatePdf } from '../../js/lib/documents.js';

test('validatePdf', ()=>{
  assert.match(validatePdf(null), /Choose/);
  assert.equal(validatePdf({ name:'a.pdf', type:'application/pdf', size:1000 }), '');
  assert.equal(validatePdf({ name:'a.PDF', type:'', size:1000 }), '');
  assert.match(validatePdf({ name:'a.png', type:'image/png', size:10 }), /PDF/);
  assert.match(validatePdf({ name:'a.pdf', type:'application/pdf', size:26*1024*1024 }), /25 MB/);
});
test('storagePath starts with the campus folder and has no unsafe characters', ()=>{
  const p = storagePath('kwaluseni', '../My Timetable (final).pdf', 5);
  assert.match(p, /^kwaluseni\/5-[A-Za-z0-9._-]+$/);
  assert.equal(p.split('/').length, 2);
});
test('groupDocuments orders kinds, newest first, skipping empty kinds', ()=>{
  const g = groupDocuments([{ kind:'exam', created_at:'2026-01-01' }, { kind:'composite', created_at:'2026-01-01' }, { kind:'composite', created_at:'2026-02-01' }]);
  assert.deepEqual(g.map(x=>x.id), ['composite', 'exam']);
  assert.equal(g[0].docs[0].created_at, '2026-02-01');
});
test('fileSize', ()=>{ assert.equal(fileSize(2048), '2 KB'); assert.equal(fileSize(3*1024*1024), '3.0 MB'); assert.equal(fileSize(null), ''); });
