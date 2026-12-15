// A small iCalendar (.ics) reader, enough for calendar exports such as Moodle's. Pure, unit tested.
// Times written in UTC (a trailing Z) become the reader's local time; times with no Z are taken as local.
const unfold = text=>String(text || '').replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');
const unescape = v=>String(v || '').replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
const p2 = n=>String(n).padStart(2, '0');

/** "20261216T083000Z" or "20261216" or "20261216T083000" → { iso, time, allDay, ms } or null. */
export function parseIcsDate(value){
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(String(value || '').trim());
  if(!m) return null;
  const [, y, mo, d, h, mi, , z] = m;
  if(h === undefined) return { iso:`${y}-${mo}-${d}`, time:'', allDay:true, ms:new Date(+y, +mo - 1, +d).getTime() };
  const date = z ? new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi)) : new Date(+y, +mo - 1, +d, +h, +mi);
  return { iso:`${date.getFullYear()}-${p2(date.getMonth() + 1)}-${p2(date.getDate())}`, time:`${p2(date.getHours())}:${p2(date.getMinutes())}`, allDay:false, ms:date.getTime() };
}

/** Events in an .ics text: [{ uid, summary, description, categories, url, start, end }] (start/end from parseIcsDate). */
export function parseIcs(text){
  const out = [];
  let cur = null;
  for(const raw of unfold(text).split('\n')){
    const line = raw.trimEnd();
    if(line === 'BEGIN:VEVENT'){ cur = { props:{} }; continue; }
    if(line === 'END:VEVENT'){
      if(cur){
        const p = cur.props, start = parseIcsDate(p.DTSTART);
        if(start) out.push({ uid:p.UID || '', summary:unescape(p.SUMMARY), description:unescape(p.DESCRIPTION), categories:unescape(p.CATEGORIES), url:p.URL || '', start, end:parseIcsDate(p.DTEND) });
      }
      cur = null; continue;
    }
    if(!cur) continue;
    const i = line.indexOf(':');
    if(i < 1) continue;
    const name = line.slice(0, i).split(';')[0].toUpperCase();
    if(!(name in cur.props)) cur.props[name] = line.slice(i + 1);
  }
  return out;
}
