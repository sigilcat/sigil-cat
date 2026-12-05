// The page's four-pointed star, its sides pulled in toward the middle: the two that turn behind a scrap of the last page
// (src/journey/scrap.js) and behind the wax of the achievements that hold one (src/ui/books.js).
//   star({ q, r, fill, line, w, cls })   an <svg>; q 0 is needle thin, .4 plump; viewBox 200 x 200, r 100 reaches its edge
export function star({ q = 0.24, r = 100, fill = '#f3d36b', line = '#2b2724', w = 1.6, cls = '' } = {}) {
  const k = r * q, c = (x, y, X, Y) => `C${x} ${y} ${x} ${y} ${X} ${Y}`;
  const d = `M0 ${-r}${c(k, -k, r, 0)}${c(k, k, 0, r)}${c(-k, k, -r, 0)}${c(-k, -k, 0, -r)}Z`;
  return `<svg class="${cls}" viewBox="-100 -100 200 200" aria-hidden="true"><path d="${d}" fill="${fill}" stroke="${line}" stroke-width="${w}" stroke-linejoin="round"/></svg>`;
}
