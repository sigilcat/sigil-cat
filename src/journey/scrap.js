// A scrap of the last page coming out of an achievement (e1201-07). Played by the achievement's reveal once its seal has
// landed (src/ui/achievements.js `scene`), for the eight that hold a scrap. The stamp stays; an ink line draws itself
// under it and a line says what was done; two stars draw themselves and turn against each other; the torn page with the
// scraps so far is there, the new one leaves from under the seal and drops into its place; "a scrap of the last page,
// N of eight"; then the page flies into the grimoire button, which bumps and gets its dot (`arrive`, ./lastpage.js).
// A tap hurries the hold (and lets the sound go); it never skips the flight, which is the point of it.
// The layers sit under the footer, so the stamp and the grimoire button stay lit and on top.
// Reduced motion: one still star, the scrap on it, faded in and out, and the dot.
//   const scene = createScrap(site, { pageSvg, arrive });   scene.play({ a, n, reveal, seal, calm }) -> { done, clean }
//   scene.playing   scene.log (what happened and when, for the checks)
import { star } from '../ui/star.js';

export const SCRAP = {
  dim: true,              // the slight dim behind the scene: this is its one switch
  sound: 'scrap-stars',   // the clip that starts with the stars (its name in SITE.sounds); null: the seal's chime only (e1201-21)
  soundGain: 1.55,        // the prototype's balance: about 10 dB over the seal's chime (its raw clip at .3; this one is levelled to -22 dBFS)
  beat: 620, rise: 2060, hold: 2300, flight: 920, after: 700,   // ms
  still: 2900,            // ms the reduced-motion scene holds
};
const TAKEN = ['bm-big', 'galaxy-showing', 'noscope-showing', 'party-error', 'journey-ending'];   // something has the whole stage
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const POP = 'cubic-bezier(.3,1.55,.5,1)', OUT = 'cubic-bezier(.2,.8,.3,1)', IN = 'cubic-bezier(.55,0,.75,.2)';

const CSS = `
.scrap-dim { position: fixed; inset: 0; z-index: 4; pointer-events: none; opacity: 0; transition: opacity .45s;
  background: radial-gradient(circle at 50% 46%, rgba(43, 32, 22, .34), rgba(43, 32, 22, .52)); }
.scrap-dim.on { opacity: 1; }
.scrap-dim.on ~ #footer .ach-reveal::before { content: ""; position: absolute; z-index: -2; inset: -26px -60px;
  background: radial-gradient(closest-side, rgba(253, 240, 230, .98) 45%, rgba(253, 240, 230, 0)); }
.scrap-scene { position: fixed; inset: 0; z-index: 4; pointer-events: none; overflow: hidden; }
.scrap-scene.live { pointer-events: auto; cursor: pointer; }
.scrap-scene .spot { position: absolute; left: 50%; top: 44%; width: 0; height: 0; }
.scrap-scene .spot > * { position: absolute; left: 0; top: 0; width: var(--w); height: var(--h, var(--w)); margin: calc(var(--h, var(--w)) / -2) 0 0 calc(var(--w) / -2); }
.scrap-scene .turner { width: 100%; height: 100%; }
.scrap-scene .spot svg { display: block; width: 100%; height: 100%; overflow: visible; }
.scrap-scene .item { filter: drop-shadow(0 3px 2px rgba(60, 35, 10, .35)) drop-shadow(0 12px 14px rgba(60, 35, 10, .3)); }
.scrap-scene .item .paper { fill: #f6e3cf; stroke: rgba(43, 39, 36, .55); stroke-width: .9; }
.scrap-scene .item .ink { fill: none; stroke: #121212; stroke-width: 5; stroke-linecap: round; stroke-linejoin: round; }
.scrap-scene .sheetwrap .lp-page { margin: 0; filter: drop-shadow(0 8px 12px rgba(60, 35, 10, .28)); }
.scrap-scene .sheetwrap .sheet { fill: #fffaf2; stroke: rgba(43, 39, 36, .5); stroke-dasharray: none; stroke-width: 1.2; }
.scrap-scene .got { position: absolute; left: 50%; top: calc(44% + var(--under)); translate: -50% 0; margin: 0; padding: 9px 20px; text-align: center; white-space: nowrap; color: var(--dark); pointer-events: none; }
.scrap-scene .got b { display: block; font-size: 15px; letter-spacing: .12em; line-height: 1.15; }
.scrap-scene .got small { display: block; margin-top: 5px; font-size: 9px; font-weight: 800; letter-spacing: .28em; color: #a77a22; }
.ach-reveal .why { display: block; max-height: 0; overflow: hidden; opacity: 0; font-size: 10px; font-weight: 600; letter-spacing: .06em; text-transform: none; line-height: 1.25; white-space: nowrap; color: #5c5046; transition: max-height .35s, opacity .35s .1s; }
.ach-reveal.more { width: max-content; }
.ach-reveal.more .why { max-height: 18px; opacity: 1; }
.ach-reveal.calm .why { transition: none; }
.ach-reveal .under { position: absolute; left: 0; bottom: -13px; width: 100%; height: 10px; overflow: visible; }
.ach-reveal .under path { fill: none; stroke: var(--ink); stroke-width: 1.8; stroke-linecap: round; vector-effect: non-scaling-stroke; }
.scrap-ring { position: fixed; z-index: 8; width: 60px; height: 60px; margin: -30px 0 0 -30px; border-radius: 50%; border: 3px solid var(--butter); pointer-events: none; }
@media (max-height: 500px) { .scrap-scene .spot { top: 37%; } .scrap-scene .got { top: calc(37% + var(--under)); padding: 6px 15px; } .scrap-scene .got b { font-size: 12px; } .scrap-scene .got small { margin-top: 3px; font-size: 8px; } }
`;

