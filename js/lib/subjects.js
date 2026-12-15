// A colour for every module code, so a subject looks the same everywhere. Pure, unit tested.
// The palette sits beside the app's own green (study), terracotta (exams) and mustard.
export const PALETTE = [
  { bg:'#F5E6C2', line:'#D9A441' }, // mustard
  { bg:'#DCE8F5', line:'#5B8DB8' }, // blue
  { bg:'#EBDDF0', line:'#9A6BB0' }, // plum
  { bg:'#D4EEEE', line:'#3F9A9A' }, // teal
  { bg:'#F6DCE4', line:'#C4688A' }, // rose
  { bg:'#EADFD0', line:'#A68058' }, // clay
  { bg:'#E1E5EC', line:'#6B7A99' }, // slate
  { bg:'#E8EDCB', line:'#8A9A3B' }, // olive
];
const hash = s=>{ let h = 5381; for(const c of s) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return h; };

/** Map of code -> { bg, line }. Each code gets its own colour while there are free ones,
    starting from a colour picked by the code itself so it rarely changes as modules are added. */
export function colorsFor(codes){
  const list = [...new Set((codes || []).filter(Boolean))].sort();
  const used = new Set(), out = new Map();
  for(const code of list){
    let i = hash(code) % PALETTE.length;
    if(used.size < PALETTE.length) while(used.has(i)) i = (i + 1) % PALETTE.length;
    used.add(i); out.set(code, PALETTE[i]);
  }
  return out;
}
export const colorOf = (map, code)=>map.get(code) || PALETTE[0];
