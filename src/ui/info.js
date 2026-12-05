// The info card (2026-11-29). the makers: "a little (i) button in the bottom left next to the Settings icon with just like a
// nice little pop-up page": the coin's contract address with a copy button, and buttons out to Dex Screener and X.
// The address and links are SITE.token (src/config.js). Same card as settings (src/ui/pop-card.js).
//   site.info.open()   site.info.close()   site.info.showing
import { createPopCard } from './pop-card.js';

export function createInfo(site) {
  const btn = document.getElementById('info-btn'), pop = document.getElementById('info'), T = site.config.token;
  if (!btn || !pop || !T) return null;
  const ca = pop.querySelector('#info-ca'), copy = pop.querySelector('#info-copy'), said = pop.querySelector('#info-said');
  ca.textContent = T.ca;
  pop.querySelector('#info-links').innerHTML = T.links.map((l) => `<a class="felt info-link" href="${l.href}" target="_blank" rel="noopener noreferrer">${l.label}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 16 17 7M9.5 7H17v7.5"/></svg></a>`).join('');
  let timer = 0;
  const label = (text, words = '') => { copy.querySelector('b').textContent = text; said.textContent = words; };
  // Old or in-app browsers without the clipboard API (or that refuse it): a hidden field and the copy command.
  function oldCopy() {
    const t = document.createElement('textarea');
    t.value = T.ca; t.readOnly = true; t.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px;-webkit-user-select:text;user-select:text';
    pop.append(t); t.select(); t.setSelectionRange(0, T.ca.length);
    let ok = false; try { ok = document.execCommand('copy'); } catch { /* refused */ }
    t.remove(); copy.focus({ preventScroll: true });
    return ok;
  }
  async function doCopy() {
    let ok = false;
    try { await navigator.clipboard.writeText(T.ca); ok = true; } catch { ok = oldCopy(); }
    clearTimeout(timer);
    if (ok) label('copied', 'contract address copied');
    else {   // neither way worked: leave it selected, ready for the phone's own Copy
      getSelection()?.selectAllChildren(ca); label('select', 'copy is blocked here; the address is selected');
    }
    timer = setTimeout(() => label('copy'), 2000);
    return ok;
  }
  copy.addEventListener('click', doCopy);
  const p = createPopCard(site, { reason: 'info', btn, pop, onOpen: () => { clearTimeout(timer); label('copy'); } });
  return { open: p.open, close: p.close, get showing() { return p.showing; }, element: pop, button: btn, copy: doCopy };
}
