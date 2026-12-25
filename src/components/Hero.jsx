import { useEffect, useRef, useState } from 'react';
import { useReduced } from '../motion.js';
import { useLight } from '../theme.js';
import { inCategory } from '../data.js';
import { usePageShown } from '../pageShown.js';

// The header behind the top of the home and Explore pages: several tilted walls
// of real game icons stacked in depth. Each wall is a grid with icons in random
// cells, kept from clumping or leaving big holes. Each wall drifts sideways as
// one piece (the middle one the other way). The farther back a wall, the
// smaller, blurrier and slower it is, the more of the page colour lies over its
// icons, and the slower it rises when the page scrolls. The header itself stays
// pinned to the top of the screen while it blurs and fades away.
//
// Performance: each wall is painted ONCE into a picture (icons, darkening,
// stroke and blur baked in) in a background worker, and kept in the browser's
// cache for later visits. The page only slides those three pictures: no live
// blur while drifting, no hundreds of elements, nothing re-laid-out. The drift
// stops while the header is scrolled away, off screen, or behind a game.

// it's a background: every wall gets this much extra blur, and the whole
// header sits a little faded
const SOFT = 1.3;
const BASE_OPACITY = 0.75;

// one pass of the pattern is a bit wider than this screen's widest view of the
// tilted wall (not a fixed 2600px), so the pictures are no bigger than needed
const SPAN = Math.round(Math.min(2600, Math.max(1400, (window.screen?.width || 1600) * 1.4)));
const LAYERS = [
  // back → front. scale: how sharp the picture is painted (blurred walls need far fewer pixels)
  // secs: how long the drift takes to cross 2600px, so the speed is the same on every screen
  // rise: how fast the wall slides up as the page scrolls (share of the scroll)
  { tile: 84,  gap: 14, rows: 8, fill: 0.5, blur: 3.2, veil: 0.78, secs: 1100, rise: 0.12, scale: 0.5 },
  { tile: 116, gap: 18, rows: 6, fill: 0.5, blur: 1.4, veil: 0.62, secs: 560,  rise: 0.28, scale: 0.75 },
  { tile: 150, gap: 22, rows: 5, fill: 0.5, blur: 0,   veil: 0.38, secs: 280,  rise: 0.45, scale: 1 },
];

// small seeded random, so the layout is the same on every visit
function rng(seed) {
  let h = seed | 0;
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// which cells of each wall hold which game
function layout(data) {
  const seen = new Set();
  const games = [...inCategory(data, 'trending'), ...data.games].filter((g) => g.icon && !seen.has(g.slug) && seen.add(g.slug));
  let next = 0;
  return LAYERS.map((L, li) => {
    const rand = rng(11 + li * 977);
    const step = L.tile + L.gap;
    const cols = Math.ceil(SPAN / step);
    // random cells, kept tidy: never more than two icons or two gaps in a row
    // across, and never more than two icons stacked straight down
    const on = [];
    for (let r = 0; r < L.rows; r++) {
      on.push([]);
      for (let c = 0; c < cols; c++) {
        const row = on[r];
        const twoOn = c > 1 && row[c - 1] && row[c - 2];
        const twoOff = c > 1 && !row[c - 1] && !row[c - 2];
        const stacked = r > 1 && on[r - 1][c] && on[r - 2][c];
        row.push(twoOn || stacked ? false : twoOff ? true : rand() < L.fill);
      }
    }
    const tiles = [];
    on.forEach((row, r) => row.forEach((v, c) => { if (v) tiles.push({ r, c, game: games[next++ % games.length] }); }));
    return { ...L, step, period: cols * step, height: L.rows * step, tiles };
  });
}

// ---- painting -------------------------------------------------------------
// Walls are painted in a background worker (so the page never stutters while
// they load) and the finished pictures are kept in the browser's cache, so
// later visits show them straight away without loading a single icon.

const CACHE = 'julios-header-v1';

function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

let worker = null;
const pending = new Map();
function paintInWorker(wall) {
  if (!worker) {
    worker = new Worker(new URL('./heroPaint.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const p = pending.get(e.data.id);
      pending.delete(e.data.id);
      if (e.data.blob) p?.resolve(e.data.blob); else p?.reject(new Error(e.data.error));
    };
  }
  const id = Math.random().toString(36).slice(2);
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    worker.postMessage({ id, wall });
  });
}

