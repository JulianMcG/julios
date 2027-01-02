// The ... menu over a game. It opens on the game itself (its icon, name and kinds, a
// tap away from its info) with the heart beside it, then short groups of commands,
// most used first: playing it, sharing and help, how it looks, and last, reporting a
// problem. Info and Controls open as a page of their own, with a way back. Pause and
// mute join the first group for games that can be paused and muted from here.
// Controls shows the game's controls along the bottom again.
import { forwardRef, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft01Icon, FavouriteIcon, HelpCircleIcon, Flag02Icon, InformationCircleIcon, GamepadDirectionalIcon, Link01Icon, PauseIcon, PlayIcon, Refresh01Icon, Tick02Icon, Tv01Icon,
  VolumeHighIcon, VolumeOffIcon,
} from '@hugeicons/core-free-icons';
import { SIGN_UP } from '../components/Welcome.jsx';
import { toast } from '../components/Toast.jsx';
import { Icon, Squircle } from '../components/ui.jsx';
import CONTROLS from '../controls.js';
import Controls from './Controls.jsx';
import { label } from '../data.js';
import { Thumb } from '../components/GameCard.jsx';
import { POP } from '../motion.js';

// Liking, the way Threads and X do it: the outline heart gives way to a burst (a filled circle
// that swells and hollows out into a ring), the filled heart springs up out of it a beat later
// with a bouncy overshoot, and little pairs of coloured dots scatter outward and fade. Unliking
// just settles the outline back in with a soft dip. It plays off the press itself (`pop` counts
// presses), so it can't miss one.
const DOT_COLORS = ['#ff5c72', '#ff8a5c', '#ffc857', '#5cd6a8', '#5ab0ff', '#a98bff', '#ff7ad1'];
const DOTS = DOT_COLORS.flatMap((color, i) => {
  const a = (i / DOT_COLORS.length) * Math.PI * 2 - Math.PI / 2;
  return [
    { color, a, size: 4.5, far: 21 },
    { color, a: a + 0.32, size: 3, far: 16 },
  ];
});
// TEMPORARY: ?like-demo=slow plays it 12x slower, to check it frame by frame (removed next commit)
const SLOW = (typeof window !== 'undefined' && Number(new URLSearchParams(window.location.search).get('like-demo'))) || 1;
function Heart({ on, pop }) {
  const burst = pop;
  const popping = on && burst > 0;
  const root = useRef(null);
  const [dbg, setDbg] = useState('');
  useLayoutEffect(() => {
    if (SLOW === 1) return;
    const read = (t) => { const el = root.current; if (!el) return; const h = el.querySelector(':scope > span[style]'); const r = el.querySelector('.m-ring');
      setDbg((d) => d + ` | t${t} pop${pop} on${on} heart[${h?.style.transform}] ring[${r ? getComputedStyle(r).transform + ' bw' + getComputedStyle(r).borderTopWidth + ' op' + getComputedStyle(r).opacity : 'none'}] rm${matchMedia('(prefers-reduced-motion: reduce)').matches}`); };
    read(0); const a = setTimeout(() => read(500), 500); const b = setTimeout(() => read(3000), 3000);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [pop]);
  return (
    <span className="m-heart" ref={root}>
      {SLOW !== 1 && <span style={{ position: 'fixed', left: 0, bottom: 0, fontSize: 10, color: '#0f0', zIndex: 9999 }}>DBG{dbg}</span>}
      {popping && (
        <span key={burst} className="m-pop" aria-hidden="true">
          <motion.span className="m-ring" initial={{ scale: 0.2, borderWidth: 15, opacity: 1 }} animate={{ scale: 1, borderWidth: 0, opacity: [1, 1, 0] }}
            transition={{ duration: 0.36 * SLOW, ease: [0.2, 0.7, 0.3, 1], opacity: { duration: 0.36 * SLOW, times: [0, 0.75, 1] } }} />
          {DOTS.map((d, i) => (
            <motion.span key={i} className="m-burst" style={{ width: d.size, height: d.size, margin: -d.size / 2, background: d.color }}
              initial={{ x: Math.cos(d.a) * 8, y: Math.sin(d.a) * 8, scale: 0, opacity: 1 }}
              animate={{ x: Math.cos(d.a) * d.far, y: Math.sin(d.a) * d.far, scale: [0, 1, 0], opacity: [1, 1, 0] }}
              transition={{ duration: 0.55 * SLOW, delay: 0.14 * SLOW, ease: [0.16, 1, 0.3, 1], scale: { duration: 0.55 * SLOW, delay: 0.14 * SLOW, times: [0, 0.3, 1] } }} />
          ))}
        </span>
      )}
      <motion.span key={`${on}${burst}`} style={{ display: 'flex' }}
        initial={burst ? (on ? { scale: 0 } : { scale: 0.75 }) : false}
        animate={{ scale: 1 }}
        transition={on ? { type: 'spring', stiffness: 460 / SLOW / SLOW, damping: 11 / SLOW, delay: 0.16 * SLOW } : { type: 'spring', stiffness: 600, damping: 22 }}>
        <Icon icon={FavouriteIcon} size={18} stroke={1.8} fill={on ? 'currentColor' : 'none'} />
      </motion.span>
    </span>
  );
}

// rows are only softly rounded; where a row meets one of the menu's corners (18, padded 6)
// that corner follows the menu's at 12, as in the in-game search
const ROW_RADIUS = 8;
const EDGE = 12;
const TOP_LEFT = { topLeft: EDGE, topRight: ROW_RADIUS, bottomRight: ROW_RADIUS, bottomLeft: ROW_RADIUS };
const TOP = { topLeft: EDGE, topRight: EDGE, bottomRight: ROW_RADIUS, bottomLeft: ROW_RADIUS };
const BOTTOM = { topLeft: ROW_RADIUS, topRight: ROW_RADIUS, bottomRight: EDGE, bottomLeft: EDGE };
// icons at the site's usual stroke (1.8), a size up for desktop; `big` for the d-pad, which
// draws smaller inside its box (the control pill sizes it up the same way)
const Item = forwardRef(function Item({ icon, name, big, radius = ROW_RADIUS, children, ...rest }, ref) {
  return (
    <Squircle ref={ref} as="button" type="button" radius={radius} className="m-item" {...rest}>
      <Icon icon={icon} size={big ? 18 : 16} stroke={big ? 1.8 * 16 / 18 : 1.8} style={big ? { margin: '0 -1px' } : undefined} /><span className="lbl">{name}</span>{children}
    </Squircle>
  );
});
const Switch = ({ on }) => (
  <Squircle as="span" radius={11} className={`p-switch small${on ? ' on' : ''}`} aria-hidden="true">
    <span className="p-knob"><Squircle as="span" radius={8.5} /></span>
  </Squircle>
);

// Going to the game's info and back: the pages slide across (forward to the info, back to
// the menu) while the menu springs to the new page's height. With Reduce motion they only fade.
const PAGE = { type: 'spring', stiffness: 520, damping: 44 };
function Fit({ children }) {
  const inner = useRef(null);
  const [h, setH] = useState('auto');
  useLayoutEffect(() => {
    const el = inner.current;
    const ro = new ResizeObserver(() => setH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <motion.div className="m-fit" initial={false} animate={{ height: h }} transition={PAGE}>
      <div ref={inner}>{children}</div>
    </motion.div>
  );
}
const SLIDE = {
  in: (d) => ({ opacity: 0, x: 24 * d }),
  on: { opacity: 1, x: 0 },
  out: (d) => ({ opacity: 0, x: -24 * d }),
};

export default function MoreMenu({ game, side, signedIn, favorite, onFavorite, filter, onRestart, onReport, reported, controls, onControls, onShowControls, onTour, startPage = null, onClose }) {
  const [page, setPageNow] = useState(startPage);  // 'controls' | 'info' | null
  const dir = useRef(1);
  const [pop, setPop] = useState(0);   // heart presses, for its animation
  // TEMPORARY preview-only check of the like animation while signed out (removed next commit)
  const likeDemo = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('like-demo');
  const [demoOn, setDemoOn] = useState(false);
  const setPage = (p) => { dir.current = p ? 1 : -1; setPageNow(p); };
  // Controls shows the game's controls again along the bottom, as when it opened (your
  // own emulated games open their controls menu instead); with none listed, it's greyed out
  const noControls = !onControls && !onShowControls;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/play/${encodeURIComponent(game.counts || game.slug)}`);
      toast(Link01Icon, 'Link copied', { game, look: 'good' });
    } catch { toast(Link01Icon, 'Couldn’t copy the link', { game, look: 'bad' }); }
  };
  return (
    <motion.div
      className="menu-wrap more-menu"
      {...POP}
    >
      <div className="m-shadow" aria-hidden="true" />
      {/* the in-game search's hairline, just outside the edge */}
      <Squircle radius={18} className="m-menu" ring={{ color: '#ffffff', opacity: 0.2 }}>
        <Fit>
          <AnimatePresence mode="popLayout" initial={false} custom={dir.current}>
            <motion.div key={page || 'menu'} className="m-slide" custom={dir.current} variants={SLIDE} initial="in" animate="on" exit="out"
              transition={{ ...PAGE, opacity: { duration: 0.16 } }}>
        {page ? (
          <>
            {startPage && page === startPage ? (
              <Squircle radius={TOP} className="m-item m-back m-title-only"><Icon icon={InformationCircleIcon} size={16} stroke={1.8} /><span className="lbl">{game.name}</span></Squircle>
            ) : (
              <Squircle as="button" type="button" radius={TOP} className="m-item m-back" onClick={() => setPage(null)}>
                <Icon icon={ArrowLeft01Icon} size={16} stroke={1.8} /><span className="lbl">{page === 'info' ? game.name : 'Controls'}</span>
              </Squircle>
            )}
            <div className="m-page">
              {page === 'controls' ? (CONTROLS[game.slug] ? <Controls list={CONTROLS[game.slug]} className="rows" /> : <p>{game.controlsNote || 'No controls listed yet. Most games show them on their start screen.'}</p>) : (
                <>
                  <div className="m-kinds">{game.categories.map(label).join(', ')}</div>
                  <p>{game.description || 'Nothing written about this game yet.'}</p>
                </>
              )}
            </div>
          </>
        ) : (
          <>
            {/* the game itself: a tap shows its info; the heart sits beside it */}
            <div className="m-game">
              <Squircle as="button" type="button" radius={TOP_LEFT} className="m-game-info" onClick={() => setPage('info')} aria-label={`About ${game.name}`}>
                <Thumb game={game} size={32} />
                <span className="m-game-text">
                  <span className="m-game-name lbl">{game.name}</span>
                  <span className="m-game-kinds lbl">{game.categories.slice(0, 2).map(label).join(' · ')}</span>
                </span>
              </Squircle>
              <button type="button" className={`m-fav${(signedIn ? favorite : demoOn) ? ' on' : ''}`} aria-pressed={signedIn ? favorite : undefined} aria-label={!signedIn ? 'Sign up to add to Favorites' : favorite ? 'Remove from Favorites' : 'Add to Favorites'}
                onClick={() => {
                  // favorites are kept with your account: without one, the heart asks you to sign up
                  if (!signedIn && likeDemo) { setPop((n) => n + 1); setDemoOn((v) => !v); return; }
                  if (!signedIn) { onClose?.(); window.dispatchEvent(new Event(SIGN_UP)); return; }
                  setPop((n) => n + 1); onFavorite(); toast(FavouriteIcon, favorite ? 'Removed from favorites' : 'Added to favorites', { game, look: favorite ? '' : 'heart' });
                }}>
                <Heart on={signedIn ? favorite : demoOn} pop={pop} />
              </button>
            </div>
            <div className="m-line" />
            {controls && <>
              <Item icon={controls.paused ? PlayIcon : PauseIcon} name={controls.paused ? 'Resume Game' : 'Pause Game'} onClick={controls.onPause} />
              {controls.onMute && <Item icon={controls.muted ? VolumeOffIcon : VolumeHighIcon} name={controls.muted ? 'Unmute' : 'Mute'} onClick={controls.onMute} />}
            </>}
            <Item icon={Refresh01Icon} name="Restart Game" onClick={onRestart} />
            <Item icon={GamepadDirectionalIcon} big name="Controls" className={`m-item${noControls ? ' m-off' : ''}`}
              aria-disabled={noControls || undefined} title={noControls ? 'No controls listed for this game' : undefined}
              onClick={() => { if (onControls) onControls(); else if (onShowControls) onShowControls(); }} />
            <Item icon={Link01Icon} name="Copy Link" onClick={copy} />
            {onTour && <Item icon={HelpCircleIcon} name="Show Walkthrough" onClick={onTour} />}
            {/* your own games in Julio's Emulator: the console's screen look (CRT, Game Boy screen, LCD) */}
            {filter && <div className="m-line" />}
            {filter && (
              <Item icon={Tv01Icon} name={filter.name === 'Screen filter' ? 'Screen Filter' : `${filter.name} Look`} role="switch" aria-checked={filter.on}
                aria-disabled={!filter.ready || undefined} onClick={() => { if (filter.ready) filter.onToggle(); }}>
                <Switch on={filter.on} />
              </Item>
            )}
            <div className="m-line" />
            <Item icon={reported ? Tick02Icon : Flag02Icon} name={reported ? 'Reported' : 'Report a Problem'} className="m-item m-quiet" radius={BOTTOM} aria-disabled={reported || undefined}
              onClick={() => { if (!reported) onReport(); }} />
          </>
        )}
            </motion.div>
          </AnimatePresence>
        </Fit>
      </Squircle>
    </motion.div>
  );
}
