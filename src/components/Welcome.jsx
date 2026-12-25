// The first time someone opens Julio's: a short hello. Once, ever (and never over a
// game someone came straight to; they'll see it the next time they're on a page).
// It looks like the sign-up panel's first page: a slow tilted wall of games fading
// into the words.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { Icon, Squircle } from './ui.jsx';
import { Thumb } from './GameCard.jsx';
import { WALL } from './Panel.jsx';
import { useGames } from '../data.js';
import { useStore } from '../store.js';

const SEEN = 'julios-welcomed';
const seen = () => { try { return !!localStorage.getItem(SEEN); } catch { return true; } };
// (the Sign up button in the bar listens for this and opens its panel)
export const SIGN_UP = 'julios-sign-up';
// (whether it's up, for whatever should wait while it is, like the featured carousel)
let up = false;
const heard = new Set();
const setUp = (v) => { up = v; heard.forEach((l) => l()); };
export const useWelcoming = () => useSyncExternalStore((l) => { heard.add(l); return () => heard.delete(l); }, () => up);

export default function Welcome({ playing }) {
  const data = useGames();
  const user = useStore((s) => s.user);
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (playing || seen()) return undefined;
    const t = setTimeout(() => setOpen(true), 700);
    return () => clearTimeout(t);
  }, [playing]);
  useEffect(() => { setUp(open); return () => setUp(false); }, [open]);
  const close = () => {
    try { localStorage.setItem(SEEN, '1'); } catch { /* it just shows again next time */ }
    setOpen(false);
  };
  useEffect(() => {
    if (!open) return undefined;
    box.current?.focus({ preventScroll: true });
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [open]);
  const join = () => { close(); window.dispatchEvent(new Event(SIGN_UP)); };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div key="hi" className="hi-layer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2, delay: 0.04 } }} transition={{ duration: 0.3 }}>
          <div className="hi-away" onClick={close} />
          <motion.div className="hi-pop" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}>
            <Squircle ref={box} radius={36} border="#ffffff" borderOpacity={0.1} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="hi-title" className="hi-box">
              <div className="hi-sky" aria-hidden="true">
                <div className="j-wall">
                  {WALL.slice(0, 4).map((row, i) => {
                    const games = row.map((x) => data?.bySlug[x]).filter((g) => g?.icon);
                    return (
                      <div key={i} className="j-row" style={{ animationDuration: `${52 + (i % 4) * 8}s`, animationDirection: i % 2 ? 'reverse' : 'normal' }}>
                        {/* (each half twice the row, so a wide card never sees its end) */}
                        {[...games, ...games, ...games, ...games].map((g, k) => <span key={k} className="j-game"><Thumb game={g} size={88} /></span>)}
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="p-corner hi-x"><button type="button" onClick={close} aria-label="Close"><Icon icon={Cancel01Icon} size={18} /></button></div>
              <div className="hi-words">
                <h2 id="hi-title">Welcome to Julio’s</h2>
                <p>{user ? 'Hundreds of free games, right in your browser. No downloads, no waiting. Have a look around.' : 'Hundreds of free games, right in your browser. No downloads, no waiting. Sign up to keep your favorites and stats, and play with friends.'}</p>
                <div className="hi-ends">
                  {user ? <Squircle as="button" radius={18} type="button" className="p-btn strong" onClick={close}><span className="lbl">Let’s go</span></Squircle> : (
                    <>
                      <Squircle as="button" radius={18} type="button" className="p-btn strong" onClick={join}><span className="lbl">Sign up</span></Squircle>
                      <button type="button" className="j-out" onClick={close}>Maybe later</button>
                    </>
                  )}
                </div>
              </div>
            </Squircle>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
