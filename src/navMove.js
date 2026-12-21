// Moving the nav between the top and the side. The pill swings round the corner
// along a curve, the logo's trash can glides across, and the page eases over.
import { actions, getState } from './store.js';
import { christmasLogo } from './data.js';
import { visible } from './visible.js';
const XMAS = christmasLogo();

export const MS = 580;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (t) => Math.min(Math.max(t, 0), 1);
const box = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; };

let before = null;
let stop = null;

// everything that moves, where it is now: the page's nav, or the bar over a game
function look() {
  const player = document.querySelector('.player');
  const nav = player ? player.querySelector('.player-bar') : document.querySelector('.nav');
  const pill = nav?.querySelector('.nav-pill, .player-links'), logo = nav?.querySelector('.nav-logo'), pfp = nav?.querySelector('.profile-btn');
  if (!pill || !logo || !pfp) return null;
  const ctl = player && nav.querySelector('.ctl-wrap');
  const side = nav.classList.contains('nav-left') || nav.classList.contains('player-side');
  const page = player ? null : visible('.page-inner');
  const rect = box(pill);
  let pillBox = rect;
  // the links in the player's bar have no pill: use the one they'd have
  if (pill.classList.contains('player-links')) pillBox = { left: rect.left - 16, top: rect.top + rect.height / 2 - 26, width: rect.width + 32, height: 52 };
  // the pill's outline is drawn beside it
  const lines = player ? [...nav.querySelectorAll('svg')].filter((x) => {
    const r = x.getBoundingClientRect();
    return !pill.contains(x) && side && Math.abs(r.top - rect.top) < 2 && Math.abs(r.height - rect.height) < 4;
  }) : [];
  const parts = { logo: logo.firstElementChild, pill, pfp, ctl };
  return {
    player, side, nav, logoBox: logo, pfpEl: pfp, ctlEl: ctl,
    center: player ? [pill, ...lines] : [nav.querySelector('.nav-center')],
    color: side ? getComputedStyle(pill).backgroundColor : null,
    glow: nav.classList.contains('glow'), look: nav.className,
    pill: pillBox, logo: box(logo.firstElementChild), pfp: box(pfp),
    page: [...(page?.children || [])].filter((el) => !el.classList.contains('hero')).map((el) => [el, box(el)]),
    ghost: (name) => {       // a copy of a piece, left where it was
      const el = parts[name];
      if (!el) return null;
      const r = box(el), c = el.cloneNode(true);
      Object.assign(c.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: 0, translate: 'none', zIndex: 31, pointerEvents: 'none' });
      c.setAttribute('aria-hidden', 'true'); c.inert = true;
      return c;
    },
    copies: null,
  };
}

export function switchNav(position) {
  if (position === getState().navPosition) return;
  stop?.();
  before = document.querySelector('.player-closing') ? null : look();
  if (before) before.copies = Object.fromEntries(['logo', 'pill', 'pfp', 'ctl'].map((k) => [k, before.ghost(k)]));
  actions.setNav(position);
}

// the trash can inside the logo: middle of it, and how tall
function can(r, side) {
  if (side) return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height };
  const s = r.height / 428;
  // (the Christmas logo's character is a little taller, with its hat)
  if (XMAS) return { x: r.left + 754 * s, y: r.top + 200 * s, h: 395 * s };
  return { x: r.left + 765 * s, y: r.top + 215 * s, h: 374 * s };
}

