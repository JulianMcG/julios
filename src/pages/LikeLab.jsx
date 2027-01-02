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
import { label } from '../data.js';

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
// drawn on a canvas twice the heart's size (the heart in its middle), so the bits that fly
// out past the heart are never cut off
// (the drawing itself sits in an inner 24 x 24 box, so every part turns and grows about the
// point it names in the heart's own coordinates, its centre at 12, 12)
const Svg = ({ size, children, style }) => (
  <svg width={size * 2} height={size * 2} viewBox="-12 -12 48 48" style={{ display: 'block', margin: -size / 2, ...style }} aria-hidden="true">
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
const anim = (Play) => function Heart(props) {
  const { on, run, size, k } = props;
  if (!on) return <Unlike size={size} k={k} run={run} />;
  if (!run) return <Still size={size} />;
  return <Play key={run} {...props} />;
};

// ---- six general ones ---------------------------------------------------------------------

// 1. Twin Drops: the heart is its own two halves (the site's heart split down the middle),
// both pinned at the bottom point. On a like, their round tops slide across in opposite
// directions and pass through each other (each half rounding into a teardrop as it crosses the
// middle, the one in front a little bigger), so the heart looks like a solid thing turning round
// once on its point; then it settles, exactly the usual heart, with a small bounce. Both halves
// stay the same pink throughout.
// each outline as its start and four curves, so one can be blended into another
const P_HALF = [[12, 20.5], [12.56, 20.5, 13.11, 20.32, 13.59, 19.97], [16.41, 17.86, 22, 13.03, 22, 8.69], [22, 5.83, 19.89, 3.5, 17, 3.5], [15.5, 3.5, 14, 4, 12, 6]];
const P_MIRROR = P_HALF.map((seg) => seg.map((v, i) => (i % 2 ? v : 24 - v)));
const P_DROP = [[12, 20.5], [12.3, 20.2, 12.6, 19.8, 12.9, 19.3], [14.6, 16.2, 17, 12, 17, 8.7], [17, 2.1, 7, 2.1, 7, 8.7], [7, 12.5, 10.2, 17.1, 12, 20.5]];
const blend = (a, b, t) => a.map((seg, i) => seg.map((v, j) => v + (b[i][j] - v) * t));
const toPath = (pts) => `M${pts[0].join(' ')}` + pts.slice(1).map((c) => `C${c.map((v) => v.toFixed(3)).join(' ')}`).join('') + 'Z';
// where a half's top is: 1 at home, 0 in the middle, -1 on the other side
const half = (c) => toPath(c >= 0 ? blend(P_DROP, P_HALF, c) : blend(P_DROP, P_MIRROR, -c));
const TwinDrops = anim(function TwinDrops({ size, k }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const c = animate(0, 1, { duration: 1.05 * k, ease: 'linear', onUpdate: setT });
    return () => c.stop();
  }, [k]);
  // one full turn over the first 62%, easing out; then a small settling bounce
  const TURN = 0.62, p = Math.min(1, t / TURN), e = 1 - (1 - p) ** 3;
  const turn = e * Math.PI * 2;
  const u = Math.max(0, (t - TURN) / (1 - TURN));
  const grow = t < TURN ? 0.72 + 0.28 * e : 1 + 0.13 * Math.sin(u * Math.PI * 2.5) * (1 - u) ** 1.5;
  const halves = [0, Math.PI].map((phase) => {
    const a = turn + phase;
    return { c: Math.cos(a), z: Math.sin(a) };
  }).sort((a, b) => a.z - b.z);   // the one behind first
  const tip = 'translate(12 20.5)', back = 'translate(-12 -20.5)';
  return (
    <Svg size={size}>
      <g transform={`${tip} scale(${grow}) ${back}`}>
        {p < 1
          ? halves.map((h, i) => <path key={i} d={half(h.c)} fill={PINK} transform={`${tip} scale(${1 + 0.1 * h.z}) ${back}`} />)
          : <Body />}
      </g>
    </Svg>
  );
});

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
});

