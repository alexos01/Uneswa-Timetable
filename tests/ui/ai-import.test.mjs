import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launch, openApp, tables } from './helpers.mjs';
import { v7Seed, ids } from './fixtures.mjs';

let server, browser;
before(async ()=>{ server = await startServer(); browser = await launch(); });
after(async ()=>{ await browser?.close(); await server?.close(); });

/** A streamed Messages API reply carrying `json` as its text, the way the API sends it. */
function sse(json, { stop = 'end_turn' } = {}){
  const text = JSON.stringify(json);
  const ev = (type, data)=>`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
  const parts = [];
  for(let i = 0; i < text.length; i += 40) parts.push(text.slice(i, i + 40));
  return ev('message_start', { message:{ id:'msg_test', type:'message', role:'assistant', model:'claude-opus-5-6', content:[], stop_reason:null, stop_sequence:null, usage:{ input_tokens:100, output_tokens:1 } } })
    + ev('content_block_start', { index:0, content_block:{ type:'text', text:'' } })
    + parts.map(p=>ev('content_block_delta', { index:0, delta:{ type:'text_delta', text:p } })).join('')
    + ev('content_block_stop', { index:0 })
    + ev('message_delta', { delta:{ stop_reason:stop, stop_sequence:null }, usage:{ output_tokens:200 } })
    + ev('message_stop', {});
}

const cls = (code, group, day, start, end, venue)=>({ code, group, faculty:'', day, start, end, venue, lecturer:'' });
const FIRST = {
  summary:'Found 3 classes for two groups and one exam.',
  classes:[
    cls('CSC301', 'B.Sc. Computer Science', 'Monday', '08:00', '09:50', 'LAB 2'),
    cls('CSC302', 'B.Sc. Computer Science', 'Tuesday', '10:00', '10:50', 'MPH'),
    cls('DIP101', 'Diploma in Data Year 1', 'Friday', '14:00', '14:50', 'G.005'),
    cls('BAD100', 'B.Sc. Computer Science', 'Monday', '25:00', '26:00', 'X'), // an impossible time: left out
  ],
  exams:[{ code:'CSC301', group:'B.Sc. Computer Science', faculty:'', date:'2026-12-07', start:'09:00', end:'12:00', venue:'MPH' }],
  unclear:['A Saturday session with no code'],
};

async function adminWithClaude(seed){
  const { page, errors } = await openApp(browser, server.url, seed, { localStorage:{ uneswa_terms:'1', uneswa_admin_anthropic_key:'sk-ant-test-key' } });
  await page.fill('#gateId', 'admin@test.local'); await page.fill('#gatePass', 'secret'); await page.click('#gateGo');
  await page.click('[data-t="aiimport"]');
  await page.waitForSelector('#aiImport');
  const sent = [];
  let reply = FIRST;
  await page.route('https://api.anthropic.com/**', async route=>{
    const req = route.request();
    const cors = { 'access-control-allow-origin':'*', 'access-control-allow-headers':'*', 'access-control-allow-methods':'POST, OPTIONS' };
    if(req.method() === 'OPTIONS') return route.fulfill({ status:204, headers:cors });
    sent.push({ url:req.url(), headers:req.headers(), body:JSON.parse(req.postData()) });
    await route.fulfill({ status:200, headers:{ ...cors, 'content-type':'text/event-stream' }, body:sse(reply) });
  });
  return { page, errors, sent, setReply:r=>{ reply = r; } };
}

test('a PDF goes to Claude whole, everything is added at once by group, rows can be fixed, a follow-up changes only what differs, and Undo removes it all', async ()=>{
  const seed = v7Seed();
  const before = { modules:seed.tables.modules.length, exams:seed.tables.exams.length, programmes:seed.tables.programmes.length };
  const { page, errors, sent, setReply } = await adminWithClaude(seed);

  await page.setInputFiles('#aiPdf', { name:'semester1.pdf', mimeType:'application/pdf', buffer:Buffer.from('%PDF-1.4 a timetable') });
  await page.waitForSelector('text=Ready: semester1.pdf');
  await page.click('#aiSend');
  await page.waitForSelector('#aiImported');

  // What went to Anthropic: the whole PDF first, then the standing instruction; a schema for the answer.
  assert.equal(sent.length, 1);
  const { body, headers } = sent[0];
  assert.equal(headers.authorization, 'Bearer sk-ant-test-key', 'the admin\'s own key, sent only to Anthropic');
  assert.match(headers['anthropic-beta'] || '', /server-side-fallback-2026-07-01/);
  assert.equal(body.model, 'claude-opus-5-6');
  assert.equal(body.fallbacks, 'default');
  assert.equal(body.stream, true);
  assert.equal(body.output_config.format.type, 'json_schema');
  assert.equal(body.thinking, undefined, 'adaptive thinking by default, not switched off');
  const [doc, text] = body.messages[0].content;
  assert.equal(doc.type, 'document');
  assert.equal(Buffer.from(doc.source.data, 'base64').toString(), '%PDF-1.4 a timetable');
  assert.match(text.text, /Break down everything[\s\S]*group it is directed to/);
  assert.match(text.text, /B\.Sc\. Computer Science/, 'existing course names are offered to Claude');

  // Everything valid is in the timetable already, with no review step.
  let t = await tables(page);
  assert.equal(t.modules.length, before.modules + 3);
  assert.equal(t.exams.length, before.exams + 1);
  assert.ok(!t.modules.some(m=>m.code === 'BAD100'), 'the impossible time was left out');
  const dip = t.programmes.find(p=>p.name === 'Diploma in Data Year 1');
  assert.ok(dip, 'a group not yet in the app was created');
  assert.equal(t.modules.find(m=>m.code === 'CSC301').programme_id, ids.BSC_CS, 'landed on the existing course');
  const log = await page.textContent('#aiLog');
  assert.match(log, /Found 3 classes/);
  assert.match(log, /B\.Sc\. Computer Science: 2 classes, 1 exam/);
  assert.match(log, /Diploma in Data Year 1: 1 class/);
  assert.match(log, /2 things left out/);

  // A hand correction saves by itself.
  await page.click('.aigroup[data-group="B.Sc. Computer Science"] summary');
  const venue = page.locator(`.aicell[data-f="venue"][value="MPH"]`).first();
  await venue.fill('SC.LEC.TH.I'); await venue.press('Tab');
  await page.waitForFunction(()=>window.__FAKE_TABLES__.modules.some(m=>m.code === 'CSC302' && m.venue === 'SC.LEC.TH.I'));

  // A follow-up: Claude answers with the whole breakdown; only the difference is written.
  setReply({ ...FIRST, summary:'Removed DIP101 as asked.', classes:[FIRST.classes[0], { ...FIRST.classes[1], venue:'SC.LEC.TH.I' }] });
  const kept = (await tables(page)).modules.find(m=>m.code === 'CSC301').id;
  await page.fill('#aiAsk', 'DIP101 is not on this timetable');
  await page.click('#aiSend');
  await page.waitForFunction(()=>!window.__FAKE_TABLES__.modules.some(m=>m.code === 'DIP101'));
  assert.equal(sent.length, 2);
  const turn = sent[1].body.messages;
  assert.deepEqual(turn.map(m=>m.role), ['user', 'assistant', 'user']);
  assert.equal(turn[1].content[0].type, 'text', 'Claude\'s own answer is passed back as it came');
  assert.match(turn[2].content[0].text, /DIP101 is not on this timetable[\s\S]*SC\.LEC\.TH\.I/, 'the hand edit is shown to Claude');
  t = await tables(page);
  assert.equal(t.modules.find(m=>m.code === 'CSC301').id, kept, 'an unchanged row is not rewritten');
  assert.equal(t.modules.length, before.modules + 2);

  // Undo takes the whole import away, and the course it had to create.
  page.once('dialog', d=>d.accept());
  await page.click('#aiUndo');
  await page.waitForFunction(n=>window.__FAKE_TABLES__.modules.length === n, before.modules);
  t = await tables(page);
  assert.equal(t.exams.length, before.exams);
  assert.equal(t.programmes.length, before.programmes);
  assert.deepEqual(errors, []);
});

test('the key stays in this browser, other AI providers are gone, and a rejected key is explained', async ()=>{
  const seed = v7Seed();
  const { page, errors } = await openApp(browser, server.url, seed, { localStorage:{ uneswa_terms:'1' } });
  await page.fill('#gateId', 'admin@test.local'); await page.fill('#gatePass', 'secret'); await page.click('#gateGo');
  await page.click('[data-t="aiimport"]');
  await page.waitForSelector('#aiImport');
  const card = await page.textContent('#aiImport');
  assert.doesNotMatch(card, /Gemini|OpenRouter|Ollama/);
  assert.match(card, /Kept only in this browser and sent only to Anthropic/);
  await page.fill('#aiKey', 'not-a-key'); await page.click('#aiSaveKey');
  assert.match(await page.textContent('#toast'), /starts with sk-ant-/);
  await page.fill('#aiKey', 'sk-ant-bad'); await page.click('#aiSaveKey');
  assert.equal(await page.evaluate(()=>localStorage.getItem('uneswa_admin_anthropic_key')), 'sk-ant-bad');
  assert.equal((await tables(page)).staff.some(s=>JSON.stringify(s).includes('sk-ant')), false, 'never saved to the database');

  await page.route('https://api.anthropic.com/**', route=>route.request().method() === 'OPTIONS'
    ? route.fulfill({ status:204, headers:{ 'access-control-allow-origin':'*', 'access-control-allow-headers':'*' } })
    : route.fulfill({ status:401, headers:{ 'access-control-allow-origin':'*', 'content-type':'application/json' }, body:JSON.stringify({ type:'error', error:{ type:'authentication_error', message:'invalid x-api-key' } }) }));
  await page.click('#aiImport summary:has-text("No PDF")');
  await page.fill('#aiPaste', 'Monday 08:00 CSC111 MPH');
  await page.click('#aiSend');
  await page.waitForSelector('.aimsg.err');
  assert.match(await page.textContent('.aimsg.err'), /did not accept that API key/);
  assert.deepEqual(errors.filter(e=>!/401|Failed to load/.test(e)), []);
});
