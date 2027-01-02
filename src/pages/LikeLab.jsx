// /like-lab: ways the heart in the game's … menu could animate when you like a game, side by
// side, so one can be picked: six general ones, and one for each of the biggest genres (the way
// YouTube's like button changes with the video). Temporary, like /toasts. Every heart works
// without signing in and saves nothing. "Slow motion" plays them at a quarter speed.
//
// Everything is drawn in flat colours, like YouTube's and X's like buttons: the sense of depth
// comes only from how things move (turning, foreshortening, overlapping), never from shading.
import { useEffect, useId, useState } from 'react';
import { animate, motion } from 'motion/react';
import { Squircle } from '../components/ui.jsx';
import { label, useGames } from '../data.js';
import { Thumb, fromLab, toLab } from '../components/GameCard.jsx';

const PINK = '#ff5c72';
const HEART = 'M2 8.69444C2 13.0348 7.58942 17.858 10.4107 19.9677C11.3601 20.6776 12.6399 20.6776 13.5893 19.9677C16.4106 17.858 22 13.0348 22 8.69444C22 5.82563 19.8947 3.5 17 3.5C15.5 3.5 14 4 12 6C10 4 8.5 3.5 7 3.5C4.10526 3.5 2 5.82563 2 8.69444Z';
// the heart's right half, a teardrop with its flat side down the middle (the left is its mirror)
const HALF = 'M12 20.5C12.56 20.5 13.11 20.32 13.59 19.97C16.41 17.86 22 13.03 22 8.69C22 5.83 19.89 3.5 17 3.5C15.5 3.5 14 4 12 6Z';
const MIRROR = 'translate(24 0) scale(-1 1)';
const at = (x, y) => ({ transformOrigin: `${x}px ${y}px`, transformBox: 'view-box' });
const MID = at(12, 12);
const W = (size) => 36 / size;   // as thick on screen as the site's big icons

// timing: k slows everything down (1 = real speed)
const tw = (k, duration, more = {}) => ({ ...more, duration: duration * k, delay: (more.delay || 0) * k });
const sp = (k, stiffness, damping, delay = 0, mass = 1) => ({ type: 'spring', stiffness: stiffness / k / k, damping: damping / k, delay: delay * k, mass });
const useKey = () => useId().replace(/[^a-zA-Z0-9]/g, '');

// ---- the heart --------------------------------------------------------------------------

// each drawing's own clip path for the heart
function Paints({ id }) {
  return <defs><clipPath id={`${id}c`}><path d={HEART} /></clipPath></defs>;
}
// the heart itself (or `half` of it), in flat pink
function Body({ half, tone = PINK }) {
  return <path d={half ? HALF : HEART} fill={tone} />;
}
// drawn on a canvas three times the heart's size (the heart in its middle), so the bits that fly
// out past the heart are never cut off
// (the drawing itself sits in an inner 24 x 24 box, so every part turns and grows about the
// point it names in the heart's own coordinates, its centre at 12, 12)
const Svg = ({ size, children, style }) => (
  <svg width={size * 3} height={size * 3} viewBox="-24 -24 72 72" style={{ display: 'block', margin: -size, pointerEvents: 'none', ...style }} aria-hidden="true">
    <svg x="0" y="0" width="24" height="24" viewBox="0 0 24 24" overflow="visible">{children}</svg>
  </svg>
);
function Still({ size }) {
  const id = useKey();
  return <Svg size={size}><Paints id={id} /><Body /></Svg>;
}
// not liked: the outline; unliking settles it back in with a soft dip
const Outline = ({ size }) => <Svg size={size}><path d={HEART} fill="none" stroke="currentColor" strokeWidth={W(size)} strokeLinejoin="round" /></Svg>;
const Unlike = ({ size, k, run }) => (
  <motion.span key={`off${run}`} style={{ display: 'grid' }} initial={run ? { scale: 0.75 } : false} animate={{ scale: 1 }} transition={sp(k, 600, 22)}>
    <Outline size={size} />
  </motion.span>
);
// every animation: liked and just tapped plays it; otherwise the still states
// `dur` is how long it plays (at real speed): once it's done, it's swapped for the plain still
// heart, so every one ends on exactly the same heart with nothing else left behind
const anim = (Play, dur) => function Heart(props) {
  const { on, run, size, k } = props;
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (!on || !run) return undefined;
    const id = setTimeout(() => setDone(run), dur * k * 1000 + 60);
    return () => clearTimeout(id);
  }, [on, run, k]);
  if (!on) return <Unlike size={size} k={k} run={run} />;
  if (!run || done === run) return <Still size={size} />;
  return <Play key={run} {...props} />;
};