// 3. Burst (what the menu has now): a pink ring opens, the heart springs up out of it, and
// little coloured dots scatter and fade
const BEADS = ['#ff5c72', '#ff8a5c', '#ffc857', '#5cd6a8', '#5ab0ff', '#a98bff', '#ff7ad1'].flatMap((c, i, all) => {
  const a = (i / all.length) * Math.PI * 2 - Math.PI / 2;
  return [{ c, a, r: 1.6, far: 27 }, { c, a: a + 0.34, r: 1.05, far: 20 }];
});
const Burst = anim(function Burst({ size, k }) {
  const id = useKey();
  return (
    <Svg size={size}>
      <Paints id={id} />
      <motion.circle cx="12" cy="12" fill="none" stroke={PINK} initial={{ r: 3, strokeWidth: 7, opacity: 1 }}
        animate={{ r: 18, strokeWidth: 0, opacity: [1, 1, 0] }} transition={tw(k, 0.38, { ease: [0.2, 0.7, 0.3, 1] })} />
      {BEADS.map((b, i) => (
        <motion.g key={i} initial={{ x: Math.cos(b.a) * 10, y: Math.sin(b.a) * 10, opacity: 0, scale: 0.4 }}
          animate={{ x: Math.cos(b.a) * (b.far - 12), y: Math.sin(b.a) * (b.far - 12), opacity: [0, 1, 0], scale: [0.4, 1, 0.6] }}
          transition={tw(k, 0.6, { delay: 0.14, ease: [0.16, 1, 0.3, 1] })}>
          <circle cx="12" cy="12" r={b.r} fill={b.c} />
        </motion.g>
      ))}
      <motion.g style={MID} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={sp(k, 460, 12, 0.16)}><Body /></motion.g>
    </Svg>
  );
});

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
        <path d={HEART} fill="none" stroke={PINK} strokeWidth="1.2" strokeLinejoin="round" />
      </motion.g>
    </Svg>
  );
});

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
});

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
      <motion.g style={MID} initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={sp(k, 380, 11)}><Body /></motion.g>
      {[0, 1, 2].map(glint)}
    </Svg>
  );
});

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
      <motion.g style={MID} initial={{ scale: 0.6 }} animate={{ scale: [0.6, 1.14, 0.96, 1] }} transition={tw(k, 0.45)}><Body /></motion.g>
      {[0, 1, 2].map(coin)}
    </Svg>
  );
});

// Adventure: a little pennant is planted in the top of the heart and flutters
const Adventure = anim(function Adventure({ size, k }) {
  const id = useKey();
  return (
    <Svg size={size}>
      <Paints id={id} />
      <motion.g initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={sp(k, 500, 18, 0.18)}>
        <rect x="11.55" y="-3.2" width="0.9" height="10" rx="0.45" fill="#d8d8de" />
        <circle cx="12" cy="-3.4" r="0.8" fill="#ffcf3f" />
        <motion.path fill="#ffcf3f" style={at(12.4, -1)} d="M12.4 -2.6 L18 -0.8 L12.4 1.2Z"
          animate={{ skewY: [0, -14, 8, -6, 3, 0], scaleX: [0.3, 1, 0.9, 1, 0.95, 1] }} transition={tw(k, 0.9, { delay: 0.22 })} />
      </motion.g>
      <motion.g style={MID} initial={{ scale: 0.6 }} animate={{ scale: [0.6, 1.1, 0.97, 1] }} transition={tw(k, 0.45)}><Body /></motion.g>
    </Svg>
  );
});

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
});

