// A small card over the room behind one round corner button (the settings screen, the info card): the books' paper,
// centred. The room is not frozen but its input is locked while the card is up. Closes on its (x), Escape, a tap
// outside the card, and the phone's Back; anything else that takes the page (a scene, a book) closes it too.
//   const card = createPopCard(site, { reason: 'settings', btn, pop });   card.open()  card.close()  card.showing
// `reason` names the input lock and the body's class while it is up ('settings' -> body.settings-open).
import * as audio from '../core/audio.js';

export function createPopCard(site, { reason, btn, pop, onOpen }) {
  const { stage, input } = site;
  const card = pop.querySelector('.settings-card'), openClass = reason + '-open';
  let showing = false, inertBefore = [], pushed = false, skipPop = 0;
  const calm = () => stage.reducedMotion;

  function open() {
    if (showing || site.books?.showing || input.locked) return false;
    showing = true;
    onOpen?.();
    inertBefore = [...document.body.children].filter((n) => n !== pop).map((n) => [n, n.inert]);
    for (const [n] of inertBefore) n.inert = true;
    input.lock(reason, true);
    pop.hidden = false; pop.setAttribute('aria-modal', 'true'); document.body.classList.add(openClass);
    btn.setAttribute('aria-expanded', 'true');
    try { history.pushState({ ...(history.state || {}), sigilCard: reason }, ''); pushed = true; } catch { pushed = false; }
    card.focus({ preventScroll: true });
    pop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calm() ? 140 : 180, easing: 'ease-out' });
    if (!calm()) card.animate([{ transform: 'translateY(12px) scale(.985)' }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.9,.3,1)' });
    return true;
  }
  function close(fromBack = false) {
    if (!showing) return false;
    showing = false;
    if (pushed) { pushed = false; if (!fromBack) { skipPop++; history.back(); } }
    for (const [n, v] of inertBefore) n.inert = v;
    inertBefore = [];
    pop.hidden = true; pop.removeAttribute('aria-modal'); document.body.classList.remove(openClass);
    btn.setAttribute('aria-expanded', 'false');
    input.lock(reason, false);
    btn.focus({ preventScroll: true });
    return true;
  }

  btn.addEventListener('click', () => { audio.context(); open(); });
  pop.addEventListener('pointerdown', (e) => { pop.downOutside = e.target === pop; });
  pop.addEventListener('click', (e) => {
    if (e.target === pop && pop.downOutside) close();
    else if (e.target.closest?.('[data-close]')) close();
  });
  input.onEscape.push(() => { if (showing) close(); });
  // something else takes the page (a scene, a book): the card gets out of its way
  input.onLock.push((why) => { if (why !== reason && showing) close(); });
  addEventListener('popstate', () => { if (skipPop) { skipPop--; return; } if (showing) close(true); });
  // Tab stays inside the card (the page under it is inert anyway)
  pop.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const items = [...card.querySelectorAll('button, input, a[href]')];
    const i = items.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
    else if (!e.shiftKey && (i === items.length - 1 || i < 0)) { e.preventDefault(); items[0].focus(); }
  });

  return { open, close, get showing() { return showing; }, element: pop, button: btn, card };
}
