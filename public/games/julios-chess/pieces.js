// Julio's Chess pieces: drawn for Julio's, on a 100 x 100 grid. Each piece is one
// silhouette (the body) with a few lines on it. White pieces are pale with a dark
// edge; black ones are dark with a soft light edge.
const BASE = 'M24 82 Q24 76 30 76 H70 Q76 76 76 82 V84 Q76 88 72 88 H28 Q24 88 24 84 Z';
const SHAPES = {
  p: {
    body: `M50 18 a12 12 0 0 1 7.4 21.5 c4 1.6 6.6 4 6.6 6.5 c0 2.4 -2.4 4 -5.6 4.6 c1.4 9 4.6 17 8.6 25.4 H33 c4 -8.4 7.2 -16.4 8.6 -25.4 c-3.2 -.6 -5.6 -2.2 -5.6 -4.6 c0 -2.5 2.6 -4.9 6.6 -6.5 A12 12 0 0 1 50 18 Z ${BASE}`,
    lines: 'M39 46 H61',
  },
  r: {
    body: `M26 17 Q26 15 28 15 H35 Q37 15 37 17 V22 H44.5 V17 Q44.5 15 46.5 15 H53.5 Q55.5 15 55.5 17 V22 H63 V17 Q63 15 65 15 H72 Q74 15 74 17 V31 Q74 35 69.5 37 L67 40 H33 L30.5 37 Q26 35 26 31 Z M35.5 42.5 H64.5 Q64.5 61 69 76 H31 Q35.5 61 35.5 42.5 Z ${BASE}`,
    lines: 'M27.5 29.5 H72.5 M33 70 H67',
  },
  n: {
    body: `M33 76 C31.5 67.5 34.5 60.5 41.5 55 C36.5 56.5 31 58.5 27 60.5 C22.5 62.5 18 60.5 17.5 55.5 C17 51.5 19.5 47.5 23 44.5 C28 40.5 31.5 33.5 34.5 27.5 C36.5 22.5 39.5 18.5 43 15.5 L44.5 7 L50.5 14.5 C63 15.5 74 25 77.5 39.5 C80.5 52 77.5 65 72 76 Z ${BASE}`,
    lines: 'M52 18 C59.5 25 63.5 35 62.5 47 M67 22.5 L61 26.5 M72 30.5 L65 33.5 M75.5 40 L67.5 42 M76.5 50.5 L68.5 51.5 M18.5 55.5 L25.5 54',
    eye: [36.5, 31.5, 2.8],
    nostril: [22, 49, 1.5],
  },
  b: {
    body: `M50 9 a5 5 0 0 1 3.2 8.8 C63 25 68 34 66 44 C65 49 61 52 58 53 C59 61 62 68 66 76 H34 C38 68 41 61 42 53 C39 52 35 49 34 44 C32 34 37 25 46.8 17.8 A5 5 0 0 1 50 9 Z ${BASE}`,
    lines: 'M53 27 L45 39 M40 53 H60',
  },
  q: {
    body: `M30 52 L25.5 27 L36.5 41 L38.5 21 L45.5 39 L50 16.5 L54.5 39 L61.5 21 L63.5 41 L74.5 27 L70 52 Q50 57 30 52 Z
      M25.5 27 m-4.6 0 a4.6 4.6 0 1 0 9.2 0 a4.6 4.6 0 1 0 -9.2 0 Z M38.5 21 m-4.6 0 a4.6 4.6 0 1 0 9.2 0 a4.6 4.6 0 1 0 -9.2 0 Z M50 16.5 m-4.8 0 a4.8 4.8 0 1 0 9.6 0 a4.8 4.8 0 1 0 -9.6 0 Z
      M61.5 21 m-4.6 0 a4.6 4.6 0 1 0 9.2 0 a4.6 4.6 0 1 0 -9.2 0 Z M74.5 27 m-4.6 0 a4.6 4.6 0 1 0 9.2 0 a4.6 4.6 0 1 0 -9.2 0 Z
      M33 56 Q50 60.5 67 56 Q66.5 66 69.5 76 H30.5 Q33.5 66 33 56 Z ${BASE}`,
    lines: 'M31.5 47 Q50 51.5 68.5 47',
  },
  k: {
    body: `M47 7 H53 V13 H59 V19 H53 V27 C55 26 57 26 59 26 C69 26 75 33 74 42 C73 50 69 55 66 60 V62 H34 V60 C31 55 27 50 26 42 C25 33 31 26 41 26 C43 26 45 26 47 27 V19 H41 V13 H47 Z M34 64 H66 L69 76 H31 Z ${BASE}`,
    lines: 'M50 30 C47 38 47 48 50 58 C53 48 53 38 50 30 M33 56 H67',
  },
};
const COLORS = {
  // ivory and ebony, lacquered: a soft light from the top left on each
  w: { fill: '#fbf4e6', shade: '#d9c6a3', edge: '#3b2a1c', line: 'rgba(59,42,28,.5)', eye: '#3b2a1c', shine: 0.75 },
  b: { fill: '#4a372b', shade: '#1a120d', edge: '#0d0806', line: 'rgba(255,236,210,.3)', eye: '#f3e6cf', shine: 0.35 },
};
const cache = new Map();
// a piece as an <svg> string: color 'w' | 'b', type 'p' 'n' 'b' 'r' 'q' 'k'
export function pieceSvg(color, type) {
  const key = color + type;
  if (cache.has(key)) return cache.get(key);
  const s = SHAPES[type], c = COLORS[color];
  const id = `g${key}`;
  const svg = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.fill}"/><stop offset="1" stop-color="${c.shade}"/></linearGradient>
<radialGradient id="${id}s" cx=".36" cy=".24" r=".55"><stop offset="0" stop-color="#fff" stop-opacity="${c.shine}"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
<g stroke-linejoin="round" stroke-linecap="round">
<path d="${s.body}" fill="url(#${id})" stroke="${c.edge}" stroke-width="3.2"/>
<path d="${s.body}" fill="url(#${id}s)" stroke="none"/>
<path d="${s.lines}" fill="none" stroke="${c.line}" stroke-width="2.6"/>
${s.nostril ? `<circle cx="${s.nostril[0]}" cy="${s.nostril[1]}" r="${s.nostril[2]}" fill="${c.line}"/>` : ''}
${s.eye ? `<circle cx="${s.eye[0]}" cy="${s.eye[1]}" r="${s.eye[2]}" fill="${c.eye}"/>` : ''}
</g></svg>`;
  cache.set(key, svg);
  return svg;
}
export const PIECE_NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
