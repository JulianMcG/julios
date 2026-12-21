// A game just added in Julio's Emulator: its icon, which the emulator made from the
// cartridge's label, flies from where it was on the emulator's page to its own
// place in My Emulations. The card waits, hidden, until the icon lands on it.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { visible } from '../visible.js';

const EASE = 'cubic-bezier(0.3, 0.85, 0.25, 1)';

export default function Arrival({ arrival, onDone }) {
  const { slug, icon, from } = arrival;
  const ref = useRef(null);
  const sel = `[data-card="${CSS.escape(slug)}"]`;

  // its card stays out of sight until the icon is on it
  useLayoutEffect(() => {
    const style = document.createElement('style');
    style.textContent = `${sel}{visibility:hidden}`;
    document.head.appendChild(style);
    return () => style.remove();
  }, [sel]);

  useEffect(() => {
    const el = ref.current;
    let stop = false, raf = 0;
    const started = performance.now();
    const finish = () => { if (!stop) { stop = true; onDone(); } };
    // a gentle hover while the game's window closes behind it
    const bob = el.animate([{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-6px) scale(1.015)' }],
      { duration: 900, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' });

    const land = (thumb) => {
      // bring the row into view first, so the icon has somewhere to go
      let to = thumb.getBoundingClientRect();
      if (to.top < 80 || to.bottom > window.innerHeight - 40) {
        window.scrollTo({ top: window.scrollY + to.top - (window.innerHeight - to.height) / 2, behavior: 'instant' });
        to = thumb.getBoundingClientRect();
      }
      bob.cancel();
      const radius = parseFloat(getComputedStyle(thumb).borderRadius) || 12;
      const lift = Math.min(90, Math.abs(from.y - to.top) * 0.25 + 30);
      const fly = el.animate([
        { left: `${from.x}px`, top: `${from.y}px`, width: `${from.w}px`, height: `${from.h}px`, borderRadius: `${from.r}px`, transform: 'translateY(0) scale(1)' },
        { offset: 0.45, transform: `translateY(-${lift}px) scale(1.04)` },
        { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px`, borderRadius: `${radius}px`, transform: 'translateY(0) scale(1)' },
      ], { duration: 760, easing: EASE, fill: 'forwards' });
      fly.finished.then(() => {
        if (stop) return;
        // the card takes over where the icon landed, with a little bounce
        const card = visible(sel);
        const wrap = card?.querySelector('.thumb-wrap');
        onDone();
        stop = true;
        wrap?.animate([{ transform: 'scale(1.07)' }, { transform: 'scale(0.98)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' });
      }).catch(finish);
    };

    const look = () => {
      if (stop) return;
      const thumb = visible(`${sel} [data-thumb]`);
      const closed = !document.documentElement.classList.contains('player-open');
      if (thumb && closed && thumb.getBoundingClientRect().width > 0) { land(thumb); return; }
      if (performance.now() - started > 4000) {
        el.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(0.9)' }], { duration: 250, fill: 'forwards' }).finished.then(finish, finish);
        return;
      }
      raf = requestAnimationFrame(look);
    };
    raf = requestAnimationFrame(look);
    return () => { stop = true; cancelAnimationFrame(raf); bob.cancel(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      ref={ref}
      className="arrival"
      aria-hidden="true"
      style={{ left: from.x, top: from.y, width: from.w, height: from.h, borderRadius: from.r }}
    >
      {icon && <img src={icon} alt="" draggable={false} />}
    </div>
  );
}
