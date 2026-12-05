# Sigil Cat

A small black felt cat floating in the middle of one page. Spin him, bonk him, find his secrets.
Live at **https://sigilcat.github.io/sigil-cat/**

## Run it on your computer

The page loads modules, the cat and sounds, so it needs a little local web server (opening the file directly won't work):

```
git clone https://github.com/sigilcat/sigil-cat.git
cd sigil-cat
python3 -m http.server 8732
```

Then open http://localhost:8732/ . Add `#debug` to the address for the pose and egg buttons, or `?perf=1` for frame
times (handy on a phone).

## How it's laid out

| Path | What it is |
|---|---|
| `index.html`, `spellbook.html`, `achievements.html` | The page, the grimoire of what you have found, and the achievements. |
| `src/main.js` | Wires everything together. Start reading here. |
| `src/config.js` | The cat's numbers, every sound file, the page's words. |
| `src/` | The cat, the room, the eggs and gags, the sigils and the page's look. |
| `assets/` | Splats, sounds, models, textures. Each folder's `SOURCES.md` says where every file came from. |
| `vendor/` | Third-party pieces, each with its source and licence. |

No build step: what's in the repo is what's served.
