// The ... menu over a game.
//
// It isn't a new kind of thing: it's the control pill's own material. It grows out of the
// ... button (starting as that button's highlight, the same 10% fill) into a panel with the
// pill's radius (22), padding (5) and edge, and its rows are the pill's buttons stretched
// wide: radius 17 (22 - 5), the same 10% fill under the pointer. Closing, it shrinks back
// into the button. No icons on the rows, like the nav and the account panel's rows: words
// only, sentence case.
//
// On top, the game the way the Favorites panel heads itself (name, then kinds in grey on
// the same line) with a heart shaped like a pill button. Then what you can do, most used
// first. Last, smaller, a way to report a problem, which opens its own popup.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useTransform } from 'motion/react';
import { ArrowLeft01Icon, FavouriteIcon, Link01Icon, UserAdd01Icon } from '@hugeicons/core-free-icons';
import { toast } from '../components/Toast.jsx';
import { Icon, Squircle } from '../components/ui.jsx';
import { SIGN_UP } from '../components/Welcome.jsx';
import CONTROLS from '../controls.js';
import Controls from './Controls.jsx';
import { label } from '../data.js';
import { useReduced } from '../motion.js';

const RADIUS = 22;            // the control pill's
const ROW = RADIUS - 5;       // its buttons'
const WIDTH = 256;
const FILL = '#313137';       // the ... button's highlight (10% white on the pill)
const SHEET = '#1a1a20';      // the pill (the player is always dark)
const GROW = { type: 'spring', stiffness: 520, damping: 42, mass: 0.9 };
const SHRINK = { type: 'spring', stiffness: 700, damping: 50 };

// pops and throws off a few sparks, but only when it's just been pressed
function Heart({ on }) {
  const was = useRef(on);
  const [burst, setBurst] = useState(0);
  useEffect(() => { if (on && !was.current) setBurst((n) => n + 1); was.current = on; }, [on]);
  return (
    <span className="m-heart">
      <motion.span key={`${on}${burst}`} style={{ display: 'flex' }} initial={burst ? { scale: on ? 0.4 : 0.8 } : false}
        animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 520, damping: on ? 12 : 24 }}>
        <Icon icon={FavouriteIcon} size={20} fill={on ? 'currentColor' : 'none'} />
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

const Row = ({ children, className = '', ...rest }) => (
  <Squircle as="button" type="button" radius={ROW} className={`mm-row ${className}`} {...rest}>{children}</Squircle>
);
// the account panel's switch, in its small size
const Switch = ({ on }) => (
  <Squircle as="span" radius={11} className={`p-switch small${on ? ' on' : ''}`} aria-hidden="true">
    <span className="p-knob"><Squircle as="span" radius={8.5} /></span>
  </Squircle>
);

