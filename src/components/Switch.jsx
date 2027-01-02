// The site's switch, with the nav bar's feel: press it and the knob lifts a little; keep holding
// and slide, and the knob leans after your finger and crosses over when you pass the middle (the
// green comes and goes with it). Letting go keeps where it is; a plain tap flips it. Sits inside
// a row that's a button with role="switch": a tap anywhere on the row flips it through the
// row's own click, and a press on the switch itself is handled here (its click is kept from the row).
import { useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { Squircle } from './ui.jsx';
import { useStore } from '../store.js';
import { LEAN, LIFT } from './PillGlide.jsx';

const SIZES = {
  big: { radius: 14, knobRadius: 11, travel: 19, inset: 3, half: 17.5 },
  small: { radius: 11, knobRadius: 8.5, travel: 14, inset: 2.5, half: 13.5 },
};

export default function Switch({ on, onChange, small = false }) {
  const g = small ? SIZES.small : SIZES.big;
  const box = useRef(null);
  const press = useRef(null);       // { id, x, moved }
  const skip = useRef(false);       // the click after a press is already handled
  const [held, setHeld] = useState(null);
  const [down, setDown] = useState(false);
  const calm = useStore((st) => st.calm);
  const still = useReducedMotion() || calm;
  const raw = useMotionValue(0);
  const lean = useSpring(raw, { stiffness: 700, damping: 45 });
  const shown = held ?? !!on;
  const end = (keep) => {
    const p = press.current;
    press.current = null;
    setDown(false);
    raw.set(0);
    if (!p) return;
    skip.current = true;
    setTimeout(() => { skip.current = false; }, 400);
    if (keep && p.moved) { if (held !== null && held !== !!on) onChange(held); }
    else if (keep) onChange(!on);
    setHeld(null);
  };
  const move = (e) => {
    const p = press.current;
    if (!p || e.pointerId !== p.id) return;
    if (Math.abs(e.clientX - p.x) > 3) p.moved = true;
    if (!p.moved) return;
    const r = box.current.getBoundingClientRect();
    const right = e.clientX > r.left + r.width / 2;
    setHeld(right);
    const knob = right ? r.right - g.inset - g.half : r.left + g.inset + g.half;
    raw.set(still ? 0 : Math.max(-6, Math.min(6, (e.clientX - knob) * LEAN)));
  };
  return (
    <Squircle as="span" ref={box} radius={g.radius} className={`p-switch live${small ? ' small' : ''}${shown ? ' on' : ''}`} aria-hidden="true"
      onClick={(e) => { if (skip.current) { e.stopPropagation(); e.preventDefault(); } }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        press.current = { id: e.pointerId, x: e.clientX, moved: false };
        setDown(true);
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* (a tap still works) */ }
      }}
      onPointerMove={move}
      onPointerUp={(e) => { if (press.current?.id === e.pointerId) end(true); }}
      onPointerCancel={(e) => { if (press.current?.id === e.pointerId) end(false); }}
      onLostPointerCapture={(e) => { if (press.current?.id === e.pointerId) end(true); }}>
      <motion.span className="p-knob" initial={false} animate={{ x: shown ? g.travel : 0 }} transition={still ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 38 }}>
        <motion.span className="p-knob-in" style={{ x: lean }} animate={{ scale: down && !still ? LIFT + 0.06 : 1 }} transition={{ type: 'spring', stiffness: 520, damping: 30 }}>
          <Squircle as="span" radius={g.knobRadius} />
        </motion.span>
      </motion.span>
    </Squircle>
  );
}