// ---- six general ones ---------------------------------------------------------------------

// ---- the two-halves turn, shared -----------------------------------------------------------

const clamp = (x) => Math.min(1, Math.max(0, x));
const outCubic = (x) => 1 - (1 - clamp(x)) ** 3;
// scale about a point
const sc = (s, x = 12, y = 12) => `translate(${x} ${y}) scale(${s}) translate(${-x} ${-y})`;
// time since it started, in seconds at real speed, running for `total`
function useClock(k, total) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const c = animate(0, total, { duration: total * k, ease: 'linear', onUpdate: setT });
    return () => c.stop();
  }, [k, total]);
  return t;
}
// `n` whole turns easing out over `d` seconds from `t0`
const spin = (t, t0, d, n = 1) => outCubic((t - t0) / d) * Math.PI * 2 * n;
// a small settling bounce over `d` seconds from `t0` (1 before and after)
const settle = (t, t0, d, amp = 0.13) => {
  const u = clamp((t - t0) / d);
  return t < t0 ? 1 : 1 + amp * Math.sin(u * Math.PI * 2.5) * (1 - u) ** 1.5;
};
// a springy arrival from `from` to 1
const arrive = (t, from, t0 = 0) => (t < t0 ? from : 1 - (1 - from) * Math.exp(-8 * (t - t0)) * Math.cos(13 * (t - t0)));

