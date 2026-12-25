// Shared building blocks: squircle shapes, icons, avatar.
import { forwardRef, useCallback, useLayoutEffect, useRef } from 'react';
import { acquirePosition, createSvgEffects, generateClipPath, generatePath, observeAnchor, observeResize, releasePosition } from '@lisse/core';
import { HugeiconsIcon } from '@hugeicons/react';
import { CheckmarkBadge01Icon } from '@hugeicons/core-free-icons';
import { christmasLogo, useGames } from '../data.js';
import { useStore } from '../store.js';
import { VERIFIED } from '../names.js';

// Every rounded corner in the app goes through Lisse (iOS-style squircles).
// The hook clips the element itself (no wrapper box). Automatic outlines are off;
// pass `border` to draw a hairline that follows the squircle. `radius` can also be
// one for each corner: { topLeft, topRight, bottomRight, bottomLeft }.
// With Higher contrast on, every squircle gets an outline, like iOS's Increase Contrast:
// the colour of the text around it (white on dark, black on light), a little see-through.
// (`stroke={false}` leaves one bare; the game icons keep their own hairline, made stronger.)
export const Squircle = forwardRef(function Squircle({ radius = 12, smoothing = 0.6, border: own, borderOpacity: ownOpacity = 1, ring, stroke = true, fade = 0, as: Tag = 'div', ...rest }, outer) {
  const ref = useRef(null);
  const hc = useStore((s) => s.contrast) && stroke;
  const border = hc && own !== 'currentColor' ? 'currentColor' : own;
  const borderOpacity = hc && own !== 'currentColor' ? 0.55 : ownOpacity;
  const corners = typeof radius === 'number' ? { radius, smoothing } : Object.fromEntries(Object.entries(radius).map(([k, n]) => [k, { radius: n, smoothing }]));
  // `ring`: a second hairline just outside the shape ({ color, opacity, width })
  const fx = border || ring ? { ...(border && { innerBorder: { width: 1, color: border, opacity: borderOpacity } }), ...(ring && { outerBorder: { width: 1, ...ring } }) } : undefined;
  useCorners(ref, corners, fx, fade);
  const outerRef = useRef(outer);
  outerRef.current = outer;
  const setRef = useCallback((el) => {
    ref.current = el;
    const o = outerRef.current;
    if (typeof o === 'function') o(el);
    else if (o) o.current = el;
  }, []);
  return <Tag ref={setRef} {...rest} />;
});

// Lisse's own hook (useSmoothCorners) measures the element again on every render,
// reading its computed style in between writes, so a page of a few hundred icons
// recalculated its styles once per icon each time it drew. This does the same
// drawing with Lisse's own parts, but only measures when the size really changes
// (Lisse's shared resize watcher, which reads everything first and then writes)
// and redraws from that measurement when the corners or the stroke change.
function useCorners(ref, corners, effects, fade = 0) {
  const key = JSON.stringify(corners) + '|' + JSON.stringify(effects ?? null);
  const opts = useRef({ corners, effects });
  opts.current = { corners, effects };
  const st = useRef(null);
  const draw = (s, force) => {
    const m = s.size;
    if (!m || m.width <= 0 || m.height <= 0) return;
    const x = s.fx ? m.offsetLeft ?? 0 : 0, y = s.fx ? m.offsetTop ?? 0 : 0;
    if (!force && s.w === m.width && s.h === m.height && s.x === x && s.y === y) return;
    s.w = m.width; s.h = m.height; s.x = x; s.y = y;
    const { corners: c, effects: e } = opts.current;
    s.el.style.clipPath = clipOf(m.width, m.height, c);
    s.fx?.update(c, e, m.width, m.height, { x, y });
  };
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const saved = el.style.clipPath;
    const s = { el, size: null, fx: null, anchor: null, held: false, offAnchor: null };
    st.current = s;
    if (opts.current.effects) {
      s.anchor = el.parentElement;
      if (s.anchor) {
        s.held = acquirePosition(s.anchor);
        s.offAnchor = observeAnchor(s.anchor, el);
        s.fx = plainEdge(opts.current.effects) ? createEdge(s.anchor, el) : createSvgEffects(s.anchor, el);
      }
    }
    const off = observeResize(el, (m) => { if (m) { s.size = m; draw(s, false); } });
    return () => {
      off();
      s.offAnchor?.();
      s.fx?.destroy();
      if (s.held && s.anchor) releasePosition(s.anchor);
      el.style.clipPath = saved;
      st.current = null;
    };
  }, [ref, !!effects]); // eslint-disable-line react-hooks/exhaustive-deps
  // new corners or a new stroke colour: redraw at the size already measured. With `fade`
  // (ms), a stroke that only changes colour, from one hex colour to another (as the game
  // bar's pill does as a game opens from the light page), fades over that time with the
  // pill's background, rather than snapping: Lisse sets it as an SVG attribute, which CSS
  // can't fade.
  const was = useRef(effects);
  useLayoutEffect(() => {
    const s = st.current;
    const from = was.current?.innerBorder, to = effects?.innerBorder;
    was.current = effects;
    if (!s) return undefined;
    const a = hex(from?.color), b = hex(to?.color);
    if (!fade || !a || !b || (a.join() === b.join() && from.opacity === to.opacity) || from.width !== to.width || matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(s, true); return undefined; }
    let raf = 0;
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / fade), e = cssEase(k);   // CSS's own 'ease', like the colours fading beside it
      // mixed as the colour actually seen: weighted by each end's opacity, so a faint
      // white edge turning into a solid dark one never passes through a bright grey
      const op = from.opacity + (to.opacity - from.opacity) * e;
      const mix = a.map((v, i) => Math.round((v * from.opacity * (1 - e) + b[i] * to.opacity * e) / (op || 1)));
      opts.current = { corners: opts.current.corners, effects: { ...effects, innerBorder: { ...to, color: `rgb(${mix.join(',')})`, opacity: op } } };
      draw(s, true);
      if (k < 1) raf = requestAnimationFrame(step);
      else { opts.current = { corners: opts.current.corners, effects }; draw(s, true); }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}
