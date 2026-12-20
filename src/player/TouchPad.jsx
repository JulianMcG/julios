// On-screen controls, for playing on a phone or tablet: a d-pad under the left thumb,
// round buttons under the right, small pills between them and along the top. The
// shapes come from src/touchControls.js.
//
// 'deck': a phone held upright. The game sits at the top and the controls have the
// rest of the screen to themselves, like a handheld console.
// 'overlay': a phone on its side, or a tablet. The controls float over the game's
// bottom corners, see-through until pressed.
//
// Every control follows its finger: slide along the d-pad to change direction, roll
// your thumb from one button onto the next, and several fingers can press at once.
// Nothing here takes focus, so the game keeps the keyboard and never sees itself
// lose focus (some games pause when they do).
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ArrowDown01Icon, ArrowLeft01Icon, ArrowRight01Icon, ArrowUp01Icon } from '@hugeicons/core-free-icons';
import { Icon, Squircle } from '../components/ui.jsx';
import { buzz } from '../device.js';

// One area the fingers press in. `hit(x, y, box)` says which keys a finger at x, y
// (in the area's own pixels) holds down; the area sends the changes.
function useZone(hit, send) {
  const ref = useRef(null);
  const fingers = useRef(new Map());      // pointer → keys it holds
  const held = useRef(new Set());
  const [lit, setLit] = useState(() => new Set());
  const sync = useCallback(() => {
    const now = new Set();
    fingers.current.forEach((keys) => keys.forEach((k) => now.add(k)));
    let pressed = false;
    held.current.forEach((k) => { if (!now.has(k)) send(k, false); });
    now.forEach((k) => { if (!held.current.has(k)) { send(k, true); pressed = true; } });
    if (pressed) buzz(7);
    held.current = now;
    setLit(now);
  }, [send]);
  const at = (e) => {
    const r = ref.current.getBoundingClientRect();
    return hit(e.clientX - r.left, e.clientY - r.top, r);
  };
  useEffect(() => {
    const el = ref.current;
    // (a finger on a control shouldn't scroll, zoom, select, or move the focus)
    const stop = (e) => { if (e.cancelable) e.preventDefault(); };
    el.addEventListener('touchstart', stop, { passive: false });
    el.addEventListener('touchmove', stop, { passive: false });
    return () => {
      el.removeEventListener('touchstart', stop);
      el.removeEventListener('touchmove', stop);
      // let go of everything when the controls go away
      held.current.forEach((k) => send(k, false));
      held.current = new Set();
    };
  }, [send]);
  const handlers = {
    onPointerDown: (e) => {
      e.preventDefault();
      try { ref.current.setPointerCapture(e.pointerId); } catch { /* gone */ }
      fingers.current.set(e.pointerId, at(e));
      sync();
    },
    onPointerMove: (e) => {
      if (!fingers.current.has(e.pointerId)) return;
      const keys = at(e), was = fingers.current.get(e.pointerId);
      if (keys.length === was.length && keys.every((k, i) => k === was[i])) return;
      fingers.current.set(e.pointerId, keys);
      sync();
    },
    onPointerUp: (e) => { if (fingers.current.delete(e.pointerId)) sync(); },
    onPointerCancel: (e) => { if (fingers.current.delete(e.pointerId)) sync(); },
    onLostPointerCapture: (e) => { if (fingers.current.delete(e.pointerId)) sync(); },
    onMouseDown: (e) => e.preventDefault(),
    onContextMenu: (e) => e.preventDefault(),
  };
  return { ref, lit, handlers };
}