// Strategy: a small gold crown settles onto the heart, catching the light
const Strategy = anim(function Strategy({ size, k }) {
  const id = useKey();
  return (
    <Svg size={size}>
      <Paints id={id} />
      <motion.g style={MID} initial={{ scale: 0.6 }} animate={{ scale: [0.6, 1.1, 0.97, 1] }} transition={tw(k, 0.45)}><Body /></motion.g>
      <motion.g style={at(12, 3)} initial={{ y: -9, rotate: -14, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }} transition={{ ...sp(k, 420, 14, 0.15), opacity: tw(k, 0.1, { delay: 0.15 }) }}>
        <path d="M8 3.6 L8.6 -1.4 L10.4 1.2 L12 -2.4 L13.6 1.2 L15.4 -1.4 L16 3.6Z" fill="#ffcf3f" stroke="#c98f00" strokeWidth="0.35" strokeLinejoin="round" />
        <rect x="8" y="2.9" width="8" height="0.9" fill="#e0a400" />
        <circle cx="12" cy="-2.5" r="0.55" fill="#fff6d6" />
        <motion.rect x="7" y="-3" width="1.6" height="8" fill="#fff" opacity="0.7" transform="rotate(20 12 1)"
          initial={{ x: 0 }} animate={{ x: 10, opacity: [0, 0.8, 0] }} transition={tw(k, 0.4, { delay: 0.45 })} />
      </motion.g>
    </Svg>
  );
});

// Sports: the heart drops in like a ball, squashes as it lands on its shadow, and bounces twice
const Sports = anim(function Sports({ size, k }) {
  const id = useKey();
  const T = tw(k, 0.9, { times: [0, 0.3, 0.38, 0.55, 0.66, 0.78, 0.86, 1], ease: 'easeInOut' });
  return (
    <Svg size={size}>
      <Paints id={id} />
      <motion.ellipse cx="12" cy="22.6" rx="6" ry="1" fill="currentColor" style={MID}
        animate={{ opacity: [0.05, 0.4, 0.4, 0.15, 0.35, 0.25, 0.33, 0.3], scaleX: [0.4, 1.15, 1.15, 0.7, 1.05, 0.85, 1, 1] }} transition={T} />
      <motion.g style={at(12, 21)} initial={{ y: -14 }}
        animate={{ y: [-14, 0, 0, -6, 0, -2, 0, 0], scaleY: [1.05, 1, 0.78, 1.04, 0.9, 1.02, 0.97, 1], scaleX: [0.95, 1, 1.18, 0.97, 1.08, 0.99, 1.02, 1] }} transition={T}>
        <Body />
      </motion.g>
    </Svg>
  );
});

// Driving: the heart zooms in from the left with speed lines, leans into the stop and rocks back
const Driving = anim(function Driving({ size, k }) {
  const id = useKey();
  return (
    <Svg size={size}>
      <Paints id={id} />
      {[5, 11, 17].map((y, i) => (
        <motion.rect key={y} y={y} height="1" rx="0.5" fill="#fff" initial={{ x: -14, width: 0, opacity: 0 }}
          animate={{ x: [-14, -4, 2], width: [0, 9, 0], opacity: [0, 0.55, 0] }} transition={tw(k, 0.4, { delay: 0.04 * i, ease: 'easeOut' })} />
      ))}
      <motion.g style={at(12, 21)} initial={{ x: -18, skewX: -18 }} animate={{ x: 0, skewX: [-18, -18, 10, -4, 0] }}
        transition={{ x: tw(k, 0.32, { ease: [0.2, 0.8, 0.3, 1] }), skewX: tw(k, 0.75, { times: [0, 0.35, 0.55, 0.8, 1] }) }}>
        <Body />
      </motion.g>
    </Svg>
  );
});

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
});

