import { useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { PlayerContext, Thumb } from './GameCard.jsx';
import { Squircle } from './ui.jsx';
import { useGames } from '../data.js';
import { useStore } from '../store.js';

// Favorites, next to the nav pill: a circle showing a few of your favorite
// games' icons, like a folder. Clicking it quickly opens a panel with all of
// them; pick one to play. Not shown until you have a favorite.
// In the game player, picking a game switches to it there (`onPlay`) instead
// of opening it from the page.
export default function Favorites({ side, onPlay, current }) {
  const favorites = useStore((s) => s.favorites);
  const data = useGames();
  const { openGame } = useContext(PlayerContext);
  const [open, setOpen] = useState(false);
  const root = useRef(null);

  const games = data ? favorites.map((slug) => data.games.find((g) => g.slug === slug)).filter(Boolean) : [];

  // close on a click anywhere else, or Escape
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', esc); };
  }, [open]);
  useEffect(() => { if (!games.length) setOpen(false); }, [games.length]);

  if (!games.length) return null;

  const play = (slug, el) => {
    setOpen(false);
    if (slug === current) return;
    if (onPlay) { onPlay(slug); return; }
    openGame(slug, el?.querySelector('[data-thumb]')?.getBoundingClientRect());
  };

  return (
    <div className={`fav${side ? ' fav-side' : ''}`} ref={root}>
      <button
        type="button"
        className={`fav-circle${open ? ' on' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-label="Favorites"
        aria-expanded={open}
        title="Favorites"
      >
        <span className={`fav-mini n${Math.min(games.length, 4)}`}>
          {games.slice(0, 4).map((g) => (
            <span key={g.slug} className="fav-mini-icon">{g.icon && <img src={g.icon} alt="" />}</span>
          ))}
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fav-pop"
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.12 } }}
            transition={{ type: 'spring', stiffness: 700, damping: 40 }}
          >
            <Squircle radius={24} className="fav-panel" border="#202228">
              <header className="fav-head">
                <span className="fav-title lbl">Favorites</span>
                <span className="fav-count lbl">{games.length}</span>
              </header>
              <div className="fav-grid">
                {games.map((g) => (
                  <Squircle as="button" radius={16}
                    key={g.slug}
                    type="button"
                    className={`fav-game${g.slug === current ? ' playing' : ''}`}
                    onClick={(e) => play(g.slug, e.currentTarget)}
                    title={g.slug === current ? 'Playing now' : g.name}
                  >
                    <Thumb game={g} size={64} />
                    <span className="fav-name lbl">{g.name}</span>
                  </Squircle>
                ))}
              </div>
            </Squircle>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