async function paintOnPage(wall) {
  const { paintWall } = await import('./heroPaint.js');
  const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  return paintWall(wall, make, (c) => new Promise((r) => c.toBlob(r, 'image/webp', 0.9)));
}

const canWorker = typeof OffscreenCanvas !== 'undefined' && typeof Worker !== 'undefined'
  && typeof createImageBitmap !== 'undefined';

// a decoded picture ready to draw (decoded off the main thread where possible)
async function toBitmap(blob) {
  if (typeof createImageBitmap !== 'undefined') return createImageBitmap(blob);
  const im = new Image();
  im.src = URL.createObjectURL(blob);
  await im.decode();
  return im;
}

async function picture(L, light) {
  const wall = {
    period: L.period, height: L.height, step: L.step, tile: L.tile, gap: L.gap,
    blur: L.blur + SOFT, veil: L.veil, scale: L.scale,
    tiles: L.tiles.map((t) => ({ r: t.r, c: t.c, src: t.game.icon })),
    // fades to the light page instead of the dark one, keeping the games' colour
    // (vivid: the pale veil would otherwise wash it out)
    ...(light ? { light, vivid: true } : null),
  };
  const key = `/__header/${hash(JSON.stringify(wall))}.webp`;
  let store = null;
  try { store = await caches.open(CACHE); } catch { /* no cache (private mode, http): just paint */ }
  const hit = await store?.match(key);
  if (hit) return toBitmap(await hit.blob());
  let blob;
  try { blob = canWorker ? await paintInWorker(wall) : await paintOnPage(wall); }
  catch { blob = await paintOnPage(wall); }
  // (and only the newest few are kept: each new icon on a wall makes a new picture, and the
  // old ones would otherwise pile up in the browser's storage for good)
  store?.put(key, new Response(blob, { headers: { 'content-type': 'image/webp' } }))
    .then(() => store.keys())
    .then((keys) => Promise.all(keys.slice(0, Math.max(0, keys.length - 12)).map((k) => store.delete(k))))
    .catch(() => {});
  return toBitmap(blob);
}

// painted once per visit and kept, so going between For You and Explore is free
const cache = {};
function paintAll(data, light) {
  const k = light ? 'light' : 'dark';
  if (!cache[k]) {
    cache[k] = Promise.all(layout(data).map(async (L) => ({ ...L, bitmap: await picture(L, light) })));
  }
  return cache[k];
}

const idle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 1200 }) : setTimeout(fn, 200));

// The walls are drawn into ONE canvas the size of the visible header, a few
// times a second as they drift and on every scroll frame. (Sliding three huge
// pictures instead made the browser keep ~150MB of them on the graphics card,
// enough to stop it drawing the rest of the page.)
const TILT = (9 * Math.PI) / 180;
const VISIBLE = 0.62;       // the header is cut off below this share of its height (the fade is solid there)
const DRIFT_FPS = 30;       // the drift is slow: 30 redraws a second is plenty

