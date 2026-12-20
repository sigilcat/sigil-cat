// The save code (e1219-31): progress carried by hand to another browser, device or address. Two forms:
//   shortCode(save)   30 letters and numbers, six groups of five: finds, achievements, bonks, what he owns. No places.
//   fileText(save)    SC1.<length>.<check>.<data>: the whole saved value, for a file
//   readCode(text)    { ok, kind: 'code' | 'file', save, tally } or { bad: 'empty' | 'cut' | 'typo' | 'short' | 'not', ... }
// A code written down today must work for good. So the lists below are a fixed order of slots, not the game's lists:
// add a new find, achievement or thing at the END of its list (checks/save-code.test.mjs fails until it has a slot), and
// never move, rename or remove an entry. A retired one keeps its slot. The test also keeps codes made on 2026-12-19.
const FINDS = 'butter circle bolt loaf glass box eyes hat fork noscope blastoff paradox fling harp bite whisper bird'.split(' ');
const ACHS = ('butter circle bolt loaf cup box eyes hat fork fluent scribble bonk-1 bonk-100 bonk-500 bonk-1000 bonk-10000 lucky spin purr bite '
  + 'whisper noscope harp void blastoff paradox fling buttaman shelf board rack dressup light charged collector curator milk baker birthday '
  + 'recycle birdwatch flappy pipes lostgame ending complete platinum').split(' ');
// things he owns; the last two are not things: the second egg's cup, and the song the loaf in space brings
const ITEMS = ('box flour bucket tin rifle top paper postcard ticket eyes crumbs egg recipe pat bulb controller rack/wizard rack/cone '
  + 'rack/party rack/crown cake pitchfork shards eggCup orbitLoaf').split(' ');
const ROOM = { finds: 23, achs: 53, items: 28, bonks: 20, cakes: 3, binned: 3, milk: 1, lit: 1 };           // bits: 132 with the count, then the version and the check
export const SLOTS = { finds: FINDS, achs: ACHS, items: ITEMS, room: ROOM };

const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';                       // no I, L, O or U: nothing to misread
const crc = (s) => { let c = 0xffff; for (let n = 0; n < s.length; n++) { c ^= s.charCodeAt(n) << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? (c << 1 ^ 0x1021) & 0xffff : c << 1 & 0xffff; } return c; };
// the short code's own check, over its bits: a 14-bit CRC sees every error up to 14 bits long, so any one wrong letter or
// two neighbours swapped in what it covers
const crc14 = (n) => { let c = 0; for (let i = 135n; i >= 0n; i--) { const top = c >> 13 & 1 ^ Number(n >> i & 1n); c = c << 1 & 0x3fff; if (top) c ^= 0x0805; } return c; };
// a fixed scramble, so a new game isn't a row of zeros to miscount
const mix = (n, seed) => { let x = seed * 40503 + 1 >>> 0, m = 0n; for (let i = 0; i < 5; i++) { x = Math.imul(x ^ x >>> 15, 2246822519) + 0x9e3779b9 >>> 0; m = m << 32n | BigInt(x); } return n ^ m & (1n << 132n) - 1n; };
// A file is a save when what the page reads at its start has the shape the page writes (missing is fine: an older save).
const obj = (v) => v == null || (typeof v === 'object' && !Array.isArray(v)), arr = (v) => v == null || Array.isArray(v);
const GROUPS = 'found achievements achievementProgress keepsakes worldBodies worldDiscoveries cakeChain journey hats butterman bird box recycle lamp sound music view hinted'.split(' ');
const isSave = (s) => !!s && obj(s) && GROUPS.every((k) => obj(s[k])) && ['keepsakes', 'worldBodies'].every((k) => Object.values(s[k] || {}).every(obj))
  && ['inv', 'egg', 'portions', 'visit', 'hay'].every((k) => obj(s.cakeChain?.[k])) && [s.cakeChain?.chest, s.hats?.owned, s.achievementProgress?.hats, s.journey?.pieceSeen, s.journey?.journal, s.journey?.said, s.bringBack].every(arr)
  && (s.journey?.journal || []).every((e) => e && obj(e)) && (s.bringBack || []).every((id) => typeof id === 'string')
  && Object.values(s.keepsakes || {}).every((k) => ['x', 'y'].every((a) => k?.[a] == null || Number.isFinite(k[a]))) && (s.sound?.volume == null || Number.isFinite(s.sound.volume))
  && (s.bonks == null || Number.isFinite(Number(s.bonks)));

