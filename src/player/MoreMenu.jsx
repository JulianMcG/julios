// The ... menu over a game. It opens on the game itself (its icon, name and kinds, a
// tap away from its info) with the heart beside it, then short groups of commands,
// most used first: playing it, sharing and help, how it looks, and last, reporting a
// problem. Info and Controls open as a page of their own, with a way back. Pause and
// mute join the first group for games that can be paused and muted from here.
import { forwardRef, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { motion } from 'motion/react';
import {
  ArrowLeft01Icon, ArrowRight01Icon, FavouriteIcon, HelpCircleIcon, Flag02Icon, InformationCircleIcon, KeyboardIcon, Link01Icon, PauseIcon, PlayIcon, Refresh01Icon, Tick02Icon, Tv01Icon,
  VolumeHighIcon, VolumeOffIcon,
} from '@hugeicons/core-free-icons';
import { toast } from '../components/Toast.jsx';
import { Icon, Squircle } from '../components/ui.jsx';
import CONTROLS from '../controls.js';
import Controls from './Controls.jsx';
import { label } from '../data.js';
import { Thumb } from '../components/GameCard.jsx';

// pops and throws off a few sparks, but only when it's just been pressed
function Heart({ on }) {
  const was = useRef(on);
  const [burst, setBurst] = useState(0);
  useEffect(() => { if (on && !was.current) setBurst((n) => n + 1); was.current = on; }, [on]);
  return (
    <span className="m-heart">
      <motion.span key={`${on}${burst}`} style={{ display: 'flex' }} initial={burst ? { scale: on ? 0.4 : 0.8 } : false}
        animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 520, damping: on ? 12 : 24 }}>
        <Icon icon={FavouriteIcon} size={18} stroke={2} fill={on ? 'currentColor' : 'none'} />
      </motion.span>
      {on && burst > 0 && (
        <span key={burst} aria-hidden="true">
          <motion.span className="m-ring" initial={{ scale: 0.2, opacity: 0.8 }} animate={{ scale: 1, opacity: 0 }} transition={{ duration: 0.45, ease: 'easeOut' }} />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const a = (i / 8) * Math.PI * 2 + 0.4, far = i % 2 ? 21 : 26;
            return <motion.span key={i} className="m-burst" initial={{ x: 0, y: 0, scale: 1, opacity: 1 }} animate={{ x: Math.cos(a) * far, y: Math.sin(a) * far, scale: 0.2, opacity: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} />;
          })}
        </span>
      )}
    </span>
  );
}

// the menu's corners are 18 and it's padded 6, so its rows' corners are 12
const ROW_RADIUS = 12;
const Item = forwardRef(function Item({ icon, name, children, ...rest }, ref) {
  return (
    <Squircle ref={ref} as="button" type="button" radius={ROW_RADIUS} className="m-item" {...rest}>
      <Icon icon={icon} size={16} stroke={2} /><span className="lbl">{name}</span>{children}
    </Squircle>
  );
});
const Switch = ({ on }) => (
  <Squircle as="span" radius={11} className={`p-switch small${on ? ' on' : ''}`} aria-hidden="true">
    <span className="p-knob"><Squircle as="span" radius={8.5} /></span>
  </Squircle>
);

