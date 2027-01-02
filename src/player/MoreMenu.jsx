// The ... menu over a game. It opens on the game itself (its icon, name and kinds, a
// tap away from its info) with the heart beside it, then short groups of commands,
// most used first: playing it, sharing and help, how it looks, and last, reporting a
// problem. Info and Controls open as a page of their own, with a way back. Pause and
// mute join the first group for games that can be paused and muted from here.
// Controls shows the game's controls along the bottom again.
import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, PresenceContext, motion, useReducedMotionConfig } from 'motion/react';
import {
  ArrowLeft01Icon, FavouriteIcon, Loading03Icon, HelpCircleIcon, Flag02Icon, InformationCircleIcon, GamepadDirectionalIcon, Link01Icon, PauseIcon, PlayIcon, Refresh01Icon, Tick02Icon, Tv01Icon, UserAdd01Icon,
  VolumeHighIcon, VolumeOffIcon,
} from '@hugeicons/core-free-icons';
import { SIGN_UP } from '../components/Welcome.jsx';
import { Face } from '../components/Friends.jsx';
import { invite, useFriends, watch } from '../friends.js';
import { toast } from '../components/Toast.jsx';
import { Icon, Name, Squircle } from '../components/ui.jsx';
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
//
// The little animations inside the menu sit in `Fresh`: the menu's pages are in an
// AnimatePresence that skips its first page's entrance, and that tells anything animated that
// mounts later on that page to skip its start and jump to its end, which is why the like
// animation never showed. Inside `Fresh` they play from the start.
const Fresh = ({ children }) => <PresenceContext.Provider value={null}>{children}</PresenceContext.Provider>;
const DOT_COLORS = ['#ff5c72', '#ff8a5c', '#ffc857', '#5cd6a8', '#5ab0ff', '#a98bff', '#ff7ad1'];
const DOTS = DOT_COLORS.flatMap((color, i) => {
  const a = (i / DOT_COLORS.length) * Math.PI * 2 - Math.PI / 2;
  return [
    { color, a, size: 4.5, far: 21 },
    { color, a: a + 0.32, size: 3, far: 16 },
  ];
});
function Heart({ on, pop }) {
  const calm = useReducedMotionConfig();
  const burst = calm ? 0 : pop;
  const popping = on && burst > 0;
  return (
    <Fresh>
    <span className="m-heart">
      {popping && (
        <span key={burst} className="m-pop" aria-hidden="true">
          <motion.span className="m-ring" initial={{ scale: 0.2, borderWidth: 15, opacity: 1 }} animate={{ scale: 1, borderWidth: 0, opacity: [1, 1, 0] }}
            transition={{ duration: 0.36, ease: [0.2, 0.7, 0.3, 1], opacity: { duration: 0.36, times: [0, 0.75, 1] } }} />
          {DOTS.map((d, i) => (
            <motion.span key={i} className="m-burst" style={{ width: d.size, height: d.size, margin: -d.size / 2, background: d.color }}
              initial={{ x: Math.cos(d.a) * 8, y: Math.sin(d.a) * 8, scale: 0, opacity: 1 }}
              animate={{ x: Math.cos(d.a) * d.far, y: Math.sin(d.a) * d.far, scale: [0, 1, 0], opacity: [1, 1, 0] }}
              transition={{ duration: 0.55, delay: 0.14, ease: [0.16, 1, 0.3, 1], scale: { duration: 0.55, delay: 0.14, times: [0, 0.3, 1] } }} />
          ))}
        </span>
      )}
      <motion.span key={`${on}${burst}`} style={{ display: 'flex' }}
        initial={burst ? (on ? { scale: 0 } : { scale: 0.75 }) : false}
        animate={{ scale: 1 }}
        transition={on ? { type: 'spring', stiffness: 460, damping: 11, delay: 0.16 } : { type: 'spring', stiffness: 600, damping: 22 }}>
        <Icon icon={FavouriteIcon} size={18} stroke={1.8} fill={on ? 'currentColor' : 'none'} />
      </motion.span>
    </span>
    </Fresh>
  );
}