// 1. Twin Drops: the heart is its own two halves (the site's heart split down the middle), both
// pinned at its bottom point. On a like, each half swings on that point so the round tops slide
// across in opposite directions and pass each other, the one in front a little bigger and on top,
// so the heart looks like a solid thing turning round once on its point; then it settles, exactly
// the usual heart, with a small bounce. The halves never bend or stretch: each only swings on the
// point and grows or shrinks evenly. Both stay the same pink throughout.
const TIP = [12, 20.5];
const REACH = Math.hypot(5, 11.81), LEAN = Math.atan2(5, 11.81);   // from the point to a top's centre
// each half is a whole upside-down teardrop, round on both sides: exactly the heart's own half
// from the point up and over its top into the dip in the middle, then, instead of the straight
// cut back down, a gentle curve that carries on from the dip and bows across to the point. The
// bowed sides tuck inside the other half, so at rest the two drops make exactly the heart, dip and
// all, and nothing changes when the still heart takes over.
const DROP = 'M12 20.5C12.56 20.5 13.11 20.32 13.59 19.97C16.41 17.86 22 13.03 22 8.69C22 5.83 19.89 3.5 17 3.5C15.5 3.5 14 4 12 6C10 8 9.3 13.5 12 20.5Z';
// the heart as its two drops, turned `turn` round its point; at rest (whole turns) it's exactly
// the still heart
function Halves({ turn = 0, fill = PINK }) {
  if (Math.abs(Math.sin(turn)) < 1e-6 && Math.cos(turn) > 0) return <Body tone={fill} />;
  const halves = [[0, 1], [Math.PI, -1]].map(([phase, side]) => {
    const c = Math.cos(turn + phase), z = Math.sin(turn + phase);
    // swing it on the point until its top is where the turn puts it (5 * c across from the middle)
    const swing = (Math.asin(clamp((5 * c / REACH + 1) / 2) * 2 - 1) - side * LEAN) * 180 / Math.PI;
    return { side, z, swing };
  }).sort((a, b) => a.z - b.z);   // the one behind first
  const home = clamp(((Math.cos(turn) + 1) / 2 - 0.97) / 0.03);   // how nearly back at rest
  return (
    <g>
      {halves.map((h) => (
        <g key={h.side} transform={`translate(${TIP[0]} ${TIP[1]}) rotate(${h.swing}) scale(${1 + 0.1 * h.z}) translate(${-TIP[0]} ${-TIP[1]})`}>
          <path d={DROP} fill={fill} transform={h.side < 0 ? MIRROR : undefined} />
        </g>
      ))}
      {home > 0 && <path d={HEART} fill={fill} opacity={home} />}
    </g>
  );
}
// It turns round once and calmly comes to a stop facing you (no swinging back), and as it
// stops, its growth carries it a touch past full size and back, a little bounce. The moment
// it's tapped, a pop of confetti bursts out of it: each piece flies up and out, slows in the
// air, tumbles, then falls under gravity and fades as it falls. Everything runs off one clock
// from the tap, so it reads as one lively motion.
const PALETTE = ['#ff5c72', '#ffc857', '#5cd6a8', '#5ab0ff', '#a98bff', '#ff8a5c', '#ff7ad1'];
const rnd = (i, n) => { const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); };   // steady "random"
const PIECES = 18;
// Made fresh on every tap, so no two bursts are alike: each piece gets its own angle, speed,
// start spot, spin and path, scattered loosely round the circle (not evenly spaced) with a kick upward.
function makeConfetti() {
  const R = Math.random;
  const slots = Array.from({ length: PIECES }, (_, i) => i).sort(() => R() - 0.5);
  return slots.map((slot, i) => {
    const a = ((slot + R() * 1.4 - 0.2) / PIECES) * Math.PI * 2;
    const back = i % 3 === 1;   // about a third sit further back: slower, smaller, part-blended into the background
    const speed = (55 + R() * 48) * (back ? 0.7 : 1);
    return {
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - (14 + R() * 18),   // a harder kick, upward
      x0: (R() - 0.5) * 6, y0: (R() - 0.5) * 5, shape: Math.floor(R() * 3),   // 0 dot, 1 bar, 2 square
      spin: (R() - 0.5) * 900, tilt: R() * 180, wobble: R() * 6, life: 0.95 + R() * 0.3,
      back, haze: back ? 30 + R() * 20 : 0, size: back ? 0.78 : 0.9 + R() * 0.2, seed: R() * 1000,
    };
  });
}
const DRAG = 4.2, GRAVITY = 20;   // bursts out fast, slows quickly, then falls
// The confetti's colours, from the game's icon (its two colours), each piece a slightly different
// shade, all bright enough to read on the dark menu. A grey icon gets the usual party colours.
const hex2rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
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
const confettiColor = (hues, i, seed = i) => {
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
function Confetti({ t, hue, set }) {
  const pieces = set.map((p, i) => {
    const go = (1 - Math.exp(-DRAG * t)) / DRAG;   // how far it's got, slowing in the air
    const x = 12 + p.x0 + p.vx * go, y = 12 + p.y0 + p.vy * go + 0.5 * GRAVITY * t * t;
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
const TwinDrops = anim(function TwinDrops({ size, k, hue }) {
  const t = useClock(k, 1.3);
  const [set] = useState(makeConfetti);   // a new scatter for each tap
  // the confetti is the tap's answer, right at the press; the turn follows a beat behind it
  const u = Math.max(0, t - 0.08);
  const turn = Math.PI * 2 * (1 - Math.exp(-7 * u) * (1 + 7 * u));   // eases to a stop, no overshoot
  const grow = 1 - 0.4 * Math.exp(-5 * t) * Math.cos(8 * t);        // a little past full size and back
  return (
    <Svg size={size}>
      <Confetti t={t} hue={hue} set={set} />
      <g transform={sc(grow, 12, 20.5)}><Halves turn={turn} /></g>
    </Svg>
  );
}, 1.3);

// 2. Flip: the outline turns over like a card and its back is the filled heart, landing with a
// little overshoot
const Flip = anim(function Flip({ size, k }) {
  const face = { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' };
  return (
    <span style={{ display: 'grid', width: size, height: size, perspective: size * 4 }}>
      <motion.span style={{ position: 'relative', width: size, height: size, transformStyle: 'preserve-3d' }}
        initial={{ rotateY: 0, scale: 1 }} animate={{ rotateY: 540, scale: [1, 1.12, 1] }}
        transition={{ rotateY: sp(k, 140, 14), scale: tw(k, 0.5) }}>
        <span style={face}><Outline size={size} /></span>
        <span style={{ ...face, transform: 'rotateY(180deg)' }}><Still size={size} /></span>
      </motion.span>
    </span>
  );
}, 1.4);

// 4. Fill Up: pink rises inside the outline like a glass filling, its surface rocking
// gently, then the heart gives one small bounce when it's full
const FillUp = anim(function FillUp({ size, k }) {
  const id = useKey();
  return (
    <Svg size={size}>
      <Paints id={id} />
      <motion.g style={MID} animate={{ scale: [1, 1, 1.12, 0.96, 1] }} transition={tw(k, 0.85, { times: [0, 0.58, 0.72, 0.86, 1] })}>
        <g clipPath={`url(#${id}c)`}>
          <motion.g initial={{ y: 21 }} animate={{ y: -2 }} transition={tw(k, 0.55, { ease: [0.4, 0, 0.2, 1] })}>
            <motion.path fill={PINK} initial={{ x: 0 }} animate={{ x: -10 }} transition={tw(k, 0.55, { ease: 'linear' })}
              d="M-4 4 Q1 1.6 6 4 T16 4 T26 4 T36 4 T46 4 V34 H-4Z" />
          </motion.g>
        </g>
        <motion.path d={HEART} fill="none" stroke={PINK} strokeLinejoin="round" initial={{ strokeWidth: 1.2 }} animate={{ strokeWidth: [1.2, 1.2, 0] }} transition={tw(k, 0.85, { times: [0, 0.6, 1] })} />
      </motion.g>
    </Svg>
  );
}, 0.9);

// 5. Heartbeat: two quick beats, like a pulse, each sending a thin pink ring out around it
const Heartbeat = anim(function Heartbeat({ size, k }) {
  const glow = (delay) => (
    <motion.span style={{ position: 'absolute', inset: '-20%', borderRadius: '50%', border: `${Math.max(1.5, size / 24)}px solid ${PINK}` }}
      initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: [0, 0.7, 0], scale: [0.5, 1, 1.25] }} transition={tw(k, 0.55, { delay, ease: 'easeOut' })} />
  );
  return (
    <span style={{ position: 'relative', display: 'grid' }}>
      {glow(0)}{glow(0.26)}
      <motion.span style={{ display: 'grid', position: 'relative' }} initial={{ scale: 0.8 }} animate={{ scale: [0.8, 1.22, 0.96, 1.14, 1] }}
        transition={tw(k, 0.62, { times: [0, 0.2, 0.42, 0.62, 1], ease: 'easeInOut' })}>
        <Still size={size} />
      </motion.span>
    </span>
  );
}, 0.85);

// 6. Sparkle Orbit: the heart springs full while three small gold glints circle it once on a
// tilted orbit (passing behind it and out in front) and wink out
const STAR = 'M0 -3.2C.35 -.9.9 -.35 3.2 0 .9.35.35.9 0 3.2-.35.9-.9.35-3.2 0-.9-.35-.35-.9 0-3.2Z';
const SparkleOrbit = anim(function SparkleOrbit({ size, k }) {
  const id = useKey();
  const glint = (i) => {
    const a0 = (i / 3) * 360;
    return (
      <motion.g key={i} initial={{ rotate: a0 }} animate={{ rotate: a0 + 260 }} style={MID} transition={tw(k, 0.85, { ease: [0.2, 0.6, 0.4, 1] })}>
        {/* squashed into an ellipse so the orbit looks tilted */}
        <g transform="translate(12 12) scale(1 0.42) translate(-12 -12)">
          <motion.path d={STAR} transform="translate(12 -4)" fill="#ffd36e" initial={{ scale: 0 }} animate={{ scale: [0, 1.3, 1, 0] }}
            transition={tw(k, 0.85, { times: [0, 0.25, 0.7, 1] })} />
        </g>
      </motion.g>
    );
  };
  return (
    <Svg size={size}>
      <Paints id={id} />
      <SpinHeart k={k} from={0.3} turnFor={0.7} />
      {[0, 1, 2].map(glint)}
    </Svg>
  );
}, 1.15);

// a heart that springs in from `from` while turning round once over `turnFor` seconds
function SpinHeart({ k, from = 0.6, turnFor = 0.6, delay = 0 }) {
  const t = useClock(k, delay + Math.max(1, turnFor + 0.4));
  return <g transform={sc(arrive(t, from, delay))}><Halves turn={spin(t, delay, turnFor)} /></g>;
}

// ---- for the biggest genres ----------------------------------------------------------------

// Arcade: three gold coins flip up out of the heart, spinning, and drop away
const Arcade = anim(function Arcade({ size, k }) {
  const id = useKey();
  const coin = (i) => {
    const dx = [-7, 0, 7][i], up = [-11, -15, -11][i];
    return (
      <motion.g key={i} initial={{ x: 0, y: 2, scale: 0.4, opacity: 0 }} animate={{ x: dx, y: [2, up, up + 7], scale: 1, opacity: [0, 1, 1, 0] }} style={at(12, 6)}
        transition={{ x: tw(k, 0.8, { delay: 0.06 * i, ease: 'easeOut' }), y: tw(k, 0.8, { delay: 0.06 * i, times: [0, 0.45, 1], ease: ['easeOut', 'easeIn'] }),
          scale: tw(k, 0.3, { delay: 0.06 * i }), opacity: tw(k, 0.8, { delay: 0.06 * i, times: [0, 0.12, 0.8, 1] }) }}>
        <motion.g style={at(12, 6)} animate={{ scaleX: [1, 0.15, 1, 0.15, 1] }} transition={tw(k, 0.8, { delay: 0.06 * i, ease: 'linear' })}>
          <ellipse cx="12" cy="6.6" rx="2.7" ry="2.7" fill="#b8860b" />
          <circle cx="12" cy="6" r="2.7" fill="#ffcf3f" />
          <circle cx="12" cy="6" r="1.7" fill="none" stroke="#e0a400" strokeWidth="0.5" />
        </motion.g>
      </motion.g>
    );
  };
  return (
    <Svg size={size}>
      <Paints id={id} />
      <SpinHeart k={k} />
      {[0, 1, 2].map(coin)}
    </Svg>
  );
}, 1.0);

// Adventure: a little pennant is planted in the top of the heart and flutters
const Adventure = anim(function Adventure({ size, k }) {
  const id = useKey();
  return (
    <Svg size={size}>
      <Paints id={id} />
      <SpinHeart k={k} />
      <motion.g initial={{ y: -8, opacity: 0 }} animate={{ y: [-8, 0.6, 0, 0, 5], opacity: [0, 1, 1, 1, 0] }}
        transition={tw(k, 1.3, { delay: 0.45, times: [0, 0.18, 0.28, 0.78, 1], ease: 'easeInOut' })}>
        <rect x="11.55" y="-3.2" width="0.9" height="10" rx="0.45" fill="#d8d8de" />
        <circle cx="12" cy="-3.4" r="0.8" fill="#ffcf3f" />
        <motion.path fill="#ffcf3f" style={at(12.4, -1)} d="M12.4 -2.6 L18 -0.8 L12.4 1.2Z"
          animate={{ skewY: [0, -14, 8, -6, 3, 0], scaleX: [0.3, 1, 0.9, 1, 0.95, 1] }} transition={tw(k, 0.9, { delay: 0.55 })} />
      </motion.g>
    </Svg>
  );
}, 1.8);

// Puzzle: the heart comes together from four pieces that slide in and lock, with a click-flash
// along the seams
const Puzzle = anim(function Puzzle({ size, k }) {
  const id = useKey();
  const piece = (x, y, w, h, fx, fy, i) => (
    <motion.g key={i} initial={{ x: fx, y: fy, rotate: fx * 3, opacity: 0 }} animate={{ x: 0, y: 0, rotate: 0, opacity: 1 }} style={MID}
      transition={{ ...sp(k, 420, 24, 0.04 * i), opacity: tw(k, 0.1, { delay: 0.04 * i }) }}>
      <g clipPath={`url(#${id}q${i})`}><Body /></g>
      <defs><clipPath id={`${id}q${i}`}><rect x={x} y={y} width={w} height={h} /></clipPath></defs>
    </motion.g>
  );
  return (
    <Svg size={size}>
      <Paints id={id} />
      {piece(0, 0, 12, 11, -6, -5, 0)}{piece(12, 0, 12, 11, 6, -5, 1)}{piece(0, 11, 12, 13, -6, 5, 2)}{piece(12, 11, 12, 13, 6, 5, 3)}
      <motion.g clipPath={`url(#${id}c)`} initial={{ opacity: 0 }} animate={{ opacity: [0, 0.9, 0] }} transition={tw(k, 0.35, { delay: 0.3 })}>
        <rect x="11.5" y="0" width="1" height="24" fill="#fff" /><rect x="0" y="10.5" width="24" height="1" fill="#fff" />
      </motion.g>
    </Svg>
  );
}, 0.8);

// Strategy: a small gold crown settles onto the heart, catching the light
const Strategy = anim(function Strategy({ size, k }) {
  const id = useKey();
  return (
    <Svg size={size}>
      <Paints id={id} />
      <SpinHeart k={k} />
      <motion.g style={at(12, 3)} initial={{ y: -9, rotate: -14, opacity: 0 }}
        animate={{ y: [-9, 0.8, 0, 0, -3], rotate: [-14, 3, 0, 0, 0], opacity: [0, 1, 1, 1, 0] }}
        transition={tw(k, 1.05, { delay: 0.5, times: [0, 0.3, 0.45, 0.8, 1], ease: 'easeInOut' })}>
        <path d="M8 3.6 L8.6 -1.4 L10.4 1.2 L12 -2.4 L13.6 1.2 L15.4 -1.4 L16 3.6Z" fill="#ffcf3f" stroke="#c98f00" strokeWidth="0.35" strokeLinejoin="round" />
        <rect x="8" y="2.9" width="8" height="0.9" fill="#e0a400" />
        <circle cx="12" cy="-2.5" r="0.55" fill="#fff6d6" />
        <motion.rect x="7" y="-3" width="1.6" height="8" fill="#fff" opacity="0.7" transform="rotate(20 12 1)"
          initial={{ x: 0 }} animate={{ x: 10, opacity: [0, 0.8, 0] }} transition={tw(k, 0.4, { delay: 0.85 })} />
      </motion.g>
    </Svg>
  );
}, 1.6);

// the halves turning once over `d` seconds, for hearts already moved by something else
function SpunHalves({ k, d }) {
  const t = useClock(k, d);
  return <Halves turn={spin(t, 0, d)} />;
}

// Sports: the heart drops in like a ball, squashes as it lands on its shadow, and bounces twice
const Sports = anim(function Sports({ size, k }) {
  const id = useKey();
  const T = tw(k, 0.9, { times: [0, 0.3, 0.38, 0.55, 0.66, 0.78, 0.86, 1], ease: 'easeInOut' });
  return (
    <Svg size={size}>
      <Paints id={id} />
      <motion.ellipse cx="12" cy="22.6" rx="6" ry="1" fill="currentColor" style={MID}
        animate={{ opacity: [0.05, 0.4, 0.4, 0.15, 0.35, 0.25, 0.3, 0], scaleX: [0.4, 1.15, 1.15, 0.7, 1.05, 0.85, 1, 1] }} transition={T} />
      <motion.g style={at(12, 21)} initial={{ y: -14 }}
        animate={{ y: [-14, 0, 0, -6, 0, -2, 0, 0], scaleY: [1.05, 1, 0.78, 1.04, 0.9, 1.02, 0.97, 1], scaleX: [0.95, 1, 1.18, 0.97, 1.08, 0.99, 1.02, 1] }} transition={T}>
        <SpunHalves k={k} d={0.75} />
      </motion.g>
    </Svg>
  );
}, 0.95);

// Driving: the heart zooms in from the left trailing speed lines, leans back as it brakes, kicks
// up two little puffs of dust, rocks forward to a stop and turns round once on its point
const Driving = anim(function Driving({ size, k }) {
  return (
    <Svg size={size}>
      {[6, 11.5, 17].map((y, i) => (
        <motion.rect key={y} y={y} height={i === 1 ? 1.3 : 0.9} rx="0.6" fill={i === 1 ? PINK : 'currentColor'} initial={{ x: -16, width: 0, opacity: 0 }}
          animate={{ x: [-16, -6, 1], width: [0, 11, 0], opacity: [0, 0.8, 0] }} transition={tw(k, 0.42, { delay: 0.03 * i, ease: 'easeOut' })} />
      ))}
      {[[4.5, 0], [7.5, 0.05]].map(([x, d], i) => (
        <motion.circle key={i} cy="20.2" fill="currentColor" initial={{ cx: x, r: 0, opacity: 0 }}
          animate={{ cx: x - 3.5, cy: 18.6, r: [0, 1.8, 2.3], opacity: [0, 0.5, 0] }} transition={tw(k, 0.55, { delay: 0.22 + d, ease: 'easeOut' })} />
      ))}
      <motion.g style={at(12, 21)} initial={{ x: -20, skewX: -20 }} animate={{ x: [-20, 0, 0], skewX: [-20, -20, 12, -5, 0] }}
        transition={{ x: tw(k, 0.3, { times: [0, 1, 1], ease: [0.2, 0.8, 0.3, 1] }), skewX: tw(k, 0.75, { times: [0, 0.3, 0.52, 0.78, 1] }) }}>
        <DriveHeart k={k} />
      </motion.g>
    </Svg>
  );
}, 1.3);
// (it turns round once after it's stopped)
function DriveHeart({ k }) {
  const t = useClock(k, 1.25);
  return <Halves turn={spin(t, 0.6, 0.6)} />;
}

// Fighting: the heart punches in with a jagged impact flash behind it and a short shake
const Fighting = anim(function Fighting({ size, k }) {
  const id = useKey();
  const bang = 'M12 -1 L14.2 6 L21 3 L17.4 9.6 L25 12 L17.4 14.4 L21 21 L14.2 18 L12 25 L9.8 18 L3 21 L6.6 14.4 L-1 12 L6.6 9.6 L3 3 L9.8 6Z';
  return (
    <Svg size={size}>
      <Paints id={id} />
      <motion.path d={bang} fill="#ffcf3f" style={MID} initial={{ scale: 0.3, opacity: 0, rotate: -10 }} animate={{ scale: [0.3, 1.15, 1.25], opacity: [0, 0.95, 0], rotate: 0 }} transition={tw(k, 0.38, { delay: 0.06 })} />
      <motion.path d={bang} fill="#fff" style={MID} initial={{ scale: 0.2, opacity: 0 }} animate={{ scale: [0.2, 0.8, 0.9], opacity: [0, 0.9, 0] }} transition={tw(k, 0.3, { delay: 0.06 })} />
      <motion.g style={MID} initial={{ scale: 1.8, opacity: 0 }} animate={{ scale: 1, opacity: 1, x: [0, 0, -1.4, 1.2, -0.7, 0.3, 0] }}
        transition={{ scale: tw(k, 0.12, { ease: 'easeIn' }), opacity: tw(k, 0.08), x: tw(k, 0.45, { delay: 0.1 }) }}>
        <Body />
      </motion.g>
    </Svg>
  );
}, 0.6);

// Horror: the heart comes in a deep red, flickers once, a drop runs off its tip, and it warms back
// to the usual pink as it settles
const Horror = anim(function Horror({ size, k }) {
  const DARK = '#9e1234';
  return (
    <Svg size={size}>
      <motion.g initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.35, 1, 1] }} transition={tw(k, 0.5, { times: [0, 0.3, 0.45, 0.6, 1] })}>
        <motion.path d={HEART} initial={{ fill: DARK }} animate={{ fill: [DARK, DARK, PINK] }} transition={tw(k, 1.3, { times: [0, 0.6, 1], ease: 'easeInOut' })} />
      </motion.g>
      <motion.g initial={{ y: 0, opacity: 0 }} animate={{ y: [0, 0, 5], opacity: [0, 1, 0] }} transition={tw(k, 0.9, { delay: 0.35, times: [0, 0.35, 1], ease: 'easeIn' })}>
        <motion.path d="M12 19.6 C12.9 21 13.3 21.8 13.3 22.4 A1.3 1.3 0 0 1 10.7 22.4 C10.7 21.8 11.1 21 12 19.6Z" fill={DARK} style={at(12, 19.6)}
          initial={{ scaleY: 0 }} animate={{ scaleY: [0, 1.3, 1] }} transition={tw(k, 0.5, { delay: 0.35 })} />
      </motion.g>
    </Svg>
  );
}, 1.35);

