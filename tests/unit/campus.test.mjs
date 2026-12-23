import { test } from 'node:test';
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { findVenue, normalVenue, searchPlaces, navAvailable, PLACES, ROOMS } from '../../js/lib/campus.js';

const root = fileURLToPath(new URL('../..', import.meta.url));
const placeOf = v=>findVenue(v)?.place?.id ?? null;
const roomOf = v=>findVenue(v)?.room?.label ?? null;

test('venues are normalised before matching', ()=>{
  assert.equal(normalVenue(' Sc.Lec.Th.I '), 'SC LEC TH I');
  assert.equal(normalVenue('MPH, Hall 2'), 'MPH HALL 2');
});

test('venues written the way the timetable writes them find their building', ()=>{
  assert.equal(placeOf('MPH'), 'mph');
  assert.equal(placeOf('MPH, Hall 2'), 'mph');
  assert.equal(placeOf('Multi-purpose hall'), 'mph');
  assert.equal(placeOf('SC.LEC.TH.I'), 'slt');
  assert.equal(placeOf('SLT 2'), 'slt');
  assert.equal(placeOf('Tent 2'), 'tents');
  assert.equal(placeOf('N2'), 'n_class');
  assert.equal(placeOf('N 3'), 'n_class');
  assert.equal(placeOf('Commerce LT'), 'com');
  assert.equal(placeOf('MFAC 101'), 'mfac');
  assert.equal(placeOf('Library'), 'library');
});

test('Science Lecture Theatre I and II point at their own rooms on the map', ()=>{
  assert.equal(roomOf('SC.LEC.TH.I'), 'C6');
  assert.equal(roomOf('SC.LEC.TH.II'), 'C5');
  assert.equal(roomOf('SLT 1'), 'C6');
  assert.equal(roomOf('SLT'), null);
});

test('a map code finds the room, and its building when there are directions to it', ()=>{
  assert.deepEqual([placeOf('E6'), roomOf('E6')], [null, 'E6']);
  assert.equal(roomOf('E12'), 'E11/12');
  assert.deepEqual([placeOf('A4'), roomOf('A4')], ['mph', 'A4']);
});

test('unknown, vague or missing venues offer nothing rather than a wrong building', ()=>{
  for(const v of ['', null, 'TBC', 'tba', 'Hall', 'LAB 1', 'M', 'Other course', 'Science', 'C.1.05', 'X12'])
    assert.equal(findVenue(v), null, `venue ${JSON.stringify(v)}`);
});

test('words inside other words do not match', ()=>{
  assert.equal(placeOf('COMPUTER LAB'), null); // not Commerce
  assert.equal(placeOf('LIBRARIAN OFFICE'), null);
});

test('directions are offered on Kwaluseni only', ()=>{
  assert.equal(navAvailable('kwaluseni'), true);
  assert.equal(navAvailable(''), true); // a database without campuses is Kwaluseni
  assert.equal(navAvailable('luyengo'), false);
});

test('search finds places by name or short name, and map rooms by code or name', ()=>{
  assert.equal(searchPlaces('').places.length, PLACES.length);
  assert.equal(searchPlaces('lib').places[0].id, 'library');
  assert.equal(searchPlaces('slt').places[0].id, 'slt');
  assert.deepEqual(searchPlaces('law').rooms.map(r=>r.label), ['E11/12']);
  assert.deepEqual(searchPlaces('library').rooms, []); // D12 is the Library place already listed
});

test('every place has steps, and every photo and the map exist', async ()=>{
  await access(root + 'campus/map.webp');
  for(const p of PLACES){
    assert.ok(p.steps.length > 0, p.id);
    assert.ok(p.aliases.length > 0, p.id);
    for(const ph of p.photos) await access(`${root}campus/photos/${ph}.webp`).catch(()=>assert.fail(`missing photo ${ph} for ${p.id}`));
  }
  for(const r of ROOMS){
    assert.ok(r.x > 0 && r.x < 100 && r.y > 0 && r.y < 100, r.label);
    if(r.place) assert.ok(PLACES.some(p=>p.id === r.place), r.label);
  }
});

test('classroom numbers find their building however they are written', ()=>{
  for(const v of ['G.005', 'G005', 'g 005', 'G.1', 'G.020', 'G005/G006', 'G005 / G006', 'G.005, G.006'])
    assert.equal(placeOf(v), 'com', v);
  assert.equal(placeOf('S.2.55'), 'science');
  assert.equal(placeOf('S255'), 'science');
  assert.equal(findVenue('G005/G006').code, 'G005');
  assert.equal(findVenue('G.005').code, 'G.005');
});

test('map codes may be written with a dot or space', ()=>{
  assert.equal(roomOf('E.6'), 'E6');
  assert.equal(roomOf('E 6'), 'E6');
  assert.equal(roomOf('e6'), 'E6');
});

test('a venue of several rooms uses the first one we can place', ()=>{
  assert.equal(placeOf('MPH & Tent 1'), 'mph');
  assert.equal(placeOf('LAB 1 / MPH'), 'mph');
  assert.equal(placeOf('Tent 1 or Tent 2'), 'tents');
  assert.equal(findVenue('LAB 1 / LAB 2'), null);
});
