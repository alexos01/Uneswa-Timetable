// Making next semester's timetable from an earlier one. Pure, unit tested; js/views/admin-make.js is the screen.
// A class here is one meeting as people think of it: a three-hour lab shared by four courses is one
// class, though public.modules stores it as twelve rows (one per hour and course).
//   { id, code, day, start, end, venue, lecturer, auto, progs:[programme ids], skip, was }
// auto: the lecturer was filled in by the app, so it may be changed again. skip: left out until someone
// chooses its new module code. was: the code it had in the earlier timetable.

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
export const HOURS = ['07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];
const CLOSE = 17 * 60 + 50; // the last class of the day ends at 17:50

export const toMin = t=>{ const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? m[1] * 60 + Number(m[2]) : null; };
export const toTime = n=>`${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
export const baseCode = code=>String(code || '').replace(/\s*\(.*\)$/, '');
const streamOf = code=>/\((.*)\)$/.exec(code || '')?.[1] || '';
const yearOf = code=>/^[A-Z]+(\d)/.exec(code || '')?.[1] || '';
const subject = code=>/^[A-Z]+/.exec(code || '')?.[0] || '';
const roomKey = v=>{ const s = String(v || '').trim().toLowerCase(); return /^(tbc|tba|-|)$/.test(s) ? '' : s; };
const nameKey = v=>String(v || '').trim().toLowerCase();
const endOf = c=>{ const s = toMin(c.start), e = toMin(c.end); return e != null && e > s ? e : s + 50; };

/** Stored rows (one per hour and course) as classes. */
export function classesFrom(rows){
  const slots = new Map();
  for(const r of rows){
    const k = [r.code, r.day, r.start_time, r.end_time, r.venue || '', r.lecturer || ''].join('|');
    const c = slots.get(k) || slots.set(k, { code:r.code, day:r.day, start:r.start_time, end:r.end_time, venue:r.venue || '', lecturer:r.lecturer || '', progs:new Set() }).get(k);
    if(r.programme_id) c.progs.add(r.programme_id);
  }
  const open = new Map(), out = [];
  for(const c of [...slots.values()].sort((a, b)=>(toMin(a.start) ?? 0) - (toMin(b.start) ?? 0))){
    c.progs = [...c.progs].sort();
    const k = [c.code, c.day, c.venue, c.lecturer, c.progs].join('|'), before = open.get(k);
    // 09:00-09:50 then 10:00-10:50 is one class. Odd times are kept as they are, so nothing is lost.
    if(before && toMin(c.start) === toMin(before.end) + 10 && toMin(c.end) - toMin(c.start) === 50 && (toMin(before.end) - toMin(before.start)) % 60 === 50) before.end = c.end;
    else { open.set(k, c); out.push(c); }
  }
  return out.map((c, i)=>({ id:'c' + (i + 1), ...c }));
}

/** Classes as rows for public.modules: 50 minutes each, on the hour, one per course. */
export function rowsFrom(classes){
  const rows = [];
  for(const c of classes){
    if(c.skip) continue;
    const s = toMin(c.start), e = toMin(c.end), n = (e - s) % 60 === 50 ? (e - s + 10) / 60 : 1;
    for(let i = 0; i < Math.max(1, n); i++) for(const programme_id of c.progs)
      rows.push({ code:c.code, day:c.day, start_time:n > 1 ? toTime(s + i * 60) : c.start, end_time:n > 1 ? toTime(s + i * 60 + 50) : c.end, venue:c.venue || null, lecturer:c.lecturer || null, programme_id });
  }
  return rows;
}

/** The same week with every module swapped for its other-semester partner (LAW303 for LAW304), when `known(code)`
    says the Calendar has it. Projects (codes ending 99) run all year and stay. The rest are set aside with skip. */
export function nextSemester(classes, known){
  const odd = c=>Number(baseCode(c.code).slice(-1)) % 2 === 1;
  const step = classes.filter(odd).length * 2 >= classes.length ? 1 : -1; // odd codes are first semester
  return classes.map(c=>{
    const m = /^([A-Z]+)(\d+)(.*)$/.exec(c.code), next = { ...c, lecturer:'', auto:true, was:c.code };
    if(m && m[2].endsWith('99')) return next;
    const code = m && (odd(c) === (step === 1)) ? m[1] + String(Number(m[2]) + step).padStart(m[2].length, '0') : '';
    return code && known(code) ? { ...next, code:code + m[3] } : { ...next, skip:true };
  });
}

/* Lecturers: { id, name, codes:[module codes], busy:[{ day, start, end }] }. A code without a stream covers all its streams. */
export const teaches = (l, code)=>l.codes.includes(code) || l.codes.includes(baseCode(code));
const overlaps = (a, b)=>a.day === b.day && toMin(a.start) < endOf(b) && toMin(b.start) < endOf(a);
export const isAway = (l, slot)=>(l.busy || []).some(b=>overlaps(b, slot));

/** Classes looked up by room, lecturer and course year, so checking one slot does not read the whole timetable. */
function index(classes){
  const maps = { room:new Map(), lecturer:new Map(), group:new Map() };
  const each = (c, f)=>{
    if(c.skip || toMin(c.start) == null) return;
    if(roomKey(c.venue)) f(maps.room, roomKey(c.venue) + '|' + c.day);
    if(nameKey(c.lecturer)) f(maps.lecturer, nameKey(c.lecturer) + '|' + c.day);
    for(const p of c.progs) f(maps.group, p + '|' + yearOf(c.code) + '|' + c.day);
  };
  const add = c=>each(c, (m, k)=>(m.get(k) || m.set(k, new Set()).get(k)).add(c));
  const drop = c=>each(c, (m, k)=>m.get(k)?.delete(c));
  classes.forEach(add);
  const hits = (map, key, slot)=>[...(map.get(key) || [])].filter(x=>x.id !== slot.id && overlaps(x, slot));
  return { add, drop,
    room:slot=>roomKey(slot.venue) ? hits(maps.room, roomKey(slot.venue) + '|' + slot.day, slot) : [],
    lecturer:slot=>nameKey(slot.lecturer) ? hits(maps.lecturer, nameKey(slot.lecturer) + '|' + slot.day, slot) : [],
    group:slot=>new Set(slot.progs.flatMap(p=>hits(maps.group, p + '|' + yearOf(slot.code) + '|' + slot.day, slot))),
  };
}
/** Taught together on purpose: the same room and time, for streams of one module or by one lecturer. */
const together = (a, b)=>roomKey(a.venue) && roomKey(a.venue) === roomKey(b.venue) && a.start === b.start
  && (baseCode(a.code) === baseCode(b.code) || (nameKey(a.lecturer) && nameKey(a.lecturer) === nameKey(b.lecturer)));
/** Other modules of the same course and year at this time. Many are options students choose between, so this only guides suggestions. */
const studentOverlaps = (ix, slot)=>new Set([...ix.group(slot)].filter(x=>!(baseCode(x.code) === baseCode(slot.code) && streamOf(x.code) !== streamOf(slot.code))).map(x=>x.code)).size;

/** Problems someone must sort out: a lecturer in two places, two classes in one room, a lecturer who is away.
    `accepted` holds the keys of those an admin chose to keep. */
export function findClashes(classes, lecturers, accepted = []){
  const ix = index(classes), byName = new Map(lecturers.map(l=>[nameKey(l.name), l])), seen = new Set(accepted), out = [];
  const add = (type, a, b)=>{
    const key = [type, ...[a.id, b?.id].filter(Boolean).sort(), a.day, a.start].join('|');
    if(!seen.has(key)){ seen.add(key); out.push({ key, type, a, b }); }
  };
  for(const c of classes){
    if(c.skip) continue;
    const later = x=>toMin(x.start) < toMin(c.start) || (x.start === c.start && x.id < c.id); // report each pair once
    for(const x of ix.lecturer(c)) if(later(x) && !together(c, x)) add('lecturer', c, x);
    for(const x of ix.room(c)) if(later(x) && !together(c, x)) add('room', c, x);
    const l = byName.get(nameKey(c.lecturer));
    if(l && isAway(l, c)) add('away', c);
  }
  return out;
}

/** Rooms this module, then its subject, already uses: the nearest thing to knowing what size and kind of room it needs. */
function usualRooms(classes, cls){
  const own = new Map(), near = new Map();
  for(const c of classes) if(roomKey(c.venue) && !/\s.*\s/.test(c.venue.trim().replace(/room\s*/i, ''))){
    const m = baseCode(c.code) === baseCode(cls.code) || (cls.was && c.was === cls.was) ? own : subject(c.code) === subject(cls.code) ? near : null;
    if(m) m.set(c.venue, (m.get(c.venue) || 0) + 1);
  }
  const most = m=>[...m].sort((a, b)=>b[1] - a[1]).map(x=>x[0]);
  return [...new Set([cls.venue, ...most(own), ...most(near)])].filter(roomKey);
}

function findSlots(classes, ix, lecturers, cls, limit = 8){
  const l = lecturers.find(x=>nameKey(x.name) === nameKey(cls.lecturer)), len = endOf(cls) - toMin(cls.start);
  const rooms = usualRooms(classes, cls), out = [];
  for(const day of DAYS) for(const start of HOURS){
    const slot = { ...cls, day, start, end:toTime(toMin(start) + len) };
    if(toMin(slot.end) > CLOSE || (l && isAway(l, slot)) || ix.lecturer(slot).length) continue;
    const at = rooms.findIndex(venue=>!ix.room({ ...slot, venue }).length);
    if(at < 0 && rooms.length) continue;
    slot.venue = rooms[at] || cls.venue;
    if(day === cls.day && start === cls.start && slot.venue === cls.venue) continue;
    const overlap = studentOverlaps(ix, slot);
    out.push({ day, start, end:slot.end, venue:slot.venue, overlap,
      score:overlap * 20 + Math.min(at, 8) + (day === cls.day ? 0 : 6) + Math.abs(toMin(start) - toMin(cls.start)) / 60 + (start === '07:00' || start === '17:00' ? 3 : 0) });
  }
  return out.sort((a, b)=>a.score - b.score).slice(0, limit);
}
/** Free slots for one class, best first: its lecturer is free, and so is a room the module or subject uses.
    `overlap` counts other modules of the same course and year at that time. */
export const suggestSlots = (classes, lecturers, cls, limit)=>findSlots(classes, index(classes), lecturers, cls, limit);
export const overlapNow = (classes, cls)=>studentOverlaps(index(classes), cls);

/** Gives each class a lecturer who teaches the module, preferring one who is free then and has less to teach.
    Lecturers an admin chose by hand are kept. */
export function fillLecturers(classes, lecturers){
  const out = classes.map(c=>c.lecturer && !c.auto ? c : { ...c, lecturer:'', auto:true });
  const ix = index(out), load = new Map();
  const hours = c=>Math.ceil((endOf(c) - toMin(c.start)) / 60);
  const work = (c, sign = 1)=>load.set(nameKey(c.lecturer), (load.get(nameKey(c.lecturer)) || 0) + sign * hours(c));
  out.forEach(c=>{ if(c.lecturer && !c.skip) work(c); });
  for(const c of out){
    if(c.skip || c.lecturer) continue;
    const best = lecturers.filter(l=>teaches(l, c.code)).map(l=>{
      const taken = isAway(l, c) || ix.lecturer({ ...c, lecturer:l.name }).some(x=>!together({ ...c, lecturer:l.name }, x));
      return { l, rank:(taken ? 1000 : 0) + (load.get(nameKey(l.name)) || 0) };
    }).sort((a, b)=>a.rank - b.rank)[0];
    if(!best) continue;
    ix.drop(c); c.lecturer = best.l.name; ix.add(c); work(c);
  }
  return out;
}

/** Sorts out what it can: another free lecturer for the module, or the nearest free slot that gives students no new
    overlap. The class that affects fewer courses moves. Returns { classes, changes:[{ id, code, from, to }] }. */
export function fixClashes(classes, lecturers, accepted = []){
  const out = classes.map(c=>({ ...c })), byId = new Map(out.map(c=>[c.id, c])), ix = index(out), changes = [];
  const say = c=>`${c.day.slice(0, 3)} ${c.start}, ${c.venue || 'no room'}${c.lecturer ? ', ' + c.lecturer : ''}`;
  const apply = (c, patch)=>{ const from = say(c); ix.drop(c); Object.assign(c, patch); ix.add(c); changes.push({ id:c.id, code:c.code, from, to:say(c) }); };
  for(const clash of findClashes(out, lecturers, accepted)){
    const a = byId.get(clash.a.id), b = clash.b && byId.get(clash.b.id);
    // An earlier change may have settled this one already.
    if(b ? !(overlaps(a, b) && !together(a, b) && (clash.type === 'room' ? roomKey(a.venue) === roomKey(b.venue) : nameKey(a.lecturer) === nameKey(b.lecturer))) : !lecturers.some(l=>nameKey(l.name) === nameKey(a.lecturer) && isAway(l, a))) continue;
    for(const c of [a, b].filter(Boolean).sort((x, y)=>x.progs.length - y.progs.length || endOf(x) - toMin(x.start) - endOf(y) + toMin(y.start))){
      const other = clash.type !== 'room' && c.auto && lecturers.find(l=>teaches(l, c.code) && nameKey(l.name) !== nameKey(c.lecturer) && !isAway(l, c) && !ix.lecturer({ ...c, lecturer:l.name }).length);
      if(other){ apply(c, { lecturer:other.name }); break; }
      const now = studentOverlaps(ix, c), slot = findSlots(out, ix, lecturers, c, 60).find(s=>s.overlap <= now);
      if(slot){ apply(c, { day:slot.day, start:slot.start, end:slot.end, venue:slot.venue }); break; }
    }
  }
  return { classes:out, changes };
}

/** A lecturer's week for a grid: { 'Monday|08:00': { away, classes:[...] } } for every hour. */
export function lecturerWeek(l, classes){
  const mine = classes.filter(c=>!c.skip && nameKey(c.lecturer) === nameKey(l.name)), week = {};
  for(const day of DAYS) for(const start of HOURS){
    const slot = { day, start, end:toTime(toMin(start) + 50) };
    week[day + '|' + start] = { away:isAway(l, slot), classes:mine.filter(c=>overlaps(c, slot)) };
  }
  return week;
}
/** Hours a lecturer is away, turned on or off one at a time and stored as ranges. */
export function toggleAway(busy, day, start){
  const on = new Set();
  for(const d of DAYS) for(const h of HOURS) if(isAway({ busy }, { day:d, start:h, end:toTime(toMin(h) + 50) })) on.add(d + '|' + h);
  const k = day + '|' + start; if(!on.delete(k)) on.add(k);
  return ranges(on);
}
function ranges(on){
  const out = [];
  for(const day of DAYS){ let cur = null; for(const h of HOURS){
    if(!on.has(day + '|' + h)){ cur = null; continue; }
    if(cur) cur.end = toTime(toMin(h) + 60); else out.push(cur = { day, start:h, end:toTime(toMin(h) + 60) });
  } }
  return out;
}
/** "Mon 08:00-12:00; Fri" as busy ranges, and what could not be read. */
export function parseAway(text){
  const busy = [], bad = [];
  for(const part of String(text || '').split(/[;\n]/).map(s=>s.trim()).filter(Boolean)){
    const m = /^([a-z]+)\.?\s*(?:(\d{1,2})(?:[:h.](\d{2}))?\s*(?:-|–|to)\s*(\d{1,2})(?:[:h.](\d{2}))?)?$/i.exec(part);
    const day = m && m[1].length > 2 && DAYS.find(d=>d.toLowerCase().startsWith(m[1].toLowerCase()) || m[1].toLowerCase() === 'thurs' && d === 'Thursday');
    const start = m?.[2] ? toTime(m[2] * 60 + Number(m[3] || 0)) : '07:00', end = m?.[4] ? toTime(m[4] * 60 + Number(m[5] || 0)) : '18:00';
    if(day && start < end && end <= '24:00') busy.push({ day, start, end }); else bad.push(part);
  }
  return { busy, bad };
}
export const awayText = busy=>(busy || []).map(b=>b.start <= '07:00' && b.end >= '18:00' ? b.day.slice(0, 3) : `${b.day.slice(0, 3)} ${b.start}-${b.end}`).join('; ');

/** Reads the "who teaches what" file: Module, Title, Lecturer, Not available. Several lecturers may share a module, split by ";".
    Returns { lecturers, errors }, one entry per lecturer. */
export function lecturerRows(table){
  const head = (table[0] || []).map(h=>h.toLowerCase().trim()), col = (...names)=>head.findIndex(h=>names.includes(h));
  const at = { code:col('module', 'code', 'module code'), name:col('lecturer', 'name'), away:col('not available', 'away', 'busy') };
  if(at.code < 0 || at.name < 0) return { lecturers:[], errors:['The first row needs columns called Module and Lecturer.'] };
  const by = new Map(), errors = [];
  table.slice(1).forEach((r, i)=>{
    const code = (r[at.code] || '').toUpperCase().replace(/\s+/g, ''), away = parseAway(at.away < 0 ? '' : r[at.away]);
    if(away.bad.length) errors.push(`Line ${i + 2}: "${away.bad.join('; ')}" is not a time like Mon 08:00-12:00`);
    for(const name of (r[at.name] || '').split(/[;\/]/).map(s=>s.trim().replace(/\s+/g, ' ')).filter(Boolean)){
      const l = by.get(nameKey(name)) || by.set(nameKey(name), { name:name.slice(0, 140), codes:[], busy:[] }).get(nameKey(name));
      if(code && !l.codes.includes(code)) l.codes.push(code);
      for(const b of away.busy) if(!l.busy.some(x=>x.day === b.day && x.start === b.start && x.end === b.end)) l.busy.push(b);
    }
  });
  return { lecturers:[...by.values()], errors };
}

/** What publishing would change. Rows keep their ids where they can, so students who ticked a class that only
    moved keep it. Returns { insert:[rows], update:[rows with ids], remove:[ids], same } */
export function publishDiff(live, wanted){
  const group = r=>r.programme_id + '|' + r.code, same = r=>[r.day, r.start_time, r.end_time, r.venue || '', r.lecturer || ''].join('|');
  const time = r=>r.day + '|' + r.start_time, order = (a, b)=>DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || String(a.start_time).localeCompare(String(b.start_time));
  const by = new Map(), get = k=>by.get(k) || by.set(k, { live:[], want:[] }).get(k);
  live.forEach(r=>get(group(r)).live.push(r)); wanted.forEach(r=>get(group(r)).want.push(r));
  const out = { insert:[], update:[], remove:[], same:0 };
  for(const g of by.values()){
    g.live.sort(order); g.want.sort(order);
    for(const key of [same, time, ()=>'']){
      const free = new Map(); g.live.forEach(r=>(free.get(key(r)) || free.set(key(r), []).get(key(r))).push(r));
      g.want = g.want.filter(w=>{
        const r = free.get(key(w))?.shift(); if(!r) return true;
        g.live.splice(g.live.indexOf(r), 1);
        if(key === same) out.same++; else out.update.push({ ...w, id:r.id });
        return false;
      });
    }
    out.insert.push(...g.want); out.remove.push(...g.live.map(r=>r.id));
  }
  return out;
}