// .io: little dots are pulled in from around it and the heart grows as it swallows them
const Io = anim(function Io({ size, k }) {
  const id = useKey();
  const dots = [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * Math.PI * 2 + 0.3);
  return (
    <Svg size={size}>
      <Paints id={id} />
      {dots.map((a, i) => (
        <motion.g key={i} initial={{ x: Math.cos(a) * 14, y: Math.sin(a) * 14, scale: 1, opacity: 0 }}
          animate={{ x: 0, y: 0, scale: 0.3, opacity: [0, 1, 1, 0] }} transition={tw(k, 0.42, { delay: 0.03 * i, ease: [0.5, 0, 0.9, 0.6] })}>
          <circle cx="12" cy="12" r="1.5" fill={['#5cd6a8', '#5ab0ff', '#ffc857'][i % 3]} />
        </motion.g>
      ))}
      <IoHeart k={k} />
    </Svg>
  );
}, 1.2);

// (growing a step with each dot it swallows, then a turn as it's done)
function IoHeart({ k }) {
  const t = useClock(k, 1.15);
  const eaten = clamp(t / 0.55);
  const s = t < 0.55 ? 0.55 + 0.3 * eaten : 0.85 + 0.15 * outCubic((t - 0.55) / 0.2);
  return <g transform={sc(t < 0.75 ? s : settle(t, 0.75, 0.4, 0.08))}><Halves turn={spin(t, 0.5, 0.6)} /></g>;
}

