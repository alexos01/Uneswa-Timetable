// Finding a class venue on the Kwaluseni campus. Pure, unit tested.
import { PLACES, ROOMS } from './campus-data.js';

export const NAV_CAMPUS = 'kwaluseni';

/** Upper case, punctuation to spaces, single spaces: "Sc.Lec.Th.I" → "SC LEC TH I". */
export const normalVenue = v=>String(v || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();

const hasPhrase = (text, phrase)=>(' ' + text + ' ').includes(' ' + phrase + ' ');

/** Science Lecture Theatre I or II, however the timetable writes it. */
function sltNumber(text){
  const m = /(?:^| )(?:SLT|SC LEC TH|SCI LEC TH|SCIENCE LECTURE THEAT(?:RE|ER)) ?(I{1,2}|[12])(?: |$)/.exec(text);
  if(!m) return 0;
  return m[1] === 'I' || m[1] === '1' ? 1 : 2;
}

/**
 * Classroom numbers: a building letter then digits, however they are written
 * ("G.005", "G005", "G 5", "S.2.55"). G rooms are in the Commerce building (uneswa-nav
 * lists "G Block" as Commerce) and S rooms in the Science block.
 */
const ROOM_PREFIX = { G:'com', S:'science' };
const ROOM_NUMBER = /^([A-Z]) ?(\d+(?: \d+)*)$/;

/**
 * The place and map room a venue names, or null when we cannot tell.
 * Returns { place, room, code } where place or room may be null (a room on the map with no
 * walking directions yet) and code is a classroom number such as "G.005" when there is one.
 * A venue of several rooms ("G005/G006", "MPH & Tent 1") gives the first one we can place.
 */
export function findVenue(venue){
  const parts = String(venue || '').split(/\s*(?:[\/,&;+]|\bAND\b|\bOR\b)\s*/i).filter(Boolean);
  if(parts.length > 1) for(const part of parts){ const hit = findOne(part); if(hit) return hit; }
  return findOne(venue);
}

function findOne(venue){
  const text = normalVenue(venue);
  if(!text || /^(TBC|TBA|NONE|ONLINE)$/.test(text)) return null;

  let room = null;
  const slt = sltNumber(text);
  if(slt) room = ROOMS.find(r=>r.codes.includes(slt === 1 ? 'C6' : 'C5'));
  const num = ROOM_NUMBER.exec(text);
  if(!room && num){
    // A map code such as "E6", "E.6" or "D12".
    const code = num[1] + num[2].replace(/ /g, '');
    if(!num[2].includes(' ')) room = ROOMS.find(r=>r.codes.includes(code)) || null;
  }
  if(!room){
    const code = text.split(' ').find(t=>/^[A-E]\d{1,2}A?$/.test(t)); // "E6" inside a longer venue
    if(code) room = ROOMS.find(r=>r.codes.includes(code)) || null;
  }

  let place = null;
  if(num && ROOM_PREFIX[num[1]] && !room){
    place = PLACES.find(p=>p.id === ROOM_PREFIX[num[1]]);
    return { place, room:null, code:String(venue).trim() };
  }
  if(/(?:^| )N ?[123](?: |$)/.test(text)) place = PLACES.find(p=>p.id === 'n_class');
  if(!place){
    // Longest alias first, so "SCIENCE LECTURE THEATRE" wins over a shorter word inside it.
    let best = 0;
    for(const p of PLACES) for(const a of p.aliases){
      if(a.length > best && hasPhrase(text, a)){ best = a.length; place = p; }
    }
  }
  if(!place && room?.place) place = PLACES.find(p=>p.id === room.place) || null;
  if(!place && !room) return null;
  return { place, room };
}

/** Whether to offer directions: only on Kwaluseni, the campus the photos and map are of. */
export const navAvailable = campusId=>!campusId || campusId === NAV_CAMPUS;

/**
 * What a search box finds: { places, rooms }. Places whose name starts with the text come first.
 * Rooms are map entries (such as "E6 Old Lecture Theatre") that are not already a place listed.
 */
export function searchPlaces(q){
  const t = normalVenue(q);
  if(!t) return { places:PLACES.slice(), rooms:[] };
  const starts = [], within = [];
  for(const p of PLACES){
    const hay = [p.name, p.short, ...p.aliases].map(normalVenue);
    if(hay.some(h=>h.startsWith(t))) starts.push(p);
    else if(hay.some(h=>h.includes(t)) || normalVenue(p.desc).includes(t)) within.push(p);
  }
  const places = [...starts, ...within];
  const rooms = ROOMS.filter(r=>r.codes.length && !places.some(p=>p.id === r.place)
    && (r.codes.includes(t) || normalVenue(r.name).includes(t)));
  return { places, rooms };
}

export { PLACES, ROOMS };
