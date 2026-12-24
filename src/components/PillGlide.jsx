import { useEffect, useRef, useState } from 'react';
import { motion, frame, cancelFrame, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { Squircle } from './ui.jsx';
import { useStore } from '../store.js';

// Tap-and-glide for the tab pills (the top nav and the sidebar). Press a tab and
// you're on its page at once (on the press, not when you let go), with the highlight
// gliding to it a little lifted. Keep your finger (or the mouse button) down and
// slide: the highlight follows you from tab to tab, leaning toward your finger, and
// letting go opens the tab you're on. Slide well off the bar first and letting go
// there changes nothing more.
export const AWAY = 48;      // how far off the bar you can slide before it counts as "never mind"
export const LEAN = 0.3;     // how much of the way toward your finger the highlight leans
export const LIFT = 1.06;    // how much it grows while you hold it

export function usePillGlide({ axis = 'x', active, onPick, onPress }) {
  const ref = useRef(null);
  const [held, setHeld] = useState(null);   // the tab under your finger while you hold (and just after you let go on it)
  const [down, setDown] = useState(false);  // your finger is down
  const heldRef = useRef(null);
  const pointer = useRef(null);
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
    // the tab you're actually on; in a gap between two, the nearer one
    let best = null;
    for (const el of tabs) {
      const r = el.getBoundingClientRect();
      const a = axis === 'x' ? r.left : r.top, b = axis === 'x' ? r.right : r.bottom;
      const d = p < a ? a - p : p > b ? p - b : 0;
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
  const first = useRef(null);   // the tab the press opened
  const pressed = useRef(false);  // a press opened a tab: its click is already done
  const end = (pick) => {
    const id = heldRef.current;
    const p = pointer.current;
    pointer.current = null;
    setDown(false);
    if (p != null && ref.current?.hasPointerCapture?.(p)) ref.current.releasePointerCapture(p);
    raw.set(0);
    // let go on a tab: the highlight stays on it while its page opens, so it never
    // swings back to the old tab for a moment first
    const moved = pick && id && id !== first.current;   // slid on to another tab
    if (moved && id !== active) {
      clearTimeout(landing.current);
      landing.current = setTimeout(() => { if (pointer.current == null) hold(null); }, 1500);
    } else hold(null);
    // (the press already opened its tab; a slide to another one swaps it in place,
    // so Back still goes where you were before)
    if (moved) onPick(id, { replace: true });
  };
  // the page it was let go on is open: hand the highlight back to it
  useEffect(() => {
    if (pointer.current == null && heldRef.current != null && heldRef.current === active) { clearTimeout(landing.current); hold(null); }
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { pointer.current = null; clearTimeout(landing.current); }, []);

  const handlers = {
    onPointerDown: (e) => {
      pressed.current = false;
      if (e.button !== 0) return;
      if (pointer.current != null) end(false);   // (a press whose release went missing)
      const s = spot(e);
      if (!s || s.away) return;
      pressed.current = true;
      pointer.current = e.pointerId;
      clearTimeout(landing.current);
      setDown(true);
      try { ref.current.setPointerCapture(e.pointerId); } catch { /* (some browsers refuse; it still works for a tap) */ }
      onPress?.(s.id);
      show(s);
      // open it now, on the press: nothing waits for the button to come back up
      first.current = s.id;
      onPick(s.id);
    },
    onPointerMove: (e) => { if (e.pointerId === pointer.current) show(spot(e)); },
    onPointerUp: (e) => { if (e.pointerId === pointer.current) end(true); },
    onPointerCancel: (e) => { if (e.pointerId === pointer.current) end(false); },
    onLostPointerCapture: (e) => { if (e.pointerId === pointer.current) end(false); },
    // the press already opened the tab, so skip the click that follows it (keyboard
    // clicks, which have no pointer, still go through to the tab's own onClick)
    onClickCapture: (e) => {
      if (e.detail !== 0 && pressed.current) { e.stopPropagation(); e.preventDefault(); }
      pressed.current = false;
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

// A row of choices in a pill (the panel's p-pick) with the nav bar's tap-and-glide.
// `options`: [[value, label]]. `layout`: the sliding highlight's layoutId.
export function GlidePills({ layout, options, value, onChange, radius = 22, fill = 17, className = '', label }) {
  // (choices can be true and false: the bar knows them by name, and gives back the value)
  const of = (id) => options.find(([v]) => String(v) === id)?.[0];
  const glide = usePillGlide({ axis: 'x', active: String(value), onPick: (id) => onChange(of(id)) });
  const shown = glide.held ?? String(value);
  return (
    <Squircle ref={glide.ref} radius={radius} className={`p-pick glide-pills ${className}`} role="group" aria-label={label} {...glide.handlers}>
      {options.map(([v, name]) => (
        <button key={String(v)} type="button" data-nav-id={String(v)} aria-pressed={v === value} className={shown === String(v) ? 'on' : ''} onClick={() => onChange(v)}>
          {shown === String(v) && <motion.span layoutId={layout} className="nav-active" transition={{ type: 'spring', stiffness: 500, damping: 38 }}><PillFill glide={glide} radius={fill} /></motion.span>}
          <span className="lbl">{name}</span>
        </button>
      ))}
    </Squircle>
  );
}

// Each tab's icon drawn twice (its outline, then its selected look on top) inside a
// `.glide-icon`. The selected look shows only where the icon sits under the sliding
// highlight, and the outline only outside it, like a mask, so the icons change as the
// highlight passes over them: the left nav's treatment. Call `follow()` whenever the
// highlight may move; it re-clips every frame until the highlight has settled.
export function useIconMask(ref, { radius = 21, lean } = {}) {
  const masking = useRef(0);
  const trace = () => {
    const el = ref.current; if (!el) return;
    const h = el.querySelector('.nav-active-fill')?.getBoundingClientRect();
    el.querySelectorAll('.glide-icon').forEach((box) => {
      const [base, top] = box.children;
      if (!top) return;
      if (!h || !h.width) { top.style.clipPath = 'inset(50%)'; base.style.clipPath = ''; return; }
      const b = box.getBoundingClientRect();
      const x = h.left - b.left, y = h.top - b.top, w = h.width, ht = h.height;
      const r = Math.min(radius, w / 2, ht / 2);
      const round = `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + ht - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + ht}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + ht - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
      top.style.clipPath = `path('${round}')`;
      base.style.clipPath = `path(evenodd, 'M-100 -100H${b.width + 100}V${b.height + 100}H-100Z${round}')`;
    });
  };
  // (each trace runs in motion's own frame, just after it has moved the highlight, so the
  // fill never trails it)
  const follow = (ms = 1000) => {
    trace();
    if (masking.current) cancelFrame(masking.current);
    const end = performance.now() + ms;
    let last = '', still = 0;
    const step = () => {
      trace();
      const h = ref.current?.querySelector('.nav-active-fill')?.getBoundingClientRect();
      const at = h ? `${h.left.toFixed(1)},${h.top.toFixed(1)},${h.width.toFixed(1)},${h.height.toFixed(1)}` : '';
      still = at === last ? still + 1 : 0;
      last = at;
      masking.current = performance.now() < end || still < 6 ? frame.postRender(step) : 0;
    };
    masking.current = frame.postRender(step);
  };
  useEffect(() => (lean ? lean.on('change', () => follow(400)) : undefined), [lean]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const again = () => follow(400);
    window.addEventListener('resize', again);
    return () => { window.removeEventListener('resize', again); if (masking.current) cancelFrame(masking.current); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return follow;
}
