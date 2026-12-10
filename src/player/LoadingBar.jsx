import { useEffect, useRef, useState } from 'react';

// Arc-style loading line.
//  - A game that's ready quickly shows nothing at all.
//  - Otherwise a short, soft line fades in and breathes while we wait for the
//    game's page to start (we can see that: the games are on our own site).
//  - Once it starts, the line eases into a thin bar growing from the left.
//  - When the game is ready: a bar races to the end and fades; a pulse that
//    never became a bar just fades away. Nothing ever pops on or off.
//
// There's no true percentage for a game, so the bar eases towards 90% over
// time (quick at first, then slower), with a nudge once the page is parsed.
const SHOW_AFTER = 300;   // ms before anything appears

export default function LoadingBar({ iframe, src, loaded }) {
  const [stage, setStage] = useState('idle');      // idle | wait | load | done
  const [visible, setVisible] = useState(false);
  const fill = useRef(null);
  const stageRef = useRef('idle');
  const go = (s) => { stageRef.current = s; setStage(s); };

  // only appear if it's taking a moment
  useEffect(() => {
    if (loaded) return undefined;
    const t = setTimeout(() => setVisible(true), SHOW_AFTER);
    return () => clearTimeout(t);
  }, [loaded]);

  useEffect(() => {
    if (loaded) {
      // a bar finishes its run; a pulse (or nothing) just fades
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
    let raf = 0, started = 0, shown = 0, parsed = false;
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      let doc = null;
      try { doc = iframe.current?.contentDocument; } catch { /* another site: no peeking */ }
      const going = doc && doc.URL !== 'about:blank' && doc.readyState;
      if (!started) {
        if (!going) return;
        started = now;
        go('load');
      }
      if (!parsed && doc && doc.readyState !== 'loading') parsed = true;
      const t = (now - started) / 1000;
      const target = Math.max(0.9 * (1 - Math.exp(-t / 2.2)), parsed ? 0.6 : 0);
      shown += (target - shown) * 0.08;
      if (fill.current) fill.current.style.transform = `scaleX(${shown.toFixed(4)})`;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [src, loaded, iframe]);

  return (
    <div className={`arc-load ${stage}${visible ? ' shown' : ''}`} role="progressbar" aria-label="Loading game">
      <span className="arc-pulse" />
      <span className="arc-fill" ref={fill} />
    </div>
  );
}
