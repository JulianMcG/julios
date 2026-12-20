// The game bar's pause and mute icons, animated between their two looks.
// - Pause and play morph into each other the way YouTube's do: each pause bar
//   slides and leans into one half of the play triangle. Both are solid.
// - Mute: an outline with the sound on; muting, the speaker's line closes in
//   to a solid shape while the waves draw back and the cross draws in.
// Quick (about a fifth of a second), and instant with reduced motion or calm mode.
import { motion, useReducedMotion } from 'motion/react';
import { VolumeHighIcon } from '@hugeicons/core-free-icons';
import { useStore } from '../store.js';

const EASE = [0.4, 0, 0.2, 1];
function useTiming() {
  const reduced = useReducedMotion();
  const calm = useStore((s) => s.calm);
  return (duration, delay = 0) => (reduced || calm ? { duration: 0 } : { duration, delay, ease: EASE });
}

// Four corners each, stroked with round joins so the corners come out rounded:
// a corner's radius is half the stroke, so each shape is drawn that far in from
// its edge, and the stroke changes along with the shape.
const quad = (p) => `M${p[0]} ${p[1]}L${p[2]} ${p[3]}L${p[4]} ${p[5]}L${p[6]} ${p[7]}Z`;
// pause: Hugeicons' pause, filled, but slimmer. Filled at its own proportions
// (bars 6 wide with a 2.5 radius) it came out as two heavy, soft blocks beside
// the bar's thin outlines. These bars are 4 wide with a wider gap and tighter
// corners (x 5.5–9.5 and 14.5–18.5, y 4.5–19.5, radius 1.5), so the icon
// carries about as much ink as its neighbours.
const PAUSE = {
  stroke: 3,
  d: [quad([7, 6, 8, 6, 8, 18, 7, 18]), quad([16, 6, 17, 6, 17, 18, 16, 18])],
};
// play: the triangle cut down its middle into two halves (the right half's tip
// is two corners at the same point); a touch bigger than its box would say and
// nudged right, since a triangle looks smaller and further left than it is
const PLAY = {
  stroke: 2.8,
  d: [quad([7, 5.2, 12.9, 8.6, 12.9, 15.4, 7, 18.8]), quad([12.9, 8.6, 18.8, 12, 18.8, 12, 12.9, 15.4])],
};

export function PlayPauseIcon({ paused, size = 20 }) {
  const t = useTiming();
  const look = paused ? PLAY : PAUSE;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {look.d.map((d, i) => (
        <motion.path key={i} initial={false} animate={{ d, strokeWidth: look.stroke }} transition={t(0.2)}
          fill="currentColor" stroke="currentColor" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

const BODY = VolumeHighIcon[0][1].d;
const WAVES = [VolumeHighIcon[1][1].d, VolumeHighIcon[2][1].d];

export function MuteIcon({ muted, size = 20 }) {
  const t = useTiming();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {/* the speaker: its line thins away as its inside fills in */}
      <motion.path d={BODY} stroke="currentColor" fill="currentColor" initial={false}
        animate={muted ? { strokeWidth: 0, fillOpacity: 1 } : { strokeWidth: 1.8, fillOpacity: 0 }} transition={t(0.2)} />
      {WAVES.map((d, i) => (
        <motion.path key={d} d={d} stroke="currentColor" strokeWidth="1.8" initial={false}
          animate={muted ? { pathLength: 0, opacity: 0 } : { pathLength: 1, opacity: 1 }}
          // (the outer wave goes first on muting, and comes back last)
          transition={t(0.16, muted ? (1 - i) * 0.04 : i * 0.05)} />
      ))}
      <motion.path d="M18 10L22 14M18 14L22 10" stroke="currentColor" strokeWidth="1.6" initial={false}
        animate={muted ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
        transition={t(0.18, muted ? 0.08 : 0)} />
    </svg>
  );
}
