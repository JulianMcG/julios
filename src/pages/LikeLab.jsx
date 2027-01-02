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
import { Thumb } from '../components/GameCard.jsx';
import { PINK, HEART, HALF, MIRROR, Body, Svg, clamp, outCubic, sc, useClock, spin, settle, arrive, Halves, iconHue, iconHues, TwinDrops as TwinDropsPlay } from '../components/TwinDrops.jsx';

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

const TwinDrops = anim(TwinDropsPlay, 1.3);

// ---- the two-halves turn, shared -----------------------------------------------------------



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
