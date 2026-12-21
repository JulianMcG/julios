// The original Game Boy's contrast wheel, for Game Boy games on Julio's Emulator.
//
// On the real console it's a grey knurled thumbwheel that sticks out of a slot in
// the side of the case: you roll it with your thumb, it turns smoothly between two
// end stops, and it stays wherever you leave it. Here it sits in a slot in the
// game bar. In the sidebar it rolls up and down, as it did on the console's side;
// in the top bar it rolls left and right. Up (or right) is darker.
//
// The rim is drawn as a real cylinder: its ribs are spaced around it and seen in
// perspective, so they bunch up toward the slot's ends, they turn with the wheel
// under your finger at the speed you move it, and the light catches each rib's
// upper side. What it does to the picture is in the emulator page (contrast).
import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { Undo02Icon } from '@hugeicons/core-free-icons';
import { Icon } from '../components/ui.jsx';
import { useStore } from '../store.js';

const TRAVEL = (300 / 180) * Math.PI;   // end stop to end stop
const RIBS = 34;                         // around the whole wheel
const SHOW = (58 / 180) * Math.PI;       // how much of the rim the slot shows, each way from the middle

// The game's own light on the wheel: the average colour of its picture, weighted toward the edge
// nearest the bar, read from the tiny copy bridge.js keeps for the ambient light. A dark picture
// gives off little light, so the colour isn't brightened: a dim game barely tints the wheel.
const probe = typeof document !== 'undefined' ? document.createElement('canvas') : null;
if (probe) { probe.width = 8; probe.height = 6; }
function lightOf(sample, vertical) {
  try {
    const p = probe.getContext('2d', { willReadFrequently: true });
    p.clearRect(0, 0, 8, 6);
    p.drawImage(sample, 0, 0, 8, 6);
    const d = p.getImageData(0, 0, 8, 6).data;
    let r = 0, g = 0, b = 0, w = 0;
    for (let y = 0; y < 6; y++) {
      for (let x = 0; x < 8; x++) {
        const near = vertical ? 1 - x / 7 : 1 - y / 5, k = 0.35 + near * near * 1.65, i = (y * 8 + x) * 4;
        r += d[i] * k; g += d[i + 1] * k; b += d[i + 2] * k; w += k;
      }
    }
    return [r / w, g / w, b / w];
  } catch { return null; }
}