// The same corners are drawn hundreds of times over (every 150px icon is the same
// shape), so each shape's outline is worked out once.
const shapes = new Map();
const shapeKey = (w, h, c) => `${w}x${h}|${JSON.stringify(c)}`;
function shapeOf(w, h, c) {
  const k = shapeKey(w, h, c);
  let v = shapes.get(k);
  if (!v) {
    if (shapes.size > 400) shapes.clear();
    const d = generatePath(w, h, c);
    v = { d, clip: `path("${d}")` };
    shapes.set(k, v);
  }
  return v;
}
// (Lisse's own clip path is the outline as path("…"); fall back to it if that ever changes)
const sameClip = (() => { try { const c = { radius: 12, smoothing: 0.6 }; return generateClipPath(150, 150, c) === `path("${generatePath(150, 150, c)}")`; } catch { return false; } })();
const clipOf = (w, h, c) => (sameClip ? shapeOf(w, h, c).clip : generateClipPath(w, h, c));

// A plain one-colour hairline (nearly every outline here) is drawn the way Lisse draws
// it, an outline twice as wide cut to the shape so only its inner half shows, but with
// two elements instead of Lisse's thirty or so (its masks and groups for other kinds of
// border): the cut is the shape's own clip path, so the picture is the same.
const plainEdge = (e) => sameClip && e && e.innerBorder && !e.outerBorder && !e.middleBorder && !e.innerShadow && !e.shadow
  && typeof e.innerBorder.color === 'string' && !e.innerBorder.style;
const SVG = 'http://www.w3.org/2000/svg';
function createEdge(anchor, el) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.style.cssText = 'position:absolute;left:0px;top:0px;pointer-events:none;overflow:visible;z-index:1';
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('fill', 'none');
  svg.appendChild(path);
  anchor.appendChild(svg);
  return {
    update(c, e, w, h, at) {
      if (w <= 0 || h <= 0) return;
      const b = e?.innerBorder;
      svg.setAttribute('width', String(w));
      svg.setAttribute('height', String(h));
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      // (where the shape sits in its anchor: as Lisse places its own)
      let x = at?.x ?? 0, y = at?.y ?? 0;
      if (el.offsetParent !== anchor) {
        const a = anchor.getBoundingClientRect(), r = el.getBoundingClientRect(), cs = getComputedStyle(anchor);
        const sx = anchor.offsetWidth > 0 && a.width > 0 ? a.width / anchor.offsetWidth : 1, sy = anchor.offsetHeight > 0 && a.height > 0 ? a.height / anchor.offsetHeight : 1;
        x = (r.left - a.left) / sx - (parseFloat(cs.borderLeftWidth) || 0) + anchor.scrollLeft;
        y = (r.top - a.top) / sy - (parseFloat(cs.borderTopWidth) || 0) + anchor.scrollTop;
      }
      svg.style.left = `${x}px`;
      svg.style.top = `${y}px`;
      if (!b || !(b.width > 0) || !(b.opacity > 0)) { path.style.display = 'none'; return; }
      const { d, clip } = shapeOf(w, h, c);
      path.style.display = '';
      path.setAttribute('d', d);
      svg.style.clipPath = clip;
      path.setAttribute('stroke', b.color);
      path.setAttribute('stroke-width', String(b.width * 2));
      path.setAttribute('stroke-opacity', String(b.opacity));
    },
    destroy() { svg.remove(); },
  };
}

// CSS's 'ease' curve, cubic-bezier(0.25, 0.1, 0.25, 1): the progress at time t (0 to 1)
function cssEase(t) {
  const bez = (a, b, u) => 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3;
  let lo = 0, hi = 1, u = t;
  for (let i = 0; i < 24; i++) { u = (lo + hi) / 2; if (bez(0.25, 0.25, u) < t) lo = u; else hi = u; }
  return bez(0.1, 1, u);
}
const hex = (c) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : null);

