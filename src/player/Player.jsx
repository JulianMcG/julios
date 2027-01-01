import { IconImg } from '../components/GameCard.jsx';
import Ambient from './Ambient.jsx';
import { focusFrame, typing } from './focus.js';
import { watchActivity } from './idle.js';
import { useLight } from '../theme.js';
import { MS as NAV_MS, navMoved } from '../navMove.js';
import CONTROLS from '../controls.js';
import Controls from './Controls.jsx';
import MoreMenu from './MoreMenu.jsx';
import ReportDialog from './ReportDialog.jsx';
import { DesignBar, useMenuDesign } from './MenuDesigns.jsx';
import { ControlsMenu, EmuTour, SavesMenu, capturing } from './EmuMenus.jsx';
import Spotlight from './Spotlight.jsx';
import LoadingBar from './LoadingBar.jsx';
import CoverBlur from './CoverBlur.jsx';
import { EMULATOR, markPlayed } from '../emulations.js';
import { reportGame } from '../inbox.js';
// Game player: opens with an iOS-style expand from the thumbnail, loads the game
// while animating, and reverses back into the thumbnail when closed.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  PauseIcon, FullScreenIcon, MinimizeScreenIcon,
  MoreHorizontalIcon, MoreVerticalIcon,
  FloppyDiskIcon, GameController01Icon, GamepadDirectionalIcon, InformationCircleIcon, Flag02Icon,
} from '@hugeicons/core-free-icons';
import { toast } from '../components/Toast.jsx';
import { Icon, Logo, LogoMark, Squircle } from '../components/ui.jsx';
import { MuteIcon, PlayPauseIcon } from './BarIcons.jsx';
import { visible } from '../visible.js';
import { ProfileButton, SEARCH_STROKE, SearchIcon, SideTabs, navItems } from '../components/Nav.jsx';
import { Bell, Together } from '../components/Friends.jsx';
import { SANDBOX, keepSandboxed, enterFullscreen } from '../guard.js';
import { actions, useStore, getState } from '../store.js';
import { reducedNow } from '../motion.js';

const BAR = 66;      // height of the player bar
const SIDE = 84;     // width of the sidebar (sidebar nav mode), same as the page's
const BEZEL = 10;    // gap around the game
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';   // iOS app-open curve
const OPEN_MS = 540;
const EASE_SOFT = 'cubic-bezier(0.45, 0, 0.2, 1)';   // gentle in-out for the bar pieces (short moves)
const CLOSE_MS = 440;
const PANELS = '.profile-menu, .fav-pop';   // panels that open from the bar
const THUMB_RADIUS = 12;
// Icons sized by eye, not by their boxes, so they read alike on the bar: the
// d-pad is all gaps and looks small at the same box, so it's drawn larger (its
// lines kept the same thickness on screen).
const DPAD = 22;
const FRAME_RADIUS = 14;

function targetRect(immersive, side) {
  const w = window.innerWidth, h = window.innerHeight;
  if (immersive) return { top: 0, left: 0, width: w, height: h };
  if (side) return { top: BEZEL, left: SIDE, width: w - SIDE - BEZEL, height: h - BEZEL * 2 };
  return { top: BAR, left: BEZEL, width: w - BEZEL * 2, height: h - BAR - BEZEL };
}

function rectOf(r) {
  return r ? { top: r.top, left: r.left, width: r.width, height: r.height } : null;
}

// Clip the full-size frame down to a rectangle (used to grow out of / shrink into a card).
function insetFor(r, b, radius) {
  const t = r.top - b.top, l = r.left - b.left;
  const rt = b.left + b.width - (r.left + r.width), bt = b.top + b.height - (r.top + r.height);
  return `inset(${t}px ${rt}px ${bt}px ${l}px round ${radius}px)`;
}

// Size of the icon shown centred while the game loads.
const ICON = 150;   // the icon keeps its thumbnail size while the game opens
function iconSize() { return ICON; }

// Transform that puts the centred icon exactly over the card's thumbnail.
function iconFrom(r, b) {
  const S = iconSize(b);
  const tx = r.left - b.left - (b.width - S) / 2;
  const ty = r.top - b.top - (b.height - S) / 2;
  return `translate(${tx}px, ${ty}px) scale(${r.width / S})`;
}

// ---- bar hand-off: the page nav turns into the player bar ------------------
// Where the page nav's pieces sit right now (the nav stays laid out, just hidden).
function navRects() {
  const nav = document.querySelector('.nav');
  if (!nav) return null;
  const r = (sel) => nav.querySelector(sel)?.getBoundingClientRect() || null;
  const items = {};
  nav.querySelectorAll('[data-nav-id]').forEach((e) => { items[e.dataset.navId] = e.getBoundingClientRect(); });
  return { left: nav.classList.contains('nav-left'), logo: r('.nav-logo'), pfp: r('.profile-btn'), bell: r('.bell-btn'), pill: r('.nav-pill'), active: r('.nav-active'), items };
}

// Offset that puts `el` (in its bar position) centred over rect `r`.
function offsetTo(el, r) {
  const b = el.getBoundingClientRect();
  return `translate(${r.left + r.width / 2 - (b.left + b.width / 2)}px, ${r.top + r.height / 2 - (b.top + b.height / 2)}px)`;
}

// Transform that grows a picture laid over rect `r` until it covers the whole frame
// (as object-fit: cover would), kept centred.
function coverFrom(r, b) {
  const s = Math.max(b.width / r.width, b.height / r.height);
  const tx = (b.width - r.width * s) / 2 - (r.left - b.left);
  const ty = (b.height - r.height * s) / 2 - (r.top - b.top);
  return `translate(${tx}px, ${ty}px) scale(${s})`;
}

