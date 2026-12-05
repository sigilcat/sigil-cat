// "set your zoom" (2026-12-04). the makers: "when you first sign into the game for the very first time ... it should look
// similar to the flip sideways screen cover and pop up. But I just want it to be a quick little highlight of the
// settings button, and for it to say something like set your zoom preference."
// Once per device (the store), on every kind of device: the zoom slider lives in settings (src/ui/zoom.js). It comes
// right after the way in (src/ui/shell.js reveal: after "flip sideways", the full-screen step, "turn silence off" and
// the doors), so the settings button it points at is on the page. The flip card's look: the same grey, blurred sheet,
// except for a round hole over the settings button, where a ring pulses; one line of words in the middle. It stays `seconds`,
// then fades. A tap on the button ends it and opens settings; a tap anywhere else just ends it. No sound (e1112-40).
// Reduced motion: no fades, the ring still. ?zoomhint=0 off; under automation off unless ?zoomhint=1.
//   site.zoomHint.step()   resolves once it has been shown (or at once when it is not wanted)
import { css } from '../core/util.js';

export const ZOOM_HINT = { seconds: 4, fadeIn: 0.22, fadeOut: 0.3, pad: 10, key: 'shell.zoomTold' };

css('zoom-hint', `
.turn.zoom-hint { z-index: 1500; background: none; -webkit-backdrop-filter: none; backdrop-filter: none; cursor: pointer; }
.zoom-hint .zh-sheet { position: fixed; inset: 0; pointer-events: none; background: rgba(58, 54, 50, .62);
  -webkit-backdrop-filter: blur(3px) grayscale(.6); backdrop-filter: blur(3px) grayscale(.6);
  -webkit-mask-image: radial-gradient(circle at var(--hx) var(--hy), transparent var(--hr), #000 calc(var(--hr) + 1px));
  mask-image: radial-gradient(circle at var(--hx) var(--hy), transparent var(--hr), #000 calc(var(--hr) + 1px)); }
.zoom-hint .zh-hole { position: fixed; border-radius: 50%; pointer-events: none; }
.zoom-hint .turn-card { position: relative; }
.zoom-hint .zh-ring { position: absolute; inset: -2px; border-radius: 50%; border: 2.5px solid #fbf3ea;
  animation: zh-pulse 1.4s ease-in-out infinite; }
.zoom-hint .zh-glyph { width: 56px; height: 56px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
@keyframes zh-pulse { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.18); opacity: .55; } }
.turn.zoom-hint.calm .zh-ring { animation: none; }
@media (prefers-reduced-motion: reduce) { .zoom-hint .zh-ring { animation: none; } }
`);

// the settings button's own drawing (index.html #settings-btn), a little bigger
const GLYPH = `<svg class="zh-glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/></svg>`;

export function createZoomHint(site) {
  const { stage, store } = site, Z = ZOOM_HINT;
  const calm = () => stage.reducedMotion;
  const off = stage.opt('zoomhint') === '0', forced = stage.opt('zoomhint') === '1';
  const log = [];
  let shown = null;
  const button = () => document.getElementById('settings-btn');
  const wanted = () => !off && (forced || !navigator.webdriver) && !store.get(Z.key) && !!button();
  function step() {
    if (shown) return shown;
    if (!wanted()) return Promise.resolve(false);
    store.set(Z.key, true); store.flush?.();             // told once per device, whatever happens next
    const el = document.createElement('div');
    el.id = 'zoom-hint'; el.className = 'turn zoom-hint' + (calm() ? ' calm' : '');
    el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.innerHTML = `<span class="zh-sheet"></span><span class="zh-hole"><span class="zh-ring"></span></span>
      <div class="turn-card">${GLYPH}<p id="zoom-hint-words">set your zoom</p><small>in settings, bottom left</small></div>`;
    const hole = el.querySelector('.zh-hole');
    const place = () => {
      const r = button().getBoundingClientRect(), d = Math.max(r.width, r.height) + Z.pad * 2;
      Object.assign(hole.style, { left: `${r.left + r.width / 2 - d / 2}px`, top: `${r.top + r.height / 2 - d / 2}px`, width: `${d}px`, height: `${d}px` });
      el.style.setProperty('--hx', `${r.left + r.width / 2}px`); el.style.setProperty('--hy', `${r.top + r.height / 2}px`); el.style.setProperty('--hr', `${d / 2}px`);
      const words = el.querySelector('small');
      words.textContent = `in settings, ${r.top + r.height / 2 > innerHeight / 2 ? 'bottom' : 'top'} ${r.left + r.width / 2 < innerWidth / 2 ? 'left' : 'right'}`;
    };
    place();
    addEventListener('resize', place);
    document.body.append(el);
    log.push('shown'); site.shell?.log?.push('zoom hint shown');
    const t0 = performance.now();
    if (!calm()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: Z.fadeIn * 1000, easing: 'ease-out' });
    return (shown = new Promise((resolve) => {
      let done = false;
      const close = (how) => {
        if (done) return; done = true;
        clearTimeout(timer); el.removeEventListener('pointerdown', tapped); removeEventListener('resize', place);
        log.push(`${how} ${((performance.now() - t0) / 1000).toFixed(2)} s`);
        el.style.pointerEvents = 'none';
        const gone = () => { el.remove(); shown = null; resolve(true); };
        if (calm()) gone(); else el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: Z.fadeOut * 1000, easing: 'ease-in', fill: 'forwards' }).finished.then(gone, gone);
      };
      const tapped = (e) => {
        const r = hole.getBoundingClientRect(), onButton = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        e.preventDefault(); e.stopPropagation();
        close(onButton ? 'opened settings' : 'tapped');
        if (onButton) site.settings?.open();
      };
      const timer = setTimeout(() => close('timed'), Z.seconds * 1000);
      el.addEventListener('pointerdown', tapped);
    }));
  }
  return { step, config: Z, log, get shown() { return !!shown; } };
}