export default function Hero({ data }) {
  const ref = useRef(null);
  const canvasRef = useRef(null);
  const [walls, setWalls] = useState(null);
  // reduce motion (the setting or the device's): the walls stand still, and don't rise as you scroll
  const calm = useReduced();
  const light = useLight();

  // Pages you've been to stay built (see App.jsx), so For You and Explore keep their
  // headers running behind the scenes. Coming back to one fades its walls in again,
  // as opening the page fresh did, so each page reads as its own screen. (Only an
  // opacity change on the one picture: nothing is painted again.)
  const shown = usePageShown();
  const away = useRef(!shown);
  useEffect(() => {
    if (!shown) { away.current = true; return; }
    if (!away.current) return;
    away.current = false;
    const canvas = canvasRef.current;
    if (!canvas || !walls) return;   // (not painted yet: its own fade-in plays when it is)
    if (calm) return;
    canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 800, easing: 'ease' });
  }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let live = true;
    idle(() => paintAll(data, light).then((w) => live && setWalls(w)));
    return () => { live = false; };
  }, [data, light]);

  useEffect(() => {
    const el = ref.current, canvas = canvasRef.current;
    if (!el || !canvas || !walls) return;
    const g = canvas.getContext('2d', { alpha: true });
    const still = calm;
    const start = performance.now();
    let w = 0, h = 0, k = 1, raf = 0, lastDraw = 0, lastY = -1, onScreen = true;

    const size = () => {
      const r = el.getBoundingClientRect();
      k = Math.min(window.devicePixelRatio || 1, 1.5);   // it's soft anyway: no need for full retina
      w = r.width; h = r.height * VISIBLE;
      canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
      canvas.style.height = `${h}px`;
      lastDraw = 0;
    };

    const draw = (now, y) => {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      const shrink = w <= 760 ? 0.78 : 1;
      const secs = (now - start) / 1000;
      walls.forEach((L, li) => {
        // the same geometry the CSS version had: a wall 124% as wide as the header,
        // starting 110px above it, tilted 9° about its own middle
        const wallLeft = -0.12 * w, wallW = 1.24 * w;
        const cx = wallLeft + wallW / 2, cy = -110 + L.height / 2;
        const rise = still ? 0 : y * L.rise;
        g.setTransform(k, 0, 0, k, 0, 0);
        g.translate(cx, cy - rise);
        g.rotate(TILT);
        g.scale(shrink, shrink);
        g.translate(-wallW / 2, -L.height / 2);
        const dur = (L.secs * L.period) / 2600;
        let off = still ? 0 : ((secs / dur) % 1) * L.period;
        if (li % 2) off = L.period - off;                  // the middle wall drifts the other way
        for (let x = -off; x < wallW; x += L.period) g.drawImage(L.bitmap, x, 0, L.period, L.height);
      });
    };

    const frame = (now) => {
      raf = 0;
      if (!onScreen) return;        // (a page kept hidden, or the header scrolled away: nothing to draw)
      const y = Math.max(window.scrollY, 0);
      const t = Math.min(y / 500, 1);
      const gone = t >= 1;
      const covered = document.documentElement.classList.contains('player-open');
      el.style.visibility = gone ? 'hidden' : '';
      if (!gone) {
        el.style.opacity = (BASE_OPACITY * (1 - t)).toFixed(3);
        // (with reduce motion it only fades, without the blur sweeping over it)
        el.style.filter = !still && t > 0.02 ? `blur(${(t * 10).toFixed(1)}px)` : '';
        // redraw when the page scrolled, or when the drift is due another step
        if (y !== lastY || (!still && now - lastDraw > 1000 / DRIFT_FPS)) {
          draw(now, y);
          lastDraw = now; lastY = y;
        }
      }
      // keep going only while someone can see it moving
      if (!still && !gone && !covered && onScreen) raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

    size();
    lastY = -1;
    kick();
    const ro = new ResizeObserver(() => { size(); lastY = -1; kick(); });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) kick(); });
    io.observe(el);
    // a game closing (the page uncovered) should restart the drift
    const mo = new MutationObserver(kick);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('scroll', kick, { passive: true });
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); mo.disconnect();
      window.removeEventListener('scroll', kick);
    };
  }, [walls, calm]);

  return (
    <div className={`hero${walls ? ' hero-ready' : ''}`} ref={ref} aria-hidden="true">
      <canvas ref={canvasRef} className="hero-canvas" />
      <div className="hero-fade" />
    </div>
  );
}
