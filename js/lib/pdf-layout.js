/* Timetable PDF: the designs students can choose from, and the layout maths behind them.
   Pure functions only, so they can be tested without a browser or jsPDF. */

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Module colours: [fill, stripe, text on fill]. Fills are light so dark text reads on them;
    neighbouring codes get colours far apart on the wheel. */
const BRIGHT = [
  ['#DCEFE3', '#2F7D52', '#12301F'], ['#FBE3D4', '#C1552E', '#3D1A0C'], ['#DDE8F7', '#2F5F9E', '#0F2340'],
  ['#F6EBC8', '#A87C12', '#3A2B05'], ['#EBDDF5', '#7A4AA8', '#2A1440'], ['#D6F0EE', '#21817A', '#0B2E2B'],
  ['#F8DDE5', '#B23A5E', '#3E0F1E'], ['#E6EBD3', '#6B7F2A', '#252C0C'], ['#E0E2F6', '#4C55A8', '#151A42'],
  ['#F4E0CC', '#9A5B22', '#35200A'],
];
/** On dark pages the blocks are deep and the text light. */
const DEEP = [
  ['#1E4A33', '#6FD39C', '#E8F6EE'], ['#5A2A17', '#F29A6E', '#FBEAE0'], ['#203D63', '#7FB0F0', '#E6EFFB'],
  ['#4D3D0E', '#E8C25A', '#FAF1D6'], ['#3B2556', '#C29AF0', '#F2E9FB'], ['#134542', '#6ED6CB', '#E2F7F5'],
  ['#5A1C30', '#F08AAA', '#FBE5EC'], ['#36401A', '#B8CC6A', '#F1F5E1'], ['#272B5C', '#9AA2F0', '#E8E9FB'],
  ['#4F3015', '#E3A46A', '#F8EBDD'],
];

export const PDF_DESIGNS = [
  { id:'colour', name:'Colourful week', who:'Your whole week at a glance, a colour for each module. Best on screen or a colour printer.',
    layout:'grid', scale:1, page:'#FBFCFA', ink:'#132920', muted:'#5B6B63', line:'#E3ECE6', band:'#1F3D2E', bandInk:'#F1F5F2', accent:'#C1552E', blocks:BRIGHT, outline:false, dayFill:'#E3ECE6', dayInk:'#132920', zebra:'#F3F7F4' },
  { id:'print', name:'Ink saver', who:'Black and white with no shading, light on ink. For printing at the campus print shop.',
    layout:'grid', scale:1, page:'#FFFFFF', ink:'#111111', muted:'#555555', line:'#BBBBBB', band:null, bandInk:'#111111', accent:'#111111',
    blocks:[['#FFFFFF', '#111111', '#111111']], outline:true, dayFill:null, dayInk:'#111111', zebra:null },
  { id:'night', name:'Night', who:'Dark pages that are easy on the eyes when you check your phone late at night.',
    layout:'grid', scale:1, page:'#0F1F18', ink:'#E8F0EA', muted:'#9FB3A8', line:'#24382E', band:'#163126', bandInk:'#E8F0EA', accent:'#D9A441', blocks:DEEP, outline:false, dayFill:'#1E3D30', dayInk:'#E8F0EA', zebra:'#132820' },
  { id:'list', name:'Day by day', who:'Each day as a list in time order, on a tall page. Easy to read on a phone.',
    layout:'list', scale:1, page:'#FBFCFA', ink:'#132920', muted:'#5B6B63', line:'#E3ECE6', band:'#1F3D2E', bandInk:'#F1F5F2', accent:'#C1552E', blocks:BRIGHT, outline:false },
  { id:'large', name:'Large print', who:'Big text and strong contrast, one day after another, for anyone who finds small print hard to read.',
    layout:'list', scale:1.4, page:'#FFFFFF', ink:'#000000', muted:'#333333', line:'#999999', band:'#000000', bandInk:'#FFFFFF', accent:'#000000',
    blocks:BRIGHT.map(([, stripe])=>['#FFFFFF', stripe, '#000000']), outline:true },
];
export const designById = id=>PDF_DESIGNS.find(d=>d.id === id) || PDF_DESIGNS[0];

export const toMin = t=>{ const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
export const hex = h=>[1, 3, 5].map(i=>parseInt(h.slice(i, i + 2), 16));

/** Weekdays always; Saturday and Sunday only when something happens on them. */
export function daysShown(sessions){
  const used = new Set(sessions.map(s=>s.day));
  return WEEK.filter((d, i)=>i < 5 || used.has(d));
}

/** Whole hours around the earliest start and latest end, at least 08:00 to 17:00. */
export function hourRange(sessions){
  let lo = 8 * 60, hi = 17 * 60;
  for(const s of sessions){
    const a = toMin(s.start_time), b = toMin(s.end_time) ?? (a != null ? a + 50 : null);
    if(a != null) lo = Math.min(lo, a);
    if(b != null) hi = Math.max(hi, b);
  }
  return { from:Math.floor(lo / 60), to:Math.min(24, Math.ceil(hi / 60)) };
}

/** One colour per module code, stable for the same set of codes. */
export function colourFor(design, codes){
  const sorted = [...new Set(codes)].sort();
  const map = new Map(sorted.map((c, i)=>[c, design.blocks[i % design.blocks.length]]));
  return code=>map.get(code) || design.blocks[0];
}

/** Places the sessions of one day side by side where they overlap: each gets a lane and the number
    of lanes in its cluster, so a block's width is the column's divided by `lanes`. */
export function lanes(sessions){
  const items = sessions.map(s=>({ s, a:toMin(s.start_time) ?? 0, b:toMin(s.end_time) ?? ((toMin(s.start_time) ?? 0) + 50) }))
    .sort((x, y)=>x.a - y.a || x.b - y.b || String(x.s.code).localeCompare(String(y.s.code)));
  const out = [];
  let cluster = [], clusterEnd = -1;
  const close = ()=>{ const n = Math.max(1, ...cluster.map(c=>c.lane + 1)); cluster.forEach(c=>{ c.lanes = n; out.push(c); }); cluster = []; };
  for(const it of items){
    if(cluster.length && it.a >= clusterEnd) close();
    const busy = new Set(cluster.filter(c=>c.b > it.a).map(c=>c.lane));
    let lane = 0; while(busy.has(lane)) lane++;
    cluster.push({ ...it, lane });
    clusterEnd = Math.max(clusterEnd, it.b);
  }
  if(cluster.length) close();
  return out.map(({ s, a, b, lane, lanes })=>({ session:s, start:a, end:b, lane, lanes }));
}

/** "in 12 days", "tomorrow", "today" or "" (past or no date), from `today` as YYYY-MM-DD. */
export function countdown(date, today){
  if(!date || !today) return '';
  const days = Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86400000);
  if(Number.isNaN(days) || days < 0) return '';
  return days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;
}

/** Sessions grouped by day in time order, for the list designs. Days with nothing are left out. */
export function byDay(sessions){
  return WEEK.map(day=>({ day, items:sessions.filter(s=>s.day === day).sort((a, b)=>(toMin(a.start_time) ?? 0) - (toMin(b.start_time) ?? 0) || String(a.code).localeCompare(String(b.code))) }))
    .filter(d=>d.items.length);
}