// Find where the card for this game is on screen now (for the closing animation).
function cardRect(slug) {
  const el = visible(`[data-card="${CSS.escape(slug)}"] [data-thumb]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.bottom < 0 || r.top > window.innerHeight || r.width === 0) return null;
  return rectOf(r);
}

// `from`, when it opened from a Featured card: { icon: the card's icon's rect, radius: the
// card's corners, art: { src, wide } the card's picture }
export default function Player({ game, fromRect, from, swap, direct, onClosed, onNavigate, onSwitch, closing }) {
  const [spot, setSpot] = useState(false);       // spotlight search over the game
  const user = useStore((s) => s.user);
  const side = useStore((s) => s.navPosition) === 'left';
  const favorites = useStore((s) => s.favorites);
  const ambientSaved = useStore((s) => s.ambient);
  // turned on or off from the ... menu: only for this game, this time
  const [ambientHere, setAmbientHere] = useState(null);
  useEffect(() => { setAmbientHere(null); }, [ambientSaved]);
  const ambient = ambientHere ?? ambientSaved;
  const light = useLight();       // the page's theme; the player itself is always dark
  // Reduce motion: the game fades in over the page and back out again, with nothing
  // growing, shrinking or gliding (read once, as it opens)
  const [calm] = useState(reducedNow);
  const rootRef = useRef(null);
  const frameRef = useRef(null);
  const iconRef = useRef(null);
  const artRef = useRef(null);
  const barRef = useRef(null);
  const bgRef = useRef(null);
  const [ghost, setGhost] = useState(null);       // the nav pill, travelling with the links as it fades
  // In the sidebar the bar's pill sits right where the page's was, so it starts out looking
  // like the page's (its stroke, and the highlight on the page's tab), and fades into the
  // player's own look as the game opens; on close it fades back, so the page's nav takes
  // over with nothing snapping. `asPage` is the page's tab while it looks like the page's.
  const pageTab = () => document.querySelector('.nav .side-tab.on')?.dataset.navId || null;
  const [asPage, setAsPage] = useState(() => (side && !swap && !direct && !calm ? pageTab() || 'none' : null));
  const ghostRef = useRef(null);

  // The pill travels with the links to their place in the bar, fading as it goes
  // (and comes back, fading in, on close).
  useLayoutEffect(() => {
    const el = ghostRef.current;
    if (!ghost?.pill || !el) return;
    const links = ghost.links || [];
    let moved = 'none';
    if (links.length && !ghost.side) {
      const pad = 5;
      const l = Math.min(...links.map((r) => r.left)) - pad - 16, t = Math.min(...links.map((r) => r.top)) - pad;
      const r = Math.max(...links.map((x) => x.right)) + pad + 16, btm = Math.max(...links.map((x) => x.bottom)) + pad;
      const p = ghost.pill;
      moved = `translate(${l - p.left}px, ${t - p.top}px) scale(${(r - l) / p.width}, ${(btm - t) / p.height})`;
    }
    const open = ghost.dir === 'open';
    el.getAnimations().forEach((x) => x.cancel());
    el.animate(
      // a white pill goes early, before the names on it have turned white too
      open ? [{ transform: 'none', opacity: 1 }, ...(light ? [{ opacity: 0, offset: 0.4 }] : []), { transform: moved, opacity: 0 }] : [{ transform: moved, opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: open ? OPEN_MS : CLOSE_MS, easing: open ? EASE_SOFT : EASE, fill: 'forwards' },
    );
  }, [ghost]);
  const iframe = useRef(null);
  const [box, setBox] = useState(() => targetRect(false, side));
  // (opened straight from an address, a link or a refresh, it's simply there: no opening motion at all)
  const [phase, setPhase] = useState(direct ? 'open' : 'opening');   // opening | open | closing
  const [loaded, setLoaded] = useState(false);
  // Start loading the game as the opening motion settles: loading it on the
  // first frame freezes the page briefly, which made the animation skip.
  const [src, setSrc] = useState(null);
  // A classic Mac needs a page the browser keeps to itself (cross-origin isolated) to take
  // the mouse and keys: its address ends in ?mac, which the site serves that way (vercel.json).
  // Opened from inside the app, the page is loaded again at that address; router.js leaves
  // it the same way.
  const macPage = game.emulation && game.core === 'mac' && !window.crossOriginIsolated && !new URLSearchParams(window.location.search).has('mac');
  useEffect(() => { if (macPage) window.location.replace(`${window.location.pathname}?mac=1`); }, [macPage]);
  useEffect(() => {
    if (macPage) return undefined;
    const t = setTimeout(() => setSrc(game.src || `/games/${encodeURIComponent(game.slug)}/index.html`), fromRect ? OPEN_MS - 120 : 0);
    return () => clearTimeout(t);
  }, [game.slug]); // eslint-disable-line react-hooks/exhaustive-deps
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [immersive, setImmersive] = useState(false);
  const [barPeek, setBarPeek] = useState(false);
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState(false);   // the Report a problem popup
  const [reported, setReported] = useState(false);     // (once per game)
  const design = useMenuDesign();
  const [glow, setGlow] = useState(false);       // is the ambient light on? the bar matches it
  const moreRef = useRef(null);
  const [card, setCard] = useState(false);       // the controls, shown as a game opens
  const [cardRun, setCardRun] = useState(0);     // (each showing again starts its own few seconds)
  const told = useRef(false);
  const canControl = !game.external;
  // what plays, time and favourites count toward (one of your own games in Julio's Emulator counts as the emulator)
  const counts = game.counts || game.slug;
  const boxRef = useRef(box);
  boxRef.current = box;

  // ---- open ---------------------------------------------------------------
  // The game sits at its final size from the first frame (so it never re-lays
  // out mid-animation); a GPU clip reveals it from the thumbnail's shape while
  // the icon glides to the centre.
  useLayoutEffect(() => {
    const frame = frameRef.current, icon = iconRef.current;
    const b = targetRect(false, side);
    const start = rectOf(fromRect);
    let anim;
    if (direct) {
      // opened from a link or a refresh: nothing to grow out of, so nothing moves
      actions.played(counts);
      if (game.emulation && getState().remember !== false) markPlayed(game.slug);
      return;
    }
    if (swap) {
      // switched from another game: the bar is already in place, only the game changes
      anim = frame.animate(calm ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'scale(0.985)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE });
    } else if (calm) {
      // reduce motion: the whole player, bar and all, fades in over the page (the page's own
      // nav stays under it till then, so it's a crossfade, never a blank moment)
      anim = rootRef.current.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease' });
      anim.finished.then(() => document.documentElement.classList.add('player-open')).catch(() => {});
      anim.finished.then(() => setPhase((p) => (p === 'opening' ? 'open' : p))).catch(() => {});
      setAsPage(null);
      actions.played(counts);
      if (game.emulation && getState().remember !== false) markPlayed(game.slug);
      return;
    } else if (start) {
      const opts = { duration: OPEN_MS, easing: EASE };
      anim = frame.animate([{ clipPath: insetFor(start, b, from?.radius ?? THUMB_RADIUS) }, { clipPath: `inset(0px 0px 0px 0px round ${FRAME_RADIUS}px)` }], opts);
      // from a Featured card the icon comes from the card's own small icon (not the whole
      // card blown up), and the card's picture grows with the frame, melting into the glow
      icon?.animate([{ transform: iconFrom(from?.icon || start, b) }, { transform: 'none' }], opts);
      const art = artRef.current;
      if (art) {
        art.animate([{ transform: 'none' }, { transform: coverFrom(start, b) }], { ...opts, fill: 'forwards' });
        art.animate([{ opacity: 1 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }], { duration: OPEN_MS * 0.8, easing: 'ease-out', fill: 'forwards' });
      }
    } else {
      anim = frame.animate([{ opacity: 0, transform: 'scale(0.97)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EASE });
    }
    anim.finished.then(() => setPhase((p) => (p === 'opening' ? 'open' : p))).catch(() => {});
    if (!swap) handOff('open');
    // (now, in the same frame as the colours handOff fades, so they all start together)
    setAsPage(null);
    actions.played(counts);
    if (game.emulation && getState().remember !== false) markPlayed(game.slug);   // (not when they've turned history off)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the controls, for a few seconds once the game has loaded
  const keys = CONTROLS[game.slug];
  useEffect(() => {
    if (!keys || !loaded || phase !== 'open' || told.current) return undefined;
    told.current = true;
    setCard(true);
    return undefined;
  }, [loaded, phase, keys]);
  useEffect(() => {
    if (!card) return undefined;
    const t = setTimeout(() => setCard(false), 6000);
    return () => clearTimeout(t);
  }, [card, cardRun]);

  // Glide the logo, links and avatar between the page nav and the bar, fade the
  // nav pill out (or back in) where it was, and fade the controls.
  function handOff(dir) {
    const opening = dir === 'open';
    const opts = { duration: opening ? OPEN_MS : CLOSE_MS, easing: opening ? EASE_SOFT : EASE, fill: opening ? 'none' : 'forwards' };
    const bar = barRef.current;
    const n = navRects();
    // the page fades away behind the game instead of vanishing at once
    bgRef.current?.animate(opening ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }],
      { duration: opening ? OPEN_MS : CLOSE_MS, easing: 'ease', fill: opening ? 'none' : 'forwards' });
    // (the whole wrap, not just the pill: the pill's outline is drawn beside it)
    const ctl = moreRef.current;
    if (ctl) {
      const shown = { opacity: 1, transform: 'none' }, hidden = { opacity: 0, transform: 'scale(0.9)' };
      ctl.animate(opening ? [hidden, shown] : [shown, hidden], { ...opts, duration: opening ? OPEN_MS : CLOSE_MS * 0.7 });
    }
    if (!bar || !n) {
      if (bar) bar.animate(opening ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], opts);
      return;
    }
    // measure from a clean state (a previous run may still be moving these)
    bar.querySelectorAll('.nav-logo, .profile-btn, .bell-btn, [data-nav-id]').forEach((el) => el.getAnimations().forEach((x) => x.cancel()));
    // where the links end up in the bar (measured before anything moves them)
    const linkRects = [...bar.querySelectorAll('[data-nav-id]')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
    const pairs = [[bar.querySelector('.nav-logo'), n.logo], [bar.querySelector('.profile-btn'), n.pfp], [bar.querySelector('.bell-btn'), n.bell]];
    bar.querySelectorAll('[data-nav-id]').forEach((el) => {
      const r = n.items[el.dataset.navId];
      if (!r) el.animate(opening ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], opts);
      else pairs.push([el, r]);
    });
    pairs.forEach(([el, r]) => {
      if (!el || !r) return;
      const from = offsetTo(el, r);
      el.animate(opening ? [{ transform: from }, { transform: 'none' }] : [{ transform: 'none' }, { transform: from }], opts);
    });
    // the bar's colours melt from the page's into the player's (and back), in
    // step with the page behind: it only shows when the page is light
    const melt = (el, prop, page, own) => {
      if (!el || page === own) return;
      el.animate(opening ? [{ [prop]: page }, { [prop]: own }] : [{ [prop]: own }, { [prop]: page }], { ...opts, easing: 'ease' });
    };
    const paint = (el, prop) => getComputedStyle(el)[prop];
    const pageNav = document.querySelector('.nav');
    bar.querySelectorAll('[data-nav-id]').forEach((el) => {
      const there = pageNav.querySelector(`[data-nav-id="${el.dataset.navId}"] .nav-label`);
      const here = el.querySelector('.nav-label') || el;
      if (there) melt(here, 'color', paint(there, 'color'), paint(here, 'color'));
    });
    melt(bar.querySelector('.logo-page'), 'opacity', 1, 0);
    const sidePill = bar.querySelector('.side-tabs'), pagePill = pageNav.querySelector('.side-tabs');
    if (light && sidePill && pagePill) {
      melt(sidePill, 'backgroundColor', paint(pagePill, 'backgroundColor'), paint(sidePill, 'backgroundColor'));
      // the highlight's grey, on the same clock (its outline, the highlight's opacity and
      // the filled icon fade themselves: see `asPage`)
      melt(sidePill.querySelector('.nav-active-fill'), 'backgroundColor', '#e6e6eb', getComputedStyle(bar).getPropertyValue('--surface-2').trim());
    }
    // in the sidebar the bar's pill sits exactly where the page's does, so it
    // simply stays (and turns back to the page colours); no stand-in needed
    if (!n.left) setGhost({ pill: n.pill, active: n.active, links: linkRects, dir, side: n.left });
  }

  // the nav moved between the top and the side: the bar swings round, and the game
  // eases into its new place (it takes its new size at once and is only drawn
  // scaled on the way, so the game isn't resized on every frame)
  const wasSide = useRef(side);
  useLayoutEffect(() => {
    if (wasSide.current === side) return;
    wasSide.current = side;
    navMoved(true);
    if (immersive) return;
    const o = boxRef.current, n = targetRect(false, side);
    setBox(n);
    if (getState().calm || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    frameRef.current?.animate([
      { transformOrigin: '0 0', transform: `translate(${o.left - n.left}px, ${o.top - n.top}px) scale(${o.width / n.width}, ${o.height / n.height})` },
      { transformOrigin: '0 0', transform: 'none' },
    ], { duration: NAV_MS, easing: EASE });
  }, [side]); // eslint-disable-line react-hooks/exhaustive-deps

  // keep the frame sized to the window
  useEffect(() => {
    const fit = () => setBox(targetRect(immersive, side));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [immersive, side]);

  // the ... menu closes on a click anywhere else, a click into the game (the page
  // loses focus to it), or Escape (which then doesn't also close the game)
  useEffect(() => {
    if (!menu) return undefined;
    const away = (e) => { if (!moreRef.current?.contains(e.target) && !e.target.closest?.('.md-bar')) setMenu(false); };   // (the preview's design switcher keeps it open)
    const blur = () => setMenu(false);
    const esc = (e) => { if (e.key === 'Escape' && !capturing.on) { e.stopPropagation(); e.preventDefault(); setMenu(false); } };
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('blur', blur);
    window.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      window.removeEventListener('blur', blur);
      window.removeEventListener('keydown', esc, true);
    };
  }, [menu]);

  // ---- keyboard focus -------------------------------------------------------
  // The game gets the keyboard back once nothing of ours needs it: after any of
  // the bar's buttons, when a menu or the search closes, when the game has
  // loaded, when the window comes back, and whenever the pointer moves onto it.
  const [panel, setPanel] = useState(false);     // the account panel is open in the bar
  useEffect(() => {
    const bar = barRef.current;
    const look = () => setPanel(!!bar.querySelector(PANELS));
    const mo = new MutationObserver(look);
    mo.observe(bar, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  const canFocus = phase === 'open' && loaded && !paused && !spot && !menu && !panel;
  const canFocusRef = useRef(canFocus);
  canFocusRef.current = canFocus;
  const focusGame = useCallback(() => {
    // (the panel may have only just opened, so look for it here too)
    if (!canFocusRef.current || typing() || barRef.current?.querySelector(PANELS)) return;
    focusFrame(iframe.current);
  }, []);
  // a click in the bar: act first, then hand the keyboard back
  const barClicked = () => setTimeout(focusGame, 0);
  useEffect(() => {
    if (!canFocus) return undefined;
    const t = setTimeout(focusGame, 0);
    window.addEventListener('focus', focusGame);
    return () => { clearTimeout(t); window.removeEventListener('focus', focusGame); };
  }, [canFocus, immersive, focusGame]);

  // ---- close (runs when the parent sets `closing`) --------------------------
  useEffect(() => {
    if (!closing) return;
    // your own game's in-game saves go into storage before the page closes
    try { iframe.current?.contentWindow?.__juliosEmu?.flush?.(); } catch { /* not ours */ }
    setPhase('closing');
    setMenu(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    const frame = frameRef.current, icon = iconRef.current;
    const b = boxRef.current;
    const to = calm ? null : cardRect(game.slug);
    let anim;
    if (calm) {
      // reduce motion: the page's nav comes back under the player, and the player fades away
      document.documentElement.classList.remove('player-open');
      rootRef.current.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease', fill: 'forwards' }).finished.then(onClosed).catch(onClosed);
      return;
    }
    if (to) {
      const opts = { duration: CLOSE_MS, easing: EASE, fill: 'forwards' };
      anim = frame.animate([{ clipPath: `inset(0px 0px 0px 0px round ${immersive ? 0 : FRAME_RADIUS}px)` }, { clipPath: insetFor(to, b, THUMB_RADIUS) }], opts);
      icon?.animate([{ transform: 'none' }, { transform: iconFrom(to, b) }], opts);
    } else {
      anim = frame.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.96)' }], { duration: 220, easing: 'ease-in', fill: 'forwards' });
    }
    handOff('close');
    if (side) setAsPage(pageTab() || 'none');
    anim.finished.then(onClosed).catch(onClosed);
  }, [closing]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    // (with reduce motion it waits for the fade in: the page's nav stays under the player till then)
    if (!calm || direct || swap) document.documentElement.classList.add('player-open');
    return () => document.documentElement.classList.remove('player-open');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Once the game covers the page, stop the browser painting what's behind it
  // (several live blurs nobody can see). It's back before the closing motion.
  useLayoutEffect(() => {
    if (phase !== 'open') return undefined;
    const c = document.documentElement.classList;
    c.add('player-settled');
    return () => c.remove('player-settled');
  }, [phase]);

  // Lock page scrolling only once the opening motion is done: locking it on the
  // first frame makes the browser re-lay out the whole (scrolled) page, which
  // stalls the animation.
  useEffect(() => {
    if (phase !== 'open') return;
    document.documentElement.style.overflow = 'hidden';
  }, [phase]);
  useEffect(() => () => { document.documentElement.style.overflow = ''; }, []);

  // ---- play time ------------------------------------------------------------
  // Counts only while the tab shows and the player is doing something: a minute
  // with no sign of them and it stops, until they move again (see idle.js).
  const activity = useRef(null);
  useEffect(() => {
    const a = watchActivity(() => iframe.current);
    activity.current = a;
    return a.stop;
  }, []);
  useEffect(() => {
    if (paused) return undefined;
    let secs = 0, last = Date.now();
    const save = () => { const n = Math.floor(secs); if (n > 0) { actions.addTime(counts, n); secs -= n; } };
    const t = setInterval(() => {
      const now = Date.now(), gap = Math.min(now - last, 10000) / 1000;
      last = now;
      if (!document.hidden && activity.current?.active()) secs += gap;
      if (secs >= 15) save();
    }, 5000);
    return () => { clearInterval(t); save(); };
  }, [paused, game.slug, counts]);

  // ---- controls ---------------------------------------------------------------
  const bridge = () => { try { return iframe.current?.contentWindow?.__julios; } catch { return null; } };
  const togglePause = () => {
    const b = bridge();
    if (paused) { b?.resume(); setPaused(false); } else { b?.pause(); setPaused(true); }
  };
  const toggleMute = () => { bridge()?.setMuted(!muted); setMuted(!muted); };
  // pressed before the game finished loading? apply it once it has
  useEffect(() => {
    if (!loaded) return;
    const b = bridge(); if (!b) return;
    b.setMuted(muted);
    if (paused) b.pause();
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  const again = useRef(null);
  useEffect(() => keepSandboxed(iframe.current, () => again.current()), []);
  const restart = () => {
    setMenu(false);
    setPaused(false);
    if (!src) return;
    setLoaded(false);
    // (replace: so the back button doesn't have to go through it)
    try { iframe.current.contentWindow.location.replace(src); } catch { iframe.current.src = src; }
  };
  again.current = restart;
  const toggleFullscreen = useCallback(() => {
    if (!immersive) {
      enterFullscreen().catch(() => {});
      setImmersive(true);
    } else {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      setImmersive(false);
    }
  }, [immersive]);

  useEffect(() => {
    const onFs = () => { if (!document.fullscreenElement) setImmersive(false); };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // In fullscreen the bar only appears when the pointer is near the top.
  useEffect(() => {
    if (!immersive) { setBarPeek(false); return; }
    const move = (e) => setBarPeek(side ? e.clientX < 64 : e.clientY < 64);
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, [immersive, side]);

  // ---- a crowded sidebar ---------------------------------------------------
  // In the sidebar, on a short window, pause and mute could push the bottom of the
  // bar off the screen. Then they move into the ... menu instead.
  const [crowded, setCrowded] = useState(false);     // the sidebar is taller than the window
  const compact = side && crowded;
  const compactRef = useRef(compact);
  compactRef.current = compact;
  // (Julio's Emulator's own library has nothing playing to pause)
  const pausable = canControl && game.slug !== EMULATOR;
  const onBar = pausable && !compact;
  useLayoutEffect(() => {
    if (!side) { setCrowded(false); return undefined; }
    const bar = barRef.current;
    const measure = () => {
      // (the tabs only open up for a moment on hover: wait for them to close)
      if (bar.querySelector('.side-tabs.wide')) return;
      const css = getComputedStyle(bar);
      const kids = [...bar.children].filter((el) => !/absolute|fixed/.test(getComputedStyle(el).position) && el.offsetHeight > 0);
      let need = parseFloat(css.paddingTop) + parseFloat(css.paddingBottom) + (parseFloat(css.rowGap) || 0) * (kids.length - 1)
        + kids.reduce((sum, el) => sum + el.offsetHeight, 0);
      // count the two buttons the menu took, or they'd come straight back
      if (compactRef.current && pausable) need += 2 * (bar.querySelector('.ctl-pill button')?.offsetHeight || 0);
      setCrowded(need > bar.clientHeight + 0.5);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(bar);
    [...bar.children].forEach((el) => ro.observe(el));
    return () => ro.disconnect();
  }, [side, pausable]);

  // ---- Julio's Emulator: its buttons live in the bar, not over the game ------------
  // (the emulator page offers window.__juliosEmu once a game of yours is playing)
  const emu = () => { try { return iframe.current?.contentWindow?.__juliosEmu || null; } catch { return null; } };
  // a console game (EmulatorJS) has saves, controls and a screen filter of its own; a classic Mac
  // or a DOS game is a whole computer, with your keyboard and mouse and its own disk
  const consoleGame = game.emulation && game.core !== 'mac' && game.core !== 'dos';
  // (a classic Mac plays its sound inside Infinite Mac's own frame, which nothing here can turn down)
  const canMute = game.core !== 'mac';
  // and a classic Mac game gets the classic Mac logo
  const isMac = game.emulation && game.core === 'mac';
  const [emuReady, setEmuReady] = useState(false);
  const [emuStuck, setEmuStuck] = useState(false);   // it showed an error, or is taking far too long: show the page
  useEffect(() => {
    setEmuReady(false); setEmuStuck(false);
    if (!game.emulation || !loaded) return undefined;
    const since = Date.now();
    const t = setInterval(() => {
      const e = emu();
      if (e && e.ready()) { clearInterval(t); setEmuReady(true); return; }
      let doc = null;
      try { doc = iframe.current?.contentDocument; } catch { /* (it's ours, but just in case) */ }
      const oops = doc && (doc.body?.classList.contains('missing') || doc.querySelector('.ejs_error_text')?.textContent.trim());
      if (oops || Date.now() - since > 45000) { clearInterval(t); setEmuStuck(true); }
    }, 250);
    return () => clearInterval(t);
  }, [game.emulation, loaded, src]); // eslint-disable-line react-hooks/exhaustive-deps
  // the screen filter for your own games, made for the game's console (CRT, Game Boy screen, LCD):
  // on unless you turn it off, and each game remembers your choice
  const [crt, setCrt] = useState(false);
  const [filterName, setFilterName] = useState('Screen filter');
  useEffect(() => {
    if (!emuReady) { setCrt(false); return; }
    try { setCrt(!!emu().crt()); setFilterName(emu().filterName?.() || 'CRT'); } catch { setCrt(false); }
  }, [emuReady]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleCrt = () => { try { setCrt(emu().setCrt(!crt)); } catch { /* not started yet */ } };
  // the first time one of your games starts: a quick walk through the buttons along the top
  const TOUR_SEEN = 'julios:emulator-tour-seen-3';   // (bumped: the new walkthrough plays once more for anyone who saw the first one)
  const [tour, setTour] = useState(false);
  useEffect(() => {
    // (preview copies: ?emutour shows it without waiting for the game, to look at)
    const peek = /[?&]emutour\b/.test(window.location.search) && !/(^|\.)julios\.games$/.test(window.location.hostname);
    if (peek && game.emulation) { setTour(true); return; }
    if (!game.emulation || !emuReady || immersive) return;
    try { if (!localStorage.getItem(TOUR_SEEN)) setTour(true); } catch { /* private mode: skip it */ }
  }, [game.emulation, emuReady]); // eslint-disable-line react-hooks/exhaustive-deps
  const endTour = useCallback(() => { setTour(false); try { localStorage.setItem(TOUR_SEEN, '1'); } catch { /* private mode */ } setTimeout(focusGame, 0); }, [focusGame]);
  const tourIntro = { title: `${game.name} is ready`, text: side ? 'Everything for your game lives in the bar on the left. Here’s a quick look before you play.' : 'Everything for your game lives in the bar up top. Here’s a quick look before you play.' };
  const tourSteps = [
    ...(consoleGame ? [
      { id: 'saves', icon: FloppyDiskIcon, title: 'Save anywhere', text: 'Keep the exact moment you’re at and jump back to it later. Saves made inside the game stay too.' },
      { id: 'controls', icon: GamepadDirectionalIcon, title: 'Your controls', text: 'See which key does what, and change any of them.' },
    ] : []),
    ...(onBar ? [canMute
      ? { id: 'play', icon: PauseIcon, title: 'Pause and mute', text: 'Stop the game for a moment, or turn its sound off. Your game waits right where you left it.' }
      : { id: 'play', icon: PauseIcon, title: 'Pause', text: 'Stop the Mac for a moment. It waits right where you left it.' }] : []),
    { id: 'fullscreen', icon: FullScreenIcon, title: 'Full screen', text: side ? 'Play bigger. Move to the left edge to bring this bar back.' : 'Play bigger. Move to the top of the screen to bring this bar back.' },
    { id: 'more', icon: MoreHorizontalIcon, title: 'Everything else', text: !consoleGame ? (compact ? 'Pause, restart, info and more are in here.' : 'Restart, info and more are in here.') : compact ? 'Pause, mute, the screen filter, restart and more are in here.' : 'The screen filter, restart and more are in here.' },
  ];
  // your own games keep Julio's loading screen, bar and all, until the game itself is running
  const playing = game.emulation ? loaded && (emuReady || emuStuck) : loaded;
  // the bar's menus: 'more', or for your own games 'saves' and 'controls'
  const pop = (name) => setMenu((v) => (v === name ? false : name));

  const favorite = favorites.includes(counts);
  const showBar = !immersive || barPeek || menu;

  return (
    <div ref={rootRef} className={`player${phase === 'closing' ? ' player-closing' : ''}${spot ? ' spot-open' : ''}`}>
      {/* hide the card this game opened from (it reappears as the game shrinks back into it;
          with reduce motion nothing shrinks into it, so it stays) */}
      {!calm && <style>{`[data-card="${CSS.escape(game.slug)}"]{visibility:hidden}`}</style>}
      {/* ambient light: a soft, live glow of the game picture */}
      <Ambient bgRef={bgRef} iframe={iframe} box={box} radius={FRAME_RADIUS} ready={playing && phase === 'open'} wanted={ambient} on={ambient && phase !== 'closing' && !immersive} onGlow={setGlow} />

      {/* bar */}
      {/* the nav pill, fading out where it was (and back in on close) */}
      {ghost?.pill && (
        <Squircle
          radius={26}
          ref={ghostRef}
          // (no Higher contrast outline: it's drawn beside the pill, so it wouldn't fade away
          // with it, and stayed on screen over the game)
          stroke={false}
          className={`ghost-pill${light ? ' light' : ''}`}
          style={{ top: ghost.pill.top, left: ghost.pill.left, width: ghost.pill.width, height: ghost.pill.height, opacity: ghost.dir === 'open' ? 1 : 0 }}
        >
          {ghost.active && (
            <Squircle radius={21} stroke={false} className="ghost-active" style={{ top: ghost.active.top - ghost.pill.top, left: ghost.active.left - ghost.pill.left, width: ghost.active.width, height: ghost.active.height }} />
          )}
        </Squircle>
      )}

      <motion.header
        ref={barRef}
        onClick={barClicked}
        className={`player-bar${side ? ' player-side' : ''}${immersive ? ' floating' : ''}${glow ? ' glow' : ''}${asPage && light ? ' as-page' : ''}`}
        initial={false}
        animate={side ? { opacity: showBar ? 1 : 0, x: showBar ? 0 : -SIDE, y: 0 } : { opacity: showBar ? 1 : 0, y: showBar ? 0 : -BAR, x: 0 }}
        transition={{ duration: 0.25 }}
      >
        <button type="button" className="nav-logo" onClick={() => onNavigate('/')} aria-label="Julio's home">{side ? <LogoMark mac={isMac} /> : <><Logo mac={isMac} />{light && <Logo light mac={isMac} className="logo-page" aria-hidden="true" />}</>}</button>
        {side ? (
          <SideTabs
            items={navItems(user)}
            active={asPage && asPage !== 'none' ? asPage : null}
            highlightId="player-active"
            collapse={!!closing}
            fade={closing ? CLOSE_MS : OPEN_MS}
            // the page's stroke while it stands in for the page's nav; with the game's
            // ambient light on, the controls' glass look
            // (going back to the page, it takes the page nav's own edge: in dark mode that's
            // the dark one, never the ambient white at full strength)
            border={asPage ? (light ? '#e3e3e8' : '#202228') : glow ? '#ffffff' : '#202228'}
            borderOpacity={asPage ? 1 : glow ? 0.05 : 1}
            onSelect={(it) => (it.id === 'search' ? setSpot(true) : onNavigate(it.path))} />
        ) : (
        <nav className="player-links">
          {navItems(user).map((it) => (
            <button key={it.id} type="button" data-nav-id={it.id} onClick={() => (it.id === 'search' ? setSpot(true) : onNavigate(it.path))} aria-label={it.label}>
              {it.icon ? <Icon icon={SearchIcon} size={21} stroke={SEARCH_STROKE} /> : <span className="lbl">{it.label}</span>}
            </button>
          ))}
        </nav>
        )}
        <div className="player-right">
          <div className="ctl-wrap" ref={moreRef}>
            <Squircle radius={22} className="ctl-pill" border={glow ? '#ffffff' : '#202228'} borderOpacity={glow ? 0.05 : 1}>
              {game.slug === EMULATOR && (
                <Squircle as="button" radius={17} type="button" onClick={() => pop('info')} title="Info" aria-label="Info about Julio’s Emulator" aria-expanded={menu === 'info'} className={menu === 'info' ? 'on' : ''}>
                  <Icon icon={InformationCircleIcon} size={20} />
                </Squircle>
              )}
              {consoleGame && <>
                <Squircle as="button" radius={17} type="button" data-tour="saves" onClick={() => pop('saves')} title="Saves" aria-label="Saves" aria-expanded={menu === 'saves'} className={menu === 'saves' ? 'on' : ''}>
                  <Icon icon={FloppyDiskIcon} size={20} />
                </Squircle>
                <Squircle as="button" radius={17} type="button" data-tour="controls" onClick={() => pop('controls')} title="Controls" aria-label="Controls" aria-expanded={menu === 'controls'} className={menu === 'controls' ? 'on' : ''}>
                  <Icon icon={GamepadDirectionalIcon} size={DPAD} stroke={1.8 * 20 / DPAD} />
                </Squircle>
              </>}
              {/* pause and mute: on the bar for games that can be paused and muted from here
                  (not games from other websites). Play and pause are always solid, like any
                  player's; the speaker fills only while it's muted */}
              {onBar && (
                <span className="ctl-pair" data-tour="play">
                  <Squircle as="button" radius={17} type="button" onClick={togglePause} title={paused ? 'Resume' : 'Pause'} aria-label={paused ? `Resume ${game.name}` : `Pause ${game.name}`}>
                    <PlayPauseIcon paused={paused} />
                  </Squircle>
                  {canMute && (
                    <Squircle as="button" radius={17} type="button" onClick={toggleMute} title={muted ? 'Unmute' : 'Mute'} aria-label={muted ? 'Unmute' : 'Mute'} aria-pressed={muted}>
                      <MuteIcon muted={muted} />
                    </Squircle>
                  )}
                </span>
              )}
              <Squircle as="button" radius={17} type="button" data-tour="fullscreen" onClick={toggleFullscreen} title={immersive ? 'Exit full screen' : 'Full screen'} aria-label="Full screen">
                <Icon icon={immersive ? MinimizeScreenIcon : FullScreenIcon} size={20} />
              </Squircle>
              <Squircle as="button" radius={17} type="button" data-tour="more" onClick={() => pop('more')} title="More" aria-label="More options" className={menu === 'more' ? 'on' : ''}>
                <Icon icon={side ? MoreVerticalIcon : MoreHorizontalIcon} size={20} />
              </Squircle>
            </Squircle>
            <AnimatePresence>
              {tour && !menu && !immersive && phase === 'open' && <EmuTour key="tour" steps={tourSteps} intro={tourIntro} emu={emu} onDone={endTour} />}
              {menu === 'saves' && <SavesMenu key="saves" emu={emu} game={game} side={side} ready={emuReady} onDone={() => setMenu(false)} />}
              {menu === 'controls' && <ControlsMenu key="controls" emu={emu} game={game} side={side} ready={emuReady} />}
              {(menu === 'more' || menu === 'info') && (
                <MoreMenu
                  key={menu}
                  design={design}
                  startPage={menu === 'info' ? 'info' : null}
                  game={game}
                  signedIn={!!user}
                  onClose={() => setMenu(false)}
                  favorite={favorite}
                  onFavorite={() => actions.toggleFavorite(counts)}
                  // your own games: the screen filter is a switch in here
                  filter={consoleGame ? { name: filterName, on: crt, ready: emuReady, onToggle: toggleCrt } : null}
                  onRestart={restart}
                  // a popup for saying what went wrong (optional), then it's sent
                  reported={reported}
                  onReport={() => { setMenu(false); setReporting(true); }}
                  // your own emulated games have a controls menu of their own
                  onControls={consoleGame ? () => setMenu('controls') : undefined}
                  // the controls along the bottom again, as when the game opened
                  onShowControls={!consoleGame && keys ? () => { setMenu(false); setCardRun((n) => n + 1); setCard(true); } : undefined}
                  // and a way to see the walkthrough again
                  onTour={game.emulation ? () => { setMenu(false); setTour(true); } : undefined}
                  // pause and mute move into this menu only when the sidebar has no room for them
                  controls={canControl && !onBar ? { paused, muted, onPause: () => { setMenu(false); togglePause(); }, onMute: canMute ? toggleMute : null } : null}
                />
              )}
            </AnimatePresence>
          </div>
          <span className="bar-me"><Together game={game} /><Bell /><ProfileButton size={44} /></span>
        </div>
      </motion.header>

      <ReportDialog
        game={game}
        open={reporting}
        onClose={() => setReporting(false)}
        onSend={(note) => {
          setReporting(false); setReported(true);
          actions.report(counts); reportGame(game, note);
          toast(Flag02Icon, 'Game reported, thanks', { game });
        }}
      />
      {/* preview builds only: flip between the ... menu's designs */}
      {phase === 'open' && <DesignBar onPick={() => setMenu('more')} />}

      <AnimatePresence>
        {spot && (
          <Spotlight
            current={game.slug}
            glow={glow}
            onClose={() => setSpot(false)}
            onPick={(slug) => { setSpot(false); onSwitch(slug); }}
            onSearchPage={(q) => { setSpot(false); onNavigate(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : '/search'); }}
          />
        )}
      </AnimatePresence>

      {/* the game */}
      <div ref={frameRef} className="frame" style={{ top: box.top, left: box.left, width: box.width, height: box.height }}>
        {/* plain round corners, not a Squircle: that cuts the game out with a shape
            and lays an outline over it, extra work on every frame the game draws,
            which makes clicks and drags feel late */}
        <div className="frame-inner" style={{ borderRadius: immersive ? 0 : FRAME_RADIUS }}>
          <iframe
            ref={iframe}
            src={src || 'about:blank'}
            title={game.name}
            allow="fullscreen 'none'; autoplay; gamepad; clipboard-write; cross-origin-isolated"
            sandbox={SANDBOX}
            onLoad={() => { if (src) setLoaded(true); }}
            onMouseEnter={focusGame}
            style={{ pointerEvents: phase === 'open' ? 'auto' : 'none' }}
          />
          {/* shown while the game loads, and again while shrinking back into the card */}
          <div className={`frame-cover${playing && phase === 'open' ? ' gone' : ''}${phase === 'closing' ? ' back' : ''}`}>
            {(game.banner || game.icon) && <CoverBlur game={game} />}
            {phase === 'opening' && from?.art && fromRect && !calm && !swap && (
              <img
                ref={artRef} src={from.art.src} alt="" aria-hidden="true" draggable={false}
                className={`cover-art${from.art.wide ? ' wide' : ''}`}
                style={{ left: fromRect.left - box.left, top: fromRect.top - box.top, width: fromRect.width, height: fromRect.height }}
              />
            )}
            {game.icon && (
              <div
                ref={iconRef}
                className="cover-icon"
                style={{ width: iconSize(box), height: iconSize(box), left: (box.width - iconSize(box)) / 2, top: (box.height - iconSize(box)) / 2 }}
              >
                <Squircle radius={THUMB_RADIUS} className="cover-icon-inner" border="#ffffff" borderOpacity={0.1}><IconImg game={game} /></Squircle>
              </div>
            )}
            {phase !== 'closing' && <LoadingBar src={src} loaded={playing} />}
          </div>
          {/* with a menu or panel open, a click on the game closes it (and gives the game the keyboard) */}
          {(menu || panel) && <div className="menu-catch" onPointerDown={() => setMenu(false)} />}
          <AnimatePresence>
            {paused && (
              <motion.button
                type="button" className="paused" onClick={togglePause} aria-label={`Resume ${game.name}`}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.18 }}
              >
                {/* kept simple: the game stays in view under a light dim, with one button in the middle */}
                <motion.span className="paused-copy" initial={{ scale: 0.96 }} animate={{ scale: 1 }} transition={{ duration: 0.16, ease: 'easeOut' }}>
                  <Squircle as="span" radius={10} className="btn-play"><PlayPauseIcon paused size={16} /> <span className="lbl">Resume</span></Squircle>
                </motion.span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {card && !paused && phase === 'open' && (
            <motion.div
              key={cardRun}
              className="k-bar-wrap"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10, transition: { duration: 0.16 } }}
              transition={{ type: 'spring', stiffness: 480, damping: 34 }}
            >
              <Squircle as="button" type="button" radius={14} className="k-bar" border="#2a2b31" aria-label="Hide controls" title="Hide" onClick={() => { setCard(false); barClicked(); }}>
                <Controls list={keys} />
              </Squircle>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