const el = (cls, html, parent) => { const n = document.createElement('div'); n.className = cls; n.innerHTML = html || ''; parent?.append(n); return n; };
const mid = (node) => { const b = node.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const px = (node, w, h) => { node.style.setProperty('--w', w + 'px'); node.style.setProperty('--h', (h ?? w) + 'px'); };

export function createScrap(site, { pageSvg, arrive }) {
  const { audio } = site;
  if (!document.getElementById('journey-scrap-css')) {
    const st = document.createElement('style'); st.id = 'journey-scrap-css'; st.textContent = CSS; document.head.appendChild(st);
  }
  if (SCRAP.sound) audio.load(SCRAP.sound);
  const log = [];
  let playing = false;

  // the nth scrap alone, cut out of the page's own picture (drawn off to the side, only to measure it)
  function cut(n) {
    const box = el('', pageSvg(Math.min(n, 7)), null);
    box.style.cssText = 'position:absolute;left:-999px;top:0;width:200px;height:200px;visibility:hidden';
    if (n > 7) box.innerHTML = pageSvg(8);
    document.body.append(box);
    const paper = box.querySelector(`[data-scrap="${n - 1}"] .paper`), ink = box.querySelectorAll('.lp-ink .ink')[n - 1], b = paper.getBBox();
    const svg = `<svg viewBox="${b.x} ${b.y} ${b.width} ${b.height}" aria-hidden="true"><path class="paper" d="${paper.getAttribute('d')}"/><path class="ink" d="${ink.getAttribute('d')}"/></svg>`;
    box.remove();
    return { x: b.x, y: b.y, w: b.width, h: b.height, svg };
  }

  function play({ a, n, reveal, seal, calm }) {
    const anims = [], small = innerHeight < 500, big = Math.min(innerWidth * 0.5, innerHeight * (small ? 0.56 : 0.5));
    const footer = document.getElementById('footer'), link = document.getElementById('grimoire');
    const note = (what) => { log.push({ at: Math.round(performance.now()), id: a.id, n, what }); if (log.length > 60) log.shift(); };
    const an = (node, frames, o) => { const x = node.animate(frames, { fill: 'both', ...o }); anims.push(x); return x; };
    let hurried = false, over = false, wake = null, voice = null, arrived = false;
    playing = true;
    const dim = el('scrap-dim'), scene = el('scrap-scene live');
    footer.before(dim, scene);

    class Stopped extends Error {}
    // a tap hurries only the waits that say so; a takeover (the galaxy, Butterman, the ending) ends the scene where it is
    const wait = (ms, canHurry = false) => new Promise((res, rej) => {
      const fin = () => { clearTimeout(t); wake = null; if (over) rej(new Stopped()); else res(); };
      const t = setTimeout(fin, canHurry && hurried ? 0 : ms);
      wake = { fin, canHurry };
    });
    scene.addEventListener('click', () => { if (!hurried) { hurried = true; note('hurried'); fadeSound(1.5); } if (wake?.canHurry) wake.fin(); });
    const watch = setInterval(() => { if (!over && TAKEN.some((c) => document.body.classList.contains(c))) { over = true; note('taken over'); wake?.fin(); } }, 200);
    function ring() {
      if (!SCRAP.sound) return;
      voice = audio.play(SCRAP.sound, { gain: SCRAP.soundGain });
      if (voice) note('sound');
    }
    function fadeSound(seconds) {
      if (!voice) return;
      const g = voice.gain.gain, t = voice.context.currentTime;
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.0001, t + seconds);
      try { voice.stop(t + seconds + 0.05); } catch { /* already ended */ }
      voice = null;
    }
    const land = () => { if (!arrived) { arrived = true; note('arrived'); arrive(a.id); } };
    const got = (under) => {
      const g = el('got felt', `<b>a scrap of the last page</b><small>${WORDS[n]} of eight</small>`, scene);
      const room = reveal.getBoundingClientRect().top - 8 - g.offsetHeight - mid(scene.querySelector('.spot')).y;
      g.style.setProperty('--under', Math.min(under, room) + 'px');
      return g;
    };

    async function still() {
      const s = cut(n), spot = el('spot', '', scene), st = el('star', star({ w: (1.6 * 200) / big }), spot), k = (big * 0.36) / Math.max(s.w, s.h);
      px(st, big);
      px(el('item', s.svg, spot), s.w * k, s.h * k);
      ring();
      if (SCRAP.dim) dim.classList.add('on');
      got(big * 0.46);
      an(scene, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
      note('still');
      await wait(SCRAP.still, true);
      dim.classList.remove('on');
      land();
      an(scene, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 });
      await wait(SCRAP.after);
    }

    async function full() {
      // the stamp: a thin ink line under it, and a little lift
      const u = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      u.setAttribute('class', 'under'); u.setAttribute('viewBox', '0 0 100 10'); u.setAttribute('preserveAspectRatio', 'none'); u.setAttribute('aria-hidden', 'true');
      u.innerHTML = '<path d="M0 6C14 1 22 9 38 5S64 2 76 6S92 8 100 3"/>';
      reveal.append(u);
      an(u, [{ clipPath: 'inset(-9px 100% -9px 0)' }, { clipPath: 'inset(-9px 0 -9px 0)' }], { duration: 520, easing: 'ease-in-out' });
      an(reveal, [{ transform: `translateX(${shift}px)` }, { transform: 'scale(1.1) translateY(-4px)' }], { duration: 380, easing: POP });
      await wait(SCRAP.beat);
      // the stars: two, solid, the page's own 1.6 px line, drawing themselves while they turn
      if (SCRAP.dim) dim.classList.add('on');
      ring();
      note('stars');
      const spot = el('spot', '', scene), home = mid(spot), rel = (p) => ({ x: p.x - home.x, y: p.y - home.y }), stars = [];
      for (const [size, fill, ms, dir] of [[small ? 1.28 : 1.42, '#f3d36b', 15000, 1], [small ? 1.08 : 1.2, '#fdf0c4', 12000, -1]]) {
        const box = el('star', '', spot), turner = el('turner', star({ fill, w: (1.6 * 200) / (big * size) }), box), path = turner.querySelector('path');
        px(box, big * size); stars.push(box);
        an(turner, [{ transform: 'rotate(0deg)' }, { transform: `rotate(${360 * dir}deg)` }], { duration: ms, iterations: Infinity });
        path.setAttribute('pathLength', '1'); path.style.strokeDasharray = '1';
        an(path, [{ strokeDashoffset: 1, fillOpacity: 0 }, { strokeDashoffset: 0, fillOpacity: 0, offset: 0.7 }, { strokeDashoffset: 0, fillOpacity: 1 }], { duration: 820, easing: 'ease-in-out' });
      }
      // the torn page as it was, and the new scrap: out from under the seal, big for a beat, down into its place
      const s = cut(n), side = big * 0.66, unit = side / 200, page = el('sheetwrap', pageSvg(n - 1), spot), item = el('item', s.svg, spot);
      px(page, side); px(item, s.w * unit, s.h * unit);
      an(page, [{ transform: 'scale(0) rotate(-10deg)' }, { transform: 'none' }], { duration: 480, delay: 260, easing: POP });
      const z = (big * 0.36) / (Math.max(s.w, s.h) * unit), from = rel(mid(seal)), to = { x: (s.x + s.w / 2 - 100) * unit, y: (s.y + s.h / 2 - 100) * unit };
      an(item, [{ transform: `translate(${from.x}px, ${from.y}px) scale(.1)`, easing: OUT }, { transform: `translate(0px, 0px) scale(${z}) rotate(-7deg)`, offset: 0.42 },
        { transform: `translate(0px, -4px) scale(${z * 1.03}) rotate(-4deg)`, offset: 0.74, easing: IN }, { transform: `translate(${to.x}px, ${to.y}px) scale(1)` }], { duration: SCRAP.rise - 160, delay: 160 });
      await wait(SCRAP.rise);
      page.innerHTML = pageSvg(n); item.style.visibility = 'hidden';
      note('placed');
      an(page, [{ transform: 'none' }, { transform: 'scale(.95) rotate(-2deg)', offset: 0.3 }, { transform: 'scale(1.05) rotate(1.5deg)', offset: 0.65 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
      const g = got(big * (small ? 0.44 : 0.48));
      an(g, [{ opacity: 0, transform: 'translateY(10px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: POP });
      await wait(SCRAP.hold, true);
      // into the grimoire
      for (const x of stars) an(x, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.6)' }], { duration: 320, easing: IN });
      an(g, [{ opacity: 1 }, { opacity: 0 }], { duration: 220 });
      dim.classList.remove('on');
      note('flight');
      const t = rel(mid(link)), lift = small ? -46 : -90;
      an(page, [{ transform: 'none', easing: 'ease-out' }, { transform: `translate(${t.x * 0.06}px, ${lift * 0.5}px) scale(1.06)`, offset: 0.24, easing: IN },
        { transform: `translate(${t.x * 0.62}px, ${t.y * 0.34}px) scale(.62) rotate(14deg)`, offset: 0.68, easing: 'ease-in' }, { transform: `translate(${t.x}px, ${t.y}px) scale(.08) rotate(26deg)` }], { duration: SCRAP.flight });
      await wait(SCRAP.flight - 40);
      page.style.visibility = 'hidden';
      scene.classList.remove('live');
      land();
      an(link, [{ transform: 'scale(1)' }, { transform: 'scale(1.3) rotate(-6deg)', offset: 0.35 }, { transform: 'scale(.96) rotate(2deg)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 650, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'none' });
      const p = mid(link), puff = el('scrap-ring', '', document.body);
      puff.style.left = p.x + 'px'; puff.style.top = p.y + 'px';
      an(puff, [{ transform: 'scale(.4)', opacity: 1 }, { transform: 'scale(2)', opacity: 0 }], { duration: 620, easing: OUT });
      setTimeout(() => puff.remove(), 640);
      await wait(SCRAP.after);
    }

    const sealX = mid(seal).x;
    const why = document.createElement('span'); why.className = 'why'; why.textContent = a.said;
    reveal.querySelector('.words').append(why);
    void why.offsetWidth; reveal.classList.add('more');
    // the line can make the reveal wider: it never leaves the page, and its seal slides over instead of jumping
    const scaled = Number(getComputedStyle(reveal).scale) || 1, wide = reveal.getBoundingClientRect().width / scaled;
    const fit = Math.min(1, (innerWidth - 24) / (wide * 1.1));
    if (fit < scaled) reveal.style.setProperty('--reveal-scale', fit.toFixed(3));
    const shift = sealX - mid(seal).x;
    note('start');
    const done = (calm ? still() : full()).catch((e) => { if (!(e instanceof Stopped)) console.error('scrap scene', e); }).finally(() => {
      clearInterval(watch); fadeSound(1.2);
      dim.remove(); scene.remove();
      land();                      // whatever ended it, the scrap is in the grimoire and its button says so
      playing = false;
      note('done');
    });
    // the reveal's own animations are let go by the reveal once it is off the page (its element is used again)
    return { done, clean() { for (const x of anims) x.cancel(); } };
  }
  return { play, log, get playing() { return playing; } };
}
