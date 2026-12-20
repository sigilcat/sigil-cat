// After a save code (src/core/save-code.js): the things he owned are given to him again as the page loads, each in its
// usual place, through the game's own ways of giving them. The list stays in the save ('bringBack') until every thing is
// there, so a page closed halfway carries on at the next visit. Silent, and before the loading screen's doors open.
const later = (ms) => new Promise((r) => setTimeout(r, ms));
export function bringBack(site) {
  const { store, keepsakes, audio } = site, ids = store.get('bringBack');
  if (!Array.isArray(ids)) return null;
  return site.ready.then(() => audio.silenceDuring(async () => {
    const chest = () => site.eggs.box?.recipe?.chest || [];
    const hats = ids.filter((id) => id.startsWith('rack/')).map((id) => id.slice(5));
    const things = ids.filter((id) => !id.startsWith('rack/') && !keepsakes.has(id) && !chest().some((e) => e?.id === id));
    const missing = [];
    const give = async (id) => {
      for (let n = 0; n < 40 && !keepsakes.defs.has(id); n++) await later(250);         // (the controller's own part loads late)
      const i = keepsakes.defs.has(id) && keepsakes.give(id, id === 'top' && store.get('achievements.charged') ? { state: { charged: true } } : {});   // (a top the bolt charged stays charged)
      if (i) await i.worldTask; else missing.push(id);
    };
    await Promise.all([hats.length ? site.rack.ready({ quiet: true, grant: hats }) : null, ...things.map(give)]);
    if (store.get('achievements.light') && site.lamp?.inst && !site.lamp.occupied) { await site.lamp.growShade(false); site.lamp.fit('code'); }
    if (missing.length) console.warn('a save code named things this build does not have: ' + missing.join());
    store.del('bringBack'); store.flush();
  })).catch((e) => console.error('bring back', e));
}
