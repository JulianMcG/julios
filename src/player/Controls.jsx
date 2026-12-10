// A game's controls: drawn keys with what they do next to them. Used by the bar
// that shows when a game opens, and by the ... menu.
import { useEffect, useRef } from 'react';
import { Mouse01Icon, MouseLeftClick01Icon } from '@hugeicons/core-free-icons';
import { Icon, Squircle } from '../components/ui.jsx';
import { getState } from '../store.js';

const CLUSTERS = { arrows: ['↑', '←', '↓', '→'], WASD: ['W', 'A', 'S', 'D'] };
const MOUSE = { Click: MouseLeftClick01Icon, Mouse: Mouse01Icon, Drag: MouseLeftClick01Icon };

// a key: its top sits a little above its side, and sinks into it when pressed
function Cap({ children, small }) {
  return (
    <Squircle as="span" radius={small ? 6 : 9} className={`k-cap${small ? ' small' : ''}`}>
      <Squircle as="span" radius={small ? 6 : 9} className="k-top" data-press>{children}</Squircle>
    </Squircle>
  );
}

function Key({ name }) {
  if (CLUSTERS[name]) {
    return (
      <span className="k-cluster" role="img" aria-label={name === 'arrows' ? 'Arrow keys' : 'W A S D keys'}>
        {CLUSTERS[name].map((c) => <Cap small key={c}>{c}</Cap>)}
      </span>
    );
  }
  if (MOUSE[name]) return <span className="k-mouse" data-press><Icon icon={MOUSE[name]} size={26} stroke={1.6} aria-label={name} /></span>;
  return <Cap>{name}</Cap>;
}

export default function Controls({ list, className = '' }) {
  const ref = useRef(null);
  // the keys press down one after another, left to right, then again after a rest
  useEffect(() => {
    if (getState().calm || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const at = (el) => el.getBoundingClientRect();
    const tops = [...ref.current.querySelectorAll('[data-press]')];
    const rows = [...ref.current.children];
    const row = (el) => rows.findIndex((x) => x.contains(el));
    const order = tops.map((el) => ({ el, row: row(el), x: Math.round(at(el).left), y: at(el).top }))
      .sort((a, b) => a.row - b.row || a.x - b.x || a.y - b.y);
    const STEP = 170, PRESS = 260, cycle = order.length * STEP + PRESS + 900;
    const anims = order.map(({ el }, i) => {
      const t = (ms) => (i * STEP + ms) / cycle;
      // (a mouse shrinks, like it's being clicked)
      const mouse = el.classList.contains('k-mouse');
      const up = { transform: mouse ? 'scale(1)' : 'translateY(0)' }, down = { transform: mouse ? 'scale(0.8)' : 'translateY(3px)' };
      return el.animate([
        { ...up, offset: 0 }, { ...up, offset: t(0), easing: 'ease-out' }, { ...down, offset: t(80) },
        { ...down, offset: t(130), easing: 'ease-out' }, { ...up, offset: t(PRESS) }, { ...up, offset: 1 },
      ], { duration: cycle, iterations: Infinity, delay: 400 });
    });
    return () => anims.forEach((a) => a.cancel());
  }, [list]);
  return (
    <div ref={ref} className={`k-list ${className}`}>
      {list.map(([keys, does]) => (
        <div className="k-row" key={does}>
          <span className="k-keys">{keys.map((k, i) => <span key={k} className="k-or">{i > 0 && <small>or</small>}<Key name={k} /></span>)}</span>
          <span className="lbl">{does}</span>
        </div>
      ))}
    </div>
  );
}