export default function ContrastWheel({ value, home = 0.5, vertical, disabled, onChange, onDone, lightSource }) {
  const canvas = useRef(null);
  const now = useRef(value ?? home);
  const drag = useRef(null);
  const [shown, setShown] = useState(value ?? home);   // (for screen readers)
  const size = vertical ? { w: 26, h: 60 } : { w: 60, h: 26 };
  const root = useRef(null);
  const light = useRef([0, 0, 0]);       // the game's light falling on the wheel now (eased)

  const draw = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const W = size.w, H = size.h;
    if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    // work along the roll (u, the slot's length) and across it (v, the wheel's thickness)
    // (upright, u runs down the slot and v across it, so the light, which comes from -u and v = 0,
    // still comes from the top left; the ribs then move up as the wheel turns darker)
    if (vertical) g.setTransform(0, dpr, dpr, 0, 0, 0);
    const L = vertical ? H : W, T = vertical ? W : H;
    const R = (L / 2) / Math.sin(SHOW);
    const turn = (vertical ? -1 : 1) * now.current * TRAVEL;
    const uOf = (a) => L / 2 + R * Math.sin(a);
    // the light comes from the top left: on the rim, that's toward -u and the v = 0 edge
    const lit = (a) => {
      const n = [Math.sin(a), Math.cos(a)];
      return Math.max(0, n[0] * -0.42 + n[1] * 0.9);
    };
    const grey = (k, alpha = 1) => {
      const v = Math.round(Math.min(255, Math.max(0, k)));
      return `rgba(${v}, ${Math.round(v * 0.985)}, ${Math.round(Math.min(255, v * 1.02))}, ${alpha})`;
    };

    // the rim: grey plastic, brightest where it faces the light, dark where it curves away
    const body = g.createLinearGradient(0, 0, L, 0);
    for (let i = 0; i <= 16; i++) {
      const u = i / 16, a = Math.asin(Math.max(-1, Math.min(1, (u * L - L / 2) / R)));
      // (where the rim turns away from the light it's in shadow, and the shadow is see-through dark,
      // so the colour around it, like the game's light behind the bar, shows in it as it would)
      const l = lit(a);
      body.addColorStop(u, grey(48 + 92 * l + 26 * Math.pow(l, 12), Math.min(1, 0.5 + l * 0.9)));
    }
    g.fillStyle = body;
    g.fillRect(0, 0, L, T);

    // the ribs: raised bars across the rim with a groove between each two. Each rib's flank toward
    // the light is bright and the other dark, and its crest catches a thin line of light
    const step = (2 * Math.PI) / RIBS, groove = step * 0.16;
    const first = Math.ceil((-SHOW - step - turn) / step);
    for (let i = first; ; i++) {
      const a = i * step + turn;
      if (a > SHOW + step) break;
      const face = Math.cos(a);                 // how squarely the rib faces you
      if (face <= 0.05) continue;
      const g0 = uOf(a - step / 2 - groove), g1 = uOf(a - step / 2 + groove);
      const crest = uOf(a), next = uOf(a + step / 2 - groove);
      g.fillStyle = `rgba(255, 255, 255, ${(0.05 + 0.15 * lit(a - step / 4)) * face})`;
      g.fillRect(g1, 0, crest - g1, T);
      g.fillStyle = `rgba(0, 0, 0, ${(0.1 + 0.2 * (1 - lit(a + step / 4))) * face})`;
      g.fillRect(crest, 0, next - crest, T);
      g.fillStyle = `rgba(0, 0, 0, ${0.22 + 0.25 * face})`;
      g.fillRect(g0, 0, Math.max(0.8, g1 - g0), T);
      g.fillStyle = `rgba(255, 255, 255, ${0.12 * face * face})`;
      g.fillRect(crest - 0.4, 0, 0.8, T);
    }

    // the shine: where the rim faces the light it gleams, a soft band over the ribs
    const peak = Math.atan2(-0.42, 0.9), shine = g.createLinearGradient(uOf(peak - 0.55), 0, uOf(peak + 0.55), 0);
    shine.addColorStop(0, 'rgba(255, 255, 255, 0)');
    shine.addColorStop(0.5, 'rgba(255, 255, 255, 0.16)');
    shine.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = shine;
    g.fillRect(0, T * 0.18, L, T * 0.64);

    // the game's light: it comes up from the game (below the top bar, right of the sidebar: the
    // v = T side) and reflects off the grey plastic, strongest on the rim turned toward it, and
    // tints the rest a little
    const [lr, lg, lb] = light.current, glow = (lr + lg + lb) / 765;
    if (glow > 0.01) {
      const col = (a) => `rgba(${lr | 0}, ${lg | 0}, ${lb | 0}, ${a})`;
      g.globalCompositeOperation = 'overlay';
      const wash = g.createLinearGradient(0, T, 0, 0);
      wash.addColorStop(0, col(Math.min(0.9, glow * 2.2)));
      wash.addColorStop(0.55, col(Math.min(0.5, glow * 1.1)));
      wash.addColorStop(1, col(Math.min(0.25, glow * 0.5)));
      g.fillStyle = wash;
      g.fillRect(0, 0, L, T);
      g.globalCompositeOperation = 'screen';
      const gleam = g.createLinearGradient(0, T, 0, T * 0.55);
      gleam.addColorStop(0, col(Math.min(0.55, glow * 1.3)));
      gleam.addColorStop(1, col(0));
      g.fillStyle = gleam;
      g.fillRect(0, 0, L, T);
      g.globalCompositeOperation = 'source-over';
    }

    // the slot's lips: the top lip shades the rim, the bottom one catches a little light
    const lip = g.createLinearGradient(0, 0, 0, T);
    lip.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
    lip.addColorStop(0.2, 'rgba(0, 0, 0, 0.12)');
    lip.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
    lip.addColorStop(0.82, 'rgba(0, 0, 0, 0.08)');
    lip.addColorStop(1, 'rgba(0, 0, 0, 0.4)');
    g.fillStyle = lip;
    g.fillRect(0, 0, L, T);
    // and the rim's edge just above the bottom lip catches a line of light
    const edge = g.createLinearGradient(0, 0, L, 0);
    edge.addColorStop(0.1, 'rgba(255, 255, 255, 0)');
    edge.addColorStop(0.32, 'rgba(255, 255, 255, 0.22)');
    edge.addColorStop(0.7, 'rgba(255, 255, 255, 0.06)');
    edge.addColorStop(0.9, 'rgba(255, 255, 255, 0)');
    g.fillStyle = edge;
    g.fillRect(0, T - 3, L, 1);
    // and the rim falls away into the dark at both ends of the slot
    const ends = g.createLinearGradient(0, 0, L, 0);
    ends.addColorStop(0, 'rgba(0, 0, 0, 0.75)');
    ends.addColorStop(0.16, 'rgba(0, 0, 0, 0)');
    ends.addColorStop(0.84, 'rgba(0, 0, 0, 0)');
    ends.addColorStop(1, 'rgba(0, 0, 0, 0.8)');
    g.fillStyle = ends;
    g.fillRect(0, 0, L, T);
  }, [size.w, size.h, vertical]);

  useEffect(() => { if (value != null && !drag.current) { now.current = value; setShown(value); draw(); } }, [value, draw]);
  useEffect(() => { draw(); }, [draw]);
  useEffect(() => {
    // (sharper on a screen moved to another display)
    const m = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    m.addEventListener?.('change', draw);
    return () => m.removeEventListener?.('change', draw);
  }, [draw]);

  // the game's light, eased so it follows the picture without flicker; its shadows take a little of
  // its colour too (--wheel-shade, in styles.css)
  useEffect(() => {
    let target = [0, 0, 0], timer = 0;
    const tick = () => {
      const src = document.hidden ? null : lightSource?.();
      const seen = src ? lightOf(src, vertical) : null;
      target = seen || [0, 0, 0];
      const cur = light.current, next = cur.map((c, i) => c + (target[i] - c) * 0.3);
      const moved = next.some((c, i) => Math.abs(c - cur[i]) > 0.6);
      if (moved || next.some((c, i) => c !== cur[i])) {
        light.current = moved ? next : target.slice();
        draw();
        const k = 0.16;
        root.current?.style.setProperty('--wheel-shade', light.current.map((c) => Math.round(c * k)).join(' '));
      }
      if (!lightSource && !moved) return;   // faded out with the game's light off: rest
      timer = setTimeout(tick, document.hidden ? 1000 : 250);
    };
    tick();
    return () => clearTimeout(timer);
  }, [lightSource, vertical, draw]);

  // turning it: the rim moves with your finger, so the change follows the rim's own size
  const R = ((vertical ? size.h : size.w) / 2) / Math.sin(SHOW);
  const turnTo = (v) => {
    const next = Math.min(1, Math.max(0, v));
    if (next === now.current) return;
    now.current = next;
    draw();
    setShown(next);
    onChange?.(next);
  };
  const down = (e) => {
    if (disabled || e.button !== 0) return;
    e.preventDefault();            // (no focus ring, and the game keeps the keys)
    e.currentTarget.setPointerCapture(e.pointerId);
    cancelAnimationFrame(homing.current);
    drag.current = { at: vertical ? e.clientY : e.clientX, from: now.current };
  };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    const moved = vertical ? d.at - e.clientY : e.clientX - d.at;   // up / right turns it darker
    turnTo(d.from + moved / R / TRAVEL);
  };
  const up = () => { if (drag.current) { drag.current = null; onDone?.(); } };
  // the half-dark circle: hovered with the wheel turned, it offers to roll it back to the usual spot,
  // and the wheel turns back smoothly (the screen with it)
  const reduced = useReducedMotion();
  const calm = useStore((st) => st.calm);
  const homing = useRef(0);
  useEffect(() => () => cancelAnimationFrame(homing.current), []);
  const goHome = () => {
    if (disabled) return;
    cancelAnimationFrame(homing.current);
    drag.current = null;
    const from = now.current, to = home;
    if (reduced || calm) { turnTo(to); onDone?.(); return; }
    const ms = 280 + 520 * Math.min(1, Math.abs(to - from) / 0.5), t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / ms), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      turnTo(from + (to - from) * e);
      if (k < 1) homing.current = requestAnimationFrame(step);
      else onDone?.();
    };
    homing.current = requestAnimationFrame(step);
  };
  // a mouse wheel or trackpad rolls it too (on the wheel itself only)
  const slot = useRef(null);
  const roll = useRef(null);
  roll.current = { disabled, turnTo };
  useEffect(() => {
    const el = slot.current;
    if (!el) return undefined;
    const wheel = (e) => {
      e.preventDefault();
      if (roll.current.disabled) return;
      const px = (vertical ? -e.deltaY : e.deltaX - e.deltaY) * (e.deltaMode === 1 ? 16 : 1);
      roll.current.turnTo(now.current + px / 3 / R / TRAVEL);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [vertical, R]);
  const key = (e) => {
    if (disabled) return;
    const by = { ArrowUp: 0.02, ArrowRight: 0.02, ArrowDown: -0.02, ArrowLeft: -0.02, PageUp: 0.1, PageDown: -0.1 }[e.key];
    if (by != null) turnTo(now.current + by);
    else if (e.key === 'Home') turnTo(0);
    else if (e.key === 'End') turnTo(1);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  const pct = Math.round(shown * 100);
  const away = Math.abs(shown - home) > 0.004;
  return (
    <span ref={root} className={`contrast${vertical ? ' upright' : ''}${disabled ? ' off' : ''}`} title="Contrast">
      {/* the half-dark circle printed beside the wheel on the console; once the wheel is turned,
          hovering it shows a way back to the usual contrast */}
      <button
        type="button"
        className={`contrast-reset${away ? ' away' : ''}`}
        disabled={!away || disabled}
        onPointerDown={(e) => e.preventDefault()}
        onClick={(e) => { e.stopPropagation(); goHome(); }}
        title={away ? 'Reset contrast' : 'Contrast'}
        aria-label="Reset contrast"
      >
        {/* one shape: the whole disc with the left half's inside cut out, so the ring and the dark
            half never overlap and no seam shows where they'd meet */}
        <svg className="contrast-mark" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
          <path fill="currentColor" fillRule="evenodd" d="M6 .8a5.2 5.2 0 1 0 0 10.4A5.2 5.2 0 1 0 6 .8zM6 2a4 4 0 0 0 0 8z" />
        </svg>
        <Icon icon={Undo02Icon} size={15} className="contrast-back" aria-hidden="true" />
      </button>
      <span
        ref={slot}
        className="contrast-slot"
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label="Contrast"
        aria-orientation={vertical ? 'vertical' : 'horizontal'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={pct < 25 ? 'Light' : pct > 75 ? 'Dark' : `${pct}%`}
        aria-disabled={disabled || undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onLostPointerCapture={up}
        onKeyDown={key}
        onClick={(e) => e.stopPropagation()}
      >
        <canvas ref={canvas} style={{ width: size.w, height: size.h }} />
      </span>
    </span>
  );
}
