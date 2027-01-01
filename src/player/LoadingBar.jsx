import { useEffect, useRef, useState } from 'react';
import { useReduced } from '../motion.js';

// Arc-style loading line.
//  - A short, soft line fades in straight away (as the game opens) and breathes
//    while we wait.
//  - If the game is still loading after PULSE_FOR, the pulse stretches out into
//    a faint track and a thin bar grows from the left, showing how far along it is.
//  - When the game is ready: a bar races to the end and fades; a pulse that
//    never became a bar stops where it is, mid-breath, and shrinks away small
//    and faded. Nothing ever pops on or off.
//
// There's no true percentage for a game, so the bar eases towards 90% over
// time since the game's page started (quick at first, then slower), with a
// nudge once the page is parsed. When it first appears it glides up to that
// point rather than jumping there.
const PULSE_FOR = 3500;   // ms of pulse before it turns into the real bar

export default function LoadingBar({ iframe, src, loaded }) {
  const [stage, setStage] = useState('idle');      // idle | wait | load | done | end
  const [visible, setVisible] = useState(false);
  const still = useReduced();
  const fill = useRef(null);
  const breath = useRef(null);
  const stageRef = useRef('idle');
  const go = (s) => { stageRef.current = s; setStage(s); };

  // show straight away (next frame, so it fades in rather than popping on)
  useEffect(() => {
    if (loaded) return undefined;
    const r = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(r);
  }, [loaded]);

  useEffect(() => {
    if (loaded) {
      // a bar finishes its run; a pulse stops mid-breath and shrinks away
      if (stageRef.current === 'wait') {
        const el = breath.current;
        if (el) {
          // pick it up exactly where the breathing has got to, so nothing jumps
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
      if (stageRef.current === 'load') go('done');
      setVisible(stageRef.current === 'done');
      if (stageRef.current === 'done') {
        if (fill.current) fill.current.style.transform = 'scaleX(1)';
        const t = setTimeout(() => setVisible(false), 260);
        return () => clearTimeout(t);
      }
      return undefined;
    }
    if (!src) return undefined;
    if (stageRef.current === 'idle') go('wait');
    let raf = 0, began = 0, started = 0, switched = 0, shown = 0, parsed = false;
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (!began) began = now;
      let doc = null;
      try { doc = iframe.current?.contentDocument; } catch { /* another site: no peeking */ }
      const going = doc && doc.URL !== 'about:blank' && doc.readyState;
      if (!started && going) started = now;
      if (!parsed && doc && doc.readyState !== 'loading') parsed = true;
      // keep pulsing for the first few seconds, whatever the page is doing
      if (!switched) {
        if (!started || now - began < PULSE_FOR) return;
        switched = now;
        go('load');
      }
      const t = (now - started) / 1000;
      const target = Math.max(0.9 * (1 - Math.exp(-t / 2.2)), parsed ? 0.6 : 0);
      // a gentle glide up to where it should be, then follow it closely
      const ease = now - switched < 900 ? 0.045 : 0.08;
      shown += (target - shown) * ease;
      if (fill.current) fill.current.style.transform = `scaleX(${shown.toFixed(4)})`;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, loaded, iframe]);

  return (
    <div className={`arc-load ${stage}${visible ? ' shown' : ''}${still ? ' still' : ''}`} role="progressbar" aria-label="Loading game">
      <span className="arc-pulse"><span className="arc-breath" ref={breath} /></span>
      <span className="arc-fill" ref={fill} />
    </div>
  );
}