// Restarting: the arrow winds up into a turn, becomes a spinner that whirls (blurred at speed)
// (just a touch blurred at speed) while the game reloads, and slows back into the arrow, upright again.
const TURN = { duration: 1.3, ease: [0.6, 0, 0.2, 1] };
const SWAP = [0, 0.2, 0.32, 0.66, 0.82, 1];
function RestartIcon({ run }) {
  const calm = useReducedMotionConfig();
  const go = run > 0 && !calm;
  return (
    <Fresh>
      <motion.span key={run} className="m-anim-icon" initial={go ? { rotate: 0, filter: 'blur(0px)' } : false}
        animate={go ? { rotate: 1080, filter: ['blur(0px)', 'blur(0px)', 'blur(0.35px)', 'blur(0.35px)', 'blur(0px)', 'blur(0px)'] } : {}}
        transition={{ rotate: TURN, filter: { duration: TURN.duration, times: SWAP } }}>
        <motion.span initial={{ opacity: 1 }} animate={go ? { opacity: [1, 1, 0, 0, 1, 1] } : { opacity: 1 }} transition={{ duration: TURN.duration, times: SWAP }}>
          <Icon icon={Refresh01Icon} size={16} stroke={1.8} />
        </motion.span>
        <motion.span initial={{ opacity: 0 }} animate={go ? { opacity: [0, 0, 1, 1, 0, 0] } : { opacity: 0 }} transition={{ duration: TURN.duration, times: SWAP }}>
          <Icon icon={Loading03Icon} size={16} stroke={1.8} />
        </motion.span>
      </motion.span>
    </Fresh>
  );
}