// ---- the d-pad -------------------------------------------------------------------
// A cross with soft corners. The whole square around it answers, not just the arms,
// and the middle is a little dead spot so a resting thumb presses nothing.
const ARMS = [['up', ArrowUp01Icon], ['right', ArrowRight01Icon], ['down', ArrowDown01Icon], ['left', ArrowLeft01Icon]];
function crossPath(s) {
  const a = s * 0.34, h = a / 2, c = s / 2, r = s * 0.075, o = c - h, e = c + h;
  // twelve corners round the plus, each rounded by r (outer) or a smaller inner curve
  return `M${o + r} 0 H${e - r} Q${e} 0 ${e} ${r} V${o} H${s - r} Q${s} ${o} ${s} ${o + r} V${e - r} Q${s} ${e} ${s - r} ${e} H${e} V${s - r} Q${e} ${s} ${e - r} ${s} H${o + r} Q${o} ${s} ${o} ${s - r} V${e} H${r} Q0 ${e} 0 ${e - r} V${o + r} Q0 ${o} ${r} ${o} H${o} V${r} Q${o} 0 ${o + r} 0Z`;
}
export function Dpad({ keys, eight = false, size = 150, label, send }) {
  const hit = useCallback((x, y, r) => {
    const dx = x - r.width / 2, dy = y - r.height / 2, d = Math.hypot(dx, dy);
    if (d < size * 0.09 || d > size * 1.1) return [];
    const ang = Math.atan2(dy, dx);
    if (!eight) return [Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? keys.right : keys.left) : (dy > 0 ? keys.down : keys.up)];
    const oct = ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;     // 0 right, then round clockwise
    return [[keys.right], [keys.right, keys.down], [keys.down], [keys.down, keys.left], [keys.left], [keys.left, keys.up], [keys.up], [keys.up, keys.right]][oct];
  }, [keys, eight, size]);
  const { ref, lit, handlers } = useZone(hit, send);
  const clip = `tpc${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const on = (dir) => lit.has(keys[dir]);
  const pad = size * 0.14;     // (room to miss by, all round)
  const a = size * 0.34, c = size / 2, len = c - a / 2;
  const arm = { up: [c - a / 2, 0, a, len], down: [c - a / 2, c + a / 2, a, len], left: [0, c - a / 2, len, a], right: [c + a / 2, c - a / 2, len, a] };
  const reach = (c + a / 2) / 2;      // from the middle to the middle of an arm
  const spot = { up: [0, -reach], down: [0, reach], left: [-reach, 0], right: [reach, 0] };
  const chev = Math.round(size * 0.13);
  return (
    <div ref={ref} className="tp-zone tp-pad" style={{ width: size + pad * 2, height: size + pad * 2, padding: pad }} {...handlers} role="group" aria-label={label || 'Direction pad'}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs><clipPath id={clip}><path d={crossPath(size)} /></clipPath></defs>
        <path d={crossPath(size)} className="tp-cross" />
        <g clipPath={`url(#${clip})`}>
          {ARMS.map(([dir]) => <rect key={dir} x={arm[dir][0]} y={arm[dir][1]} width={arm[dir][2]} height={arm[dir][3]} className={`tp-arm${on(dir) ? ' on' : ''}`} />)}
        </g>
        <path d={crossPath(size)} className="tp-cross-line" />
        <circle cx={c} cy={c} r={size * 0.075} className="tp-dimple" />
      </svg>
      {ARMS.map(([dir, icon]) => (
        <span key={dir} className={`tp-chev${on(dir) ? ' on' : ''}`} style={{ left: pad + c + spot[dir][0] - chev / 2, top: pad + c + spot[dir][1] - chev / 2, width: chev, height: chev }}>
          <Icon icon={icon} size={chev} stroke={2.2} />
        </span>
      ))}
      {label && <span className="tp-pad-label">{label}</span>}
    </div>
  );
}

