import { useEffect, useRef, useState } from 'react';
import { useReduced } from '../motion.js';

// Arc-style loading line.
//  - A short, soft line fades in straight away (as the game opens), at the
//    bottom of its breath, and breathes while we wait.
//  - If the game is still loading after PULSE_FOR, the pulse stretches out into
//    a faint track and a thin bar grows from the left.
//  - When the game is ready: a bar races to the end and fades; a pulse that
//    never became a bar stops where it is, mid-breath, and shrinks away small
//    and faded. Nothing ever pops on or off.
//
// Everything here moves with transform and opacity only, as CSS or Web
// Animations, so the browser runs it off the main thread: a game busy loading
// (it shares our page's thread) can't make it stutter. No JS runs per frame.
//
// There's no true percentage for a game, so the bar eases towards 90% over
// time (quick at first, then slower), sampled below into keyframes.
const PULSE_FOR = 3500;   // ms of pulse before it turns into the real bar
const GROW_MS = 40000;    // how long the bar's curve runs (it's near 90% well before)
const GROW = Array.from({ length: 41 }, (_, i) => {
  const f = (i / 40) ** 2;                                  // more samples early on
  const t = f * (GROW_MS / 1000);
  return { offset: f, transform: `scaleX(${(0.9 * (1 - Math.exp(-t / 2.2))).toFixed(4)})` };
});
const SNAP = 'cubic-bezier(.2, .8, .2, 1)';

export default function LoadingBar({ src, loaded }) {
  const [stage, setStage] = useState('idle');      // idle | wait | load | done | end
  const [visible, setVisible] = useState(false);
  const still = useReduced();
  const fill = useRef(null);
  const breath = useRef(null);
  const grow = useRef(null);
  const stageRef = useRef('idle');
  const go = (s) => { stageRef.current = s; setStage(s); };

  // show straight away (next frame, so it fades in rather than popping on)
  useEffect(() => {
    if (loaded) return undefined;
    const r = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(r);
  }, [loaded]);

  // pulse first; after a while, turn into the bar
  useEffect(() => {
    if (loaded || !src) return undefined;
    if (stageRef.current === 'idle') go('wait');
    const t = setTimeout(() => {
      if (stageRef.current !== 'wait') return;
      go('load');
      grow.current = fill.current?.animate(GROW, { duration: GROW_MS, easing: 'linear', fill: 'forwards' }) || null;
    }, PULSE_FOR);
    return () => clearTimeout(t);
  }, [src, loaded]);

  useEffect(() => {
    if (!loaded) return undefined;
    // (each picks up exactly where it has got to, so nothing jumps)
    if (stageRef.current === 'wait') {
      // the pulse stops mid-breath and shrinks away small and faded
      const el = breath.current;
      if (el) {
        const cs = getComputedStyle(el);
        const from = { transform: cs.transform === 'none' ? 'scaleX(1)' : cs.transform, opacity: cs.opacity };
        el.style.animation = 'none';
        el.animate(
          [from, still ? { transform: from.transform, opacity: 0 } : { transform: 'scaleX(0.18)', opacity: 0 }],
          { duration: still ? 200 : 320, easing: 'cubic-bezier(.3, .7, .2, 1)', fill: 'forwards' },
        );
      }
      go('end');
      return undefined;
    }
    if (stageRef.current === 'load') {
      // the bar races to the end, then the line fades
      const el = fill.current;
      if (el) {
        const from = getComputedStyle(el).transform;
        grow.current?.cancel();
        el.animate([{ transform: from === 'none' ? 'scaleX(0)' : from }, { transform: 'scaleX(1)' }], { duration: 250, easing: SNAP, fill: 'forwards' });
      }
      go('done');
      const t = setTimeout(() => setVisible(false), 260);
      return () => clearTimeout(t);
    }
    setVisible(false);
    return undefined;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  useEffect(() => () => grow.current?.cancel(), []);

  return (
    <div className={`arc-load ${stage}${visible ? ' shown' : ''}${still ? ' still' : ''}`} role="progressbar" aria-label="Loading game">
      <span className="arc-pulse"><span className="arc-breath" ref={breath} /></span>
      <span className="arc-fill" ref={fill} />
    </div>
  );
}
