// The grimoire's save code (e1219-31, mockup E): a card over the book, opened from the pill beside "start over". One
// side shows this device's code (30 letters and numbers, src/core/save-code.js) and saves the whole room as a file; the
// other takes a code or a file back. Nothing is replaced before both saves have been shown side by side and the player
// says so, and "undo" puts the old one back until the page reloads into the new one.
//   const card = createSaveCard({ store, calm })     card.open(pop)  card.close()  card.el (null when shut)
//   card.back()     Escape, a click outside, the phone's Back: shuts the card; after a save has been brought back, goes to it
//   card.take(file) a file dropped on the book
import { shortCode, fileText, readCode, tally, SLOTS } from '../core/save-code.js';
import { wallClock } from '../core/page-scheduler.js';   // the page's timers are frozen while a book is open

// a fresh load at this address, without anything that asked for a book (with a # in it, location.replace would not load anything)
export function freshPage() {
  const u = new URL(location.href); u.searchParams.delete('book');
  try { history.replaceState(null, '', u.href); } catch { /* the same address, then */ }
  location.reload();
}

export const SAVE_FILE = 'sigil-cat-save.txt', FILE_MAX = 4e6;
const n = (v) => v.toLocaleString('en-US');
const X = '<button type="button" class="felt sc-x" data-do="close" aria-label="close"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14"/></svg></button>';
const SAME = ' Nothing here has changed.';
function badWords(r) {
  if (r.bad === 'empty') return 'There is nothing to paste yet. Copy your code first.';
  if (r.bad === 'blocked') return 'This browser won\'t paste from a button. Press and hold the box, then paste.';
  if (r.bad === 'full') return 'This browser has no room to keep it.' + SAME;
  if (r.kind === 'file') return 'This file is damaged: only part of it is here. Try another copy.' + SAME;
  if (r.bad === 'not' && r.from === 'file') return 'That file isn\'t a Sigil Cat save.' + SAME;
  if (r.bad === 'short') return `That is ${r.got} letters and numbers. A save code has 30.` + SAME;
  if (r.bad === 'typo') return 'One of those letters is off. Check it against the original.' + SAME;
  return 'That isn\'t a save code.' + SAME;
}

