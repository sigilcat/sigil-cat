// The settings screen (p8 settings lane, 2026-11-21). the makers: "please just make a settings button that opens a settings
// screen so people can change the volume of different things individually like the music and sounds and cat sounds. and
// that can consolidate the usual sliders into one".
// One round felt button at the bottom left (where SOUND and the zoom used to be) opens a card in the books' look with:
//   sound (the master, with its on/off switch)   music   sound effects   cat sounds   zoom
// Each volume multiplies with the master (src/core/audio.js setLevel; the music's in src/core/music.js); all of it is
// remembered on this device in the store: 'sound.muted', 'sound.volume' and 'view.zoom' as before (so a returning
// player keeps what they had), plus 'sound.levels' { music, sfx, cat } (missing on an older save: all at full).
// Unlike the books it does not freeze the room: the zoom is seen as it moves, a sound effects or cat level is heard
// (a click or a trill) when the slider is let go, and the music, which plays through the books too, plays on so its
// slider is heard live. The room's input is locked while it is open (nothing behind the card takes a press or a key).
// Closes on its (x), Escape, a tap outside the card, and the phone's Back.
// During the galaxy and the 360 the master sound is still on screen as before (the footer's .sound, src/ui/hush.js).
//   site.settings.open()   site.settings.close()   site.settings.showing
import * as audio from '../core/audio.js';
import { createPopCard } from './pop-card.js';

const PREVIEW = { sfx: ['click', { gain: 0.4 }], cat: ['tap-mrrp', { gain: 0.4, bus: 'cat' }] };

export function createSettings(site) {
  const btn = document.getElementById('settings-btn'), pop = document.getElementById('settings');
  if (!btn || !pop) return null;
  const card = pop.querySelector('.settings-card');
  const master = pop.querySelector('#set-volume'), toggle = pop.querySelector('#set-sound');
  const sliders = [...pop.querySelectorAll('input[data-level]')];

  // ---- the controls ----
  const fill = (el, v) => { el.value = String(Math.round(v * 100)); el.style.setProperty('--v', v * 100 + '%'); el.setAttribute('aria-valuetext', Math.round(v * 100) + ' percent'); };
  audio.onChange(({ muted, volume, levels }) => {
    toggle.innerHTML = `<b>${muted ? 'off' : 'on'}</b>`;
    toggle.setAttribute('aria-pressed', String(!muted));
    fill(master, volume);
    for (const s of sliders) fill(s, levels[s.dataset.level]);
    card.classList.toggle('muted', muted);
  });
  toggle.addEventListener('click', () => { audio.context(); audio.setMuted(!audio.state().muted); if (!audio.state().muted) audio.play('click', { gain: 0.4 }); });
  master.addEventListener('input', () => { audio.context(); audio.setVolume(Number(master.value) / 100); });
  master.addEventListener('change', () => audio.play('click', { gain: 0.4 }));
  for (const s of sliders) {
    s.addEventListener('input', () => { audio.context(); audio.setLevel(s.dataset.level, Number(s.value) / 100); });
    const p = PREVIEW[s.dataset.level];
    if (p) s.addEventListener('change', () => audio.play(...p));
  }

  // ---- open and close (src/ui/pop-card.js) ----
  const p = createPopCard(site, { reason: 'settings', btn, pop });
  return { open: p.open, close: p.close, get showing() { return p.showing; }, element: pop, button: btn };
}