// Horror: the heart fills a deeper red, flickers once, and a drop runs off its tip
const Horror = anim(function Horror({ size, k }) {
  const id = useKey();
  return (
    <Svg size={size}>
      <Paints id={id} />
      <motion.g initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.35, 1, 1] }} transition={tw(k, 0.5, { times: [0, 0.3, 0.45, 0.6, 1] })}>
        <Body tone="#c4163e" />
      </motion.g>
      <motion.g initial={{ y: 0, opacity: 0 }} animate={{ y: [0, 0, 5], opacity: [0, 1, 0] }} transition={tw(k, 0.9, { delay: 0.35, times: [0, 0.35, 1], ease: 'easeIn' })}>
        <motion.path d="M12 19.6 C12.9 21 13.3 21.8 13.3 22.4 A1.3 1.3 0 0 1 10.7 22.4 C10.7 21.8 11.1 21 12 19.6Z" fill="#c4163e" style={at(12, 19.6)}
          initial={{ scaleY: 0 }} animate={{ scaleY: [0, 1.3, 1] }} transition={tw(k, 0.5, { delay: 0.35 })} />
      </motion.g>
    </Svg>
  );
});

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
      <motion.g style={MID} initial={{ scale: 0.55 }} animate={{ scale: [0.55, 0.62, 0.72, 0.84, 1.1, 0.97, 1] }}
        transition={tw(k, 0.75, { times: [0, 0.2, 0.35, 0.5, 0.68, 0.84, 1] })}>
        <Body />
      </motion.g>
    </Svg>
  );
});

const GENERAL = [
  ['Twin Drops', 'The heart\u2019s two halves, pinned at the point, slide through each other so it turns round once like a solid thing, then bounce.', TwinDrops],
  ['Flip', 'The outline turns over like a card, and its back is the filled heart.', Flip],
  ['Burst', 'What the menu has now: a ring opens, the heart springs up, little dots scatter.', Burst],
  ['Fill Up', 'Pink rises inside the outline like a glass filling, then one small bounce.', FillUp],
  ['Heartbeat', 'Two quick beats, each sending a thin pink ring out around it.', Heartbeat],
  ['Sparkle Orbit', 'Three gold glints circle it once on a tilted orbit as it springs full.', SparkleOrbit],
];
const GENRES = [
  ['arcade', 'Three gold coins spin up out of the heart and drop away.', Arcade],
  ['adventure', 'A little pennant is planted in the top of the heart and flutters.', Adventure],
  ['puzzle', 'Four pieces slide in and lock together, with a flash along the seams.', Puzzle],
  ['strategy', 'A small gold crown settles onto the heart and catches the light.', Strategy],
  ['sports', 'It drops in like a ball, squashes on landing and bounces twice.', Sports],
  ['fighting', 'It punches in with an impact flash behind it and a short shake.', Fighting],
  ['driving', 'It zooms in from the left with speed lines and rocks to a stop.', Driving],
  ['io', 'Little dots get pulled in and it grows as it swallows them.', Io],
  ['horror', 'It fills a deeper red, flickers once, and a drop runs off its tip.', Horror],
];

function Option({ n, name, line, Anim, k }) {
  const [on, setOn] = useState(false);
  const [run, setRun] = useState(0);
  const tap = () => { setOn((v) => !v); setRun((r) => r + 1); };
  return (
    <Squircle radius={24} className="ll-card">
      <div className="ll-words">{n && <span className="ll-n">{n}</span>}<h2>{name}</h2><p>{line}</p></div>
      <div className="ll-try">
        {/* at the size it is in the menu */}
        <button type="button" className={`ll-btn${on ? ' on' : ''}`} onClick={tap} aria-label={`${name}: ${on ? 'unlike' : 'like'}`}>
          <Anim on={on} run={run} size={18} k={k} />
        </button>
        {/* and big, to see what it does */}
        <button type="button" className={`ll-btn big${on ? ' on' : ''}`} onClick={tap} aria-label={`${name}, big: ${on ? 'unlike' : 'like'}`}>
          <Anim on={on} run={run} size={72} k={k} />
        </button>
      </div>
    </Squircle>
  );
}

export default function LikeLab() {
  const [slow, setSlow] = useState(false);
  const k = slow ? 4 : 1;
  return (
    <main className="ll">
      <header className="ll-head">
        <h1>Like button</h1>
        <p>Tap a heart to like it, and again to unlike. Each shows at its size in the menu and big. Nothing is saved.</p>
        <label className="ll-slow"><input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} /> Slow motion</label>
      </header>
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
