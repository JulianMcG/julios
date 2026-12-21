import { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { Squircle } from './ui.jsx';
import { useStore } from '../store.js';

// Tap-and-glide for the tab pills (the top nav, the sidebar, the phone tab bar).
// Press a tab and the highlight glides to it straight away, a little lifted, before
// the page has even changed. Keep your finger (or the mouse button) down and slide:
// the highlight follows you from tab to tab, leaning toward your finger as it goes.
// Let go and you're on that tab's page. Slide well off the bar and it glides back to
// where you were, and letting go there changes nothing.
const AWAY = 48;      // how far off the bar you can slide before it counts as "never mind"
const LEAN = 0.3;     // how much of the way toward your finger the highlight leans
const LIFT = 1.06;    // how much it grows while you hold it

export function usePillGlide({ axis = 'x', active, onPick, onPress }) {
  const ref = useRef(null);
  const [held, setHeld] = useState(null);   // the tab under your finger while you hold (and just after you let go on it)
  const [down, setDown] = useState(false);  // your finger is down
  const heldRef = useRef(null);
  const pointer = useRef(null);
  const picked = useRef(0);                 // when a press last picked a tab (to skip its click)
  const calm = useStore((s) => s.calm);
  const still = useReducedMotion() || calm;
  const raw = useMotionValue(0);
  const lean = useSpring(raw, { stiffness: 700, damping: 45 });

  const hold = (id) => { heldRef.current = id; setHeld(id); };

  // the tab nearest your finger along the bar, and how far to lean toward it
  const spot = (e) => {
    const bar = ref.current?.getBoundingClientRect();
    const tabs = [...(ref.current?.querySelectorAll('[data-nav-id]') || [])];
    if (!bar || !tabs.length) return null;
    const p = axis === 'x' ? e.clientX : e.clientY;
    const off = axis === 'x'
      ? Math.max(bar.top - e.clientY, e.clientY - bar.bottom, 0)
      : Math.max(bar.left - e.clientX, e.clientX - bar.right, 0);
    const along = axis === 'x'
      ? Math.max(bar.left - e.clientX, e.clientX - bar.right, 0)
      : Math.max(bar.top - e.clientY, e.clientY - bar.bottom, 0);
    if (off > AWAY || along > AWAY) return { away: true };
    let best = null;
    for (const el of tabs) {
      const r = el.getBoundingClientRect();
      const a = axis === 'x' ? r.left : r.top, b = axis === 'x' ? r.right : r.bottom;
      const d = Math.abs((a + b) / 2 - p);
      if (!best || d < best.d) best = { el, d, a, b };
    }
    // lean toward the finger, but never past the bar's edge
    const size = best.b - best.a, grow = (size * (LIFT - 1)) / 2;
    const start = axis === 'x' ? bar.left : bar.top, end = axis === 'x' ? bar.right : bar.bottom;
    const room = [-(best.a - start - 2 - grow), end - best.b - 2 - grow];
    const want = (p - (best.a + best.b) / 2) * LEAN;
    return { id: best.el.dataset.navId, lean: Math.min(Math.max(want, Math.min(room[0], 0)), Math.max(room[1], 0)) };
  };

  const show = (s) => {
    if (!s || s.away) { hold(null); raw.set(0); return; }
    if (s.id !== heldRef.current) hold(s.id);
    raw.set(still ? 0 : s.lean);
  };

  const landing = useRef(0);
  const end = (pick) => {
    const id = heldRef.current;
    const p = pointer.current;
    pointer.current = null;
    setDown(false);
    if (p != null && ref.current?.hasPointerCapture?.(p)) ref.current.releasePointerCapture(p);
    raw.set(0);
    // let go on a tab: the highlight stays on it while its page opens, so it never
    // swings back to the old tab for a moment first
    if (pick && id && id !== active) {
      clearTimeout(landing.current);
      landing.current = setTimeout(() => { if (pointer.current == null) hold(null); }, 1500);
    } else hold(null);
    if (pick && id) { picked.current = performance.now(); onPick(id); }
  };
  // the page it was let go on is open: hand the highlight back to it
  useEffect(() => {
    if (pointer.current == null && heldRef.current != null && heldRef.current === active) { clearTimeout(landing.current); hold(null); }
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { pointer.current = null; clearTimeout(landing.current); }, []);

  const handlers = {
    onPointerDown: (e) => {
      if (e.button !== 0 || pointer.current != null) return;
      const s = spot(e);
      if (!s || s.away) return;
      pointer.current = e.pointerId;
      clearTimeout(landing.current);
      setDown(true);
      try { ref.current.setPointerCapture(e.pointerId); } catch { /* (some browsers refuse; it still works for a tap) */ }
      onPress?.(s.id);
      show(s);
    },
    onPointerMove: (e) => { if (e.pointerId === pointer.current) show(spot(e)); },
    onPointerUp: (e) => { if (e.pointerId === pointer.current) end(true); },
    onPointerCancel: (e) => { if (e.pointerId === pointer.current) end(false); },
    onLostPointerCapture: (e) => { if (e.pointerId === pointer.current) end(false); },
    // a press already picked the tab, so skip the click that follows it (keyboard
    // clicks, which have no pointer, still go through to the tab's own onClick)
    onClickCapture: (e) => {
      if (e.detail !== 0 && performance.now() - picked.current < 600) { e.stopPropagation(); e.preventDefault(); }
    },
  };

  return { ref, held, down, lean, still, handlers };
}

// The highlight's fill: leans toward your finger and lifts a little while held.
export function PillFill({ glide, axis = 'x', radius = 21, className = 'nav-active-fill' }) {
  const lifted = glide.down && glide.held != null && !glide.still;
  return (
    <motion.span
      className="pill-lean"
      style={axis === 'x' ? { x: glide.lean } : { y: glide.lean }}
      animate={{ scale: lifted ? LIFT : 1 }}
      transition={{ type: 'spring', stiffness: 520, damping: 30 }}
    >
      <Squircle radius={radius} className={className} />
    </motion.span>
  );
}
