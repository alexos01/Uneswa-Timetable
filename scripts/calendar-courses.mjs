// Reads the course tables of the UNESWA Calendar PDF into js/lib/course-data.js.
// Run once when the university publishes a new Calendar:
//   npm i --no-save pdfjs-dist@4
//   node scripts/calendar-courses.mjs CALENDAR-2023-TO-2024.pdf "2023/2024" <the PDF's web address>
// Then read the summary it prints and check a few courses against the PDF.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [,, file, edition, url] = process.argv;
if(!url) throw new Error('Usage: node scripts/calendar-courses.mjs <file.pdf> <edition> <web address>');
const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
const doc = await pdfjs.getDocument({ data:new Uint8Array(readFileSync(file)), verbosity:0 }).promise;

const CODE = /^([A-Z]{2,4}) ?(\d{3})\b\*?/, NUM = /^\(?\d{1,2}(\.\d{1,2})?\)?\*{0,2}$/;
const STOP = /^(Total|Level \d|Semester|Core|Elective|Required|General Education|Optional|OR$|AND$|\*|NB|Note|Faculty|COURSE|DEPARTMENT|YEAR|Choose|Any |Students|A student)/i;
const codesIn = s=>[...s.matchAll(/\b([A-Z]{3}) ?(\d{3})\b/g)].map(m=>m[1] + m[2]);
const found = new Map(), prereq = new Map();
const need = (code, list)=>{ for(const c of list) if(c !== code) (prereq.get(code) || prereq.set(code, new Set()).get(code)).add(c); };

for(let n = 1; n <= doc.numPages; n++){
  const p = await doc.getPage(n), v = p.getViewport({ scale:1 });
  const all = (await p.getTextContent()).items.filter(x=>x.str.trim()).map(x=>({ x:x.transform[4], y:v.height - x.transform[5], s:x.str.trim() }));
  p.cleanup();
  for(const right of [false, true]){ // two columns a page
    const items = all.filter(i=>(i.x >= v.width / 2 - 4) === right).sort((a, b)=>a.y - b.y || a.x - b.x);
    const lines = [];
    for(const it of items){ const l = lines.at(-1); if(l && Math.abs(l.y - it.y) < 3) l.items.push(it); else lines.push({ y:it.y, items:[it] }); }
    let cur = null, last = '', table = false, open = ''; // open: a prerequisite list that runs on to the next line
    const flush = ()=>{
      if(cur?.nums.length === 3){
        let title = cur.title.join(' ').replace(/\s+/g, ' ');
        const pre = /\(?Pre-?requisites?:?([^)]*)\)?/i.exec(title);
        if(pre){ need(cur.code, codesIn(pre[1])); title = title.replace(pre[0], ''); }
        (found.get(cur.code) || found.set(cur.code, []).get(cur.code)).push({ title:title.replace(/[*\s]+$/, '').trim(), L:cur.nums[0], P:cur.nums[1], Cr:cur.nums[2], page:n });
        last = cur.code;
      }
      cur = null;
    };
    for(const l of lines){
      let cells = l.items.sort((a, b)=>a.x - b.x).map(i=>i.s);
      const text = cells.join(' '), m = CODE.exec(text);
      if(/^COURSE\s+PRE-?REQUISITES?$/i.test(text)){ flush(); table = true; continue; }
      if(table && m){ need(m[1] + m[2], codesIn(text.slice(m[0].length))); continue; }
      table = false;
      if(open && (!m || /^[A-Z]{3} ?\d{3}\s*[,;)]/.test(text))){ need(open, codesIn(text)); if(text.includes(')')) open = ''; continue; }
      open = '';
      if(!cur && last && /^\(Pre-?requisite/i.test(text)){ need(last, codesIn(text)); if(!text.includes(')')) open = last; continue; }
      if(m){
        flush(); cur = { code:m[1] + m[2], title:[], nums:[], y:l.y };
        for(let rest = m[0].replace(/\s/g, '').length; rest > 0 && cells.length;){
          const bare = cells[0].replace(/\s/g, '');
          if(bare.length <= rest){ rest -= bare.length; cells.shift(); }
          else { cells[0] = cells[0].replace(CODE, '').replace(/^\d{3}\b/, '').trim(); rest = 0; }
        }
      }
      else if(cur?.nums.length === 3 && /^\(Pre-?requisite/i.test(text)){ need(cur.code, codesIn(text)); if(!text.includes(')')) open = cur.code; continue; }
      else if(!cur || STOP.test(text) || l.y - cur.y > 16 || cur.nums.length === 3){ flush(); continue; }
      cur.y = l.y;
      cells = cells.flatMap(c=>/^[\d. *()]+$/.test(c) ? c.split(/\s+/) : [c]).filter(Boolean);
      const tail = [];
      while(cells.length && NUM.test(cells.at(-1)) && tail.length < 3) tail.unshift(cells.pop());
      if(tail.length === 3) cur.nums = tail.map(x=>parseFloat(x.replace(/[()*]/g, ''))); else cells.push(...tail);
      if(cells.length) cur.title.push(cells.join(' '));
    }
    flush();
  }
}

const vote = (list, f)=>{ const m = new Map(); for(const x of list){ const k = f(x); if(k !== '') m.set(k, (m.get(k) || 0) + 1); } return [...m].sort((a, b)=>b[1] - a[1]); };
const rows = []; let unsure = 0;
for(const [code, list] of [...found].sort(([a], [b])=>a.localeCompare(b))){
  const hours = vote(list, x=>`${x.L}|${x.P}|${x.Cr}`), credits = vote(list, x=>x.Cr);
  const agreed = credits[0][1] / list.length >= 0.75; // programmes list some courses with different credits
  if(!agreed) unsure++;
  const [L, P] = hours[0][0].split('|');
  const best = list.find(x=>`${x.L}|${x.P}|${x.Cr}` === hours[0][0]);
  rows.push([code, vote(list, x=>x.title)[0]?.[0] || '', L, P, agreed ? credits[0][0] : credits.map(c=>c[0]).sort((a, b)=>a - b).join('/'), best.page, [...(prereq.get(code) || [])].join(' ')].join('|'));
}
writeFileSync(fileURLToPath(new URL('../js/lib/course-data.js', import.meta.url)),
`// Made by scripts/calendar-courses.mjs from the UNESWA Calendar ${edition}. Do not edit by hand.
// Each line: code|title|lecture hours|practical hours|credits|page of the PDF|prerequisites
// Credits such as 3/4 mean the Calendar gives different credits in different programmes.
export const CALENDAR_EDITION = ${JSON.stringify(edition)};
export const CALENDAR_URL = ${JSON.stringify(url)};
export const COURSE_ROWS = \`
${rows.join('\n').replace(/[`\\$]/g, '')}
\`;
`);
console.log(`${rows.length} courses, ${unsure} with credits that differ between programmes, ${prereq.size} with prerequisites`);
