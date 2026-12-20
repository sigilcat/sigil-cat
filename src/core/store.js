// Saved state: everything the page remembers on this device, in one JSON value in localStorage. Every read and write
// is in try/catch, so a private window or blocked storage only means nothing sticks. Other tabs are not synced.
//   store.get('sound.volume', 0.8)   store.set('keepsakes.cloud', { x: 0.2, y: 0.1 })   store.del('keepsakes.cloud')
const KEY = 'sigilcat.v2';
// A saved value that cannot be read (cut short, or not ours) is put aside whole under LOST before anything new is
// written, so the next save never replaces it with an empty one (e1219-32). The longest one is kept.
const LOST = KEY + '.unreadable';
let data = {}, timer = 0, stopped = false, raw = null;
try { raw = localStorage.getItem(KEY); } catch { stopped = true; }   // storage that cannot be read is never written to
if (raw) {
  try { data = JSON.parse(raw); } catch { data = null; }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    data = {};
    try { if ((localStorage.getItem(LOST) || '').length < raw.length) localStorage.setItem(LOST, raw); } catch { stopped = true; }   // no room to put it aside: leave it where it is
  }
}
// Ask the browser not to clear this site's data when the device runs low on space. Silent where the browser decides by
// itself (Chrome, Edge, Safari); Firefox would show the player a permission question over the page, so it is not asked there.
if (!('mozInnerScreenX' in globalThis)) { try { navigator.storage?.persist?.().catch(() => {}); } catch { /* not offered */ } }

// The first build kept a few loose keys; bring them along once so an early visitor keeps their bonks and sigils.
if (!data.migrated) {
  const old = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const bonks = Number(old('sigilcat.bonks'));
  if (bonks > 0) data.bonks = bonks;
  try {
    const NAMES = { butter: 'butter', circle: 'circle', zigzag: 'bolt', star: 'star', triangle: 'loaf' };
    for (const s of JSON.parse(old('sigilcat.sigils') || '[]')) if (NAMES[s]) (data.found ??= {})[NAMES[s]] = 1;
  } catch { /* nothing to bring */ }
  if (old('butterman.buttered') === '1') (data.butterman ??= {}).buttered = true;
  if (old('butterman.summoned') === '1') (data.butterman ??= {}).summoned = true;
  const next = Number(old('butterman.next'));
  if (next > 0) (data.butterman ??= {}).next = next;
  data.migrated = 1;
}

function save() {
  if (stopped) return;
  clearTimeout(timer);
  timer = setTimeout(flush, 150);          // a drag writes many times a second; one write when it settles
}
function flush() { clearTimeout(timer); if (stopped) return; try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* blocked */ } }
addEventListener('pagehide', flush);
// `epoch` marks a save that was brought back. Another tab still playing the one it replaced would write the old progress
// over it: the older one gives way and reloads, the newer one writes itself again.
// Always above every one this page has used and the one stored, whatever the device's clock has done since.
let lastEpoch = 0;
const storedEpoch = () => { try { return Number(JSON.parse(localStorage.getItem(KEY))?.epoch) || 0; } catch { return 0; } };
const nextEpoch = () => (lastEpoch = Math.max(Date.now(), lastEpoch + 1, (data.epoch || 0) + 1, storedEpoch() + 1));
addEventListener('storage', (e) => {
  if (e.key !== KEY || !e.newValue || stopped) return;
  let theirs = 0; try { theirs = JSON.parse(e.newValue).epoch || 0; } catch { return; }
  const ours = data.epoch || 0;
  if (theirs > ours) { stopped = true; location.reload(); } else if (theirs < ours) save();
});

const walk = (path, make) => {
  const keys = path.split('.');
  let o = data;
  for (let i = 0; i < keys.length - 1; i++) {
    if (o[keys[i]] == null || typeof o[keys[i]] !== 'object') { if (!make) return [null, null]; o[keys[i]] = {}; }
    o = o[keys[i]];
  }
  return [o, keys[keys.length - 1]];
};
// store.watch(fn): fn(path, value) after every set (the achievements read state from what the page saves).
const watchers = [];
export const store = {
  get(path, fallback = null) { const [o, k] = walk(path, false); return o && o[k] !== undefined ? o[k] : fallback; },
  set(path, value) { const [o, k] = walk(path, true); o[k] = value; save(); for (const f of watchers) f(path, value); return value; },
  watch(fn) { watchers.push(fn); return () => watchers.splice(watchers.indexOf(fn), 1); },
  del(path) { const [o, k] = walk(path, false); if (o) { delete o[k]; save(); } },
  flush,
  // Forget everything (the grimoire's "start over" and the checks).
  reset() { data = { migrated: 1 }; flush(); },
  // Start over for real (the grimoire, e1112-39): wipe, then never write again on this page, so nothing still running
  // (a keepsake saving its place on the way out) can put any of it back before the reload.
  wipe() { data = { migrated: 1, epoch: nextEpoch() }; flush(); stopped = true; },     // (the mark: another open tab gives way too)
  // Another save takes this one's place (a save code or file, src/ui/save-card.js): written now, and nothing from this
  // page is written after it; the page reloads into it. False when the browser will not store it, or holds a save this
  // page could not read or put aside (nothing has changed). Until that reload the old one is still in memory: unbring()
  // puts it back, and is false when the browser will not take it (then the new one stays).
  bring(next) {
    if (stopped) return false;
    flush();
    try { localStorage.setItem(KEY, JSON.stringify({ ...next, epoch: nextEpoch() })); } catch { return false; }
    clearTimeout(timer); stopped = true; return true;
  },
  unbring() {
    const epoch = nextEpoch();
    try { localStorage.setItem(KEY, JSON.stringify({ ...data, epoch })); } catch { return false; }
    data.epoch = epoch; stopped = false; return true;
  },
  get all() { return data; },
};