export function createSaveCard({ store, calm, opener }) {
  let pop = null, el = null, incoming = null, brought = false;
  const $ = (q) => el?.querySelector(q);
  const here = () => tally(store.all);

  function show(inner, { label, cls, x = false, ask = false }) {
    el?.remove();
    el = document.createElement('div'); el.className = 'book-confirm sc-over';
    el.innerHTML = `<div class="card-confirm sc-card ${cls}" role="dialog" aria-modal="true" aria-label="${label}"${ask ? ' aria-describedby="sc-what sc-vs"' : ''}>${x ? X : ''}${inner}</div>`;
    pop.append(el);
    // a question is never answered by the Enter that ended the typing: its heading has the focus, not a button
    el.querySelector(ask ? 'h2' : '.primary, .pill')?.focus({ preventScroll: true });
    if (!calm()) el.firstElementChild.animate([{ transform: 'scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,.9,.3,1)' });
  }
  function both() {
    const mine = `<div class="sc-side"><p class="sc-words">What you found, earned and own, in 30 letters and numbers. Write it down, or send it to yourself.</p>
      <ol class="sc-tiles" aria-label="your save code">${shortCode(store.all).split('-').map((g) => `<li>${g}</li>`).join('')}</ol>
      <button type="button" class="pill felt primary" data-do="copy">copy the code</button><p class="sc-ok" role="status" data-said></p>
      <button type="button" class="sc-link" data-do="file">or save the whole room as a file</button></div>`;
    const none = '<div class="sc-side none"><h3 class="sc-h">Nothing to save yet</h3><p class="sc-words">Find your first sign and your own code appears here.</p></div>';
    const back = `<div class="sc-side"><h3 class="sc-h">Bring one back</h3>
      <textarea class="sc-in" rows="2" aria-label="type or paste a save code" aria-describedby="sc-bad" placeholder="type or paste a code" spellcheck="false" autocapitalize="characters" autocomplete="off"></textarea><p class="sc-bad" id="sc-bad" role="alert"></p>
      <button type="button" class="pill felt" data-do="paste">paste it</button><button type="button" class="sc-link" data-do="pick">or choose a saved file</button>
      <input type="file" accept=".txt,text/plain" hidden tabindex="-1" aria-hidden="true"></div>`;
    show(`<h2>Save code</h2><div class="sc-sides">${here().found ? mine + back : back + none}</div>`, { label: 'save code', cls: 'wide', x: true });
    const box = $('.sc-in');
    box.addEventListener('input', () => { bad(null); const r = readCode(box.value); if (r.ok) ask(r); });       // a whole code goes straight on
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); take(readCode(box.value)); } });
    $('input[type=file]').addEventListener('change', (e) => { takeFile(e.target.files[0]); e.target.value = ''; });
  }
  function bad(r) {
    const p = $('.sc-bad'); if (!p) return;
    p.textContent = r ? badWords(r) : '';
    if (r) $('.sc-in').setAttribute('aria-invalid', 'true'); else $('.sc-in').removeAttribute('aria-invalid');
  }
  function take(r) { if (r.ok) ask(r); else bad(r); }
  async function takeFile(file) {
    if (!file || brought) return;
    const into = pop, text = file.size > FILE_MAX ? '-' : await file.text().catch(() => '-');
    if (!pop || pop !== into) return;                                                 // (the book was shut meanwhile)
    if (!$('.sc-in')) both();
    const r = readCode(text || '-');
    take(r.ok || r.kind === 'file' ? r : { bad: 'not', from: 'file' });
  }

  // the step before anything is replaced
  function ask(r) {
    incoming = r;
    const a = here(), b = r.tally, it = r.kind, pairs = [[a.found, b.found], [a.achs, b.achs], [a.bonks, b.bonks]];
    const less = pairs.some(([x, y]) => y < x), old = less && !pairs.some(([x, y]) => y > x);      // older: nothing in it is ahead
    const row = (l, x, y) => `<tr><th scope="row">${l}</th><td>${n(x)}</td><td class="${y < x ? 'less' : ''}">${n(y)}</td></tr>`;
    const places = it === 'file' ? 'Everything goes back where you left it.' : 'His things go back to their usual places.';
    show(`<h2 tabindex="-1">${old ? `This ${it} is older` : 'Bring this one back?'}</h2><div class="sc-side">
      <p class="sc-words" id="sc-what">${old ? 'It knows less than this device does. Bring it back and what is here now is replaced.' : `It replaces what is on this device${less ? ', even where this device is ahead' : ''}. ${places}`}</p>
      <table class="sc-vs" id="sc-vs"><thead><tr><td></td><th scope="col">here now</th><th scope="col">in the ${it}</th></tr></thead><tbody>${row('found', a.found, b.found)}${row('achievements', a.achs, b.achs)}${row('bonks', a.bonks, b.bonks)}</tbody></table>
      <p class="sc-bad" role="alert"></p>
      <div class="sc-row">${old ? '<button type="button" class="pill felt primary" data-do="keep">keep what\'s here</button><button type="button" class="pill felt" data-do="bring">bring the old one back</button>'
    : '<button type="button" class="pill felt" data-do="keep">not now</button><button type="button" class="pill felt primary" data-do="bring">bring it back</button>'}</div></div>`, { label: old ? 'an older save' : 'bring this one back?', cls: 'slim', ask: true });
  }
  function bring() {
    // a code says nothing about this device's sound and view: they stay as they are
    const mine = incoming.kind === 'code' ? Object.fromEntries(['sound', 'view'].filter((k) => store.all[k]).map((k) => [k, store.all[k]])) : {};
    if (!store.bring({ ...incoming.save, ...mine })) { $('.sc-bad').textContent = badWords({ bad: 'full' }); return; }
    brought = true;
    const t = incoming.tally;
    show(`<h2>He remembers you</h2><div class="sc-side"><p class="sc-words">${t.found} of ${SLOTS.finds.length} found, ${t.achs} of ${SLOTS.achs.length} achievements, ${n(t.bonks)} bonk${t.bonks === 1 ? '' : 's'}.</p>
      <div class="sc-row"><button type="button" class="pill felt primary" data-do="cat">back to the cat</button><button type="button" class="pill felt" data-do="undo">undo</button></div><p class="sc-bad" role="alert"></p></div>`, { label: 'he remembers you', cls: 'slim' });
  }
  const go = freshPage;                                              // into the save that was brought back
  function undo() {
    if (!store.unbring()) { $('.sc-bad').textContent = 'This browser has no room to put the other one back.'; return; }
    brought = false; ask(incoming);
  }

  const said = (t) => { const p = $('[data-said]'); if (p) p.textContent = t; };
  async function copy() {
    const code = shortCode(store.all);
    try { await navigator.clipboard.writeText(code); } catch {
      // an older browser, or one that refuses: the old way, from a box of its own inside the card
      const t = document.createElement('textarea'); t.value = code; t.className = 'sc-copy'; t.readOnly = true; el.append(t); t.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch { /* said below */ }
      t.remove(); $('[data-do=copy]')?.focus({ preventScroll: true });
      if (!ok) { said('This browser won\'t copy from a button. Select the code and copy it.'); return; }
    }
    said('Copied. Keep it somewhere safe.');
  }
  function saveFile() {
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([fileText(store.all)], { type: 'text/plain' }));
    a.href = url; a.download = SAVE_FILE; a.rel = 'noopener';
    el.append(a); a.click(); a.remove();                              // inside the dialog: the page's input lock lets it through
    wallClock.setTimeout(() => URL.revokeObjectURL(url), 30000);
    said(`Saved to your downloads as ${SAVE_FILE}.`);
  }
  async function paste() {
    const typed = $('.sc-in').value.trim();
    if (typed && !$('.sc-in').hasAttribute('aria-invalid')) { take(readCode(typed)); return; }   // (what was just refused is not read twice)
    let t; try { t = await navigator.clipboard.readText(); } catch { bad({ bad: 'blocked' }); $('.sc-in')?.focus({ preventScroll: true }); return; }
    if ($('.sc-in')) take(readCode(t));
  }

  const DO = { close, copy, file: saveFile, paste, pick: () => $('input[type=file]').click(), keep: both, bring, cat: go, undo };
  function close() { pop = null; if (!el) return false; el.remove(); el = null; incoming = null; opener?.()?.focus({ preventScroll: true }); return true; }
  return {
    open(into) { pop = into; brought = false; both(); }, close, get el() { return el; }, get brought() { return brought; },
    back() { if (brought) { go(); return true; } return close(); },
    take(file, into) { pop = into; takeFile(file); },
    // a click in the book: true when it was the card's
    click(e) {
      if (!el?.contains(e.target)) return false;
      if (e.target === el) this.back(); else DO[e.target.closest('[data-do]')?.dataset.do]?.();
      return true;
    },
  };
}