// his, in the room or in the chest (a thing used up, like flour in a cake, is not)
const BINNED = ['crumbs', 'shards'];                                // (the sixth trip to the recycling bin clears these for good)
function owns(save, id) {
  if (BINNED.includes(id) && save.achievements?.recycle) return false;
  if (id === 'eggCup') return !!save.eggCup;
  if (id === 'orbitLoaf') return !!save.music?.orbitLoaf;
  if (id.startsWith('rack/') && Array.isArray(save.hats?.owned)) return save.hats.owned.includes(id.slice(5));
  return !!save.keepsakes?.[id] || !!save.cakeChain?.chest?.some?.((e) => e?.id === id);
}
export const tally = (save) => ({
  found: FINDS.filter((id) => save.found?.[id]).length, achs: ACHS.filter((id) => save.achievements?.[id]).length,
  bonks: Math.max(0, Math.floor(Number(save.bonks) || 0)),
});

export function shortCode(save) {
  let n = 1n;                                                         // the version: 1
  const put = (v, bits) => { n = n << BigInt(bits) | BigInt(v); };
  const flags = (ids, has, room) => { for (let i = 0; i < room; i++) put(ids[i] && has(ids[i]) ? 1 : 0, 1); };
  flags(FINDS, (id) => save.found?.[id], ROOM.finds);
  flags(ACHS, (id) => save.achievements?.[id], ROOM.achs);
  put(Math.min(tally(save).bonks, 2 ** ROOM.bonks - 1), ROOM.bonks);
  flags(ITEMS, (id) => owns(save, id), ROOM.items);
  put(Math.min(7, new Set([...Object.keys(save.keepsakes || {}), ...(save.cakeChain?.chest || []).map((e) => e?.id)].filter((id) => /^cake-\d+$/.test(id))).size), ROOM.cakes);   // his later cakes
  // how far along three things are: trips to the recycling bin, a full pail, a bulb the bolt has charged
  put(save.achievements?.recycle ? 6 : Math.min(5, Math.max(0, Math.floor(Number(save.recycle?.count ?? (save.recycle?.sticker ? 1 : 0)) || 0))), ROOM.binned);
  put(save.cakeChain?.milkFull ? 1 : 0, ROOM.milk);
  put(owns(save, 'bulb') && (!save.lamp?.stage || ['lit', 'lamp'].includes(save.lamp.stage)) ? 1 : 0, ROOM.lit);
  const k = crc14(n);
  n = mix(n, k) << 14n | BigInt(k);
  let s = ''; for (let i = 0; i < 30; i++) { s = ABC[Number(n & 31n)] + s; n >>= 5n; }
  return s.match(/.{5}/g).join('-');
}
export function fileText(save) {
  const bytes = new TextEncoder().encode(JSON.stringify(save));
  let b = ''; for (const c of bytes) b += String.fromCharCode(c);
  const d = btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `SC1.${d.length}.${crc(d).toString(16).padStart(4, '0')}.${d}`;
}