export default function MoreMenu({ game, side, favorite, onFavorite, ambient, onAmbient, filter, onRestart, onReport, controls, onControls, onTour, startPage = null }) {
  const [page, setPage] = useState(startPage);  // 'controls' | 'info' | null
  const [reported, setReported] = useState(false);
  // Controls opens beside the menu as you point at it, like a submenu on a Mac. It opens
  // to the right, where its arrow points, unless there's no room there; then it opens to
  // the left and the arrow turns to point that way. While it's open, moving toward it
  // (inside the triangle from the pointer to the submenu's near edge) keeps it open even
  // across the rows below; moving anywhere else closes it at once.
  const [sub, setSub] = useState(false);
  const [subTop, setSubTop] = useState(0);
  const [toLeft, setToLeft] = useState(false);
  const ctlRow = useRef(null);
  const subEl = useRef(null);
  const opening = useRef(0);
  const closing = useRef(0);
  const last = useRef(null);       // the pointer's last place on the Controls row
  const stop = () => { clearTimeout(opening.current); clearTimeout(closing.current); closing.current = 0; };
  const open = () => {
    const row = ctlRow.current;
    if (!row) return;
    const r = row.getBoundingClientRect();
    setToLeft(false);   // always to the right, where its arrow points
    setSubTop(row.offsetTop);
    setSub(true);
  };
  const enterRow = (e) => { last.current = { x: e.clientX, y: e.clientY }; stop(); if (!sub) opening.current = setTimeout(open, 60); };
  const close = () => { stop(); setSub(false); };
  useEffect(() => stop, []);
  // is the pointer heading for the submenu? (inside the triangle from where it left the
  // row to the submenu's near top and bottom corners)
  const towardSub = (x, y) => {
    const p = last.current, el = subEl.current;
    if (!p || !el) return false;
    const r = el.getBoundingClientRect();
    const ex = toLeft ? r.right : r.left;
    const a = [p.x, p.y], b = [ex, r.top - 8], c = [ex, r.bottom + 8];
    const side = (p1, p2, q) => (q[0] - p2[0]) * (p1[1] - p2[1]) - (p1[0] - p2[0]) * (q[1] - p2[1]);
    const q = [x, y], d1 = side(q, a, b), d2 = side(q, b, c), d3 = side(q, c, a);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  };
  const onMove = (e) => {
    if (!sub) return;
    const t = e.target;
    if (ctlRow.current?.contains(t)) { last.current = { x: e.clientX, y: e.clientY }; stop(); return; }
    if (subEl.current?.contains(t)) { stop(); return; }
    if (towardSub(e.clientX, e.clientY)) {
      if (!closing.current) closing.current = setTimeout(close, 300);   // stalled on the way: give up
    } else close();
  };
  const hasSub = !onControls;   // your own emulated games have a controls menu of their own
  // a game with nothing written about its controls: the row is there, greyed out
  const noControls = hasSub && !CONTROLS[game.slug] && !game.controlsNote;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/play/${encodeURIComponent(game.counts || game.slug)}`);
      toast(Link01Icon, 'Link copied', { game, look: 'good' });
    } catch { toast(Link01Icon, 'Couldn’t copy the link', { game, look: 'bad' }); }
  };
  return (
    <motion.div
      className="menu-wrap more-menu"
      initial={{ opacity: 0, scale: 0.97, y: side ? 3 : -3 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.08 } }}
      transition={{ duration: 0.13, ease: [0.2, 0.8, 0.2, 1] }}
      onPointerMove={onMove}
      onPointerLeave={(e) => { if (!subEl.current?.contains(e.relatedTarget)) { clearTimeout(opening.current); if (sub) { stop(); closing.current = setTimeout(close, 300); } } }}
    >
      <Squircle radius={18} className="m-menu" border="#2a2b31">
        {page ? (
          <>
            {startPage && page === startPage ? (
              <div className="m-item m-back m-title-only"><Icon icon={InformationCircleIcon} size={16} stroke={2} /><span className="lbl">{game.name}</span></div>
            ) : (
              <Squircle as="button" type="button" radius={ROW_RADIUS} className="m-item m-back" onClick={() => setPage(null)}>
                <Icon icon={ArrowLeft01Icon} size={16} stroke={2} /><span className="lbl">{page === 'info' ? game.name : 'Controls'}</span>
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
              <Squircle as="button" type="button" radius={ROW_RADIUS} className="m-game-info" onClick={() => setPage('info')} aria-label={`About ${game.name}`}>
                <Thumb game={game} size={36} />
                <span className="m-game-text">
                  <span className="m-game-name lbl">{game.name}</span>
                  <span className="m-game-kinds lbl">{game.categories.slice(0, 2).map(label).join(' · ')}</span>
                </span>
              </Squircle>
              <button type="button" className={`m-fav${favorite ? ' on' : ''}`} aria-pressed={favorite} aria-label={favorite ? 'Remove from Favorites' : 'Add to Favorites'}
                onClick={() => { onFavorite(); toast(FavouriteIcon, favorite ? 'Removed from favorites' : 'Added to favorites', { game, look: favorite ? '' : 'heart' }); }}>
                <Heart on={favorite} />
              </button>
            </div>
            <div className="m-line" />
            {controls && <>
              <Item icon={controls.paused ? PlayIcon : PauseIcon} name={controls.paused ? 'Resume Game' : 'Pause Game'} onClick={controls.onPause} />
              {controls.onMute && <Item icon={controls.muted ? VolumeOffIcon : VolumeHighIcon} name={controls.muted ? 'Unmute' : 'Mute'} onClick={controls.onMute} />}
            </>}
            <Item icon={Refresh01Icon} name="Restart Game" onClick={onRestart} />
            <Item icon={KeyboardIcon} name="Controls" ref={ctlRow} className={`m-item${sub ? ' open' : ''}${noControls ? ' m-off' : ''}`}
              aria-haspopup={hasSub && !noControls ? 'menu' : undefined} aria-expanded={hasSub && !noControls ? sub : undefined}
              aria-disabled={noControls || undefined} title={noControls ? 'No controls listed for this game' : undefined}
              onPointerEnter={hasSub && !noControls ? enterRow : undefined}
              onPointerLeave={hasSub ? () => clearTimeout(opening.current) : undefined}
              onClick={() => { if (noControls) return; if (onControls) onControls(); else if (sub) close(); else { stop(); open(); } }}>
              <Icon icon={toLeft && sub ? ArrowLeft01Icon : ArrowRight01Icon} size={14} stroke={2} className="m-more" />
            </Item>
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
            <Item icon={reported ? Tick02Icon : Flag02Icon} name={reported ? 'Reported' : 'Report a Problem'} className="m-item m-quiet" aria-disabled={reported || undefined}
              onClick={() => { if (!reported) { onReport(); setReported(true); toast(Flag02Icon, 'Game reported, thanks', { game }); } }} />
          </>
        )}
      </Squircle>
      <AnimatePresence>
        {sub && !page && (
          <motion.div ref={subEl} className={`m-sub${toLeft ? ' left' : ' right'}`} style={{ top: subTop - 6 }}
            initial={{ opacity: 0, x: toLeft ? 4 : -4 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, transition: { duration: 0.06 } }}
            transition={{ duration: 0.1, ease: [0.2, 0.8, 0.2, 1] }}
            onPointerEnter={stop} onPointerMove={(e) => { e.stopPropagation(); stop(); }}
            onPointerLeave={(e) => { if (!e.currentTarget.parentElement?.contains(e.relatedTarget)) { stop(); closing.current = setTimeout(close, 300); } }}
            role="menu" aria-label="Controls">
            <Squircle radius={18} className="m-menu m-sub-menu" border="#2a2b31">
              {CONTROLS[game.slug] ? <Controls list={CONTROLS[game.slug]} className="rows" /> : <p>{game.controlsNote || 'No controls listed yet. Most games show them on their start screen.'}</p>}
            </Squircle>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
