import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Search01Icon, Home07Icon, CompassIcon } from '@hugeicons/core-free-icons';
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

// Filled versions of the sidebar icons, for the selected tab. Hugeicons' own
// solid set isn't in the free package, so these are drawn from the free outlines:
// the shape is filled and its detail (door, needle) is cut out of it. The needle
// is drawn 1.4x larger so the hole reads the same size as the outline's needle.
const FILL = { fill: 'currentColor', fillRule: 'evenodd', clipRule: 'evenodd', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', strokeWidth: '1.5' };
const LINE = { stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', strokeWidth: '1.5' };
const Home07Filled = [
  ['path', { ...FILL, key: '0', d: 'M12.8924 2.80982L21.4876 9.59547C21.8112 9.85095 22 10.2405 22 10.6528C22 11.3969 21.3969 12 20.6528 12H20V15.5C20 18.3284 20 19.7426 19.1213 20.6213C18.2426 21.5 16.8284 21.5 14.5 21.5V17C14.5 16.0654 14.5 15.5981 14.299 15.25C14.1674 15.022 13.978 14.8326 13.75 14.701C13.4019 14.5 12.9346 14.5 12 14.5C11.0654 14.5 10.5981 14.5 10.25 14.701C10.022 14.8326 9.83261 15.022 9.70096 15.25C9.5 15.5981 9.5 16.0654 9.5 17V21.5C7.17157 21.5 5.75736 21.5 4.87868 20.6213C4 19.7426 4 18.3284 4 15.5V12H3.34716C2.60315 12 2 11.3969 2 10.6528C2 10.2405 2.1888 9.85095 2.5124 9.59547L11.1076 2.80982C11.3617 2.60915 11.6761 2.5 12 2.5C12.3239 2.5 12.6383 2.60915 12.8924 2.80982Z' }],
];
const CompassFilled = [
  ['path', { ...FILL, key: '0', d: 'M21 13C21 17.9706 16.9706 22 12 22C7.02944 22 3 17.9706 3 13C3 8.02944 7.02944 4 12 4C16.9706 4 21 8.02944 21 13ZM16.06 8.98C17.09 9.997 15.45 18.27 13.76 18.42C12.35 18.54 11.91 15.75 11.61 14.87C11.31 13.99 10.99 13.68 10.12 13.39C7.924 12.67 6.825 12.3 6.607 11.73C6.031 10.2 14.75 7.681 16.06 8.98Z' }],
  ['path', { ...LINE, key: '1', d: 'M12 3.5V2' }],
  ['path', { ...LINE, key: '2', d: 'M10 2H14' }],
];
const Search01Filled = [
  ['path', { ...LINE, key: '0', d: 'M17 17L21 21' }],
  ['path', { ...FILL, key: '1', d: 'M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11Z' }],
];

export function navItems(user) {
  return [
    ...(user ? [{ id: 'foryou', label: 'For You', path: '/', sideIcon: Home07Icon, sideFilled: Home07Filled }] : []),
    { id: 'explore', label: 'Explore', path: '/explore', sideIcon: CompassIcon, sideFilled: CompassFilled },
    { id: 'search', label: 'Search', path: '/search', icon: Search01Icon, sideFilled: Search01Filled },
  ];
}

// The sidebar's tab pill: icons only; rest the pointer on it for a moment and it
// widens to show each page's name under its icon (like a tab bar).
export function SideTabs({ items, active, onSelect, highlightId = 'nav-active', border = '#202228', borderOpacity = 1, collapse = false }) {
  const [open, setWide] = useState(false);
  // `collapse`: the player is closing. The tabs fold shut at once (no animation,
  // no nudge) so the icons glide from where they'll really be into the page nav.
  const wide = open && !collapse;
  const folded = useRef(collapse);
  folded.current = collapse;
  const timer = useRef(null);
  const nav = useRef(null);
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
  return (
    <Squircle ref={nav} as="nav" radius={26} className={`nav-pill side-tabs${wide ? ' wide' : ''}${collapse ? ' snap' : ''}`} border={border} borderOpacity={borderOpacity} onPointerEnter={enter} onPointerLeave={leave} onPointerMove={(e) => { point.current = { x: e.clientX, y: e.clientY }; }}>
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          className={`nav-item icon-only side-tab${active === it.id ? ' on' : ''}`}
          data-nav-id={it.id}
          // a click before the names opened cancels the opening; once open they stay
          // put (the highlight just moves) and fold away when you leave
          onClick={() => { if (!wide) clearTimeout(timer.current); onSelect(it); }}
          aria-label={it.label}
        >
          {active === it.id && (
            <motion.span layoutId={highlightId} className="nav-active" transition={{ type: 'spring', stiffness: 500, damping: 38 }}>
              <Squircle radius={21} className="nav-active-fill" />
            </motion.span>
          )}
          <span className="nav-label side-tab-label">
            <Icon icon={it.sideIcon || it.icon} altIcon={it.sideFilled} showAlt={active === it.id} size={21} />
            <span className="side-tab-name">{it.label}</span>
          </span>
        </button>
      ))}
    </Squircle>
  );
}

export default function Nav({ active, position }) {
  const real = useStore((s) => s.user);
  const user = location.search.includes('mocknav') ? (real || { username: 'julian' }) : real;   // TEST ONLY
  const items = navItems(user);
  const left = position === 'left';
  const light = useLight();
  useLayoutEffect(() => navMoved(), [position]);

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
          <SideTabs border={light ? '#e3e3e8' : '#202228'} items={items} active={active} onSelect={(it) => { window.scrollTo(0, 0); navigate(it.path); }} />
        ) : (
        <Squircle as="nav" radius={26} className="nav-pill" border={light ? "#e3e3e8" : "#202228"}>
          {items.map((it) => (
            <button
              key={it.id}
              type="button"
              className={`nav-item${active === it.id ? ' on' : ''}${it.icon ? ' icon-only' : ''}`}
              data-nav-id={it.id}
              // jump to the top first, so the sliding highlight measures from a still page
              onClick={() => { window.scrollTo(0, 0); navigate(it.path); }}
              aria-label={it.label}
              title={it.icon ? it.label : undefined}
            >
              {active === it.id && (
                <motion.span layoutId="nav-active" className="nav-active" transition={{ type: 'spring', stiffness: 500, damping: 38 }}>
                  <Squircle radius={21} className="nav-active-fill" />
                </motion.span>
              )}
              <span className="nav-label">{it.icon ? <Icon icon={it.icon} size={21} /> : it.label}</span>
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
export function ProfileButton({ size = 44, main = false }) {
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