// called by the nav right after it has moved (before it's drawn)
// (`inPlayer`: by the bar over a game)
export function navMoved(inPlayer = false) {
  const a = before;
  if (!a || !!a.player !== inPlayer) return;
  before = null;
  const b = look();
  if (!b || a.side === b.side) return;
  const nav = b.nav;
  const anims = [], extra = [];
  const run = (el, frames, o) => { const x = el.animate(frames, { fill: 'both', easing: 'cubic-bezier(0.32, 0.72, 0, 1)', ...o }); anims.push(x); return x; };
  // over a game, copies go inside the player, in a stand-in for the bar they came
  // from, so they keep its look
  const holders = {};
  const add = (el, from = null) => {
    let into = document.body;
    if (b.player) {
      into = b.player;
      if (from) {
        into = holders[from.look];
        if (!into) {
          into = holders[from.look] = document.createElement('div');
          into.className = from.look;
          into.setAttribute('style', 'position:fixed;inset:0;width:auto;height:auto;background:none;z-index:5;pointer-events:none;opacity:1;transform:none');
          b.player.appendChild(into); extra.push(into);
        }
      }
    }
    into.appendChild(el); extra.push(el); return el;
  };
  const logo = b.logoBox, pfp = b.pfpEl;
  const calm = getState().calm || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0, timer = 0;
  stop = () => { cancelAnimationFrame(raf); clearTimeout(timer); anims.forEach((x) => x.cancel()); extra.forEach((x) => x.remove()); if (b.player) delete b.player.dataset.navMoving; stop = null; };
  // hides the pill's outline, which is drawn beside it a moment later
  if (b.player) b.player.dataset.navMoving = '';

  if (calm) {
    run(nav, [{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
    timer = setTimeout(() => stop?.(), 260);
    return;
  }

  // the page
  const was = new Map(a.page);
  for (const [el, r] of b.page) {
    const o = was.get(el);
    if (!o || r.top > window.innerHeight + 300 || r.top + r.height < -300) continue;
    run(el, [{ transform: `translate(${(o.left - r.left).toFixed(1)}px, ${(o.top - r.top).toFixed(1)}px)` }, { transform: 'none' }], { duration: MS - 120, fill: 'backwards' });
  }

  // your picture: out of one corner, into the other
  run(add(a.copies.pfp, a), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.6)' }], { duration: 200 });
  run(pfp, [{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: MS - 260 });

  // the game's controls do the same
  if (a.copies.ctl && b.ctlEl) {
    run(add(a.copies.ctl, a), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.85)' }], { duration: 180 });
    run(b.ctlEl, [{ opacity: 0, transform: 'scale(0.85)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: MS - 260 });
  }

  // the logo: the letters fade, the can glides
  const from = can(a.logo, a.side), to = can(b.logo, b.side);
  const mark = a.side ? add(a.copies.logo, a) : add(b.ghost('logo'), b);
  const at = a.side ? from : to;
  const put = (p) => `translate(${p.x - at.x}px, ${p.y - at.y}px) scale(${p.h / at.h})`;
  run(mark, [{ transform: put(from) }, { transform: put(to) }], { duration: 370 });
  if (!a.side) {
    run(add(a.copies.logo, a), [{ opacity: 1 }, { opacity: 0 }], { duration: 170 });
    run(logo, [{ opacity: 0 }, { opacity: 0 }], { duration: MS });
  } else {
    run(logo, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 260, easing: 'ease' });
    run(mark, [{ opacity: 1 }, { opacity: 0 }], { duration: 110, delay: 420 });
  }

  // the pill: one thick line drawn along a curved track from its place at the
  // top, round the corner and down the side
  const t = a.side ? b.pill : a.pill, s = a.side ? a.pill : b.pill;
  const R = 26, y = t.top + R, x0 = t.left + t.width - R, x1 = t.left + R;
  const X = s.left + R, y1 = s.top + R, y2 = s.top + s.height - R;
  const svg = add(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
  svg.setAttribute('style', `position:fixed;inset:0;width:100%;height:100%;z-index:${b.player ? 4 : 29};pointer-events:none`);
  const d = `M${x0} ${y} L${x1} ${y} C${X + (x1 - X) * 0.3} ${y} ${X} ${y} ${X} ${y1} L${X} ${y2}`;
  const lines = (b.player && (a.glow || b.glow) ? [[a.color || b.color, 2 * R]] : [['var(--edge)', 2 * R], ['var(--surface)', 2 * R - 2]]).map(([stroke, w]) => {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    p.setAttribute('style', `fill:none;stroke:${stroke};stroke-width:${w}px;stroke-linecap:round`);
    svg.appendChild(p);
    return p;
  });
  const L = lines[0].getTotalLength(), top = x0 - x1, side = y2 - y1;
  const draw = (p) => {
    // whichever end is in front leads, so the pill stretches round the bend
    const lead = ease(clamp(p / 0.9)), lag = ease(clamp((p - 0.1) / 0.9));
    const [tail, head] = a.side ? [1 - lead, 1 - lag] : [lag, lead];
    const from0 = (L - side) * tail, to0 = top + (L - top) * head;
    lines.forEach((l) => { l.style.strokeDasharray = `${Math.max(to0 - from0, 0.01)} ${L * 2}`; l.style.strokeDashoffset = -from0; });
  };
  a.copies.pill.style.background = 'none';
  run(add(a.copies.pill, a), [{ opacity: 1 }, { opacity: 0 }], { duration: 140 });
  b.center.forEach((el) => run(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 170, delay: MS - 120, easing: 'ease' }));
  // the links over a game have no pill of their own, so it grows in on the way to the side
  if (b.player) run(svg, a.side ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: MS * 0.45, delay: a.side ? MS * 0.55 : 0, easing: 'ease' });
  const t0 = performance.now();
  const step = (now) => { const p = clamp((now - t0) / MS); draw(p); if (p < 1) raf = requestAnimationFrame(step); };
  draw(0);
  raf = requestAnimationFrame(step);
  timer = setTimeout(() => stop?.(), MS + 80);
}
