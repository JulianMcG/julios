// The like animation (Twin Drops): the heart's two halves swing past each other on its point and
// it calmly spins to a stop with a little bounce, while a burst of confetti in the game's own
// colours pops out, arcs, falls and fades into the background. Flat colours only; the depth comes
// from the motion. Used by the heart in the game's … menu (and the /like-lab page).
import { useEffect, useId, useState } from 'react';
import { animate } from 'motion/react';
import { fromLab, toLab } from './GameCard.jsx';

export const PINK = '#ff5c72';
export const HEART = 'M2 8.69444C2 13.0348 7.58942 17.858 10.4107 19.9677C11.3601 20.6776 12.6399 20.6776 13.5893 19.9677C16.4106 17.858 22 13.0348 22 8.69444C22 5.82563 19.8947 3.5 17 3.5C15.5 3.5 14 4 12 6C10 4 8.5 3.5 7 3.5C4.10526 3.5 2 5.82563 2 8.69444Z';
// the heart's right half, a teardrop with its flat side down the middle (the left is its mirror)
export const HALF = 'M12 20.5C12.56 20.5 13.11 20.32 13.59 19.97C16.41 17.86 22 13.03 22 8.69C22 5.83 19.89 3.5 17 3.5C15.5 3.5 14 4 12 6Z';
export const MIRROR = 'translate(24 0) scale(-1 1)';

// the heart itself (or `half` of it), in flat pink
export function Body({ half, tone = PINK }) {
  return <path d={half ? HALF : HEART} fill={tone} />;
}
// drawn on a canvas three times the heart's size (the heart in its middle), so the bits that fly
// out past the heart are never cut off
// (the drawing itself sits in an inner 24 x 24 box, so every part turns and grows about the
// point it names in the heart's own coordinates, its centre at 12, 12)
export const Svg = ({ size, children, style }) => (
  <svg width={size * 3} height={size * 3} viewBox="-24 -24 72 72" style={{ display: 'block', margin: -size, pointerEvents: 'none', ...style }} aria-hidden="true">
    <svg x="0" y="0" width="24" height="24" viewBox="0 0 24 24" overflow="visible">{children}</svg>
  </svg>
);

export const clamp = (x) => Math.min(1, Math.max(0, x));
export const outCubic = (x) => 1 - (1 - clamp(x)) ** 3;
// scale about a point
export const sc = (s, x = 12, y = 12) => `translate(${x} ${y}) scale(${s}) translate(${-x} ${-y})`;
// time since it started, in seconds at real speed, running for `total`
export function useClock(k, total) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const c = animate(0, total, { duration: total * k, ease: 'linear', onUpdate: setT });
    return () => c.stop();
  }, [k, total]);
  return t;
}
// `n` whole turns easing out over `d` seconds from `t0`
export const spin = (t, t0, d, n = 1) => outCubic((t - t0) / d) * Math.PI * 2 * n;
// a small settling bounce over `d` seconds from `t0` (1 before and after)
export const settle = (t, t0, d, amp = 0.13) => {
  const u = clamp((t - t0) / d);
  return t < t0 ? 1 : 1 + amp * Math.sin(u * Math.PI * 2.5) * (1 - u) ** 1.5;
};
// a springy arrival from `from` to 1
export const arrive = (t, from, t0 = 0) => (t < t0 ? from : 1 - (1 - from) * Math.exp(-8 * (t - t0)) * Math.cos(13 * (t - t0)));

