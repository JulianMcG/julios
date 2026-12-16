// The things on the table, drawn for Tabletop: chess pieces, checkers, cards.
// Drawn here (not fonts or emoji) so they look the same on every device.
import { memo } from 'react';
import * as eights from './eights.js';

// ---------- Chess ----------
// One shape per piece, on a 100 × 100 square. The base and collar are shared.
const BASE = 'M24 80h52a5 5 0 0 1 5 5v3a4 4 0 0 1-4 4H23a4 4 0 0 1-4-4v-3a5 5 0 0 1 5-5z';
const SHAPES = {
  P: [
    'M50 17a12 12 0 0 1 7.4 21.4c3 1.4 5 3.6 5 6.6 0 2.2-1.2 3.8-3 5 1 9 5 17 11.6 30H29c6.6-13 10.6-21 11.6-30-1.8-1.2-3-2.8-3-5 0-3 2-5.2 5-6.6A12 12 0 0 1 50 17z',
  ],
  R: [
    'M27 14h11v8h6v-8h12v8h6v-8h11v20l-6 6H33l-6-6z',
    'M35 40h30l2 34 7 6H26l7-6z',
  ],
  N: [
    'M31 80c-1-13 6-21 14-29-7 1-11 3-15 7-4 2-8 0-9-4-1-5 3-9 7-14 5-6 7-11 9-18l5 3 2-7c3 3 5 5 6 8 15 3 26 16 26 32 0 9-3 16-3 22z',
  ],
  B: [
    'M50 9a6 6 0 0 1 3.6 10.8C63 25 69 35 69 45c0 8-5 13-11 15H42c-6-2-11-7-11-15 0-10 6-20 15.4-25.2A6 6 0 0 1 50 9z',
    'M40 60h20c0 8 4 14 12 20H28c8-6 12-12 12-20z',
  ],
  Q: [
    'M22 30l10 30h36l10-30-13 16-6-24-9 20-9-20-6 24z',
    'M33 60h34c0 9 3 15 9 20H24c6-5 9-11 9-20z',
  ],
  K: [
    'M46 6h8v8h7v7h-7v7h-8v-7h-7v-7h7z',
    'M50 30c14 0 24 6 24 15 0 6-3 11-8 15H34c-5-4-8-9-8-15 0-9 10-15 24-15z',
    'M35 60h30c0 9 3 15 9 20H26c6-5 9-11 9-20z',
  ],
};
// small inner lines that make each piece read at a glance
const DETAIL = {
  B: 'M55 31l-9 12',
  Q: 'M34 60h32',
  K: 'M36 60h28',
  R: 'M33 40h34',
  N: 'M40 35a2.4 2.4 0 1 0 0.1 0',
};
const DOTS = { Q: [[22, 28], [36, 21], [50, 18], [64, 21], [78, 28]] };

export const ChessPiece = memo(function ChessPiece({ p, className = '' }) {
  const white = p === p.toUpperCase(), k = p.toUpperCase();
  const fill = white ? '#f6f2e9' : '#2b2c31', line = white ? '#1b1b20' : '#0c0c0e', soft = white ? '#1b1b20' : 'rgba(255,255,255,0.32)';
  return (
    <svg viewBox="0 0 100 100" className={`tt-piece ${white ? 'white' : 'black'} ${className}`} aria-hidden="true">
      <g fill={fill} stroke={line} strokeWidth="3.2" strokeLinejoin="round">
        <path d={BASE} />
        {SHAPES[k].map((d) => <path key={d} d={d} />)}
        {(DOTS[k] || []).map(([x, y]) => <circle key={x} cx={x} cy={y} r="4.2" />)}
      </g>
      {DETAIL[k] && <path d={DETAIL[k]} fill="none" stroke={soft} strokeWidth="3" strokeLinecap="round" />}
      {/* a soft light from above on the white pieces */}
      {white && <path d={BASE} fill="#000" opacity="0.08" />}
    </svg>
  );
});

// ---------- Checkers ----------
// A ridged disc seen from above; a king carries a crown stamped in gold.
export const Disc = memo(function Disc({ side, king }) {
  const red = side === 'a';
  const [hi, mid, lo] = red ? ['#f0695c', '#d2362c', '#8f1f18'] : ['#55565e', '#2c2d33', '#141418'];
  const id = red ? 'r' : 'b';
  return (
    <svg viewBox="0 0 100 100" className="tt-disc-svg" aria-hidden="true">
      <defs>
        <radialGradient id={`tt-d-${id}`} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor={hi} /><stop offset="0.55" stopColor={mid} /><stop offset="1" stopColor={lo} />
        </radialGradient>
      </defs>
      <circle cx="50" cy="54" r="44" fill="#000" opacity="0.35" />
      <circle cx="50" cy="50" r="44" fill={`url(#tt-d-${id})`} />
      {/* the ridges around the edge */}
      <circle cx="50" cy="50" r="40" fill="none" stroke={lo} strokeWidth="5" strokeDasharray="2.2 2.4" opacity="0.7" />
      <circle cx="50" cy="50" r="31" fill="none" stroke={lo} strokeWidth="2" opacity="0.55" />
      <circle cx="50" cy="50" r="24" fill="none" stroke={hi} strokeWidth="1.2" opacity="0.35" />
      {king && <path d="M33 60l-3-20 11 9 9-15 9 15 11-9-3 20z" fill="#f5c451" stroke="#8a5a0d" strokeWidth="2.5" strokeLinejoin="round" />}
    </svg>
  );
});

// ---------- Cards ----------
const RED = (s) => s === 'H' || s === 'D';
export const PlayingCard = memo(function PlayingCard({ card }) {
  const r = eights.rank(card), s = eights.suit(card), sign = eights.SUIT_SIGN[s];
  const face = r === 'J' || r === 'Q' || r === 'K';
  return (
    <span className={`tt-card-face${RED(s) ? ' red' : ''}${r === '8' ? ' wild' : ''}`}>
      <span className="tt-idx tl"><b>{r}</b><i>{sign}</i></span>
      <span className="tt-idx br"><b>{r}</b><i>{sign}</i></span>
      <span className={`tt-pip${face ? ' face' : ''}`}>{face ? r : r === '8' ? '8' : sign}</span>
    </span>
  );
});

// Julio's own card back: the trash-can character on a woven pattern.
export function CardBack() {
  return <span className="tt-card-back"><span className="tt-card-back-mark" /></span>;
}
