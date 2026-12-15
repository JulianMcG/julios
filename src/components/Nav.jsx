import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Search01Icon, Home01Icon, CompassIcon, DicesIcon } from '@hugeicons/core-free-icons';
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

export function navItems(user) {
  return [
    ...(user ? [{ id: 'foryou', label: 'For You', path: '/', sideIcon: Home01Icon }] : []),
    { id: 'explore', label: 'Explore', path: '/explore', sideIcon: CompassIcon },
    { id: 'tabletop', label: 'Tabletop', path: '/tabletop', sideIcon: DicesIcon },
    { id: 'search', label: 'Search', path: '/search', icon: Search01Icon },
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
            <Icon icon={it.sideIcon || it.icon} size={21} />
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
