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

// Four corners each, drawn 1 in from their edge and stroked 2 wide with round
// joins, so the corners come out softly rounded. The pause bars match the
// solid pause from before (x 5.6–10 and 14–18.4, y 4.25–19.75).
const quad = (p) => `M${p[0]} ${p[1]}L${p[2]} ${p[3]}L${p[4]} ${p[5]}L${p[6]} ${p[7]}Z`;
const PAUSE = [
  quad([6.6, 5.25, 9, 5.25, 9, 18.75, 6.6, 18.75]),
  quad([15, 5.25, 17.4, 5.25, 17.4, 18.75, 15, 18.75]),
];
// play: the triangle cut down its middle into two halves (the right half's tip
// is two corners at the same point)
const PLAY = [
  quad([6.2, 5.4, 12, 8.7, 12, 15.3, 6.2, 18.6]),
  quad([12, 8.7, 17.8, 12, 17.8, 12, 12, 15.3]),
];

export function PlayPauseIcon({ paused, size = 20 }) {
  const t = useTiming();
  const look = paused ? PLAY : PAUSE;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {look.map((d, i) => (
        <motion.path key={i} initial={false} animate={{ d }} transition={t(0.2)}
          fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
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
