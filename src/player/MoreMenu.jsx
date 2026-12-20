// The ... menu over a game: three buttons, then a plain list. Info and Controls
// open as a page of their own, with a way back. Pause and mute are at the top of
// the list, for games that can be paused and muted from here.
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft01Icon, FavouriteIcon, GameController01Icon, HelpCircleIcon, Flag02Icon, InformationCircleIcon, KeyboardIcon, Link01Icon, PauseIcon, PlayIcon, RefreshIcon, Sun03Icon, Tick02Icon, Tv01Icon,
  VolumeHighIcon, VolumeOffIcon,
} from '@hugeicons/core-free-icons';
import { toast } from '../components/Toast.jsx';
import { Icon, Squircle } from '../components/ui.jsx';
import CONTROLS from '../controls.js';
import Controls from './Controls.jsx';
import { label } from '../data.js';

// pops and throws off a few sparks, but only when it's just been pressed
function Heart({ on }) {
  const was = useRef(on);
  const [burst, setBurst] = useState(0);
  useEffect(() => { if (on && !was.current) setBurst((n) => n + 1); was.current = on; }, [on]);
  return (
    <span className="m-heart">
      <motion.span key={`${on}${burst}`} style={{ display: 'flex' }} initial={burst ? { scale: on ? 0.4 : 0.8 } : false}
        animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 520, damping: on ? 12 : 24 }}>
        <Icon icon={FavouriteIcon} size={22} fill={on ? 'currentColor' : 'none'} />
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

function Tile({ icon, name, on, ...rest }) {
  return (
    <button type="button" className={`m-tile${on ? ' on' : ''}`} {...rest}>
      {icon === FavouriteIcon ? <Heart on={on} /> : <Icon icon={icon} size={22} />}<span>{name}</span>
    </button>
  );
}
function Item({ icon, name, children, ...rest }) {
  return (
    <Squircle as="button" type="button" radius={10} className="m-item" {...rest}>
      <Icon icon={icon} size={18} /><span className="lbl">{name}</span>{children}
    </Squircle>
  );
}

export default function MoreMenu({ game, side, favorite, onFavorite, ambient, onAmbient, filter, onRestart, onReport, controls, onControls, onTour, onscreen, startPage = null }) {
  const [page, setPage] = useState(startPage);  // 'controls' | 'info' | null
  const [reported, setReported] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/play/${encodeURIComponent(game.counts || game.slug)}`);
      toast(Link01Icon, 'Link copied', { game, look: 'good' });
    } catch { toast(Link01Icon, 'Couldn’t copy the link', { game, look: 'bad' }); }
  };
  return (
    <motion.div
      className="menu-wrap more-menu"
      initial={{ opacity: 0, scale: 0.95, y: side ? 5 : -5 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
      transition={{ type: 'spring', stiffness: 560, damping: 38 }}
    >
      <Squircle radius={16} className="m-menu" border="#2a2b31">
        {page ? (
          <>
            {startPage && page === startPage ? (
              <div className="m-item m-back m-title-only"><Icon icon={InformationCircleIcon} size={18} /><span className="lbl">{game.name}</span></div>
            ) : (
              <Squircle as="button" type="button" radius={10} className="m-item m-back" onClick={() => setPage(null)}>
                <Icon icon={ArrowLeft01Icon} size={18} /><span className="lbl">{page === 'info' ? game.name : 'Controls'}</span>
              </Squircle>
            )}
            <div className="m-page">
              {page === 'controls' ? (CONTROLS[game.slug] ? <Controls list={CONTROLS[game.slug]} className="rows" /> : <p>No controls listed yet. Most games show them on their start screen.</p>) : (
                <>
                  <div className="m-kinds">{game.categories.map(label).join(', ')}</div>
                  <p>{game.description || 'Nothing written about this game yet.'}</p>
                </>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="m-tiles">
              <Tile icon={FavouriteIcon} name={favorite ? 'Favorited' : 'Favorite'} on={favorite} aria-pressed={favorite} onClick={() => { onFavorite(); toast(FavouriteIcon, favorite ? 'Removed from favorites' : 'Added to favorites', { game, look: favorite ? '' : 'heart' }); }} />
              <Tile icon={InformationCircleIcon} name="Info" onClick={() => setPage('info')} />
              <Tile icon={KeyboardIcon} name="Controls" onClick={() => (onControls ? onControls() : setPage('controls'))} />
            </div>
            <div className="m-line" />
            {controls && <>
              <Item icon={controls.paused ? PlayIcon : PauseIcon} name={controls.paused ? 'Resume game' : 'Pause game'} onClick={controls.onPause} />
              <Item icon={controls.muted ? VolumeOffIcon : VolumeHighIcon} name={controls.muted ? 'Unmute' : 'Mute'} onClick={controls.onMute} />
            </>}
            <Item icon={RefreshIcon} name="Restart game" onClick={onRestart} />
            <Item icon={Link01Icon} name="Copy link" onClick={copy} />
            {onTour && <Item icon={HelpCircleIcon} name="Show the walkthrough" onClick={onTour} />}
            {/* phones and tablets: the buttons on the screen */}
            {onscreen && (
              <Item icon={GameController01Icon} name="On-screen controls" role="switch" aria-checked={onscreen.on} onClick={onscreen.onToggle}>
                <Squircle as="span" radius={11} className={`p-switch small${onscreen.on ? ' on' : ''}`} aria-hidden="true">
                  <span className="p-knob"><Squircle as="span" radius={8.5} /></span>
                </Squircle>
              </Item>
            )}
            <Item icon={Sun03Icon} name="Ambient mode" role="switch" aria-checked={ambient} onClick={onAmbient}>
              <Squircle as="span" radius={11} className={`p-switch small${ambient ? ' on' : ''}`} aria-hidden="true">
                <span className="p-knob"><Squircle as="span" radius={8.5} /></span>
              </Squircle>
            </Item>
            {/* your own games in Julio's Emulator: the console's screen look (CRT, Game Boy screen, LCD) */}
            {filter && (
              <Item icon={Tv01Icon} name={filter.name === 'Screen filter' ? 'Screen filter' : `${filter.name} look`} role="switch" aria-checked={filter.on}
                aria-disabled={!filter.ready || undefined} onClick={() => { if (filter.ready) filter.onToggle(); }}>
                <Squircle as="span" radius={11} className={`p-switch small${filter.on ? ' on' : ''}`} aria-hidden="true">
                  <span className="p-knob"><Squircle as="span" radius={8.5} /></span>
                </Squircle>
              </Item>
            )}
            <div className="m-line" />
            <Item icon={reported ? Tick02Icon : Flag02Icon} name={reported ? 'Reported' : 'Report a problem'} aria-disabled={reported || undefined}
              onClick={() => { if (!reported) { onReport(); setReported(true); toast(Flag02Icon, 'Game reported, thanks', { game }); } }} />
          </>
        )}
      </Squircle>
    </motion.div>
  );
}
