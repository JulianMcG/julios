// Phones: the page tabs sit in a bar at the bottom, in reach of a thumb, like an app's.
// A pill of frosted glass floating over the page, above the phone's home bar; the
// tab you're on is lit and its icon filled. It slides away while a game is open.
import { motion } from 'motion/react';
import { Icon, Squircle } from './ui.jsx';
import { navItems } from './Nav.jsx';
import { useStore } from '../store.js';
import { navigate } from '../router.js';
import { buzz } from '../device.js';

export default function TabBar({ active, hidden }) {
  const user = useStore((s) => s.user);
  const items = navItems(user);
  return (
    <motion.div
      className="tabbar-wrap"
      initial={false}
      animate={hidden ? { y: 120, opacity: 0 } : { y: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 40 }}
      aria-hidden={hidden || undefined}
    >
      <div className="tabbar-lift">
      <Squircle as="nav" radius={30} className="tabbar" aria-label="Pages">
        {items.map((it) => {
          const on = active === it.id;
          return (
            <button
              key={it.id}
              type="button"
              className={`tab${on ? ' on' : ''}`}
              aria-current={on ? 'page' : undefined}
              tabIndex={hidden ? -1 : 0}
              onClick={() => {
                if (on) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }   // (tapping the tab you're on goes back to the top)
                buzz(6);
                window.scrollTo(0, 0);
                navigate(it.path);
              }}
            >
              {on && (
                <motion.span layoutId="tab-on" className="tab-lit" transition={{ type: 'spring', stiffness: 500, damping: 38 }}>
                  <Squircle radius={24} className="tab-lit-fill" />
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