// ---- round buttons ------------------------------------------------------------------
// Laid out the way a controller's face buttons are: one big one, two on a slant,
// three in a triangle, four in a diamond, six in two rows.
function spots(n, s) {
  const g = s * 0.62;
  if (n === 1) return [[0, 0, 1.18]];
  if (n === 2) return [[-g, g * 0.55, 1], [g, -g * 0.55, 1]];
  if (n === 3) return [[-g, g * 0.62, 1], [g, g * 0.1, 1], [-g * 0.1, -g * 1.05, 1]];
  if (n === 4) return [[0, g * 1.05, 1], [g * 1.05, 0, 1], [-g * 1.05, 0, 1], [0, -g * 1.05, 1]];
  // two rows: the first three below, larger; the rest above, smaller
  const row = (k, y, m, sc) => Array.from({ length: m }, (_, i) => [(i - (m - 1) / 2) * s * 1.12 * sc, y + (i - (m - 1) / 2) * -s * 0.18, sc]).slice(0, k);
  const lower = Math.min(3, n), upper = n - lower;
  return [...row(lower, s * 0.42, lower, 1), ...row(upper, -s * 0.72, upper, 0.82)];
}
// how wide a group of n buttons is, for buttons 1px across
function spread(n) {
  const at = spots(n, 1);
  const xs = at.flatMap(([x, , k]) => [x - k / 2, x + k / 2]);
  return Math.max(...xs) - Math.min(...xs) + 0.36;
}
export function Buttons({ items, size: want = 66, fit = Infinity, send, emulator }) {
  const size = Math.min(want, fit / spread(items.length));
  const at = spots(items.length, size);
  const xs = at.map(([x, , k]) => [x - (size * k) / 2, x + (size * k) / 2]), ys = at.map(([, y, k]) => [y - (size * k) / 2, y + (size * k) / 2]);
  const minX = Math.min(...xs.map((v) => v[0])), maxX = Math.max(...xs.map((v) => v[1]));
  const minY = Math.min(...ys.map((v) => v[0])), maxY = Math.max(...ys.map((v) => v[1]));
  const slack = size * 0.18;
  const W = maxX - minX + slack * 2, H = maxY - minY + slack * 2;
  const centre = (i) => [at[i][0] - minX + slack, at[i][1] - minY + slack];
  const hit = useCallback((x, y) => {
    const near = items.map((it, i) => {
      const [cx, cy] = centre(i);
      return { key: it.key, d: Math.hypot(x - cx, y - cy), r: (size * at[i][2]) / 2 };
    });
    // a thumb between two buttons presses both (A and B together, the way you would on a real pad)
    const inside = near.filter((b) => b.d < b.r + size * 0.08).map((b) => b.key);
    if (inside.length) return inside;
    const best = near.reduce((a, b) => (b.d - b.r < a.d - a.r ? b : a));
    return best.d < best.r * 1.45 ? [best.key] : [];
  }, [items, size]); // eslint-disable-line react-hooks/exhaustive-deps
  const { ref, lit, handlers } = useZone(hit, send);
  return (
    <div ref={ref} className="tp-zone tp-buttons" style={{ width: W, height: H }} {...handlers} role="group" aria-label="Buttons">
      {items.map((it, i) => {
        const [cx, cy] = centre(i), d = size * at[i][2];
        const word = String(it.label).length > 2;
        return (
          <span key={it.key} className={`tp-btn tp-glass${lit.has(it.key) ? ' on' : ''}${word ? ' word' : ''}${emulator ? ' letter' : ''}`}
            style={{ width: d, height: d, left: cx - d / 2, top: cy - d / 2, fontSize: word ? Math.max(12, d * 0.19) : d * 0.32 }}>
            <span className="lbl">{it.label}</span>
          </span>
        );
      })}
    </div>
  );
}