export function Icon({ icon, size = 20, stroke = 1.8, ...rest }) {
  return <HugeiconsIcon icon={icon} size={size} strokeWidth={stroke} color="currentColor" {...rest} />;
}

// Someone's username, with a blue check if they're verified.
const CHECK = CheckmarkBadge01Icon.map(([tag, a], i) => [tag, { ...a, ...(i ? { stroke: '#fff', strokeWidth: 2.2 } : { stroke: 'none', strokeWidth: 0, fill: '#0a84ff' }) }]);
const verified = (name) => VERIFIED.includes(name?.toLowerCase());
const Check = ({ name }) => verified(name) && <HugeiconsIcon icon={CHECK} size="1em" role="img" aria-label="Verified" />;
export function Name({ name }) {
  if (!verified(name)) return name;
  return <span className="name"><span>{name}</span><Check name={name} /></span>;
}

// Decode the logo once at startup and keep that decoded copy alive, so a fresh
// logo (like the one in the player bar) is never blank for its first frames.
// (through New Year's Eve 2026 it's the Christmas logo: a hat, snow and lights, on the
// same 1600 × 428 canvas with the letters in the same place)
const XMAS = christmasLogo();
const LOGO_SRC = XMAS ? '/logo-xmas.png' : '/logo.png';
const LOGO_DARK = XMAS ? '/logo-xmas-dark.png' : '/logo-dark.png';
if (typeof window !== 'undefined') {
  const keep = new Image();
  keep.src = LOGO_SRC;
  keep.decode?.().catch(() => {});
  window.__julioLogo = keep;
}

// Just the trash-can character from the logo, for the sidebar: the same image
// file, shown through a window around the character (x 671–859, y 28–402).
const MARK = { x: 671, y: 28, w: 188, h: 374, iw: 1600, ih: 428 };
// (the Christmas one has its own picture of just the character, hat and all)
const XMAS_MARK = { src: '/logo-xmas-mark.png', w: 215, h: 396 };
// While a classic Mac game plays, the logo is Julian's classic Mac one (logo-mac.png): the same
// 1600 × 428 canvas, letters in the same place, Julio drawn in pixels. On a light page only the
// letters turn dark (logo-mac-dark.png); Julio stays as drawn.
const MAC_SRC = '/logo-mac.png';
const MAC_DARK = '/logo-mac-dark.png';
export function LogoMark({ height = 52, mac = false }) {
  if (XMAS && !mac) {
    return (
      <span className="logo-mark" style={{ display: 'block', width: (XMAS_MARK.w * height) / XMAS_MARK.h, height }}>
        <img src={XMAS_MARK.src} alt="Julio's" decoding="sync" draggable={false} style={{ display: 'block', width: '100%', height: '100%', maxWidth: 'none' }} />
      </span>
    );
  }
  const s = height / MARK.h;
  return (
    <span className="logo-mark" style={{ display: 'block', position: 'relative', overflow: 'hidden', width: MARK.w * s, height }}>
      <img src={mac ? MAC_SRC : LOGO_SRC} alt="Julio's" decoding="sync" draggable={false}
        style={{ position: 'absolute', left: -MARK.x * s, top: -MARK.y * s, width: MARK.iw * s, height: MARK.ih * s, maxWidth: 'none' }} />
    </span>
  );
}

export function Logo({ height = 40, light = false, mac = false, ...rest }) {
  // decoding="sync": draw it in the same frame it appears, never a blank frame first
  // A set width (not 'auto'): a fresh logo whose picture isn't ready yet would
  // measure 0 wide, and the bar's opening animation would start it too far right.
  const width = (height * MARK.iw) / MARK.ih;
  const src = mac ? (light ? MAC_DARK : MAC_SRC) : light ? LOGO_DARK : LOGO_SRC;
  return <img src={src} alt="Julio's" decoding="sync" style={{ height, width, maxWidth: 'none', display: 'block' }} draggable={false} {...rest} />;
}

// Your profile picture, with the same faint edge as the game thumbnails.
export function Avatar({ size = 44 }) {
  const avatar = useStore((x) => x.avatar);
  const own = useStore((x) => x.ownAvatar);
  return <AvatarImg avatar={avatar} own={own} size={size} />;
}
export function AvatarImg({ avatar, own, size }) {
  const data = useGames();
  const game = avatar?.game ? data?.bySlug[avatar.game] : null;
  // (nothing for the moment before the games are known, rather than the wrong picture)
  const src = avatar?.own && own ? own : avatar?.game ? (data ? game?.icon || '/avatars/default.webp' : null) : '/avatars/default.webp';
  return (
    <span className="avatar" style={{ width: size, height: size, ...(game?.color ? { background: game.color[1] } : null) }}>
      {src && <img src={src} alt="" decoding="sync" draggable={false} />}
    </span>
  );
}