const GENERAL = [
  ['Twin Drops', 'The heart\u2019s two halves swing past each other on its point, it calmly spins to a stop with a little bounce, while a burst of confetti pops out, arcs and falls as it fades.', TwinDrops],
  ['Flip', 'The outline turns over like a card, and its back is the filled heart.', Flip],
  ['Fill Up', 'Pink rises inside the outline like a glass filling, then one small bounce.', FillUp],
  ['Heartbeat', 'Two quick beats, each sending a thin pink ring out around it.', Heartbeat],
  ['Sparkle Orbit', 'Three gold glints circle it on a tilted orbit as it springs in, turning round once.', SparkleOrbit],
];
const GENRES = [
  ['arcade', 'The heart turns round once as three gold coins spin up out of it and drop away.', Arcade],
  ['adventure', 'The heart turns round once, a little pennant is planted in its top, flutters, and sinks away.', Adventure],
  ['puzzle', 'Four pieces slide in and lock together, with a flash along the seams.', Puzzle],
  ['strategy', 'The heart turns round once, a small gold crown settles on it, catches the light, and lifts away.', Strategy],
  ['sports', 'It drops in spinning like a ball, squashes on landing and bounces twice.', Sports],
  ['fighting', 'It punches in with an impact flash behind it and a short shake.', Fighting],
  ['driving', 'It zooms in from the left with speed lines, leans back braking, kicks up dust, rocks to a stop and turns round once.', Driving],
  ['io', 'Little dots get pulled in, it grows as it swallows them, then turns round once.', Io],
  ['horror', 'It comes in deep red, flickers, a drop runs off its tip, and it warms back to pink.', Horror],
];