// ---- small pills (Start, Select, shoulders) and big steering buttons --------------------
function Pill({ item, send, wide }) {
  const hit = useCallback(() => [item.key], [item.key]);
  const { ref, lit, handlers } = useZone(hit, send);
  return (
    <span ref={ref} className={`tp-zone tp-pill-hit${wide ? ' wide' : ''}`} {...handlers} role="button" aria-label={item.label}>
      <Squircle as="span" radius={wide ? 16 : 13} className={`tp-pill tp-glass${lit.has(item.key) ? ' on' : ''}`}><span className="lbl">{item.label}</span></Squircle>
    </span>
  );
}
function Steer({ item, send, size }) {
  const hit = useCallback(() => [item.key], [item.key]);
  const { ref, lit, handlers } = useZone(hit, send);
  return (
    <div ref={ref} className="tp-zone tp-steer-hit" {...handlers} role="button" aria-label={item.label}>
      <Squircle radius={size * 0.32} className={`tp-steer tp-glass${lit.has(item.key) ? ' on' : ''}`} style={{ width: size * 1.25, height: size * 1.25 }}>
        <Icon icon={item.dir === 'left' ? ArrowLeft01Icon : ArrowRight01Icon} size={Math.round(size * 0.4)} stroke={2.2} />
      </Squircle>
    </div>
  );
}

// one thumb's controls, no wider than `fit` (a d-pad's square counts its room to miss by)
function Side({ side, send, unit, fit, tall, emulator }) {
  if (!side) return <div className="tp-side" />;
  const padSize = (want) => Math.min(want, fit / 1.28, tall / 1.28);
  return (
    <div className="tp-side">
      {side.steer && <Steer item={side.steer} send={send} size={Math.min(unit * 1.2, (fit - 20) / 1.25)} />}
      {side.pad && side.buttons?.length ? (
        // a small second pad (N64's C buttons) above the face buttons
        <div className="tp-stack">
          <Dpad keys={side.pad} size={padSize(unit * 1.25)} send={send} label={side.padLabel} />
          <Buttons items={side.buttons} size={unit * 0.92} fit={fit} send={send} emulator={emulator} />
        </div>
      ) : (
        <>
          {side.pad && <Dpad keys={side.pad} eight={side.eight} size={padSize(unit * 2.3)} send={send} label={side.label} />}
          {side.buttons?.length > 0 && <Buttons items={side.buttons} size={side.buttons.length > 2 ? unit * 0.9 : unit} fit={fit} send={send} emulator={emulator} />}
        </>
      )}
    </div>
  );
}

export default function TouchPad({ layout, send, mode, style }) {
  const deck = mode === 'deck';
  // the controls' size: the shorter side of the space they have, within reason
  const room = Math.min(style?.width || 400, (style?.height || 300) * (deck ? 1.2 : 2));
  const unit = Math.round(Math.max(50, Math.min(deck ? 74 : 64, room / (deck ? 5.6 : 6.4))));
  const emulator = !!layout.emulator;
  const W = style?.width || 400, H = style?.height || 300;
  // each thumb's share: half the width on an upright phone (Start and Select go underneath),
  // a corner each otherwise
  const fit = deck ? (W - 28) / 2 : Math.min(W * 0.34, 300);
  const tall = deck ? H - (layout.shoulders?.length ? 60 : 0) - (layout.middle?.length ? 56 : 0) - 30 : H * 0.62;
  return (
    <div className={`tpad ${mode}`} style={style}>
      {layout.shoulders?.length > 0 && (
        <div className="tp-shoulders">
          {/* (left ones on the left: L, L1, L2, Z; the rest on the right) */}
          <span className="tp-row">{layout.shoulders.filter((it) => /^[LZ]/.test(it.label)).map((it) => <Pill key={it.key} item={it} send={send} wide />)}</span>
          <span className="tp-row">{layout.shoulders.filter((it) => !/^[LZ]/.test(it.label)).map((it) => <Pill key={it.key} item={it} send={send} wide />)}</span>
        </div>
      )}
      <div className="tp-main">
        <Side side={layout.left} send={send} unit={unit} fit={fit} tall={tall} emulator={emulator} />
        {layout.middle?.length > 0 && (
          <div className="tp-middle">{layout.middle.map((it) => <Pill key={it.key} item={it} send={send} />)}</div>
        )}
        <Side side={layout.right} send={send} unit={unit} fit={fit} tall={tall} emulator={emulator} />
      </div>
    </div>
  );
}
