// Phones: the page tabs sit in a bar at the bottom, in reach of a thumb, like an app's.
// A pill of frosted glass floating over the page, above the phone's home bar; the
// tab you're on is lit and its icon filled. It slides away while a game is open.
import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Icon, Squircle } from './ui.jsx';
import { navItems } from './Nav.jsx';
import { useStore } from '../store.js';
import { navigate } from '../router.js';
import { buzz } from '../device.js';
import { PillFill, usePillGlide } from './PillGlide.jsx';

export default function TabBar({ active, hidden }) {
  const user = useStore((s) => s.user);
  const items = navItems(user);
  // tapping the tab you're on goes back to the top; any other opens its page
  const go = (it) => {
    if (active === it.id) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    window.scrollTo(0, 0);
    navigate(it.path);
  };
  // press a tab and the lit pill glides to it at once; slide along the bar and it
  // follows your thumb, with a tick each time it lands on another tab
  const glide = usePillGlide({
    axis: 'x',
    onPick: (id) => { const it = items.find((t) => t.id === id); if (it) go(it); },
  });
  const shown = glide.held ?? active;
  const last = useRef(null);
  useEffect(() => {
    if (glide.held && last.current && glide.held !== last.current) buzz(6);
    if (glide.held && !last.current && glide.held !== active) buzz(6);
    last.current = glide.held;
  }, [glide.held]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.div
      className="tabbar-wrap"
      initial={false}
      animate={hidden ? { y: 120, opacity: 0 } : { y: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 40 }}
      aria-hidden={hidden || undefined}
    >
      <div className="tabbar-lift">
      <Squircle ref={glide.ref} as="nav" radius={30} className="tabbar" aria-label="Pages" {...glide.handlers}>
        {items.map((it) => {
          const on = shown === it.id;
          return (
            <button
              key={it.id}
              type="button"
              className={`tab${on ? ' on' : ''}`}
              data-nav-id={it.id}
              aria-current={active === it.id ? 'page' : undefined}
              tabIndex={hidden ? -1 : 0}
              onClick={() => go(it)}
            >
              {on && (
                <motion.span layoutId="tab-on" className="tab-lit" transition={{ type: 'spring', stiffness: 500, damping: 38 }}>
                  <PillFill glide={glide} radius={24} className="tab-lit-fill" />
                </motion.span>
              )}
              <span className="tab-icon">
                <Icon icon={on ? (it.sideOn?.icon || it.sideIcon || it.icon) : (it.sideIcon || it.icon)} size={24} stroke={on ? (it.sideOn?.stroke ?? 1.8) : 1.7} />
              </span>
              <span className="tab-name">{it.label}</span>
            </button>
          );
        })}
      </Squircle>
      </div>
    </motion.div>
  );
}
