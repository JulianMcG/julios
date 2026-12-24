import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, frame, cancelFrame } from 'motion/react';
import { CompassIcon } from '@hugeicons/core-free-icons';
import GradualBlur from './GradualBlur.jsx';
// Favorites bubble (src/components/Favorites.jsx) is switched off for now.
import { Avatar, Icon, Logo, LogoMark, Squircle } from './ui.jsx';
import { useStore } from '../store.js';
import { navMoved } from '../navMove.js';
import Panel from './Panel.jsx';
import { Bell } from './Friends.jsx';
import { useAccount } from '../account.js';
import { useLight } from '../theme.js';
import { navigate } from '../router.js';
import { SIGN_UP } from './Welcome.jsx';
import { PillFill, usePillGlide } from './PillGlide.jsx';

// The selected tab's icon in the sidebar. Hugeicons' own solid set isn't in the
// free package, so these are drawn from the free outlines.
// Home07Icon as one outline: the door opens straight through the bottom edge (no
// line under it), so it matches the filled version below.
const Home07Line = [
  ['path', { stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', strokeWidth: '1.5', key: '0', d: 'M12.8924 2.80982L21.4876 9.59547C21.8112 9.85095 22 10.2405 22 10.6528C22 11.3969 21.3969 12 20.6528 12H20V15.5C20 18.3284 20 19.7426 19.1213 20.6213C18.2426 21.5 16.8284 21.5 14.5 21.5V17C14.5 16.0654 14.5 15.5981 14.299 15.25C14.1674 15.022 13.978 14.8326 13.75 14.701C13.4019 14.5 12.9346 14.5 12 14.5C11.0654 14.5 10.5981 14.5 10.25 14.701C10.022 14.8326 9.83261 15.022 9.70096 15.25C9.5 15.5981 9.5 16.0654 9.5 17V21.5C7.17157 21.5 5.75736 21.5 4.87868 20.6213C4 19.7426 4 18.3284 4 15.5V12H3.34716C2.60315 12 2 11.3969 2 10.6528C2 10.2405 2.1888 9.85095 2.5124 9.59547L11.1076 2.80982C11.3617 2.60915 11.6761 2.5 12 2.5C12.3239 2.5 12.6383 2.60915 12.8924 2.80982Z' }],
];
// Home: the house filled, with its door cut out.
const FILL = { fill: 'currentColor', fillRule: 'evenodd', clipRule: 'evenodd', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', strokeWidth: '1.5' };
const Home07Filled = [
  ['path', { ...FILL, key: '0', d: 'M12.8924 2.80982L21.4876 9.59547C21.8112 9.85095 22 10.2405 22 10.6528C22 11.3969 21.3969 12 20.6528 12H20V15.5C20 18.3284 20 19.7426 19.1213 20.6213C18.2426 21.5 16.8284 21.5 14.5 21.5V17C14.5 16.0654 14.5 15.5981 14.299 15.25C14.1674 15.022 13.978 14.8326 13.75 14.701C13.4019 14.5 12.9346 14.5 12 14.5C11.0654 14.5 10.5981 14.5 10.25 14.701C10.022 14.8326 9.83261 15.022 9.70096 15.25C9.5 15.5981 9.5 16.0654 9.5 17V21.5C7.17157 21.5 5.75736 21.5 4.87868 20.6213C4 19.7426 4 18.3284 4 15.5V12H3.34716C2.60315 12 2 11.3969 2 10.6528C2 10.2405 2.1888 9.85095 2.5124 9.59547L11.1076 2.80982C11.3617 2.60915 11.6761 2.5 12 2.5C12.3239 2.5 12.6383 2.60915 12.8924 2.80982Z' }],
];
// Compass: drawn with no stroke at all (stroke 0), so the needle is cut out at its
// own shape. The disc and the stem are the outline's sizes with the 1.8 stroke built in.
const SOLID = { fill: 'currentColor', fillRule: 'evenodd', clipRule: 'evenodd' };
const CompassFilled = [
  ['path', { ...SOLID, key: '0', d: 'M21.9 13C21.9 18.4676 17.4676 22.9 12 22.9C6.53238 22.9 2.1 18.4676 2.1 13C2.1 7.53238 6.53238 3.1 12 3.1C17.4676 3.1 21.9 7.53238 21.9 13ZM14.7728 10.2571C15.5061 10.9837 14.3328 16.8933 13.1289 16.9974C12.1189 17.0848 11.8041 15.0928 11.5914 14.4614C11.3815 13.8383 11.1478 13.6139 10.5298 13.4095C8.95989 12.8901 8.17492 12.6304 8.0195 12.2192C7.60796 11.1304 13.8362 9.32902 14.7728 10.2571Z' }],
  ['rect', { ...SOLID, key: '1', x: '11.1', y: '1.1', width: '1.8', height: '3.3', rx: '0.9' }],
  ['rect', { ...SOLID, key: '2', x: '9.1', y: '1.1', width: '5.8', height: '1.8', rx: '0.9' }],
];

// The three icons don't read the same size at the same box: Search is one plain
// round shape and looks big, while Home and the compass break up into detail (roof,
// door, stem, needle) and look small. So in the sidebar Home and the compass are
// drawn a little larger and Search a little smaller (sideSize), and even() keeps
// every line the same thickness on screen whatever the size.
export const even = (stroke, it) => stroke * 21 / (it.sideSize || 21);

// Hugeicons' search-01 as one shape: its ring and handle in a single path, so where they
// meet the line is drawn once (as two paths, a see-through colour, like the game bar's,
// showed the overlap darker)
export const SearchIcon = [['path', { key: '0', d: 'M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11ZM17 17L21 21', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', strokeWidth: '1.5' }]];
// beside the nav's words it's a little bolder, to match their weight
export const SEARCH_STROKE = 2.1;

export function navItems(user) {
  return [
    ...(user ? [{ id: 'foryou', label: 'For You', path: '/', sideIcon: Home07Line, sideOn: { icon: Home07Filled }, sideSize: 22.5 }] : []),
    { id: 'explore', label: 'Explore', path: '/explore', sideIcon: CompassIcon, sideOn: { icon: CompassFilled, stroke: 0 }, sideSize: 22.5 },
    { id: 'search', label: 'Search', path: '/search', icon: SearchIcon, sideOn: { stroke: 2.4 }, sideSize: 20 },   // selected: bolder, not filled
  ];
}

// The sidebar's tab pill: icons only; rest the pointer on it for a moment and it
// widens to show each page's name under its icon (like a tab bar).
export function SideTabs({ items, active, onSelect, highlightId = 'nav-active', border = '#202228', borderOpacity = 1, collapse = false, fade = 0 }) {
  const [open, setWide] = useState(false);
  // `collapse`: the player is closing. The tabs fold shut at once (no animation,
  // no nudge) so the icons glide from where they'll really be into the page nav.
  const wide = open && !collapse;
  const folded = useRef(collapse);
  folded.current = collapse;
  const timer = useRef(null);
  // press a tab and the highlight glides to it at once; slide to follow your finger
  const glide = usePillGlide({
    axis: 'y',
    active,
    onPress: () => { if (!wide) clearTimeout(timer.current); },
    onPick: (id, how) => { const it = items.find((t) => t.id === id); if (it) onSelect(it, how); },
  });
  const nav = glide.ref;
  const shown = glide.held ?? active;
  // `fade` (ms), for the game bar: when no tab is chosen the highlight doesn't vanish, it
  // fades out where it was (and fades back in there), and the filled icon under it with it
  const [ghost, setGhost] = useState(shown);
  if (fade && shown && shown !== ghost) setGhost(shown);
  const lit = fade ? ghost : shown;
  const out = !!fade && !shown;
  const outRef = useRef(out);
  outRef.current = out;
  const point = useRef(null);     // last pointer position over the pill
  const shift = useRef(0);        // how far the pill is nudged to keep a tab still
  const raf = useRef(0);
  // the pill's stroke is drawn on its own layer next to it: move both together
  // (it isn't always right next to the pill, so find the one drawn over it)
  const line = useRef(null);
  const nudge = (v) => {
    const el = nav.current; if (!el) return;
    if (!line.current || !line.current.isConnected) {
      const b = el.getBoundingClientRect();
      const same = (r) => Math.abs(r.left - b.left) < 1 && Math.abs(r.top - b.top) < 1;
      line.current = [...(el.parentElement?.children || [])].find((c) => c !== el && c.tagName.toLowerCase() === 'svg' && same(c.getBoundingClientRect())) || null;
    }
    el.style.translate = v;
    if (line.current) line.current.style.translate = v;
    if (!v) line.current = null;
  };

  // While the tabs grow (or shrink back), the one under the pointer would slide
  // away and you'd click its neighbour. So for the length of the animation the
  // whole pill is nudged, frame by frame, to keep that tab right where it was.
  // The top tab keeps its top edge, so the pill grows down; the bottom one keeps
  // its bottom edge, so it grows up; one in between keeps its middle.
  const hold = (el, at, ms) => {
    const spot = () => { const r = el.getBoundingClientRect(); return r.top + r.height * at; };
    const y0 = spot();
    cancelAnimationFrame(raf.current);
    const end = performance.now() + ms;
    const step = (now) => {
      shift.current += y0 - spot();
      nudge(`0 ${shift.current.toFixed(2)}px`);
      if (now < end) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  };
  const settle = () => {          // ease the nudge back to nothing once you've left
    cancelAnimationFrame(raf.current);
    const from = shift.current, t0 = performance.now();
    const step = (now) => {
      const t = Math.min((now - t0) / 300, 1);
      shift.current = from * (1 - (1 - (1 - t) ** 3));
      nudge(t < 1 ? `0 ${shift.current.toFixed(2)}px` : '');
      if (t < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  };
  const enter = () => {
    clearTimeout(timer.current);
    if (folded.current) return;
    timer.current = setTimeout(() => {
      const p = point.current;
      // the tab nearest the pointer (it may be in the gap between two)
      const tabs = [...(nav.current?.querySelectorAll('.side-tab') || [])];
      const far = (el) => { const r = el.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - p.y); };
      if (p && tabs.length) {
        const i = tabs.reduce((b, el, k) => (far(el) < far(tabs[b]) ? k : b), 0);
        hold(tabs[i], i === 0 ? 0 : i === tabs.length - 1 ? 1 : 0.5, 420);
      }
      setWide(true);
    }, 380);
  };
  const leave = () => { clearTimeout(timer.current); setWide(false); if (!folded.current) settle(); };
  useLayoutEffect(() => {
    if (!collapse) return;
    clearTimeout(timer.current);
    cancelAnimationFrame(raf.current);
    shift.current = 0;
    nudge('');
  }, [collapse]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { clearTimeout(timer.current); cancelAnimationFrame(raf.current); }, []);
  // Leaving is checked against the pill's real outline too: the browser can miss a
  // pointer leave (a quick flick, or moving straight into the game), which left
  // the tabs stuck open.
  useEffect(() => {
    if (!wide) return undefined;
    const check = (e) => {
      const b = nav.current?.getBoundingClientRect();
      if (b && (e.clientX < b.left - 2 || e.clientX > b.right + 2 || e.clientY < b.top - 2 || e.clientY > b.bottom + 2)) leave();
    };
    window.addEventListener('pointermove', check, { passive: true });
    window.addEventListener('blur', leave);
    return () => { window.removeEventListener('pointermove', check); window.removeEventListener('blur', leave); };
  }, [wide]); // eslint-disable-line react-hooks/exhaustive-deps
  // Each tab's icon is drawn twice: its outline, and its selected look (filled or
  // bolder) on top. The selected look shows only where the icon sits under the
  // sliding highlight, and the outline only outside it, like a mask, so as the
  // highlight moves the icons change with it. Both are clipped to the highlight's
  // live outline each frame while anything is moving.
  const masking = useRef(0);
  const trace = () => {
    const el = nav.current; if (!el) return;
    // (the fill, not its frame: it leans and lifts while you hold a tab)
    const hl = el.querySelector('.nav-active-fill');
    const h = hl?.getBoundingClientRect();
    el.querySelectorAll('.side-tab-icon').forEach((box) => {
      const [base, top] = box.children;
      if (!h || !h.width) { top.style.clipPath = 'inset(50%)'; base.style.clipPath = ''; return; }
      const b = box.getBoundingClientRect();
      const x = h.left - b.left, y = h.top - b.top, w = h.width, ht = h.height;
      // (fading out: the outline shows whole, under the filled icon as it fades)
      if (outRef.current) base.style.clipPath = '';
      const r = Math.min(21, w / 2, ht / 2);
      const round = `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + ht - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + ht}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + ht - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
      top.style.clipPath = `path('${round}')`;
      if (!outRef.current) base.style.clipPath = `path(evenodd, 'M-100 -100H${b.width + 100}V${b.height + 100}H-100Z${round}')`;
    });
  };
  // Keeps tracing for at least `ms`, and then on until the highlight has sat still
  // for a few frames, so a slow machine (or a fold that runs long) can't leave the
  // filled icon behind where the highlight was. Each trace runs in motion's own frame,
  // just after it has moved the highlight: a plain requestAnimationFrame could run
  // first and clip the icons to where the highlight was a frame ago, so the filled
  // part trailed it and the icons jittered as it glided over them.
  const follow = (ms = 1000) => {
    trace();
    if (masking.current) cancelFrame(masking.current);
    const end = performance.now() + ms;
    let last = '', still = 0;
    const step = () => {
      const now = performance.now();
      trace();
      const h = nav.current?.querySelector('.nav-active-fill')?.getBoundingClientRect();
      const at = h ? `${h.left.toFixed(1)},${h.top.toFixed(1)},${h.width.toFixed(1)},${h.height.toFixed(1)}` : '';
      still = at === last ? still + 1 : 0;
      last = at;
      if (now < end || still < 6) masking.current = frame.postRender(step);
      else { masking.current = 0; settleHighlight(); }
    };
    masking.current = frame.postRender(step);
  };
  // Once everything has stopped (no glide running, no fold under way), the highlight
  // must sit exactly on its tab. The tabs change size with a CSS transition that the
  // glide can't see, so if the two ever disagree, drop the glide's leftover offset.
  const gliding = useRef(false);
  const settleHighlight = () => {
    const el = nav.current;
    const hl = el?.querySelector('.nav-active');
    const tab = hl?.closest('.side-tab');
    if (!hl || !tab || gliding.current) return;
    const a = hl.getBoundingClientRect(), b = tab.getBoundingClientRect();
    const off = Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top), Math.abs(a.width - b.width), Math.abs(a.height - b.height));
    if (off > 1) { hl.style.transform = 'none'; trace(); }
  };
  useLayoutEffect(() => { follow(); }, [shown, lit, wide, collapse, items.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => glide.lean.on('change', () => follow(400)), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const again = () => follow(400);
    window.addEventListener('resize', again);
    return () => { window.removeEventListener('resize', again); if (masking.current) cancelFrame(masking.current); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Squircle ref={nav} as="nav" radius={26} className={`nav-pill side-tabs${wide ? ' wide' : ''}${collapse ? ' snap' : ''}`} border={border} borderOpacity={borderOpacity} fade={fade} onPointerEnter={enter} onPointerLeave={leave} {...glide.handlers}
      // (a tab finished growing or shrinking: line the highlight and icons up with it)
      onTransitionEnd={(e) => { if (e.propertyName === 'width' || e.propertyName === 'height') follow(150); }} onPointerMove={(e) => { point.current = { x: e.clientX, y: e.clientY }; glide.handlers.onPointerMove(e); }}>
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          className={`nav-item icon-only side-tab${shown === it.id ? ' on' : ''}`}
          data-nav-id={it.id}
          style={{ '--s': `${it.sideSize || 21}px` }}
          // a click before the names opened cancels the opening; once open they stay
          // put (the highlight just moves) and fold away when you leave
          onClick={() => { if (!wide) clearTimeout(timer.current); onSelect(it); }}
          aria-label={it.label}
        >
          {lit === it.id && (
            <motion.span layoutId={highlightId} className="nav-active" transition={{ type: 'spring', stiffness: 500, damping: 38, opacity: { duration: fade / 1000, ease: [0.25, 0.1, 0.25, 1] } }}
              initial={false} animate={fade ? { opacity: out ? 0 : 1 } : undefined}
              onLayoutAnimationStart={() => { gliding.current = true; }}
              onLayoutAnimationComplete={() => { gliding.current = false; follow(200); }}>
              <PillFill glide={glide} axis="y" />
            </motion.span>
          )}
          <span className="nav-label side-tab-label">
            <span className="side-tab-icon" style={{ display: 'grid' }}>
              <Icon icon={it.sideIcon || it.icon} size={it.sideSize || 21} stroke={even(1.8, it)} style={{ gridArea: '1 / 1' }} />
              {fade ? (
                // (the filled icon fades with the highlight, on the same clock and curve)
                <motion.span style={{ gridArea: '1 / 1', display: 'grid', clipPath: 'inset(50%)' }} initial={false} animate={{ opacity: out ? 0 : 1 }} transition={{ duration: fade / 1000, ease: [0.25, 0.1, 0.25, 1] }} aria-hidden="true">
                  <Icon icon={it.sideOn?.icon || it.sideIcon || it.icon} stroke={even(it.sideOn?.stroke ?? 1.8, it)} size={it.sideSize || 21} />
                </motion.span>
              ) : (
                <Icon icon={it.sideOn?.icon || it.sideIcon || it.icon} stroke={even(it.sideOn?.stroke ?? 1.8, it)} size={it.sideSize || 21} style={{ gridArea: '1 / 1', clipPath: 'inset(50%)' }} aria-hidden="true" />
              )}
            </span>
            <span className="side-tab-name">{it.label}</span>
          </span>
        </button>
      ))}
    </Squircle>
  );
}

export default function Nav({ active, position }) {
  const user = useStore((s) => s.user);
  const items = navItems(user);
  const left = position === 'left';
  const light = useLight();
  useLayoutEffect(() => navMoved(), [position]);
  // jump to the top first, so the sliding highlight measures from a still page
  const go = (it, how) => { window.scrollTo(0, 0); navigate(it.path, how); };
  const glide = usePillGlide({ axis: 'x', active, onPick: (id, how) => { const it = items.find((t) => t.id === id); if (it) go(it, how); } });
  const shown = glide.held ?? active;

  return (
    <>
      <GradualBlur
        target="page"
        position={left ? 'left' : 'top'}
        height={left ? '8rem' : '7.5rem'}
        width={left ? 'calc(var(--side) + 12px)' : undefined}
        strength={0.5}
        layers={6}
        curve="bezier"
        exponential
        tint="rgb(var(--page) / 0.85)"
        zIndex={20}
        // top nav: no blur at the very top of the page; it fades in as you scroll
        autoHide={!left}
      />
      <motion.header className={`nav nav-${position}`}>
        <button type="button" className="nav-logo" onClick={() => navigate('/')} aria-label="Julio's home">
          {left ? <LogoMark /> : <Logo light={light} />}
        </button>
        <div className="nav-center">
        {left ? (
          <SideTabs border={light ? '#e3e3e8' : '#202228'} items={items} active={active} onSelect={go} />
        ) : (
        <Squircle ref={glide.ref} as="nav" radius={26} className="nav-pill" border={light ? "#e3e3e8" : "#202228"} {...glide.handlers}>
          {items.map((it) => (
            <button
              key={it.id}
              type="button"
              className={`nav-item${shown === it.id ? ' on' : ''}${it.icon ? ' icon-only' : ''}`}
              data-nav-id={it.id}
              onClick={() => go(it)}
              aria-label={it.label}
              title={it.icon ? it.label : undefined}
            >
              {shown === it.id && (
                <motion.span layoutId="nav-active" className="nav-active" transition={{ type: 'spring', stiffness: 500, damping: 38 }}>
                  <PillFill glide={glide} />
                </motion.span>
              )}
              <span className="nav-label">{it.icon ? <Icon icon={it.icon} size={21} stroke={SEARCH_STROKE} /> : it.label}</span>
            </button>
          ))}
        </Squircle>
        )}
        </div>
        {/* favorites sit beside your profile picture */}
        <div className="nav-right">
          <Bell />
          <ProfileButton main />
        </div>
      </motion.header>
    </>
  );
}

// Your picture, or a Sign up button if you don't have an account. Either opens the panel.
let asked = false;
// (`inGame`: the one in the player's bar, which a game page of Julio's own can open, like
// Julio's Chess's Sign in, with a 'julios:game-sign-in' event on this window)
export const GAME_SIGN_IN = 'julios:game-sign-in';
export function ProfileButton({ size = 44, main = false, inGame = false }) {
  const [open, setOpen] = useState(false);
  const user = useStore((s) => s.user);
  const { claim } = useAccount();
  // an account from before Julio's had passwords needs one
  useEffect(() => {
    if (!main || !claim || asked) return;
    asked = true;
    setOpen(true);
  }, [main, claim]);
  // the welcome's Sign up
  useEffect(() => {
    if (!main) return undefined;
    const go = () => setOpen(true);
    window.addEventListener(SIGN_UP, go);
    return () => window.removeEventListener(SIGN_UP, go);
  }, [main]);
  useEffect(() => {
    if (!inGame) return undefined;
    const go = () => setOpen(true);
    window.addEventListener(GAME_SIGN_IN, go);
    return () => window.removeEventListener(GAME_SIGN_IN, go);
  }, [inGame]);
  return (
    <div className="profile">
      {user ? (
        <button type="button" className="profile-btn" onClick={() => setOpen(true)} aria-label="Account and settings" aria-haspopup="dialog" aria-expanded={open}>
          <Avatar size={size} />
        </button>
      ) : (
        <Squircle as="button" radius={22} type="button" className="profile-btn signup-btn" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open}>
          <span className="lbl">Sign up</span>
        </Squircle>
      )}
      {/* tells the player to leave the keyboard alone while the panel is open */}
      {open && <span className="profile-menu" hidden />}
      <Panel open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