// 1. Twin Drops: the heart is its own two halves (the site's heart split down the middle), both
// pinned at its bottom point. On a like, each half swings on that point so the round tops slide
// across in opposite directions and pass each other, the one in front a little bigger and on top,
// so the heart looks like a solid thing turning round once on its point; then it settles, exactly
// the usual heart, with a small bounce. The halves never bend or stretch: each only swings on the
// point and grows or shrinks evenly. Both stay the same pink throughout.
export const TIP = [12, 20.5];
export const REACH = Math.hypot(5, 11.81), LEAN = Math.atan2(5, 11.81);   // from the point to a top's centre
// each half is a whole upside-down teardrop, round on both sides: exactly the heart's own half
// from the point up and over its top into the dip in the middle, then, instead of the straight
// cut back down, a gentle curve that carries on from the dip and bows across to the point. The
// bowed sides tuck inside the other half, so at rest the two drops make exactly the heart, dip and
// all, and nothing changes when the still heart takes over.
export const DROP = 'M12 20.5C12.56 20.5 13.11 20.32 13.59 19.97C16.41 17.86 22 13.03 22 8.69C22 5.83 19.89 3.5 17 3.5C15.5 3.5 14 4 12 6C10 8 9.3 13.5 12 20.5Z';
// the heart as its two drops, turned `turn` round its point; at rest (whole turns) it's exactly
// the still heart
// where each half is at a given turn: how far it swings on the point (degrees), and how near the
// front it is (z, -1 to 1; the front one is drawn last and 10% bigger)
export function poses(turn) {
  return [[0, 1], [Math.PI, -1]].map(([phase, side]) => {
    const c = Math.cos(turn + phase), z = Math.sin(turn + phase);
    // swing it on the point until its top is where the turn puts it (5 * c across from the middle)
    const swing = (Math.asin(clamp((5 * c / REACH + 1) / 2) * 2 - 1) - side * LEAN) * 180 / Math.PI;
    return { side, z, swing, c };
  }).sort((a, b) => a.z - b.z);   // the one behind first
}
export const poseTransform = (h) => `translate(${TIP[0]} ${TIP[1]}) rotate(${h.swing}) scale(${1 + 0.1 * h.z}) translate(${-TIP[0]} ${-TIP[1]})`;
export function Halves({ turn = 0, fill = PINK, edge = 0 }) {
  // `edge`: an outline in the same colour, to match an icon drawn filled and stroked
  const line = edge ? { stroke: fill, strokeWidth: edge, strokeLinejoin: 'round' } : null;
  if (Math.abs(Math.sin(turn)) < 1e-6 && Math.cos(turn) > 0) return <path d={HEART} fill={fill} {...line} />;
  const halves = poses(turn);
  const home = clamp(((Math.cos(turn) + 1) / 2 - 0.97) / 0.03);   // how nearly back at rest
  return (
    <g>
      {halves.map((h) => (
        <g key={h.side} transform={poseTransform(h)}>
          <path d={DROP} fill={fill} {...line} transform={h.side < 0 ? MIRROR : undefined} />
        </g>
      ))}
      {home > 0 && <path d={HEART} fill={fill} {...line} opacity={home} />}
    </g>
  );
}
// It turns round once and calmly comes to a stop facing you (no swinging back), and as it
// stops, its growth carries it a touch past full size and back, a little bounce. The moment
// it's tapped, a pop of confetti bursts out of it: each piece flies up and out, slows in the
// air, tumbles, then falls under gravity and fades as it falls. Everything runs off one clock
// from the tap, so it reads as one lively motion.
export const PALETTE = ['#ff5c72', '#ffc857', '#5cd6a8', '#5ab0ff', '#a98bff', '#ff8a5c', '#ff7ad1'];
export const rnd = (i, n) => { const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); };   // steady "random"
export const PIECES = 18;
// Made fresh on every tap, so no two bursts are alike: each piece gets its own angle, speed,
// start spot, spin and path, scattered loosely round the circle (not evenly spaced) with a kick upward.
export function makeConfetti() {
  const R = Math.random;
  const slots = Array.from({ length: PIECES }, (_, i) => i).sort(() => R() - 0.5);
  return slots.map((slot, i) => {
    const a = ((slot + 0.5 + (R() - 0.5) * 0.7) / PIECES) * Math.PI * 2;   // evenly round, each nudged a little
    const back = i % 3 === 1;   // about a third sit further back: slower, smaller, part-blended into the background
    const speed = (74 + R() * 30) * (back ? 0.7 : 1);
    return {
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - (18 + R() * 10),   // a harder kick, upward
      x0: (R() - 0.5) * 3, y0: (R() - 0.5) * 3, shape: Math.floor(R() * 3),   // 0 dot, 1 bar, 2 square
      spin: (R() - 0.5) * 900, tilt: R() * 180, wobble: R() * 6, life: 0.95 + R() * 0.3,
      back, haze: back ? 30 + R() * 20 : 0, size: back ? 0.78 : 0.9 + R() * 0.2, seed: R() * 1000,
    };
  });
}
export const DRAG = 4.2, GRAVITY = 20;   // bursts out fast, slows quickly, then falls
// The confetti's colours, from the game's icon (its two colours), each piece a slightly different
// shade, all bright enough to read on the dark menu. A grey icon gets the usual party colours.
export const hex2rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
// the icon's colours as hues, liveliest first (greys left out)
export function iconHues(game) {
  return (game?.color || []).filter((c) => /^#[0-9a-f]{6}$/i.test(c)).map((c) => toLab(hex2rgb(c)))
    .filter((l) => Math.hypot(l[1], l[2]) > 0.04)
    .sort((a, b) => Math.hypot(b[1], b[2]) - Math.hypot(a[1], a[2]))
    .map((l) => Math.atan2(l[2], l[1]));
}
export const iconHue = (game) => iconHues(game)[0] ?? null;
// Most pieces sit right around the icon's main colour, some around its second colour, and a
// few are its opposite for a spark of contrast; each is nudged a little in hue and lightness
// so no two are the same.
export const confettiColor = (hues, i, seed = i) => {
  if (!hues || !hues.length) return PALETTE[Math.floor(rnd(seed, 13) * PALETTE.length)];
  const [h1, h2 = h1 + 0.45] = hues;
  const slot = Math.floor(rnd(seed, 11) * 9);   // shuffled, so no pattern shows
  const base = slot < 5 ? h1 : slot < 8 ? h2 : h1 + Math.PI;
  const h = base + (rnd(seed, 8) - 0.5) * 0.5;
  const L = 0.66 + rnd(seed, 9) * 0.18, C = 0.12 + rnd(seed, 10) * 0.07;
  return `rgb(${fromLab([L, C * Math.cos(h), C * Math.sin(h)]).join(' ')})`;
};
// Pieces don't go see-through as they go: they blend into the background colour behind them,
// so they stay solid and flat. The ones further back carry some of that blend the whole time.
// where a piece is `t` seconds after the tap: it flies out, slowing in the air, and gravity pulls it down
export function piecePos(p, t) {
  const go = (1 - Math.exp(-DRAG * t)) / DRAG;   // how far it's got, slowing in the air
  return [12 + p.x0 + p.vx * go, 12 + p.y0 + p.vy * go + 0.5 * GRAVITY * t * t];
}
export function Confetti({ t, hue, set }) {
  const pieces = set.map((p, i) => {
    const [x, y] = piecePos(p, t);
    const left = clamp(1 - (t - 0.35) / (p.life - 0.35)), pop = clamp(t / 0.06);
    if (left <= 0) return null;
    const blend = Math.round(100 - (100 - p.haze) * left);   // % of background mixed in
    const r = p.tilt + p.spin * t, flip = Math.abs(Math.cos(t * 9 + p.wobble));   // tumbling: turns and flips edge-on
    const c = `color-mix(in srgb, ${confettiColor(hue, i, p.seed)}, var(--confetti-bg, #1f1f23) ${blend}%)`;
    const s = pop * p.size;
    return (
      <g key={i} transform={`translate(${x} ${y}) rotate(${r}) scale(${s} ${s * (0.35 + 0.65 * flip)})`} style={{ fill: c }}>
        {p.shape === 0 ? <circle r="1.7" /> : p.shape === 1 ? <rect x="-1.15" y="-2.35" width="2.3" height="4.7" rx="0.55" /> : <rect x="-1.6" y="-1.6" width="3.2" height="3.2" rx="0.5" />}
      </g>
    );
  });
  // the ones further back are drawn first, behind the rest
  return [...pieces.filter((_, i) => set[i].back), ...pieces.filter((_, i) => !set[i].back)];
}
export function TwinDrops({ size, k = 1, hue, fill = PINK, edge = 0, wire = null, at = null }) {
  const clock = useClock(k, 1.3);
  const t = at ?? clock;   // (`at`: held at that moment, for the wireframe page)
  const [set] = useState(makeConfetti);   // a new scatter for each tap
  const cut = `td${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  // the confetti is the tap's answer, right at the press; the turn follows a beat behind it
  const u = Math.max(0, t - 0.08);
  const turn = Math.PI * 2 * (1 - Math.exp(-7 * u) * (1 + 7 * u));   // eases to a stop, no overshoot
  const grow = 1 - 0.4 * Math.exp(-5 * t) * Math.cos(8 * t);        // a little past full size and back
  const heart = (paint, line) => <g transform={sc(grow, 12, 20.5)}><Halves turn={turn} fill={paint} edge={line} /></g>;
  // To keep the heart easy to read over the confetti, the confetti is cut away in a thin gap all
  // round the heart (like a sticker's border, but see-through), so the two never touch. The gap
  // follows the heart as it turns and grows.
  return (
    <Svg size={size}>
      <defs>
        <mask id={cut} maskUnits="userSpaceOnUse" x="-24" y="-24" width="72" height="72">
          <rect x="-24" y="-24" width="72" height="72" fill="#fff" />
          {heart('#000', edge + 3.2)}
        </mask>
      </defs>
      {wire?.Under && <wire.Under t={t} turn={turn} grow={grow} set={set} edge={edge} hue={hue} />}
      <g mask={`url(#${cut})`}><Confetti t={t} hue={hue} set={set} /></g>
      {heart(fill, edge)}
      {wire?.Over && <wire.Over t={t} turn={turn} grow={grow} set={set} edge={edge} />}
    </Svg>
  );
}
export const TWIN_DROPS_LENGTH = 1.3;   // seconds