export default function MoreMenu({
  game, side, glow, signedIn, favorite, onFavorite, filter, onRestart, onReport, reported,
  onControls, onShowControls, onTour, controls, startPage = null, onClose,
}) {
  const calm = useReduced();
  const wrap = useRef(null);
  const measure = useRef(null);
  const inner = useRef(null);
  const [page, setPage] = useState(startPage);   // 'info' | null
  const [h, setH] = useState(null);              // the content's height, which the sheet follows
  const [from, setFrom] = useState(null);        // where the button is, to grow from and shrink into
  // the sheet moves from the button to its place; what's in it is held still against that
  // move, so it stays where it'll end up and the growing sheet uncovers it
  const x = useMotionValue(0), y = useMotionValue(0);
  const backX = useTransform(x, (v) => -v), backY = useTransform(y, (v) => -v);

  // before the first paint: how tall it'll be, and where the button that opened it is
  useLayoutEffect(() => {
    const height = measure.current.offsetHeight;
    wrap.current.style.height = `${height}px`;
    const box = wrap.current.getBoundingClientRect();
    const btn = wrap.current.parentElement?.querySelector(startPage ? '.ctl-pill button.on' : '.ctl-pill [data-tour="more"]')?.getBoundingClientRect();
    const f = btn ? { x: btn.left - box.left, y: btn.top - box.top, width: btn.width, height: btn.height } : { x: 0, y: 0, width: WIDTH, height };
    x.set(calm ? 0 : f.x); y.set(calm ? 0 : f.y);
    setH(height); setFrom(f);
  }, []);
  // and from then on, keep up with it (the info page is taller)
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [from]);

  // A game with no controls listed has no Controls here: a button that can't do anything is clutter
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
  const kinds = game.categories.slice(0, 2).map(label).join(', ');

  const main = (
    <>
      <div className="mm-head">
        <span className="mm-words">
          <span className="mm-title lbl">{game.name}</span>
          <span className="mm-kinds lbl">{kinds}</span>
        </span>
        <Squircle as="button" type="button" radius={ROW} className={`mm-fav${faved ? ' on' : ''}`} onClick={heart}
          aria-pressed={signedIn ? favorite : undefined} title={signedIn ? undefined : 'Sign up to keep favorites'}
          aria-label={!signedIn ? 'Sign up to add to Favorites' : favorite ? 'Remove from Favorites' : 'Add to Favorites'}>
          <Heart on={faved} />
        </Squircle>
      </div>
      {controls && <Row onClick={controls.onPause}><span className="lbl">{controls.paused ? 'Resume' : 'Pause'}</span></Row>}
      {controls?.onMute && <Row onClick={controls.onMute}><span className="lbl">{controls.muted ? 'Unmute' : 'Mute'}</span></Row>}
      <Row onClick={onRestart}><span className="lbl">Restart game</span></Row>
      {hasControls && <Row onClick={() => (onControls ? onControls() : onShowControls())}><span className="lbl">Controls</span></Row>}
      <Row onClick={copy}><span className="lbl">Copy link</span></Row>
      {onTour && <Row onClick={onTour}><span className="lbl">Show walkthrough</span></Row>}
      {/* your own games in Julio's Emulator: the console's screen look (CRT, Game Boy screen, LCD) */}
      {filter && (
        <Row role="switch" aria-checked={filter.on} aria-disabled={!filter.ready || undefined} onClick={() => { if (filter.ready) filter.onToggle(); }}>
          <span className="lbl">{filter.name === 'Screen filter' ? 'Screen filter' : `${filter.name} look`}</span><Switch on={filter.on} />
        </Row>
      )}
      <Row onClick={() => setPage('info')}><span className="lbl">About this game</span></Row>
      {/* last, and smaller: it's for when something's wrong */}
      <button type="button" className="mm-report" disabled={reported} onClick={onReport}>
        <span className="lbl">{reported ? 'Reported. Thanks!' : 'Report a problem'}</span>
      </button>
    </>
  );
  const info = (
    <>
      {startPage ? <div className="mm-head"><span className="mm-title lbl">{game.name}</span></div> : (
        <Row className="mm-back" onClick={() => setPage(null)}><Icon icon={ArrowLeft01Icon} size={18} /><span className="lbl">{game.name}</span></Row>
      )}
      <div className="mm-page">
        <div className="mm-kinds">{game.categories.map(label).join(', ')}</div>
        <p>{game.description || 'Nothing written about this game yet.'}</p>
      </div>
    </>
  );
  const shown = page ? info : main;

  const open = { x: 0, y: 0, width: WIDTH, height: h ?? 0, backgroundColor: SHEET, opacity: 1 };
  const shut = from ? { x: from.x, y: from.y, width: from.width, height: from.height, backgroundColor: FILL, opacity: 1 } : {};
  return (
    <motion.div ref={wrap} className={`menu-wrap more-menu${side ? ' side' : ''}`} style={{ width: WIDTH, height: h ?? undefined }}
      exit={{ opacity: 1, transition: { duration: calm ? 0.12 : 0.32 } }}>
      {!from ? (
        // (measured once, unseen, before the first paint)
        <div ref={measure} className="mm-in mm-measure" style={{ width: WIDTH }} aria-hidden="true">{shown}</div>
      ) : (
        // the sheet: the pill's material, growing out of the button and back into it
        <Squircle
          as={motion.div} radius={RADIUS} className="mm-sheet" border={glow ? '#ffffff' : '#202228'} borderOpacity={glow ? 0.05 : 1}
          style={{ x, y }}
          initial={calm ? { ...open, opacity: 0 } : shut}
          animate={open}
          exit={calm ? { opacity: 0, transition: { duration: 0.12 } } : { ...shut, transition: SHRINK }}
          transition={calm ? { duration: 0.15 } : GROW}
        >
          <motion.div
            ref={inner} className="mm-in" style={{ width: WIDTH, x: backX, y: backY }}
            initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.2, delay: calm ? 0 : 0.06 } }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div key={page || 'main'} className="mm-page-wrap"
                initial={{ opacity: 0, x: page ? 20 : -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: page ? -20 : 20 }}
                transition={{ ...GROW, opacity: { duration: 0.14 } }}>
                {shown}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </Squircle>
      )}
    </motion.div>
  );
}