// Copying the link: the two links give a small hop, the second a beat behind the first, like a
// short chain being lifted and set down.
const [LINK_A, LINK_B] = Link01Icon.map(([, a]) => a.d);
const HOP = { duration: 0.5, times: [0, 0.3, 0.6, 0.8, 1], ease: 'easeOut' };
function LinkIcon({ run }) {
  const calm = useReducedMotionConfig();
  const go = run > 0 && !calm;
  const hop = go ? [0, -2.4, 0, -0.7, 0] : 0;   // (in the icon's 24-unit space, so about 1.5px at most)
  return (
    <Fresh>
      <svg className="m-anim-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <motion.path key={`a${run}`} d={LINK_A} initial={{ y: 0 }} animate={{ y: hop }} transition={HOP} />
        <motion.path key={`b${run}`} d={LINK_B} initial={{ y: 0 }} animate={{ y: hop }} transition={{ ...HOP, delay: 0.06 }} />
      </svg>
    </Fresh>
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
const Item = forwardRef(function Item({ icon, glyph, name, big, radius = ROW_RADIUS, children, ...rest }, ref) {
  return (
    <Squircle ref={ref} as="button" type="button" radius={radius} className="m-item" {...rest}>
      {glyph || <Icon icon={icon} size={big ? 18 : 16} stroke={big ? 1.8 * 16 / 18 : 1.8} style={big ? { margin: '0 -1px' } : undefined} />}<span className="lbl">{name}</span>{children}
    </Squircle>
  );
});
// Inviting a friend: your friends (online first), each with Invite, which sends them the
// invite to this game that their notifications show, with a Play button
function Friends({ game }) {
  const { friends } = useFriends();
  const [sent, setSent] = useState({});   // name -> 'Sending' | 'Invited'
  useEffect(() => watch(), []);   // (keeps who's online fresh while it's open)
  const list = [...friends].sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0) || a.name.localeCompare(b.name));
  const send = async (name) => {
    setSent((s) => ({ ...s, [name]: 'Sending' }));
    const wrong = await invite(name);
    setSent((s) => ({ ...s, [name]: wrong ? undefined : 'Invited' }));
    if (wrong) toast(UserAdd01Icon, wrong, { game, look: 'bad' });
  };
  return (
    <div className="m-friends">
      {list.map((p) => {
        const here = p.online && p.game === game.slug;
        return (
          <div key={p.name} className="m-friend">
            <Face p={p} size={28} on={p.online} />
            <span className="m-friend-text">
              <span className="m-friend-name lbl"><Name name={p.name} /></span>
              <span className="m-friend-state lbl">{here ? 'Playing this now' : p.online ? 'Online' : 'Offline'}</span>
            </span>
            {!here && (
              <Squircle as="button" type="button" radius={8} className="m-friend-btn" disabled={!!sent[p.name]} onClick={() => send(p.name)}>
                {sent[p.name] || 'Invite'}
              </Squircle>
            )}
          </div>
        );
      })}
    </div>
  );
}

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
  const [turns, setTurns] = useState(0);   // restarts, for the arrow's spin
  const [copies, setCopies] = useState(0);   // copies, for the links' bounce
  const setPage = (p) => { dir.current = p ? 1 : -1; setPageNow(p); };
  // Controls shows the game's controls again along the bottom, as when it opened (your
  // own emulated games open their controls menu instead); with none listed, it's greyed out
  const noControls = !onControls && !onShowControls;
  const { friends } = useFriends();
  const link = () => `${window.location.origin}/play/${encodeURIComponent(game.counts || game.slug)}`;
  // with friends on Julio's, pick who to invite; otherwise share the game's link (the share
  // sheet where there is one, or copied)
  const inviteFriend = async () => {
    if (signedIn && friends.length) { setPage('invite'); return; }
    if (navigator.share) {
      try { await navigator.share({ title: `${game.name} on Julio's`, text: `Play ${game.name} with me on Julio's`, url: link() }); } catch { /* closed */ }
      return;
    }
    try { await navigator.clipboard.writeText(link()); toast(UserAdd01Icon, 'Link copied. Send it to a friend', { game, look: 'good' }); }
    catch { toast(UserAdd01Icon, 'Couldn’t copy the link', { game, look: 'bad' }); }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/play/${encodeURIComponent(game.counts || game.slug)}`);
      setCopies((n) => n + 1);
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
                <Icon icon={ArrowLeft01Icon} size={16} stroke={1.8} /><span className="lbl">{page === 'info' ? game.name : page === 'invite' ? 'Invite a Friend' : 'Controls'}</span>
              </Squircle>
            )}
            <div className="m-page">
              {page === 'invite' ? <Friends game={game} /> : page === 'controls' ? (CONTROLS[game.slug] ? <Controls list={CONTROLS[game.slug]} className="rows" /> : <p>{game.controlsNote || 'No controls listed yet. Most games show them on their start screen.'}</p>) : (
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
              <button type="button" className={`m-fav${favorite && signedIn ? ' on' : ''}`} aria-pressed={signedIn ? favorite : undefined} aria-label={!signedIn ? 'Sign up to add to Favorites' : favorite ? 'Remove from Favorites' : 'Add to Favorites'}
                onClick={() => {
                  // favorites are kept with your account: without one, the heart asks you to sign up
                  if (!signedIn) { onClose?.(); window.dispatchEvent(new Event(SIGN_UP)); return; }
                  setPop((n) => n + 1); onFavorite(); toast(FavouriteIcon, favorite ? 'Removed from favorites' : 'Added to favorites', { game, look: favorite ? '' : 'heart' });
                }}>
                <Heart on={favorite && signedIn} pop={pop} />
              </button>
            </div>
            <div className="m-line" />
            {controls && <>
              <Item icon={controls.paused ? PlayIcon : PauseIcon} name={controls.paused ? 'Resume Game' : 'Pause Game'} onClick={controls.onPause} />
              {controls.onMute && <Item icon={controls.muted ? VolumeOffIcon : VolumeHighIcon} name={controls.muted ? 'Unmute' : 'Mute'} onClick={controls.onMute} />}
            </>}
            {/* the menu stays open while the game restarts behind it */}
            <Item glyph={<RestartIcon run={turns} />} name="Restart Game" onClick={() => { setTurns((n) => n + 1); onRestart(); }} />
            <Item icon={GamepadDirectionalIcon} big name="Controls" className={`m-item${noControls ? ' m-off' : ''}`}
              aria-disabled={noControls || undefined} title={noControls ? 'No controls listed for this game' : undefined}
              onClick={() => { if (onControls) onControls(); else if (onShowControls) onShowControls(); }} />
            <Item glyph={<LinkIcon run={copies} />} name="Copy Link" onClick={copy} />
            <Item icon={UserAdd01Icon} name="Invite a Friend" onClick={inviteFriend} />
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