export function readCode(text) {
  const t = String(text || '').replace(/\s+/g, '');
  if (!t) return { bad: 'empty' };
  const L = t.match(/SC1\.(\d+)\.([0-9a-f]{4})\.([\w-]*)/);
  if (L) {
    if (L[3].length < +L[1]) return { bad: 'cut', kind: 'file' };
    const d = L[3].slice(0, +L[1]);
    if (crc(d).toString(16).padStart(4, '0') !== L[2]) return { bad: 'typo', kind: 'file' };
    try {
      const bin = atob(d.replace(/-/g, '+').replace(/_/g, '/')), save = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
      return isSave(save) ? { ok: true, kind: 'file', save, tally: tally(save) } : { bad: 'not' };
    } catch { return { bad: 'typo', kind: 'file' }; }
  }
  if (/^SC1/.test(t)) return { bad: 'cut', kind: 'file' };
  const s = t.toUpperCase().replace(/[-\u2010-\u2015\u2212.]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');   // (a phone may turn a hyphen into a dash)
  if (!/^[0-9A-Z]+$/.test(s) || s.length < 12 || s.length > 40) return { bad: 'not' };
  if (s.length !== 30) return { bad: 'short', got: s.length };
  let n = 0n; for (const c of s) { const v = ABC.indexOf(c); if (v < 0) return { bad: 'typo' }; n = n << 5n | BigInt(v); }
  const check = Number(n & 0x3fffn); n = mix(n >> 14n, check);
  if (n >> 132n !== 1n || crc14(n) !== check) return { bad: 'typo' };
  const take = (bits) => { const v = n & (1n << BigInt(bits)) - 1n; n >>= BigInt(bits); return v; };
  const on = (ids, room) => { const v = take(room); return ids.filter((_, i) => v >> BigInt(room - 1 - i) & 1n); };
  const lit = !!take(ROOM.lit), milk = !!take(ROOM.milk), binned = Number(take(ROOM.binned)), cakes = Number(take(ROOM.cakes));
  const items = on(ITEMS, ROOM.items), bonks = Number(take(ROOM.bonks)), achs = on(ACHS, ROOM.achs), finds = on(FINDS, ROOM.finds);
  const save = compose({ finds, achs, items, bonks, cakes, binned, milk, lit });
  return { ok: true, kind: 'code', save, tally: tally(save) };
}

// A saved value with these finds, achievements, bonks and things in it, as the game would have saved them. The things
// themselves are listed in `bringBack`: the page gives them to him as it loads (src/core/bring-back.js), each in its usual place.
function compose({ finds, achs, items, bonks, cakes, binned, milk, lit }) {
  const now = Date.now(), got = (id) => achs.includes(id), has = (id) => items.includes(id), all = (ids, v) => Object.fromEntries(ids.map((id) => [id, v]));
  const hats = ITEMS.filter((id) => id.startsWith('rack/') && has(id)).map((id) => id.slice(5));
  const eaten = got('birthday') || hats.includes('party');
  const save = { migrated: 1, found: all(finds, 1), achievements: all(achs, now), bonks, hinted: { 1: 1, 2: 1 },
    cakeChain: { version: 2, intro: has('box'), card: has('recipe') || got('baker'), bakes: cakes ? 1 + cakes : got('baker') || eaten ? 1 : 0, eaten: eaten ? 1 : 0,
      phase: eaten ? 'eaten' : has('cake') || got('baker') ? 'revealed' : 'ingredients', finished: eaten && !has('cake') ? ['cake'] : [], egg: { count: has('eggCup') ? 2 : has('egg') ? 1 : 0 }, ...(milk ? { milkFull: true } : {}) },
    journey: { pieceSeen: achs, hooked: now }, bringBack: [...items, ...Array.from({ length: cakes }, (_, i) => 'cake-' + (i + 2))].filter((id) => !['eggCup', 'orbitLoaf', 'pat', ...(got('recycle') ? BINNED : [])].includes(id)) };
  if (got('lucky')) save.rareBonks = 1;
  if (got('ending')) save.journey.ended = now;
  if (hats.length) save.hats = { owned: hats };
  if (got('dressup')) save.achievementProgress = { hats };
  if (has('eggCup')) save.eggCup = true;
  if (has('orbitLoaf')) save.music = { orbitLoaf: true };
  if (has('box')) save.box = { introSaid: now };
  if (finds.includes('bite')) save.plaster = true;
  if (finds.includes('bird') || has('controller')) save.bird = { seen: true, ...(has('controller') ? { stand: true } : {}) };
  if (finds.includes('butter') || has('pat')) save.butterman = { summoned: '1', buttered: has('pat') };   // his butter comes back on his head
  if (got('recycle')) save.recycle = { shown: true, count: 6, gone: true };
  else if (binned) save.recycle = { shown: true, count: binned, gone: false };   // (the bin puts his stars back by itself)
  // the bulb, if he has it: without it nothing is written here, so his next sign still gives him one (src/world/lamp.js)
  if (got('light') || has('bulb')) save.lamp = { stage: got('light') ? 'lamp' : lit ? 'lit' : 'dropped', unlocked: true };
  // the shelf and the board hang there once two of their things have been seen; those may be used up or given away since
  const seen = {};
  for (const [ach, kind] of [['shelf', 'solid'], ['collector', 'solid'], ['board', 'flat'], ['curator', 'flat']]) if (got(ach)) { seen['code-' + kind + '-1'] = kind; seen['code-' + kind + '-2'] = kind; }
  save.worldDiscoveries = seen;
  return save;
}
