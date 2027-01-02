import { createContext, memo, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { generatePath } from '@lisse/core';
import { Icon, Squircle } from './ui.jsx';
import { navigate } from '../router.js';
import { label } from '../data.js';
import { useLight } from '../theme.js';
import { freshness, tabColors } from '../fresh.js';

// openGame(slug, fromRect, from?) – provided by App, starts the iOS-style open animation.
export const PlayerContext = createContext({ openGame: () => {} });

// A game's icon. Icons with see-through parts sit on a blurred, faded copy of
// themselves instead of a flat background. One that hasn't loaded yet shows its
// colours first (a still picture: there can be hundreds waiting off screen).
const seen = new Set();     // icons that have already loaded this visit
// Load icons ahead of time (for pictures that should appear already drawn): once one is
// decoded it counts as seen, so it shows straight away with no entrance.
export function warmIcons(urls) {
  for (const url of urls) {
    if (!url || seen.has(url)) continue;
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    img.decode().then(() => seen.add(url), () => {});
  }
}
// The entrance only plays for an icon you actually waited on: one that came from the
// browser's cache, or quickly, just appears. How long it took is the browser's own
// record of fetching that picture (there are hundreds, so keep room for all of them).
const QUICK = 150;
try { performance.setResourceTimingBufferSize?.(3000); } catch { /* fine without it */ }
function waited(el, since) {
  const src = el?.currentSrc || el?.src;
  if (!src || src.startsWith('data:') || src.startsWith('blob:')) return 0;
  const e = performance.getEntriesByName?.(src)?.at?.(-1);
  return e ? e.duration : performance.now() - since;
}
export function IconImg({ game, lazy }) {
  const img = useRef(null);
  const born = useRef(performance.now());
  const [look, setLook] = useState(() => (seen.has(game.icon) ? '' : 'arriving'));
  const here = () => {
    seen.add(game.icon);
    const slow = waited(img.current, born.current) >= QUICK;
    setLook((l) => (l === 'arriving' ? (slow ? 'arrived' : '') : l));
  };
  // one the browser already had doesn't need an entrance
  useLayoutEffect(() => { if (img.current.complete && img.current.naturalWidth) { seen.add(game.icon); setLook(''); } }, [game.icon]);
  const [a, b] = game.color || [];
  return (
    <>
      {look && <span className={`icon-wait ${look}`} aria-hidden="true" style={a ? { '--wait': `linear-gradient(135deg, ${b || a}, ${a})` } : null} />}
      {game.clear && <img src={game.icon} alt="" aria-hidden="true" className="icon-backing" loading={lazy ? 'lazy' : undefined} draggable={false} />}
      <img src={game.icon} alt="" ref={img} className={`icon-img ${look}`} onLoad={here} onError={() => setLook('')} loading={lazy ? 'lazy' : undefined} draggable={false} />
    </>
  );
}

// Every game icon's corners come from here, and it has the same 10% stroke (see
// CLAUDE.md; its colour is --icon-stroke: 10% white on dark, 5% black on light): 12px on a 150px icon, and a touch rounder for its size as it shrinks.
export const iconRadius = (size) => 12 * (size / 150) ** 0.7;

// New or Updated, in a tab cut into the icon's top-left corner, in the icon's own
// colours. It sits inside the icon, so the icon's corner shapes it and the stroke and
// glare pass over it. The tab, its bottom-right corner and the two curves where it
// meets the icon's edges are one Lisse squircle outline, so no seam can show where
// pieces meet. 7.8px curves let all three fit the tab's 25px height.
const TAB_H = 25, TAB_CURVE = 7.8, SMOOTH = 0.6;
const corner = (() => {
  // Lisse's top-left corner of a big shape, read back as points measured from the
  // corner: m along the edge the curve starts on, n along the edge it ends on.
  const d = generatePath(400, 400, { topLeft: { radius: TAB_CURVE, smoothing: SMOOTH }, topRight: { radius: 0 }, bottomRight: { radius: 0 }, bottomLeft: { radius: 0 } });
  const start = d.match(/L 0 ([\d.]+) c/);
  const p = +start[1];
  const n = d.slice(start.index).match(/-?[\d.]+/g).map(Number);
  // n: 0 p | c x1 y1 x2 y2 x y | a rx ry rot large sweep x y | c x1 y1 x2 y2 x y
  let x = 0, y = p;
  const at = (dx, dy) => [y + dy, x + dx]; // (m, n) = (y, x) for a top-left corner
  const c1 = [at(n[2], n[3]), at(n[4], n[5]), at(n[6], n[7])]; x += n[6]; y += n[7];
  const arc = { r: n[8], to: at(n[13], n[14]) }; x += n[13]; y += n[14];
  const c2 = [at(n[15], n[16]), at(n[17], n[18]), at(n[19], n[20])];
  return { p, c1, arc, c2 };
})();
const f = (v) => +v.toFixed(3);
// the corner at point k, starting p along u and ending p along v
function curve([kx, ky], [ux, uy], [vx, vy]) {
  const pt = ([m, n]) => `${f(kx + m * ux + n * vx)} ${f(ky + m * uy + n * vy)}`;
  const sweep = ux * vy - uy * vx < 0 ? 1 : 0;
  const { c1, arc, c2 } = corner;
  return `C${c1.map(pt).join(' ')}A${arc.r} ${arc.r} 0 0 ${sweep} ${pt(arc.to)}C${c2.map(pt).join(' ')}`;
}
function tabPath(w) {
  const p = corner.p, h = TAB_H;
  // one pixel past the icon's top and left edges, where the icon's own corner clips it
  return `M-1 -1H${f(w + p)}V0${curve([w, 0], [1, 0], [0, 1])}V${f(h - p)}${curve([w, h], [0, -1], [-1, 0])}H${f(p)}${curve([0, h], [1, 0], [0, 1])}H-1Z`;
}
const WORD = { new: 'New', updated: 'Updated', beta: 'Beta' };
function FreshTab({ game, kind }) {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  // The tab's shape is drawn to the width of its word. A page that's kept hidden
  // (see App.jsx) measures 0, so keep the last real width then, and when the page
  // shows again draw the new width before that frame is painted, not a frame later
  // (the word without its tab behind it was the flicker).
  useLayoutEffect(() => {
    const el = ref.current;
    if (el.offsetWidth) setW(el.offsetWidth);
    const ro = new ResizeObserver(([e]) => {
      const n = e.borderBoxSize?.[0]?.inlineSize ?? el.offsetWidth;
      if (n > 0) flushSync(() => setW(n));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const p = corner.p;
  return (
    <span className="fresh" style={tabColors(game.color?.[0])}>
      {w > 0 && (
        <svg className="fresh-shape" width={w + p + 1} height={TAB_H + p + 1} viewBox={`-1 -1 ${w + p + 1} ${TAB_H + p + 1}`} aria-hidden="true">
          <path d={tabPath(w)} />
        </svg>
      )}
      <span ref={ref} className="fresh-tab"><span className="fresh-word">{WORD[kind]}</span></span>
    </span>
  );
}

export function Thumb({ game, size, tag, eager }) {
  const radius = size ? iconRadius(size) : 12;
  return (
    // the wrapper holds the icon and its 10% stroke together, so they lift as one
    <span className="thumb-wrap" style={size ? { width: size, height: size } : null}>
      <Squircle radius={radius} className="thumb" border="currentColor" style={size ? { width: size, height: size } : null} data-thumb={game.slug}>
        {game.icon ? <IconImg game={game} lazy={!eager} /> : <span className="thumb-ph">{game.name.slice(0, 2)}</span>}
        {tag}
        <span className="thumb-glare" aria-hidden="true" />
      </Squircle>
    </span>
  );
}

// The livelier of a game's two colours, deepened toward the page's ink (mixed in OKLCH so
// it keeps its hue), as "r g b" for its light-mode hover shadow. A grey icon keeps a grey
// shadow. Worked out here, not with color-mix() in CSS, so the shadow's colour is the same
// at every moment of its fade (a mix inside a filter passed through black for a moment).
const INK = [20, 21, 26];
// How dark the shadow's colour may be, as OKLCH lightness (0 is black, 1 is white). A pale
// icon (white, cream, pastel) is darkened up to GLOW_LIGHTEST so its shadow still reads; a
// near-black icon is lifted to GLOW_DARKEST so its shadow still shows a hint of colour.
const GLOW_DARKEST = 0.3;
const GLOW_LIGHTEST = 0.5;
const GLOW_COLOUR = 0.7;   // how much of the icon's colour goes in (the rest is ink)
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const unlin = (c) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
export function toLab([r, g, b]) {
  [r, g, b] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function fromLab([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    .map((c) => Math.round(Math.min(255, Math.max(0, unlin(c)))));
}
const glows = new Map();
function glow(game) {
  const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const vivid = (c) => Math.max(...c) - Math.min(...c);
  const [a, b] = (game.color || []).filter((c) => /^#[0-9a-f]{6}$/i.test(c)).map(rgb);
  const pick = b && vivid(b) > vivid(a) ? b : a;
  if (!pick) return null;
  const key = pick.join(' ');
  if (!glows.has(key)) {
    // the icon's colour mixed toward ink in OKLCH, keeping its own hue, then held between
    // the darkest and lightest allowed
    const [L1, A1, B1] = toLab(pick), [L2, A2, B2] = toLab(INK);
    const c1 = Math.hypot(A1, B1), c2 = Math.hypot(A2, B2);
    const L = Math.min(GLOW_LIGHTEST, Math.max(GLOW_DARKEST, L1 * GLOW_COLOUR + L2 * (1 - GLOW_COLOUR)));
    const C = c1 * GLOW_COLOUR + c2 * (1 - GLOW_COLOUR), H = Math.atan2(B1, A1);
    glows.set(key, fromLab([L, C * Math.cos(H), C * Math.sin(H)]).join(' '));
  }
  return glows.get(key);
}

// Cards don't re-render when a game opens (the player hides the open card with
// one CSS rule), so opening a game never makes the whole page redraw.
export const GameCard = memo(function GameCard({ game }) {
  const { openGame } = useContext(PlayerContext);
  const tint = glow(game);
  const fresh = freshness(game);
  const ref = useRef(null);
  // A real link to the game's page, so search engines can follow it from here (and
  // a middle-click or Cmd-click opens it in a new tab); a plain click opens the
  // player in place, as it always has.
  const open = (e) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const el = ref.current?.querySelector('[data-thumb]');
    openGame(game.slug, el?.getBoundingClientRect());
  };
  // Apple TV-style hover: the icon tilts toward the pointer and a sheen follows it.
  // Measured against the card itself (which never moves), so the tilt can't feed back.
  const tilt = (e) => {
    if (e.pointerType === 'touch') return;
    const card = ref.current, wrap = card?.firstElementChild;
    if (!wrap) return;
    const b = card.getBoundingClientRect(), size = wrap.offsetWidth || 1;
    const x = Math.min(Math.max((e.clientX - b.left) / size, 0), 1);
    const y = Math.min(Math.max((e.clientY - b.top) / size, 0), 1);
    // a gentle tilt (±5°)
    wrap.style.setProperty('--ry', `${(x - 0.5) * 10}deg`);
    wrap.style.setProperty('--rx', `${(0.5 - y) * 10}deg`);
    // the light is a reflection of something above the screen: it stays on the
    // top half and only drifts a little the other way as the card turns
    wrap.style.setProperty('--gx', `${50 + (0.5 - x) * 36}%`);
    wrap.style.setProperty('--gy', `${4 + (0.5 - y) * 14}%`);
  };
  const untilt = () => {
    const wrap = ref.current?.firstElementChild;
    if (!wrap) return;
    wrap.style.setProperty('--rx', '0deg');
    wrap.style.setProperty('--ry', '0deg');
  };
  return (
    <a
      ref={ref}
      href={`/play/${encodeURIComponent(game.slug)}`}
      draggable={false}
      className="card"
      onClick={open}
      onPointerMove={tilt}
      onPointerLeave={untilt}
      data-card={game.slug}
      style={tint ? { '--glow-rgb': tint } : undefined}
    >
      <Thumb game={game} tag={fresh && <FreshTab game={game} kind={fresh} />} />
      <span className="card-name">{game.name}</span>
    </a>
  );
});

// `startOver`: when this changes, the row goes back to its first game. (When one
// is added at the front the browser keeps hold of the card that was first, which
// leaves the new one scrolled out of sight.)
export function Row({ title, adornment, games, seeAll, action, empty, startOver }) {
  const light = useLight();
  const scroller = useRef(null);
  useLayoutEffect(() => {
    if (startOver === undefined) return undefined;
    const reset = () => { if (scroller.current) scroller.current.scrollLeft = 0; };
    reset();
    // and again once the browser has settled the row
    const r = requestAnimationFrame(reset);
    return () => cancelAnimationFrame(r);
  }, [startOver]);
  // A row whose games change while it sits at its start (its list arriving or being
  // reordered, like everyone's searches coming in over the trending games) stays at its
  // start. Otherwise the browser holds on to the card that was first (and snaps back to
  // it), so the row looked scrolled along by itself, the new first card cut off.
  const atStart = useRef(true);
  const order = games?.map((g) => g.slug).join(' ');
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !atStart.current) return undefined;
    el.scrollLeft = 0;
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { if (atStart.current) el.scrollLeft = 0; r2 = requestAnimationFrame(() => { if (atStart.current) el.scrollLeft = 0; }); });
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
  }, [order]);
  if (!games?.length && !empty) return null;
  return (
    <section className="row">
      <header className="row-head">
        {/* (the adornment hangs off the last letter, wherever the title wraps) */}
        <h2>{adornment ? <span className="title-text">{title}<span className="title-end">{'\u2060'}{adornment}</span></span> : title}</h2>
        {action && (
          <Squircle as="button" radius={14} border={light ? '#000000' : '#ffffff'} borderOpacity={0.15} type="button" className="see-all" onClick={action.onClick}><span className="lbl">{action.label}</span></Squircle>
        )}
        {seeAll && (
          <Squircle as="button" radius={14} border={light ? '#000000' : '#ffffff'} borderOpacity={0.15} type="button" className="see-all" onClick={() => navigate(seeAll)}><span className="lbl">See all</span><Icon icon={ArrowRight01Icon} size={14} /></Squircle>
        )}
      </header>
      {games?.length ? (
        <div className="row-scroll" ref={scroller} onScroll={(e) => { atStart.current = e.currentTarget.scrollLeft < 4; }}>
          {games.map((g) => <GameCard key={g.slug} game={g} />)}
        </div>
      ) : <p className="muted row-empty">{empty}</p>}
    </section>
  );
}

// A grid draws a screenful of cards straight away and the rest a batch at a time
// as you scroll toward them: each icon's corners take a few milliseconds to set
// up, so hundreds at once (a one-letter search, All Games) would freeze the page.
const BATCH = 24;
export function Grid({ games }) {
  const [n, setN] = useState(BATCH);
  const [was, setWas] = useState(games);
  if (was !== games) { setWas(games); setN(BATCH); }      // new results start from the top again
  const end = useRef(null);
  const more = n < games.length;
  useEffect(() => {
    if (!more) return undefined;
    // keeps adding while the end is within a screen or so of view
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setN((k) => k + BATCH); }, { rootMargin: '0px 0px 900px 0px' });
    io.observe(end.current);
    return () => io.disconnect();
  }, [more, n]);
  return (
    <>
      <div className="grid">{games.slice(0, n).map((g) => <GameCard key={g.slug} game={g} />)}</div>
      {more && <div ref={end} aria-hidden="true" />}
    </>
  );
}

export const categoryTitle = label;
