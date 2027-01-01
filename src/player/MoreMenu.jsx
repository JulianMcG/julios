// The ... menu over a game. It opens on the game itself (its icon, name and kinds, a
// tap away from its info) with the heart beside it, then what you can do with the game,
// most used first, and last, in small type, a way to report a problem.
//
// It's drawn with the site's own parts, so it reads as a sibling of the Favorites panel
// that opens from the nav: the same 24px squircle, surface, edge and spring, opening
// out of the button that opened it. Rows are concentric with it (24 - 6 = 18), icons are
// the control pill's (20, stroke 1.8), words are sentence case like the rest of the site.
//
// Three designs share all of that (the preview's switcher picks one; see MenuDesigns.jsx):
//   a  List:  the game, then one list of commands
//   b  Tiles: the game, then the everyday commands as a row of tiles, like the
//             account panel's tabs, and the rest as a list
//   c  Cover: the game on its own blurred cover, like the account panel's banner,
//             then one list
import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft01Icon, FavouriteIcon, HelpCircleIcon, Flag02Icon, KeyboardIcon, Link01Icon, PauseIcon, PlayIcon, Refresh01Icon, Tick02Icon, Tv01Icon,
  VolumeHighIcon, VolumeOffIcon, UserAdd01Icon,
} from '@hugeicons/core-free-icons';
import { toast } from '../components/Toast.jsx';
import { Icon, Squircle } from '../components/ui.jsx';
import { SIGN_UP } from '../components/Welcome.jsx';
import CONTROLS from '../controls.js';
import Controls from './Controls.jsx';
import { label } from '../data.js';
import { Thumb } from '../components/GameCard.jsx';

export const MENU_RADIUS = 24;        // the Favorites panel's
const PAD = 6;
const ROW_RADIUS = MENU_RADIUS - PAD; // concentric with the menu
const ICON = 20, STROKE = 1.8;        // the control pill's icons, right above the menu
// the Favorites panel's spring, so the two popovers open the same way
const SPRING = { type: 'spring', stiffness: 700, damping: 40 };
const PAGE = { type: 'spring', stiffness: 520, damping: 44 };

// pops and throws off a few sparks, but only when it's just been pressed
function Heart({ on, size = 20 }) {
  const was = useRef(on);
  const [burst, setBurst] = useState(0);
  useEffect(() => { if (on && !was.current) setBurst((n) => n + 1); was.current = on; }, [on]);
  return (
    <span className="m-heart">
      <motion.span key={`${on}${burst}`} style={{ display: 'flex' }} initial={burst ? { scale: on ? 0.4 : 0.8 } : false}
        animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 520, damping: on ? 12 : 24 }}>
        <Icon icon={FavouriteIcon} size={size} stroke={STROKE} fill={on ? 'currentColor' : 'none'} />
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

const Row = forwardRef(function Row({ icon, name, children, className = '', ...rest }, ref) {
  return (
    <Squircle ref={ref} as="button" type="button" radius={ROW_RADIUS} className={`m-item ${className}`} {...rest}>
      <Icon icon={icon} size={ICON} stroke={STROKE} /><span className="lbl">{name}</span>{children}
    </Squircle>
  );
});
const Tile = ({ icon, name, ...rest }) => (
  <Squircle as="button" type="button" radius={ROW_RADIUS} className="m-tile" {...rest}>
    <Icon icon={icon} size={ICON} stroke={STROKE} /><span className="lbl">{name}</span>
  </Squircle>
);
// the account panel's switch, in its small size
const Switch = ({ on }) => (
  <Squircle as="span" radius={11} className={`p-switch small${on ? ' on' : ''}`} aria-hidden="true">
    <span className="p-knob"><Squircle as="span" radius={8.5} /></span>
  </Squircle>
);

// grows and shrinks to fit what's in it (a page of info, or back to the commands)
function Fit({ children }) {
  const inner = useRef(null);
  const [h, setH] = useState('auto');
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <motion.div className="m-fit" initial={false} animate={{ height: h }} transition={PAGE}>
      <div ref={inner} className="m-fit-in">{children}</div>
    </motion.div>
  );
}

