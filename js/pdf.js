import { browsableModules, moduleYear, progName, state, yearLabel } from './state.js';
import { toast } from './util.js';
import { savePdf } from './platform.js';
import { mergeSessions } from './lib/modules.js';
import { PDF_DESIGNS, byDay, colourFor, countdown, daysShown, designById, hex, hourRange, lanes, toMin } from './lib/pdf-layout.js';
import { myExams, mySessions } from './views/student.js';

/* Timetable PDFs in the design the student picks (lib/pdf-layout.js). Everything is drawn with jsPDF's
   own shapes and Helvetica, so the file is small, prints sharply and needs no fonts or network. */

const PT = 0.3528; // mm per point
const isoToday = ()=>{ const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const hhmm = m=>`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const timeSpan = s=>`${s.start_time || ''}${s.end_time ? '–' + s.end_time : ''}`;

/* jsPDF is 144 KB compressed, so it is only fetched when someone asks for a PDF. */
let fetching = null;
function loadJsPdf(){
  const add = src=>new Promise((ok, no)=>{ const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ()=>no(new Error('Could not load ' + src)); document.head.append(s); });
  fetching ||= (window.jspdf ? Promise.resolve() : add('vendor/jspdf.umd.min.js').then(()=>add('vendor/jspdf.plugin.autotable.min.js'))).catch(err=>{ fetching = null; throw err; });
  return fetching;
}

/** A small drawing kit over jsPDF, bound to one design. */
function pen(doc, d){
  const fill = c=>doc.setFillColor(...hex(c)), draw = c=>doc.setDrawColor(...hex(c)), color = c=>doc.setTextColor(...hex(c));
  const font = (size, bold = false)=>{ doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size * d.scale); };
  /** Writes `str` cut to `width` mm on one line (with an ellipsis), returns nothing. */
  const line = (str, x, y, width, opts = {})=>{
    let s = String(str ?? '');
    if(width && doc.getTextWidth(s) > width){
      while(s.length > 1 && doc.getTextWidth(s + '…') > width) s = s.slice(0, -1);
      s = s.trimEnd() + '…';
    }
    doc.text(s, x, y, opts);
  };
  return { fill, draw, color, font, line };
}

function background(doc, d){
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  doc.setFillColor(...hex(d.page)); doc.rect(0, 0, W, H, 'F');
}

function header(doc, d, p, { title, subtitle, right }){
  const W = doc.internal.pageSize.getWidth(), M = 12;
  const h = 24 * Math.min(d.scale, 1.15);
  if(d.band){ p.fill(d.band); doc.rect(0, 0, W, h, 'F'); }
  else { p.draw(d.ink); doc.setLineWidth(0.6); doc.line(M, h - 1, W - M, h - 1); }
  p.color(d.band ? d.bandInk : d.ink); p.font(20, true); p.line(title, M, 11.5 * Math.min(d.scale, 1.15), W * 0.62);
  p.font(10); p.line(subtitle, M, 18.5 * Math.min(d.scale, 1.15), W * 0.62);
  if(right){ p.font(9, true); p.line(right, W - M, 11.5, W * 0.3, { align:'right' }); }
  p.font(8); p.line('UNESWA Timetable', W - M, 18.5 * Math.min(d.scale, 1.15), W * 0.3, { align:'right' });
  return h;
}

function footers(doc, d, p){
  const n = doc.internal.getNumberOfPages();
  const made = new Date().toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' });
  for(let i = 1; i <= n; i++){
    doc.setPage(i);
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    p.color(d.muted); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
    doc.text(`Made ${made} with UNESWA Timetable. Check the official timetable for late changes.`, 12, H - 6);
    doc.text(`Page ${i} of ${n}`, W - 12, H - 6, { align:'right' });
  }
}

/** The module key: colour, code, venues and lecturer of every module on the page. */
function moduleKey(sessions){
  const by = new Map();
  for(const s of sessions){
    const e = by.get(s.code) || { code:s.code, venues:new Set(), lecturer:s.lecturer || '' };
    if(s.venue) e.venues.add(s.venue);
    if(!e.lecturer && s.lecturer) e.lecturer = s.lecturer;
    by.set(s.code, e);
  }
  return [...by.values()].sort((a, b)=>a.code.localeCompare(b.code));
}

function drawKey(doc, d, p, colour, key, { x, y, width, cols }){
  const cw = width / cols;
  p.color(d.muted); p.font(7.5, true); doc.text('YOUR MODULES', x, y);
  y += 4.5;
  key.forEach((k, i)=>{
    const cx = x + (i % cols) * cw, cy = y + Math.floor(i / cols) * 5.6;
    const [fill, stripe] = colour(k.code);
    if(d.outline){ p.fill(stripe); doc.roundedRect(cx, cy - 2.9, 3.4, 3.4, 0.8, 0.8, 'F'); }
    else { p.fill(fill); doc.roundedRect(cx, cy - 2.9, 3.4, 3.4, 0.8, 0.8, 'F'); p.fill(stripe); doc.rect(cx, cy - 2.9, 1, 3.4, 'F'); }
    p.color(d.ink); p.font(8.5, true); doc.text(k.code, cx + 5, cy);
    const cwid = doc.getTextWidth(k.code) + 2;
    p.color(d.muted); p.font(7.5);
    p.line([[...k.venues].join(', '), k.lecturer].filter(Boolean).join(' · '), cx + 5 + cwid, cy, cw - 8 - cwid);
  });
}

/** The week as a calendar: a column per day, a block per class sized to its real length. */
function drawWeek(doc, d, p, { sessions, title, subtitle, right }){
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 12;
  background(doc, d);
  const top = header(doc, d, p, { title, subtitle, right }) + 7;
  const key = moduleKey(sessions), cols = 4;
  const keyRows = Math.min(Math.ceil(key.length / cols), 5);
  const keyH = key.length ? 7 + keyRows * 5.6 : 0;
  const bottom = H - 12 - keyH;
  const days = daysShown(sessions), { from, to } = hourRange(sessions);
  const timeW = 12, gx = M + timeW, gw = W - M - gx, colW = gw / days.length;
  const headH = 7.5, gy = top + headH + 2, hourH = (bottom - gy) / (to - from);
  const colour = colourFor(d, sessions.map(s=>s.code));

  // Day headings, faint stripes on alternate days, hour lines and labels.
  days.forEach((day, i)=>{
    const x = gx + i * colW;
    if(d.dayFill){ p.fill(d.dayFill); doc.roundedRect(x + 0.6, top, colW - 1.2, headH, 1.6, 1.6, 'F'); }
    else { p.draw(d.ink); doc.setLineWidth(0.4); doc.line(x + 2, top + headH, x + colW - 2, top + headH); }
    p.color(d.dayInk || d.ink); p.font(9, true); doc.text(day, x + colW / 2, top + 5, { align:'center' });
    if(i % 2 === 1 && d.zebra){ p.fill(d.zebra); doc.rect(x, gy, colW, bottom - gy, 'F'); }
  });
  p.draw(d.line); doc.setLineWidth(0.2);
  for(let h = from; h <= to; h++){
    const y = gy + (h - from) * hourH;
    doc.line(gx, y, W - M, y);
    if(h < to){ p.color(d.muted); p.font(7); doc.text(hhmm(h * 60), gx - 2, y + 3, { align:'right' }); }
  }

  // The classes.
  days.forEach((day, i)=>{
    for(const b of lanes(sessions.filter(s=>s.day === day))){
      const [fill, stripe, text] = colour(b.session.code);
      const inner = colW - 1.6, w = inner / b.lanes - (b.lanes > 1 ? 0.6 : 0);
      const x = gx + i * colW + 0.8 + b.lane * (inner / b.lanes);
      const y = gy + (Math.max(b.start, from * 60) - from * 60) / 60 * hourH + 0.4;
      const h = Math.max(3, (Math.min(b.end, to * 60) - Math.max(b.start, from * 60)) / 60 * hourH - 0.8);
      if(d.outline){ p.draw(d.ink); doc.setLineWidth(0.3); p.fill(fill); doc.roundedRect(x, y, w, h, 1.4, 1.4, 'FD'); }
      else { p.fill(fill); doc.roundedRect(x, y, w, h, 1.4, 1.4, 'F'); }
      p.fill(stripe); doc.roundedRect(x, y, 1.3, h, 0.65, 0.65, 'F');
      const tx = x + 2.8, tw = w - 4;
      const rows = [[b.session.code, 8.5, true], [timeSpan(b.session), 7, false], [b.session.venue || 'Venue TBC', 7, false]];
      let ty = y + 3.6;
      for(const [str, size, bold] of rows){
        if(ty > y + h - 0.6) break;
        p.color(text); p.font(size, bold); p.line(str, tx, ty, tw);
        ty += size * PT * 1.25 + 0.4;
      }
    }
  });
  if(key.length) drawKey(doc, d, p, colour, key.slice(0, keyRows * cols), { x:M, y:bottom + 6, width:W - 2 * M, cols });
}

/** Exams as cards with a date block and a countdown, three to a row. */
function drawExams(doc, d, p, { exams, title, subtitle, right, orientation }){
  doc.addPage('a4', orientation);
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 12;
  background(doc, d);
  let y = header(doc, d, p, { title:'Exams', subtitle:`${title} · ${subtitle}`, right }) + 8;
  const cols = orientation === 'landscape' ? 3 : 2, gap = 6, cw = (W - 2 * M - gap * (cols - 1)) / cols, ch = 24 * d.scale;
  const today = isoToday();
  exams.forEach((e, i)=>{
    const col = i % cols;
    if(col === 0 && i > 0) y += ch + gap;
    if(y + ch > H - 14){ doc.addPage('a4', orientation); background(doc, d); y = 16; }
    const x = M + col * (cw + gap);
    if(d.outline){ p.draw(d.ink); doc.setLineWidth(0.3); doc.roundedRect(x, y, cw, ch, 2, 2, 'S'); }
    else { p.fill(d.line); doc.roundedRect(x, y, cw, ch, 2, 2, 'F'); }
    const dt = e.exam_date ? new Date(e.exam_date + 'T00:00:00') : null;
    const bw = 20 * d.scale;
    p.fill(d.outline ? d.ink : d.accent); doc.roundedRect(x, y, bw, ch, 2, 2, 'F');
    p.color(d.outline ? d.page : '#FFFFFF');
    if(dt && !Number.isNaN(dt.getTime())){
      p.font(20, true); doc.text(String(dt.getDate()), x + bw / 2, y + ch / 2 + 1, { align:'center' });
      p.font(8, true); doc.text(MONTHS[dt.getMonth()].toUpperCase(), x + bw / 2, y + ch / 2 + 6 * d.scale, { align:'center' });
      p.font(7); doc.text(WEEKDAY[dt.getDay()].slice(0, 3), x + bw / 2, y + 6 * d.scale, { align:'center' });
    }else { p.font(9, true); doc.text('TBC', x + bw / 2, y + ch / 2 + 1, { align:'center' }); }
    const tx = x + bw + 4, tw = cw - bw - 7;
    p.color(d.ink); p.font(12, true); p.line(e.code, tx, y + 7 * d.scale, tw);
    p.color(d.muted); p.font(8.5); p.line(`${e.start_time || ''}${e.end_time ? '–' + e.end_time : ''}  ·  ${e.venue || 'Venue TBC'}`, tx, y + 13 * d.scale, tw);
    const left = countdown(e.exam_date, today);
    if(left){ p.color(d.outline ? d.ink : d.accent); p.font(8.5, true); doc.text(left, tx, y + 19 * d.scale); }
  });
}

/** The list designs: each day in order on a tall page, then the exams. Large print is the same at a bigger scale. */
function drawList(doc, d, p, { sessions, exams, title, subtitle, right }){
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 14, s = d.scale;
  background(doc, d);
  let y = header(doc, d, p, { title, subtitle, right }) + 9;
  const colour = colourFor(d, sessions.map(x=>x.code));
  const room = need=>{ if(y + need > H - 14){ doc.addPage('a4', 'portrait'); background(doc, d); y = 16; } };
  let first = true;
  const heading = text=>{
    if(!first) y += 5 * s;
    first = false;
    room(22 * s); // never a day heading alone at the bottom of a page
    p.color(d.ink); p.font(14, true); doc.text(text, M, y);
    p.draw(d.line); doc.setLineWidth(0.4); doc.line(M, y + 2.2 * s, W - M, y + 2.2 * s);
    y += 5.5 * s;
  };
  for(const { day, items } of byDay(sessions)){
    heading(day);
    for(const it of items){
      const rowH = 12.5 * s;
      room(rowH + 2);
      const [fill, stripe, text] = colour(it.code);
      if(d.outline){ p.draw(d.line); doc.setLineWidth(0.3); doc.roundedRect(M, y, W - 2 * M, rowH, 1.8, 1.8, 'S'); }
      else { p.fill(fill); doc.roundedRect(M, y, W - 2 * M, rowH, 1.8, 1.8, 'F'); }
      p.fill(stripe); doc.roundedRect(M, y, 1.8 * s, rowH, 0.9, 0.9, 'F');
      const timeW = 30 * s;
      p.color(d.outline ? d.ink : text); p.font(10.5, true); doc.text(it.start_time || '', M + 5 * s, y + 5.4 * s);
      p.font(8.5); p.color(d.outline ? d.muted : text); doc.text(it.end_time ? 'to ' + it.end_time : '', M + 5 * s, y + 10 * s);
      p.color(d.outline ? d.ink : text); p.font(12, true); p.line(it.code, M + 5 * s + timeW, y + 5.6 * s, W - 2 * M - timeW - 10);
      p.font(9); p.line([it.venue || 'Venue TBC', it.lecturer].filter(Boolean).join('  ·  '), M + 5 * s + timeW, y + 10.2 * s, W - 2 * M - timeW - 10);
      y += rowH + 2.2 * s;
    }
  }
  if(exams.length){
    heading('Exams');
    const today = isoToday();
    for(const e of exams){
      const rowH = 12.5 * s;
      room(rowH + 2);
      if(d.outline){ p.draw(d.ink); doc.setLineWidth(0.3); doc.roundedRect(M, y, W - 2 * M, rowH, 1.8, 1.8, 'S'); }
      else { p.fill(d.line); doc.roundedRect(M, y, W - 2 * M, rowH, 1.8, 1.8, 'F'); }
      const dt = e.exam_date ? new Date(e.exam_date + 'T00:00:00') : null;
      const when = dt && !Number.isNaN(dt.getTime()) ? `${WEEKDAY[dt.getDay()].slice(0, 3)} ${dt.getDate()} ${MONTHS[dt.getMonth()]}` : 'Date TBC';
      p.color(d.outline ? d.ink : d.accent); p.font(10.5, true); doc.text(when, M + 4, y + 5.6 * s);
      p.color(d.muted); p.font(8.5); doc.text(countdown(e.exam_date, today), M + 4, y + 10.2 * s);
      p.color(d.ink); p.font(12, true); p.line(e.code, M + 4 + 34 * s, y + 5.6 * s, W - 2 * M - 40 * s);
      p.font(9); p.line(`${e.start_time || ''}${e.end_time ? '–' + e.end_time : ''}  ·  ${e.venue || 'Venue TBC'}`, M + 4 + 34 * s, y + 10.2 * s, W - 2 * M - 40 * s);
      y += rowH + 2.2 * s;
    }
  }
}

/** A timetable PDF in the chosen design: the week (grid or list) and, if any, the exams. */
export function buildTimetablePdf({ title, subtitle, right = '', sessions, exams = [], design = 'colour' }){
  const { jsPDF } = window.jspdf;
  const d = designById(design);
  sessions = mergeSessions(sessions).filter(s=>toMin(s.start_time) != null); // one entry per class, not per hour slot
  exams = [...exams].sort((a, b)=>(a.exam_date || '').localeCompare(b.exam_date || '') || (a.start_time || '').localeCompare(b.start_time || ''));
  const orientation = d.layout === 'grid' ? 'landscape' : 'portrait';
  const doc = new jsPDF({ orientation, unit:'mm', format:'a4' });
  doc.setProperties({ title:`${title} · ${subtitle}`, creator:'UNESWA Timetable' });
  const p = pen(doc, d);
  if(d.layout === 'grid'){
    drawWeek(doc, d, p, { sessions, title, subtitle, right });
    if(exams.length) drawExams(doc, d, p, { exams, title, subtitle, right, orientation });
  }else drawList(doc, d, p, { sessions, exams, title, subtitle, right });
  footers(doc, d, p);
  return doc;
}

async function save(doc, filename){
  try{
    const how = await savePdf(doc, filename);
    toast(how === 'shared' ? 'PDF ready to save or share' : 'PDF downloaded');
  }catch(err){
    if(!/cancel/i.test(err?.message||'')) toast('Could not export the PDF: '+(err?.message||err));
  }
}

const fileSafe = s=>String(s).trim().replace(/[^A-Za-z0-9.]+/g, '-').replace(/^-|-$/g, '');
const DESIGN_KEY = 'uneswa_pdf_design';
export const savedDesign = ()=>{ try{ return designById(localStorage.getItem(DESIGN_KEY)).id; }catch{ return PDF_DESIGNS[0].id; } };
const keepDesign = id=>{ try{ localStorage.setItem(DESIGN_KEY, id); }catch{} };

/** Asks which design, then saves the PDF. `make(design)` builds the document. */
function choose({ heading, filename, make }){
  document.getElementById('pdfPicker')?.remove();
  const dlg = document.createElement('dialog'); dlg.id = 'pdfPicker'; dlg.className = 'sheet pdfpicker';
  dlg.setAttribute('aria-labelledby', 'pdfTitle');
  const current = savedDesign();
  dlg.innerHTML = `<form method="dialog" class="sheethead"><h2 id="pdfTitle">${heading}</h2><button class="btn secondary small" value="close" aria-label="Close">Close</button></form>
    <div class="pdfbody"><p class="muted" style="margin:0 0 10px;">Pick the look that suits how you use your timetable.</p>
    <div class="pdfdesigns" role="radiogroup" aria-label="PDF design">${PDF_DESIGNS.map(x=>`
      <label class="pdfdesign${x.id === current ? ' on' : ''}" data-design="${x.id}">
        <input type="radio" name="pdfDesign" value="${x.id}" ${x.id === current ? 'checked' : ''}>
        <span class="pdfthumb ${x.layout}" style="background:${x.page};border-color:${x.line};">
          <span class="pdfband" style="background:${x.band || 'transparent'};border-bottom:${x.band ? '0' : `2px solid ${x.ink}`};"></span>
          ${[0, 1, 2, 3].map(i=>{ const [f, s] = x.blocks[i % x.blocks.length]; return `<span class="pdfblk b${i}" style="background:${f};border-left:3px solid ${s};${x.outline ? `outline:1px solid ${x.ink};` : ''}"></span>`; }).join('')}
        </span>
        <span class="pdfname">${x.name}</span><span class="pdfwho">${x.who}</span></label>`).join('')}</div>
    <div class="row" style="margin-top:12px;"><button class="btn terracotta" id="pdfGo" type="button">Download PDF</button></div></div>`;
  document.body.appendChild(dlg);
  dlg.querySelectorAll('input[name=pdfDesign]').forEach(r=>r.addEventListener('change', ()=>{
    dlg.querySelectorAll('.pdfdesign').forEach(l=>l.classList.toggle('on', l.dataset.design === r.value && r.checked));
  }));
  loadJsPdf().catch(()=>{}); // ready by the time a design is chosen
  dlg.querySelector('#pdfGo').onclick = async e=>{
    const id = dlg.querySelector('input[name=pdfDesign]:checked')?.value || current;
    keepDesign(id);
    e.target.disabled = true;
    try{ await loadJsPdf(); }
    catch{ e.target.disabled = false; toast('Could not load the PDF tool. Check your connection and try again.'); return; }
    dlg.close();
    await save(make(id), filename(id));
  };
  dlg.addEventListener('close', ()=>dlg.remove());
  dlg.addEventListener('click', e=>{ if(e.target === dlg) dlg.close(); });
  dlg.showModal();
}

export function exportPdf(student){
  const base = (student.name || student.id).trim().replace(/\s+/g, '-');
  choose({
    heading:'Download your timetable',
    filename:id=>`${base}-timetable${id === 'colour' ? '' : '-' + id}.pdf`,
    make:design=>buildTimetablePdf({
      title:student.name ? `${student.name.split(/\s+/)[0]}’s timetable` : 'My timetable',
      subtitle:[student.id, state.meta.semester].filter(Boolean).join('  ·  '),
      right:state.campuses?.find(c=>c.id === (student.campus_id || state.campusId))?.name || '',
      sessions:mySessions(student), exams:myExams(student), design,
    }),
  });
}

/** Sessions (and exams) on a course, optionally one year: the official timetable for that class. */
export function courseTimetable(programmeId, year){
  const inYear = m=>!year || String(moduleYear(m.code))===String(year);
  const sessions = browsableModules().filter(m=>m.programme_id===programmeId && inYear(m));
  const codes = new Set(sessions.map(m=>m.code));
  const exams = state.exams.filter(e=>e.programme_id===programmeId && codes.has(e.code))
    .sort((a,b)=>(a.exam_date||'').localeCompare(b.exam_date||''));
  return { sessions, exams };
}

export function exportCoursePdf(programmeId, year){
  const { sessions, exams } = courseTimetable(programmeId, year);
  const name = progName(programmeId) + (year ? ` · ${yearLabel(Number(year))}` : '');
  choose({
    heading:'Download this course’s timetable',
    filename:id=>`${fileSafe(progName(programmeId))}${year ? '-year-'+year : ''}-timetable${id === 'colour' ? '' : '-' + id}.pdf`,
    make:design=>buildTimetablePdf({ title:'Class timetable', subtitle:[name, state.meta.semester].filter(Boolean).join('  ·  '), sessions, exams, design }),
  });
}
