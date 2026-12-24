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
    body: `M28 16 H38 V24 H45 V16 H55 V24 H62 V16 H72 V32 Q72 36 67 38 L66 40 H34 L33 38 Q28 36 28 32 Z M35 44 H65 L68 76 H32 Z ${BASE}`,
    lines: 'M30 32 H70 M34 41 H66',
  },
  n: {
    body: `M34 76 C33 66 36 59 44 53 C40 53 35 55 30 59 C26 62 21 60 21 55 C21 50 26 46 31 42 C35 38 37 33 39 27 C40 23 42 20 44 18 L45 11 L50 17 C62 18 72 27 75 41 C78 54 75 66 72 76 Z ${BASE}`,
    lines: 'M50 21 C56 28 58 36 57 46',
    eye: [45, 31, 3],
  },
  b: {
    body: `M50 9 a5 5 0 0 1 3.2 8.8 C63 25 68 34 66 44 C65 49 61 52 58 53 C59 61 62 68 66 76 H34 C38 68 41 61 42 53 C39 52 35 49 34 44 C32 34 37 25 46.8 17.8 A5 5 0 0 1 50 9 Z ${BASE}`,
    lines: 'M53 27 L45 39 M40 53 H60',
  },
  q: {
    body: `M50 10 a4.5 4.5 0 1 1 0 .01 Z M24 24 a4.5 4.5 0 1 1 0 .01 Z M76 24 a4.5 4.5 0 1 1 0 .01 Z M37 16 a4.5 4.5 0 1 1 0 .01 Z M63 16 a4.5 4.5 0 1 1 0 .01 Z
      M24 30 L33 50 L37 22 L45 46 L50 16 L55 46 L63 22 L67 50 L76 30 L70 58 C69 61 67 62 64 62 H36 C33 62 31 61 30 58 Z M34 64 H66 L69 76 H31 Z ${BASE}`,
    lines: 'M31 55 H69',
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
${s.eye ? `<circle cx="${s.eye[0]}" cy="${s.eye[1]}" r="${s.eye[2]}" fill="${c.eye}"/>` : ''}
</g></svg>`;
  cache.set(key, svg);
  return svg;
}
export const PIECE_NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