export default function MoreMenu({
  design = 'a', game, signedIn, favorite, onFavorite, filter, onRestart, onReport, reported,
  onControls, onShowControls, onTour, controls, startPage = null, onClose,
}) {
  const [page, setPage] = useState(startPage);  // 'info' | 'controls' | null
  const dir = useRef(1);
  const go = (p) => { dir.current = p ? 1 : -1; setPage(p); };
  // (switching designs in the preview crossfades in place, with no slide)
  const shown = useRef(design);
  if (shown.current !== design) { shown.current = design; dir.current = 0; }
  // Controls shows the game's controls again along the bottom, as when it opened (your
  // own emulated games open their controls menu instead). A game with none listed has no
  // Controls here: a button that can't do anything is only clutter.
  const hasControls = !!(onControls || onShowControls);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/play/${encodeURIComponent(game.counts || game.slug)}`);
      toast(Link01Icon, 'Link copied', { game, look: 'good' });
    } catch { toast(Link01Icon, 'Couldn’t copy the link', { game, look: 'bad' }); }
  };
  // favorites are kept with your account, so without one, the heart asks you to sign up
  const heart = () => {
    if (!signedIn) {
      onClose?.();
      toast(UserAdd01Icon, 'Sign up to keep favorites', { game });
      window.dispatchEvent(new Event(SIGN_UP));
      return;
    }
    onFavorite();
    toast(FavouriteIcon, favorite ? 'Removed from favorites' : 'Added to favorites', { game, look: favorite ? '' : 'heart' });
  };
  const faved = favorite && signedIn;
  const kinds = game.categories.slice(0, 2).map(label).join(' · ');
  const heartBtn = (
    <button type="button" className={`m-fav${faved ? ' on' : ''}`} aria-pressed={signedIn ? favorite : undefined}
      aria-label={!signedIn ? 'Sign up to add to Favorites' : favorite ? 'Remove from Favorites' : 'Add to Favorites'}
      title={signedIn ? undefined : 'Sign up to keep favorites'} onClick={heart}>
      <Heart on={faved} />
    </button>
  );

  // the commands, most used first
  const play = [
    controls && { key: 'pause', icon: controls.paused ? PlayIcon : PauseIcon, name: controls.paused ? 'Resume' : 'Pause', onClick: controls.onPause },
    controls?.onMute && { key: 'mute', icon: controls.muted ? VolumeOffIcon : VolumeHighIcon, name: controls.muted ? 'Unmute' : 'Mute', onClick: controls.onMute },
    { key: 'restart', icon: Refresh01Icon, name: 'Restart', long: 'Restart game', onClick: onRestart },
    hasControls && { key: 'controls', icon: KeyboardIcon, name: 'Controls', onClick: () => (onControls ? onControls() : onShowControls()) },
    { key: 'link', icon: Link01Icon, name: 'Copy link', onClick: copy },
    onTour && { key: 'tour', icon: HelpCircleIcon, name: 'Show walkthrough', noTile: true, onClick: onTour },
  ].filter(Boolean);
  // tiles sit four to a row at most; whatever doesn't fit stays in the list
  const tiles = design === 'b' ? play.filter((x) => !x.noTile).slice(0, 4) : [];
  const rows = play.filter((x) => !tiles.includes(x));

  const gameText = (
    <span className="m-game-text">
      <span className="m-game-name lbl">{game.name}</span>
      <span className="m-game-kinds lbl">{kinds}</span>
    </span>
  );
  const head = design === 'c' ? (
    <div className="m-cover">
      <div className="m-cover-sky" aria-hidden="true">{(game.banner || game.icon) && <img src={game.banner || game.icon} alt="" />}</div>
      <Squircle as="button" type="button" radius={ROW_RADIUS} className="m-cover-game" onClick={() => go('info')} aria-label={`About ${game.name}`}>
        <Thumb game={game} size={56} />{gameText}
      </Squircle>
      <div className="m-cover-fav">{heartBtn}</div>
    </div>
  ) : (
    <div className="m-game">
      <Squircle as="button" type="button" radius={ROW_RADIUS} className="m-game-info" onClick={() => go('info')} aria-label={`About ${game.name}`}>
        <Thumb game={game} size={40} />{gameText}
      </Squircle>
      {heartBtn}
    </div>
  );

  const main = (
    <>
      {head}
      {tiles.length > 0 && (
        <div className="m-tiles" style={{ gridTemplateColumns: `repeat(${tiles.length}, 1fr)` }}>
          {tiles.map((x) => <Tile key={x.key} icon={x.icon} name={x.name} onClick={x.onClick} />)}
        </div>
      )}
      {(rows.length > 0 || filter) && (
        <div className="m-list">
          {rows.map((x) => <Row key={x.key} icon={x.icon} name={x.long || x.name} onClick={x.onClick} />)}
          {/* your own games in Julio's Emulator: the console's screen look (CRT, Game Boy screen, LCD) */}
          {filter && (
            <Row icon={Tv01Icon} name={filter.name === 'Screen filter' ? 'Screen filter' : `${filter.name} look`} role="switch" aria-checked={filter.on}
              aria-disabled={!filter.ready || undefined} onClick={() => { if (filter.ready) filter.onToggle(); }}>
              <Switch on={filter.on} />
            </Row>
          )}
        </div>
      )}
      {/* last and small: it's for when something's wrong, not for every visit */}
      <div className="m-foot">
        <button type="button" className="m-report" disabled={reported} onClick={onReport}>
          <Icon icon={reported ? Tick02Icon : Flag02Icon} size={15} stroke={STROKE} />
          <span className="lbl">{reported ? 'Reported, thanks' : 'Report a problem'}</span>
        </button>
      </div>
    </>
  );

  const sub = page && (
    <>
      {startPage && page === startPage ? (
        <div className="m-page-head"><span className="lbl">{game.name}</span></div>
      ) : (
        <Squircle as="button" type="button" radius={ROW_RADIUS} className="m-item m-back" onClick={() => go(null)}>
          <Icon icon={ArrowLeft01Icon} size={ICON} stroke={STROKE} /><span className="lbl">{page === 'info' ? game.name : 'Controls'}</span>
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
  );

  return (
    <motion.div
      className={`menu-wrap more-menu m-${design}`}
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.12, ease: [0.4, 0, 1, 1] } }}
      transition={SPRING}
    >
      <Squircle radius={MENU_RADIUS} className="m-menu" border="#202228" aria-label={`${game.name} options`}>
        <Fit>
          <AnimatePresence mode="popLayout" initial={false} custom={dir.current}>
            <motion.div
              key={`${page || 'main'}-${design}`}
              className="m-slide"
              custom={dir.current}
              variants={{
                in: (d) => ({ opacity: 0, x: 24 * d }),
                on: { opacity: 1, x: 0 },
                out: (d) => ({ opacity: 0, x: -24 * d }),
              }}
              initial="in" animate="on" exit="out"
              transition={{ ...PAGE, opacity: { duration: 0.16 } }}
            >
              {page ? sub : main}
            </motion.div>
          </AnimatePresence>
        </Fit>
      </Squircle>
    </motion.div>
  );
}