function Option({ n, name, line, Anim, k, hue, bare }) {
  const [on, setOn] = useState(false);
  const [run, setRun] = useState(0);
  const tap = () => { setOn((v) => !v); setRun((r) => r + 1); };
  return (
    <Squircle radius={24} className={`ll-card${bare ? ' bare' : ''}`}>
      {!bare && <div className="ll-words">{n && <span className="ll-n">{n}</span>}<h2>{name}</h2><p>{line}</p></div>}
      <div className="ll-try">
        {/* at the size it is in the menu */}
        <button type="button" className={`ll-btn${on ? ' on' : ''}`} onClick={tap} aria-label={`${name || 'Twin Drops'}: ${on ? 'unlike' : 'like'}`}>
          <Anim on={on} run={run} size={18} k={k} hue={hue} />
        </button>
        {/* and big, to see what it does */}
        <button type="button" className={`ll-btn big${on ? ' on' : ''}`} onClick={tap} aria-label={`${name || 'Twin Drops'}, big: ${on ? 'unlike' : 'like'}`}>
          <Anim on={on} run={run} size={72} k={k} hue={hue} />
        </button>
      </div>
    </Squircle>
  );
}

// a random handful of games with colourful icons, to see the confetti follow each one
function assortment(games, n = 12) {
  const pool = (games || []).filter((g) => g.icon && iconHue(g) != null);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, n);
}
// Twin Drops on its own, with a game to take the confetti's colours from
function Playground({ games, k }) {
  const [deal, setDeal] = useState(0);
  const [list, setList] = useState([]);
  useEffect(() => { setList(assortment(games)); }, [games, deal]);
  const [pick, setPick] = useState(0);
  const game = list[pick];
  return (
    <Squircle radius={28} className="ll-play">
      <div className="ll-play-words">
        <h2>Twin Drops</h2>
        <p>Pick a game and tap the heart: the confetti takes its colours from the game's icon, each piece a different accent that goes with it.</p>
        <div className="ll-games">
          {list.map((g, i) => (
            <button key={g.slug} type="button" className={`ll-game${i === pick ? ' on' : ''}`} onClick={() => setPick(i)} title={g.name} aria-label={g.name} aria-pressed={i === pick}>
              <Thumb game={g} size={40} eager />
            </button>
          ))}
          <button type="button" className="ll-shuffle" onClick={() => { setPick(0); setDeal((d) => d + 1); }}>Other games</button>
        </div>
        {game && <p className="ll-picked">As {game.name}</p>}
      </div>
      <Option key={game?.slug} name="" line="" Anim={TwinDrops} k={k} hue={game ? iconHues(game) : null} bare />
    </Squircle>
  );
}

export default function LikeLab() {
  const [slow, setSlow] = useState(false);
  const k = slow ? 4 : 1;
  const data = useGames();
  return (
    <main className="ll">
      <header className="ll-head">
        <h1>Like button</h1>
        <p>Tap a heart to like it, and again to unlike. Each shows at its size in the menu and big. Nothing is saved.</p>
        <label className="ll-slow"><input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} /> Slow motion</label>
      </header>
      <Playground games={data?.games} k={k} />
      <h3 className="ll-section">For every game</h3>
      <div className="ll-grid">
        {GENERAL.map(([name, line, Anim], i) => <Option key={name} n={i + 1} name={name} line={line} Anim={Anim} k={k} />)}
      </div>
      <h3 className="ll-section">By genre</h3>
      <p className="ll-note">A game would use the one for its first genre; games in other genres would use the one picked above.</p>
      <div className="ll-grid">
        {GENRES.map(([genre, line, Anim]) => <Option key={genre} name={label(genre)} line={line} Anim={Anim} k={k} />)}
      </div>
    </main>
  );
}
