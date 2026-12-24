// `start`: the friend whose page it opens on.
// Your panel: slides in from the side your picture is on. The nav's own tab pill
// along the top, and one plain page of settings under it at a time.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { InformationCircleIcon, Cancel01Icon, ImageUpload01Icon, Camera01Icon, PencilEdit02Icon, Tick02Icon, SourceCodeIcon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { Avatar, AvatarImg, Icon, Logo, LogoMark, Name, Squircle } from './ui.jsx';
import { SEARCH_STROKE, SearchIcon, even, navItems } from './Nav.jsx';
import Week, { thisWeek } from './Week.jsx';
import Friends, { FriendPage, usePlay } from './Friends.jsx';
import GradualBlur from './GradualBlur.jsx';
import { Thumb, warmIcons } from './GameCard.jsx';
import { switchNav } from '../navMove.js';
import { TEXT_ZOOM, textLevel, useLight } from '../theme.js';
import { useGames } from '../data.js';
import { actions, getState, setState, useStore } from '../store.js';
import { useFriends } from '../friends.js';
import { navigate } from '../router.js';
import { DEVS, MAX_NAME, MIN_PASSWORD, NAME_RULE, RENAMES, RENAME_DAYS, VERIFIED, nameProblem, passwordProblem } from '../names.js';
import { changeName, changePassword, claimName, deleteAccount, dropClaim, leave, signIn, signUp, useAccount, withGoogle } from '../account.js';
import { PREVIEW, startDemo } from '../demo.js';
import { GlidePills, LEAN, LIFT, PillFill, useIconMask, usePillGlide } from './PillGlide.jsx';
import { TAB_ICONS } from './tabIcons.js';

const TABS = [
  { id: 'you', name: 'You' },
  { id: 'friends', name: 'Friends' },
  { id: 'look', name: 'Look' },
  { id: 'privacy', name: 'Account' },
  { id: 'access', name: 'Comfort' },
].map((t) => ({ ...t, ...TAB_ICONS[t.id] }));
const EDIT = [
  { id: 'picture', name: 'Picture' },
  { id: 'banner', name: 'Banner' },
];
const spring = { type: 'spring', stiffness: 500, damping: 38 };   // the nav's
const BOX = 20;       // a settings box's corners
const BLUR_STEPS = [0.5, 1, 2];   // the blur behind the panel, step by step toward it
const ROW_BTN = 16;   // a row's buttons are pills (32 tall)

export function duration(secs) {
  if (secs < 60) return secs > 0 ? 'Under 1 min' : '0 min';
  const m = Math.round(secs / 60), h = Math.floor(m / 60);
  return h ? `${h} hr${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`;
}

/* ---------- pieces ---------- */
export const Group = ({ title, children }) => (
  <section className="p-group">
    {title && <h3>{title}</h3>}
    <Squircle radius={BOX} className="p-box">{children}</Squircle>
  </section>
);
// A setting's name; `tip` explains it in a little grey (i) after the name (hover it, or tap
// it on a phone), and `note` is for news under it, like a mistake or "Saved".
export const Words = ({ name, note, tip }) => (
  <span className="p-words"><span>{name}{tip && <Tip text={tip} />}</span>{note && <small>{note}</small>}</span>
);
export function Tip({ text }) {
  const light = useLight();
  const ref = useRef(null);
  const [at, setAt] = useState(null);
  const timer = useRef(0);
  const show = (touch) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    setAt({ x: Math.min(Math.max(r.left + r.width / 2, 124), window.innerWidth - 124), y: r.top });
    clearTimeout(timer.current);
    if (touch) timer.current = setTimeout(() => setAt(null), 3500);
  };
  useEffect(() => {
    if (!at) return undefined;
    const hide = () => setAt(null);
    window.addEventListener('scroll', hide, true);
    return () => window.removeEventListener('scroll', hide, true);
  }, [at]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <span ref={ref} className="p-tip" onPointerEnter={(e) => { if (e.pointerType === 'mouse') show(false); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setAt(null); }}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (at) setAt(null); else show(true); }}>
      <Icon icon={InformationCircleIcon} size={15} />
      <span className="p-tip-say">{text}</span>
      {createPortal(
        <AnimatePresence>
          {at && (
            <motion.span key="tip" role="tooltip" className="p-tip-pop" style={{ left: at.x, top: at.y }}
              initial={{ opacity: 0, scale: 0.94, y: 4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.1 } }}
              transition={{ type: 'spring', stiffness: 560, damping: 38 }}>
              <Squircle as="span" radius={14} className="p-tip-bubble" border={light ? '#e3e3e8' : '#2a2b31'}>{text}</Squircle>
            </motion.span>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </span>
  );
}

// a row that leaves the panel for a page of the site
function Go({ name, note, tip, to, onClose }) {
  return (
    <button type="button" className="p-row p-go" onClick={() => { onClose(); window.scrollTo(0, 0); navigate(to); }}>
      <Words name={name} note={note} tip={tip} />
      <Icon icon={ArrowRight01Icon} size={18} />
    </button>
  );
}

// A switch with the nav bar's feel: press it and the knob lifts a little; keep holding and
// slide, and the knob leans after your finger and crosses over when you pass the middle
// (the green comes and goes with it). Letting go keeps where it is; a plain tap flips it.
function Toggle({ name, note, tip, on, onChange }) {
  const box = useRef(null);
  const press = useRef(null);       // { id, x, moved }
  const skip = useRef(false);       // the click after a press is already handled
  const [held, setHeld] = useState(null);
  const [down, setDown] = useState(false);
  const calm = useStore((st) => st.calm);
  const still = useReducedMotion() || calm;
  const raw = useMotionValue(0);
  const lean = useSpring(raw, { stiffness: 700, damping: 45 });
  const shown = held ?? !!on;
  const end = (keep) => {
    const p = press.current;
    press.current = null;
    setDown(false);
    raw.set(0);
    if (!p) return;
    skip.current = true;
    setTimeout(() => { skip.current = false; }, 400);
    if (keep && p.moved) { if (held !== null && held !== !!on) onChange(held); }
    else if (keep) onChange(!on);
    setHeld(null);
  };
  const move = (e) => {
    const p = press.current;
    if (!p || e.pointerId !== p.id) return;
    if (Math.abs(e.clientX - p.x) > 3) p.moved = true;
    if (!p.moved) return;
    const r = box.current.getBoundingClientRect();
    const right = e.clientX > r.left + r.width / 2;
    setHeld(right);
    const knob = right ? r.right - 3 - 17.5 : r.left + 3 + 17.5;
    raw.set(still ? 0 : Math.max(-6, Math.min(6, (e.clientX - knob) * LEAN)));
  };
  return (
    <button type="button" role="switch" aria-checked={!!on} className="p-row" onClick={() => { if (!skip.current) onChange(!on); }}>
      <Words name={name} note={note} tip={tip} />
      <Squircle as="span" ref={box} radius={14} className={`p-switch${shown ? ' on' : ''}`} aria-hidden="true"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          press.current = { id: e.pointerId, x: e.clientX, moved: false };
          setDown(true);
          try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* (a tap still works) */ }
        }}
        onPointerMove={move}
        onPointerUp={(e) => { if (press.current?.id === e.pointerId) end(true); }}
        onPointerCancel={(e) => { if (press.current?.id === e.pointerId) end(false); }}
        onLostPointerCapture={(e) => { if (press.current?.id === e.pointerId) end(true); }}>
        <motion.span className="p-knob" initial={false} animate={{ x: shown ? 19 : 0 }} transition={still ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 38 }}>
          <motion.span className="p-knob-in" style={{ x: lean }} animate={{ scale: down && !still ? LIFT + 0.06 : 1 }} transition={{ type: 'spring', stiffness: 520, damping: 30 }}>
            <Squircle as="span" radius={11} />
          </motion.span>
        </motion.span>
      </Squircle>
    </button>
  );
}

function Pick({ id, name, note, tip, value, options, onChange }) {
  return (
    <div className="p-row">
      <Words name={name} note={note} tip={tip} />
      <GlidePills layout={`pick-${id}`} label={name} value={value} options={options} onChange={onChange} radius={18} fill={14} />
    </div>
  );
}

export const Button = ({ className = '', radius = 17, children, ...rest }) => (
  <Squircle as="button" type="button" radius={radius} className={`p-btn ${className}`} {...rest}><span className="lbl">{children}</span></Squircle>
);

// a button that asks once more before it does anything
export function Sure({ name, note, tip, empty, button = 'Clear', onSure }) {
  const [sure, setSure] = useState(0);     // when it asked
  useEffect(() => { if (!sure) return undefined; const t = setTimeout(() => setSure(0), 4000); return () => clearTimeout(t); }, [sure]);
  const click = () => {
    if (!sure) setSure(Date.now());
    else if (Date.now() - sure > 400) { setSure(0); onSure(); }     // (a double click isn't a yes)
  };
  return (
    <div className="p-row">
      <Words name={name} note={note} tip={tip} />
      <Button radius={ROW_BTN} className={`in-row${sure ? ' sure' : ''}`} disabled={empty} onClick={click}>{sure ? 'Are you sure?' : button}</Button>
    </div>
  );
}

/* ---------- the panel ---------- */
export default function Panel({ open, onClose, start }) {
  return createPortal(<AnimatePresence>{open && <Sheet key="panel" onClose={onClose} start={start} />}</AnimatePresence>, document.body);
}

function Sheet({ onClose, start = null }) {
  const st = useStore((s) => s);
  // the Look tab's pictures: their game icons load as the panel opens, so the pictures
  // are already drawn by the time the tab is picked
  const games = useGames();
  useEffect(() => {
    if (!games) return undefined;
    // (once the panel has slid in, so the loading doesn't compete with the slide)
    const t = setTimeout(() => {
      warmIcons(STAGE_ROWS.flatMap(([, x]) => x).map((x) => games.bySlug[x]?.icon));
      warmIcons([AMBIENT_GAMES.map((x) => games.bySlug[x]).find((g) => g?.banner)?.banner]);
    }, 450);
    return () => clearTimeout(t);
  }, [games]);
  const [tab, setTab] = useState(start ? 1 : 0);
  const [friend, setFriend] = useState(start);     // whose page is open
  const { friends, incoming, outgoing } = useFriends();
  const asking = incoming.find((p) => p.name === friend);
  const sent = outgoing.find((p) => p.name === friend);
  const person = tab === 1 && (friends.find((p) => p.name === friend) || asking || sent);
  const [editing, setEditing] = useState(null);   // changing your 'picture' or 'banner'
  const [side] = useState(st.navPosition === 'left' ? 'left' : 'right');   // stays put while open
  const sheet = useRef(null);
  const body = useRef(null);
  const close = useRef(onClose); close.current = onClose;
  const go = (i) => { setEditing(null); setFriend(null); setTab(i); body.current?.scrollTo(0, 0); };
  const edit = (what) => { setEditing(what); body.current?.scrollTo(0, 0); };
  const tabs = editing ? EDIT : TABS;
  const at = editing ? EDIT.findIndex((t) => t.id === editing) : tab;
  const pick = (i) => (editing ? edit(EDIT[i].id) : go(i));

  useEffect(() => {
    const was = document.activeElement;
    sheet.current?.focus({ preventScroll: true });
    // first in line for keys: Escape closes this, not the game behind it
    const key = (e) => {
      if (e.key === 'Escape' && e.target.closest?.('.f-bar.open')) return;      // (puts the search away first)
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close.current(); return; }
      if (e.key !== 'Tab') return;
      const all = [...sheet.current.querySelectorAll('button:not(:disabled), input')].filter((x) => x.offsetParent && !x.closest('[inert]'));
      const a = document.activeElement, end = e.shiftKey ? all[0] : all[all.length - 1];
      if (a === end || !sheet.current.contains(a) || (e.shiftKey && a === sheet.current)) { e.preventDefault(); (e.shiftKey ? all[all.length - 1] : all[0])?.focus(); }
    };
    window.addEventListener('keydown', key, true);
    const root = document.documentElement;
    // the page stops scrolling while this is open; where scrollbars take up room, keep the
    // scrollbar's space so the page doesn't jump sideways as it goes away
    const bar = window.innerWidth - root.clientWidth > 0;
    if (bar) root.style.scrollbarGutter = 'stable';
    root.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', key, true); root.style.overflow = ''; if (bar) root.style.scrollbarGutter = ''; if (was?.isConnected) was.focus?.({ preventScroll: true }); };
  }, []);

  const tabKeys = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const i = (at + d + tabs.length) % tabs.length;
    pick(i);
    sheet.current.querySelectorAll('.p-tab')[i]?.focus();
  };
  const id = tabs[at].id;
  // the nav bar's tap-and-glide: press a tab and it opens; hold and slide, and the highlight follows
  const glide = usePillGlide({ axis: 'x', active: id, onPick: (t) => { const i = tabs.findIndex((x) => x.id === t); if (i >= 0) pick(i); } });
  const shown = glide.held ?? id;
  // and the left nav's icons: filled under the highlight, outlined outside it
  const follow = useIconMask(glide.ref, { radius: editing ? 18 : 21, lean: glide.lean });
  useLayoutEffect(() => { follow(); }, [shown, editing]); // eslint-disable-line react-hooks/exhaustive-deps
  const { claim } = useAccount();
  const guest = !st.user?.username || !!claim;      // no account, or an old one that needs a password
  const off = side === 'left' ? '-104%' : '104%';

  // it leaves about 30% quicker than it arrives: the spring in looks done at about 0.24s
  // (95% of the way), so out takes 0.17s, and the dim goes with it
  return (
    <div className="panel-layer">
      <motion.div className="panel-dim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.17 } }} transition={{ duration: 0.22 }} />
      {/* a slight progressive blur over the page: a band along the panel's edge (436px is the
          panel and its margin), strongest by the panel and gone within about 280px. Each step is its own layer, faded on its own (a fading parent would
          stop its children's blur from seeing the page). */}
      <div className={`panel-blur ${side}`} aria-hidden="true">
        {BLUR_STEPS.map((b, i) => (
          <motion.span key={i} style={{ backdropFilter: `blur(${b}px)`, WebkitBackdropFilter: `blur(${b}px)`, '--to': `${(BLUR_STEPS.length - 1 - i) * 30}px` }}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.17 } }} transition={{ duration: 0.22 }} />
        ))}
      </div>
      {/* (a whole transform rather than x, so the browser runs the slide itself, off the main
          thread: the panel's first render can't stall it into a jump) */}
      <motion.div className={`panel-slide ${side}`} initial={{ transform: `translateX(${off})` }} animate={{ transform: 'translateX(0%)' }} exit={{ transform: `translateX(${off})`, transition: { duration: 0.17, ease: [0.4, 0, 0.7, 0.2] } }} transition={{ type: 'spring', stiffness: 400, damping: 40 }}>
        <Squircle ref={sheet} radius={32} tabIndex={-1} role="dialog" aria-modal="true" aria-label={guest ? 'Sign up' : 'Account and settings'} className="panel">
          {guest ? <Welcome claim={claim} naming={!!st.user && !st.user.username} onClose={onClose} /> : <>
          {/* (yours stays where it was, underneath a friend's) */}
          <div className="p-mine" inert={!!person}>
          <header className="p-head">
            <button type="button" className="p-change p-change-banner" onClick={() => edit('banner')} aria-label="Change your banner">
              <Banner banner={st.banner} className="p-banner" radius={0} />
              <span className="p-change-hint" aria-hidden="true"><Icon icon={Camera01Icon} size={19} /><span className="lbl">Change banner</span></span>
            </button>
            <div className="p-corner">
              {DEVS.includes(st.user?.username?.toLowerCase()) && <button type="button" onClick={() => { onClose(); navigate('/dev'); }} aria-label="Developer panel" title="Developer panel"><Icon icon={SourceCodeIcon} size={20} /></button>}
              <button type="button" onClick={onClose} aria-label="Close"><Icon icon={Cancel01Icon} size={20} /></button>
            </div>
            <div className="p-me">
              <button type="button" className="p-change p-change-pic" onClick={() => edit('picture')} aria-label="Change your picture">
                <Avatar size={96} />
                <span className="p-change-hint" aria-hidden="true"><Icon icon={Camera01Icon} size={24} /></span>
              </button>
              <h2><Name name={st.user?.username} /></h2>
              <button type="button" className={`p-edit${editing ? ' done' : ''}`} onClick={() => (editing ? go(tab) : edit('picture'))} aria-label={editing ? 'Done editing' : 'Edit profile'} title={editing ? 'Done' : 'Edit profile'}>
                <Icon icon={editing ? Tick02Icon : PencilEdit02Icon} size={20} />
              </button>
            </div>
          </header>

          <div className={`p-main${editing ? ' editing' : ''}`}>
          <Squircle key={editing ? 'edit' : 'all'} ref={glide.ref} radius={editing ? 22 : 26} className="p-tabs" role="tablist" aria-label="Sections" onKeyDown={tabKeys} {...glide.handlers}>
            {tabs.map((t, i) => (
              <button key={t.id} type="button" role="tab" id={`pt-${t.id}`} data-nav-id={t.id} aria-selected={i === at} tabIndex={i === at ? 0 : -1} className={`p-tab${shown === t.id ? ' on' : ''}`} onClick={() => pick(i)}>
                {shown === t.id && <motion.span layoutId={editing ? 'edit-tab' : 'panel-tab'} className="nav-active" transition={spring} onLayoutAnimationComplete={() => follow(200)}><PillFill glide={glide} radius={editing ? 18 : 21} /></motion.span>}
                <span className="p-tab-in">
                  {t.icon && (
                    <span className="glide-icon" style={{ display: 'grid' }}>
                      <Icon icon={t.icon} size={21} style={{ gridArea: '1 / 1' }} />
                      <Icon icon={t.on} size={21} style={{ gridArea: '1 / 1', clipPath: 'inset(50%)' }} aria-hidden="true" />
                    </span>
                  )}
                  <span>{t.name}</span>
                </span>
              </button>
            ))}
          </Squircle>

          {/* pages swap at once, like the site's own: only the highlight moves */}
          <div className="p-body" ref={body} role="tabpanel" aria-labelledby={`pt-${id}`}>
            {id === 'picture' && <PicturePicker st={st} />}
            {id === 'banner' && <BannerPicker st={st} />}
            {id === 'you' && <You st={st} onClose={onClose} />}
            {id === 'friends' && <Friends onClose={onClose} onFriend={setFriend} />}
            {id === 'look' && <Look st={st} />}
            {id === 'privacy' && <Privacy st={st} onClose={onClose} />}
            {id === 'access' && <Comfort st={st} />}
          </div>
          {/* scrolled things blur away behind the tabs, like under the site's own nav; none until
              you scroll. (after the page, so it can find it) */}
          <GradualBlur position="top" height={editing ? '90px' : '112px'} strength={1} layers={6} curve="ease-out" tint="var(--bg)" zIndex={1} autoHide container={body} style={{ borderRadius: 0 }} />
          </div>
          </div>
          <AnimatePresence initial={false}>
            {person && <FriendPage key={person.name} p={person} asking={!!asking} sent={!asking && !!sent} fly={person.name !== start} onBack={() => setFriend(null)} onClose={onClose} />}
          </AnimatePresence>
          </>}
        </Squircle>
      </motion.div>
    </div>
  );
}

// No account: a wall of games drifting by, and a way in.
export const WALL = [
  ['slope', 'subway-surfers', 'granny', 'cookie-clicker', 'temple-run', 'run-3'],
  ['crossy-road', 'geometry-dash', '2048', 'iron-snout', 'paper-io-2', 'happy-wheels'],
  ['cut-the-rope', 'google-snake', 'angry-birds', 'red-ball-4', 'plants-vs-zombies', 'bloxorz'],
  ['fruit-ninja', '8-ball-pool', 'stickman-hook', 'getaway-shootout', 'brawl-stars', 'house-of-hazards'],
];
// Google's G, in its own colours
// (`mono`: one colour, the text's, for a small mark beside words)
export const GoogleG = ({ size = 16, mono, ...rest }) => (
  <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" className={mono ? 'g-mono' : undefined} {...rest}><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>
);
const GoogleButton = ({ className = '', children, ...rest }) => (
  <Squircle as="button" type="button" radius={18} className={`p-btn j-google ${className}`} onClick={() => withGoogle()} {...rest}>
    <GoogleG size={20} />
    <span className="lbl">{children}</span>
  </Squircle>
);
function Welcome({ claim, naming, onClose }) {
  const data = useGames();
  const { ready, off, canGoogle, oops } = useAccount();
  const [have, setHave] = useState(false);      // signing in, not up
  const pretend = off && import.meta.env.DEV;   // (no cloud to ask, so a made-up account on this device)
  return (
    <div className="j-join">
      <div className="j-sky" aria-hidden="true">
        <div className="j-wall">
          {[...WALL, ...WALL].map((row, i) => {
            const games = row.map((x) => data?.bySlug[x]).filter((g) => g?.icon);
            return (
              <div key={i} className="j-row" style={{ animationDuration: `${46 + (i % 4) * 7}s`, animationDirection: i % 2 ? 'reverse' : 'normal' }}>
                {/* twice over, so it can loop */}
                {[...games, ...games].map((g, k) => <span key={k} className="j-game"><Thumb game={g} size={96} /></span>)}
              </div>
            );
          })}
        </div>
      </div>
      <div className="p-corner"><button type="button" onClick={onClose} aria-label="Close"><Icon icon={Cancel01Icon} size={20} /></button></div>
      <div className="j-words">
        <h2>{claim ? 'Set a password' : naming ? 'Pick a username' : have ? 'Sign in' : 'Sign up'}</h2>
        <p>{claim ? 'Julio’s has its own sign-in now. Your things are safe; this keeps them yours.' : naming ? 'This is how you’ll show up on Julio’s.' : 'Keep your favorites and stats.'}</p>
        {pretend ? <NameForm button="Sign up" placeholder="Username" onName={actions.signIn} />
          : naming && !claim ? (
            <>
              <NameForm button="Done" placeholder="Username" focus onName={claimName} />
              <button type="button" className="j-out" onClick={leave}>Sign out</button>
            </>
          ) : off ? <p>Sign-ups aren’t open right now.</p> : (
            <>
              <SignForm key={claim ? 'claim' : have ? 'in' : 'up'} have={have && !claim} name={claim?.username} ready={ready} button={claim ? 'Save' : have ? 'Sign in' : 'Sign up'} />
              {canGoogle && <GoogleButton disabled={!ready}>Continue with Google</GoogleButton>}
              {oops && <p className="p-oops" role="alert">{oops}</p>}
              <button type="button" className="j-out" onClick={() => { if (claim) { dropClaim(); setHave(true); } else setHave(!have); }}>
                {claim ? 'Use a different account' : have ? 'New here? Sign up' : 'Have an account? Sign in'}
              </button>
              {/* (preview copies only: a pretend account with no friends, to see what someone new sees) */}
              {PREVIEW && !claim && <button type="button" className="j-out" onClick={startDemo}>Try the demo account</button>}
            </>
          )}
        <p className="j-legal">
          By signing up you agree to the <button type="button" onClick={() => { onClose(); navigate('/terms'); }}>Terms</button> and <button type="button" onClick={() => { onClose(); navigate('/privacy'); }}>Privacy Policy</button>.
        </p>
      </div>
    </div>
  );
}

// a username and password
function SignForm({ have, name = '', ready, button }) {
  const [username, setUsername] = useState(name);
  const [password, setPassword] = useState('');
  const [oops, setOops] = useState('');
  const [busy, setBusy] = useState(false);
  const form = useRef(null);
  const submit = async (e) => {
    e.preventDefault();
    if (busy || !ready) return;
    const nameless = have ? (username.trim() ? '' : 'Type your username.') : nameProblem(username);
    const wrong = nameless || (have ? (password ? '' : 'Type your password.') : passwordProblem(password, username));
    if (wrong) { setOops(wrong); form.current.elements[nameless ? 'username' : 'password'].focus(); return; }
    setBusy(true);
    const no = await (have ? signIn : signUp)(username.trim(), password);
    setBusy(false);       // (if it worked, this form is gone already)
    setOops(no);
  };
  const field = (id, value, set, rest) => (
    <Squircle as="input" radius={18} className="p-field" name={id} value={value} onChange={(e) => { set(e.target.value); setOops(''); }}
      aria-invalid={!!oops} aria-describedby="sign-note" autoCapitalize="off" spellCheck={false} {...rest} />
  );
  return (
    <form ref={form} onSubmit={submit} noValidate className="j-form">
      {field('username', username, setUsername, { placeholder: 'Username', 'aria-label': 'Username', autoComplete: 'username', maxLength: MAX_NAME })}
      {field('password', password, setPassword, { type: 'password', placeholder: 'Password', 'aria-label': 'Password', autoComplete: have ? 'current-password' : 'new-password', maxLength: 128 })}
      <p id="sign-note" className={oops ? 'p-oops' : 'p-hint'} role={oops ? 'alert' : undefined}>
        {oops || (have ? '' : `At least ${MIN_PASSWORD} characters. Pick one you’ll remember: it can’t be reset yet.`)}
      </p>
      <Button type="submit" radius={18} className="strong" disabled={busy || !ready}>{busy ? 'One moment…' : button}</Button>
    </form>
  );
}

// in the Account tab: a new username, RENAMES times in any RENAME_DAYS days (the cloud
// keeps count; this only shows it)
const day = (iso) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
function Username({ name }) {
  const { renames } = useAccount();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const checked = VERIFIED.includes(name.toLowerCase()) || DEVS.includes(name.toLowerCase());
  const left = renames ? renames.left : RENAMES;
  const tip = checked ? 'Names with a blue check stay as they are'
    : !left && renames?.again ? `You can change it again on ${day(renames.again)}`
      : `${left} ${left === 1 ? 'change' : 'changes'} left. You get ${RENAMES} every ${RENAME_DAYS} days.`;
  return (
    <div className="p-pass">
      <div className="p-row">
        <Words name="Username" note={done ? 'Saved' : undefined} tip={tip} />
        {!checked && <Button radius={ROW_BTN} className="in-row" disabled={!open && !left} onClick={() => { setDone(false); setOpen(!open); }}>{open ? 'Cancel' : 'Change'}</Button>}
      </div>
      {open && (
        <NameForm now={name} button="Save" placeholder="New username" focus onName={async (next) => {
          const no = await changeName(next);
          if (!no) { setOpen(false); setDone(true); }
          return no;
        }} />
      )}
    </div>
  );
}

// in the Account tab
function Password({ name }) {
  const { hasPassword, google, canGoogle, oops } = useAccount();
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState('');
  const [next, setNext] = useState('');
  const [note, setNote] = useState(null);      // { oops } or { done }
  const [busy, setBusy] = useState(false);
  const close = () => { setOpen(false); setNow(''); setNext(''); };
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const wrong = now || !hasPassword ? passwordProblem(next, name) : 'Type your current password.';
    if (wrong) { setNote({ oops: wrong }); return; }
    setBusy(true);
    const no = await changePassword(now, next);
    setBusy(false);
    if (no) setNote({ oops: no });
    else { close(); setNote({ done: 'Saved. Other devices are signed out.' }); }
  };
  const field = (value, set, label, auto) => (
    <Squircle as="input" radius={14} type="password" className="p-field" placeholder={label} aria-label={label} autoComplete={auto} maxLength={128} value={value} onChange={(e) => { set(e.target.value); setNote(null); }} />
  );
  return (
    <div className="p-pass">
      <div className="p-row">
        <Words name="Password" note={note?.done} />
        <Button radius={ROW_BTN} className="in-row" onClick={() => { setNote(null); if (open) close(); else setOpen(true); }}>{open ? 'Cancel' : hasPassword ? 'Change' : 'Add'}</Button>
      </div>
      {open && (
        <form onSubmit={submit} noValidate className="j-form">
          <input type="text" name="username" autoComplete="username" value={name} readOnly hidden />
          {hasPassword && field(now, setNow, 'Current password', 'current-password')}
          {field(next, setNext, 'New password', 'new-password')}
          {note?.oops && <p className="p-oops" role="alert">{note.oops}</p>}
          <Button type="submit" radius={14} className="strong" disabled={busy}>Save password</Button>
        </form>
      )}
      {canGoogle && !google && (
        <div className="p-row">
          <Words name="Google" note={oops} tip="A way back in if you forget your password" />
          <Button radius={ROW_BTN} className="in-row" onClick={() => withGoogle(true)}>Connect</Button>
        </div>
      )}
    </div>
  );
}

function DeleteAccount({ name }) {
  const { hasPassword } = useAccount();
  const [open, setOpen] = useState(false);
  const [proof, setProof] = useState('');
  const [oops, setOops] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!proof) { setOops(hasPassword ? 'Type your password first.' : 'Type your username first.'); return; }
    setBusy(true);
    const no = await deleteAccount(proof);
    if (no) { setBusy(false); setOops(no); return; }
    if (!window.location.pathname.startsWith('/play/')) navigate('/explore');
  };
  const label = hasPassword ? 'Your password' : `Type ${name} to confirm`;
  return (
    <div className="p-pass">
      <div className="p-row">
        <Words name="Delete account" note={open ? 'Your favorites, stats and username will be gone for good.' : undefined} />
        <Button radius={ROW_BTN} className="in-row" onClick={() => { setOpen(!open); setProof(''); setOops(''); }}>{open ? 'Cancel' : 'Delete'}</Button>
      </div>
      {open && (
        <form onSubmit={submit} noValidate className="j-form">
          {hasPassword && <input type="text" name="username" autoComplete="username" value={name} readOnly hidden />}
          <Squircle as="input" radius={14} type={hasPassword ? 'password' : 'text'} className="p-field" placeholder={label} aria-label={label} autoComplete={hasPassword ? 'current-password' : 'off'} autoCapitalize="off" spellCheck={false} maxLength={128} value={proof} onChange={(e) => { setProof(e.target.value); setOops(''); }} />
          {oops && <p className="p-oops" role="alert">{oops}</p>}
          <Button type="submit" radius={14} className="strong sure" disabled={busy}>{busy ? 'Deleting…' : 'Delete forever'}</Button>
        </form>
      )}
    </div>
  );
}

function You({ st, onClose }) {
  const play = usePlay(onClose);
  const data = useGames();
  const top = mostPlayed(st, data);
  const total = top.reduce((n, x) => n + x.secs, 0);
  const games = new Set([...st.history, ...top.map((x) => x.game.slug)]).size;
  const [day, setDay] = useState(null);      // a day picked on the chart
  const picked = day && thisWeek().find((d) => d.key === day);
  const list = picked ? mostPlayed({ playtime: st.days[day] || {} }, data) : top;
  return (
    <>
      {total > 0 && <Week day={day} onDay={setDay} duration={duration} />}
      <section className="p-group">
        <h3 className="p-both"><span>{picked ? (picked.today ? 'Played today' : `Played on ${picked.name}`) : 'Most played'}</span>{!picked && total > 0 && <span>{games} {games === 1 ? 'game' : 'games'}, {duration(total).replace('Under', 'under')}</span>}</h3>
        {list.length > 0 ? (
          <div className="p-games">
            {list.slice(0, 5).map(({ game, secs }) => (
              <Squircle as="button" radius={12} key={game.slug} type="button" className="p-top" onClick={(e) => play(game.slug, e.currentTarget)}>
                <Thumb game={game} size={48} />
                <span className="p-words"><span>{game.name}</span></span>
                <span className="p-time">{duration(secs)}</span>
              </Squircle>
            ))}
          </div>
        ) : <p className="p-none">Games you play will show up here.</p>}
      </section>
    </>
  );
}

// Ambient mode as it looks: a close-up of a game's top left corner with the bar beside it
// (along the top, or down the left with the sidebar). With it on, the glow is made the
// player's way: the game's picture laid behind the game, stretched (1.18 wide, 1.4 tall),
// blurred and saturated, at a quarter strength (GLOW in Ambient.jsx), on the player's dark.
const AMBIENT_GAMES = ['slime-rancher', 'minecraft', 'paper-io-2', 'slope'];
function AmbientShow({ on, left }) {
  const data = useGames();
  const src = AMBIENT_GAMES.map((x) => data?.bySlug[x]).find((g) => g?.banner)?.banner;
  const pic = src && <img src={src} alt="" draggable={false} />;
  return (
    <div className={`p-amb${on ? ' on' : ''}${left ? ' left' : ''}`} aria-hidden="true">
      <Squircle as="span" radius={BOX - 8} className="p-amb-page" border="#ffffff" borderOpacity={0.1}>
        <span className="p-amb-glow">{pic}</span>
        {left ? (
          <span className="p-amb-side">
            <LogoMark height={34} />
            <span className="p-amb-tabs">
              {navItems(true).map((it) => <Icon key={it.id} icon={it.sideIcon || it.icon} size={17} />)}
            </span>
          </span>
        ) : (
          <span className="p-amb-bar">
            <Logo height={26} />
            <span className="p-amb-links"><span>For You</span><span>Explore</span><Icon icon={SearchIcon} size={15} stroke={SEARCH_STROKE} /></span>
          </span>
        )}
        <Squircle as="span" radius={10} className="p-amb-game" border="#ffffff" borderOpacity={0.1}>{pic}</Squircle>
      </Squircle>
    </div>
  );
}
// The Theme and Navigation pictures: Julio's itself, built from the site's own parts at
// their real sizes (the nav pill or the sidebar, the logo, rows of game cards with their
// icons, strokes and names) on a 520 × 347 page, then scaled down to fit the picture.
const STAGE = 520;
const STAGE_ROWS = [
  ['Picked for you', ['slope', 'geometry-dash', 'crossy-road', 'temple-run', 'retro-bowl']],
  ['Trending', ['minecraft', 'fruit-ninja', 'cut-the-rope', 'subway-surfers', '2048', 'stickman-hook']],
];
const STAGE_EDGE = { dark: '#202228', light: '#e3e3e8' };
function useFit() {
  const ref = useRef(null);
  const [k, setK] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const fit = () => setK(el.clientWidth / STAGE);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, k];
}
const Fill = () => <span className="nav-active"><span className="pill-lean"><Squircle radius={21} className="nav-active-fill" /></span></span>;
function MiniPage({ look, left, className = '' }) {
  const data = useGames();
  const [box, k] = useFit();
  const items = navItems(true);
  return (
    <span ref={box} className={`p-mini ${className}`}>
      <span className="p-stage" data-theme={look} style={{ width: STAGE, transform: `scale(${k})` }} inert="">
        {left ? (
          <span className="p-stage-side">
            <LogoMark />
            <Squircle as="span" radius={26} className="nav-pill side-tabs" border={STAGE_EDGE[look]}>
              {items.map((it, i) => (
                <span key={it.id} className={`nav-item icon-only side-tab${i ? '' : ' on'}`} style={{ '--s': `${it.sideSize || 21}px` }}>
                  {!i && <Fill />}
                  <span className="nav-label side-tab-label">
                    <span className="side-tab-icon" style={{ display: 'grid' }}>
                      <Icon icon={i ? it.sideIcon || it.icon : it.sideOn?.icon || it.sideIcon || it.icon} size={it.sideSize || 21} stroke={even(i ? 1.8 : it.sideOn?.stroke ?? 1.8, it)} />
                    </span>
                  </span>
                </span>
              ))}
            </Squircle>
          </span>
        ) : (
          <span className="p-stage-top">
            <span className="nav-logo"><Logo light={look === 'light'} /></span>
            <Squircle as="span" radius={26} className="nav-pill" border={STAGE_EDGE[look]}>
              {items.map((it, i) => (
                <span key={it.id} className={`nav-item${i ? '' : ' on'}${it.icon ? ' icon-only' : ''}`}>
                  {!i && <Fill />}
                  <span className="nav-label">{it.icon ? <Icon icon={it.icon} size={21} stroke={SEARCH_STROKE} /> : it.label}</span>
                </span>
              ))}
            </Squircle>
          </span>
        )}
        <span className="p-stage-page" style={{ '--lead': left ? 'calc(var(--side) + 12px)' : 'var(--gutter)' }}>
          {STAGE_ROWS.map(([title, slugs]) => (
            <span key={title} className="row">
              <span className="row-head"><h2>{title}</h2></span>
              <span className="row-scroll">
                {slugs.map((x) => data?.bySlug[x]).filter((g) => g?.icon).map((g) => (
                  <span key={g.slug} className="card"><Thumb game={g} eager /><span className="card-name">{g.name}</span></span>
                ))}
              </span>
            </span>
          ))}
        </span>
      </span>
    </span>
  );
}
function Shot({ art, half }) {
  const Art = art.as || MiniPage;
  return (
    <Squircle as="span" radius={13} className="p-shot" border={useLight() ? '#000000' : '#ffffff'} borderOpacity={0.1}>
      <Art {...art} />
      {half && <Art {...half} className="half" />}
    </Squircle>
  );
}
function Shots({ title, value, options, onChange }) {
  return (
    <section className="p-group">
      <h3>{title}</h3>
      <div className="p-shots">
        {options.map(([v, l, art, half]) => (
          <button key={String(v)} type="button" aria-pressed={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>
            <Squircle as="span" radius={18} className="p-shot-ring"><Squircle as="span" radius={16} className="p-shot-gap"><Shot art={art} half={half} /></Squircle></Squircle>
            <span>{l}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function Look({ st }) {
  const look = useLight() ? 'light' : 'dark';
  const at = st.navPosition;
  const left = at === 'left';
  return (
    <div className="p-look">
      <Shots title="Theme" value={st.theme} onChange={(theme) => setState({ theme })}
        options={[['dark', 'Dark', { look: 'dark', left }], ['light', 'Light', { look: 'light', left }], ['auto', 'Auto', { look: 'dark', left }, { look: 'light', left }]]} />
      <Shots title="Navigation" value={at} onChange={switchNav}
        options={[['top', 'Top', { look }], ['left', 'Left', { look, left: true }]]} />
      <Group title="Games">
        <Toggle name="Ambient mode" tip="The game’s colors glow softly around it while you play" on={st.ambient} onChange={(ambient) => setState({ ambient })} />
        <AmbientShow on={!!st.ambient} left={left} />
      </Group>
    </div>
  );
}

/* ---------- your picture and banner ---------- */
const DEFAULT_BANNER = '/banners/default.webp';
const COLORS = ['#3a3d47', '#c4453c', '#d98324', '#2f8a5b', '#2f6fb5', '#6d4bb0'];
const COLOR_NAMES = ['Gray', 'Red', 'Orange', 'Green', 'Blue', 'Purple'];
// a few off the shelf, for anyone who hasn't played much yet
const SHELF = ['slope', 'granny', 'temple-run', 'crossy-road', 'geometry-dash', 'iron-snout', 'fruit-ninja', 'stickman-hook', 'happy-wheels', 'cut-the-rope', 'angry-birds', 'plants-vs-zombies'];

function mostPlayed(st, data) {
  return Object.entries(st.playtime).map(([slug, secs]) => ({ game: data?.bySlug[slug], secs }))
    .filter((x) => x.game && x.secs > 0).sort((x, y) => y.secs - x.secs);
}
// your games, best first: what you've played most, then favorites, then anything else you've opened
function yourGames(st, data) {
  if (!data) return [];
  return [...new Set([...mostPlayed(st, data).map((x) => x.game.slug), ...st.favorites, ...st.history])].map((x) => data.bySlug[x]).filter((g) => g?.icon);
}
const shelf = (data, not) => (data ? SHELF.map((x) => data.bySlug[x]).filter((g) => g?.icon && !g.clear && !not.includes(g)) : []);

// enough games to fill a picker: yours, then the shelf's, and always the one you've got on
const some = (mine, rest, now, n) => {
  const list = [...mine, ...rest].slice(0, n);
  return now && !list.includes(now) ? [...list.slice(0, n - 1), now] : list;
};

// yours, unless it's given someone else's own picture and games
export function Banner({ banner, className = '', radius = 24, own: theirs, games }) {
  const data = useGames();
  const mine = useStore((s) => s.ownBanner);
  const own = theirs === undefined ? mine : theirs;
  const st = useStore((s) => s);
  const Tag = radius ? Squircle : 'span';     // the panel's own corners round the big one
  const game = banner?.game ? data?.bySlug[banner.game] : null;
  // your top games on a tilted wall, like Julio's own
  const wall = banner?.top ? (games ? games.map((x) => data?.bySlug[x]).filter((g) => g?.icon) : yourGames(st, data)).slice(0, 8) : [];
  const src = banner?.own ? own || DEFAULT_BANNER : banner?.game ? game?.icon : banner?.color || wall.length ? null : DEFAULT_BANNER;
  return (
    <Tag {...(radius ? { as: 'span', radius } : {})} className={`banner ${className}`} style={{ background: banner?.color || game?.color?.[1] || COLORS[0] }}>
      {src && <img src={src} alt="" draggable={false} />}
      {wall.length > 0 && (
        <span className="b-wall">
          {Array.from({ length: 35 }, (_, i) => wall[((i % 7) + Math.floor(i / 7) * (wall.length > 4 ? 2 : 1)) % wall.length]).map((g, i) => <img key={i} src={g.icon} alt="" draggable={false} style={{ background: g.color?.[1] }} />)}
        </span>
      )}
    </Tag>
  );
}

// your own picture, cut to shape and kept small enough to save
export async function shrink(file, W, H) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const k = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
    const out = c.toDataURL('image/webp', 0.82);
    return out.startsWith('data:image/webp') ? out : c.toDataURL(W === H ? 'image/png' : 'image/jpeg', 0.82);
  } finally { URL.revokeObjectURL(url); }
}

// `what`: which of your settings it sets ('avatar' or 'banner'); `own`: where the upload is kept
function Upload({ what, own, w, h, className, children }) {
  const input = useRef(null);
  const [oops, setOops] = useState('');
  const upload = async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const st = getState(), was = { [what]: st[what], [own]: st[own] };
    try {
      const src = await shrink(f, w, h);
      if (setState({ [what]: { own: true }, [own]: src })) setOops('');
      else { setState(was); setOops('There’s no room left to save that picture.'); }
    } catch { setOops('That picture couldn’t be opened. Try a JPG or PNG.'); }
  };
  return (
    <>
      <input ref={input} type="file" accept="image/*" hidden onChange={upload} />
      <button type="button" className={className} onClick={() => input.current.click()}>{children}</button>
      {oops && <p className="p-oops" role="alert">{oops}</p>}
    </>
  );
}

// a name and a button; says what's wrong with the name if anything is (onName can
// find something wrong too: it gives back what)
function NameForm({ now = '', button, placeholder, focus, onName }) {
  const [name, setName] = useState(now);
  const [oops, setOops] = useState('');
  const [busy, setBusy] = useState(false);
  const field = useRef(null);
  useEffect(() => { if (focus) field.current?.focus({ preventScroll: true }); }, [focus]);
  const same = !!now && name.trim() === now;
  const submit = async (e) => {
    e.preventDefault();
    if (busy || same) return;
    setBusy(true);
    const wrong = nameProblem(name) || await onName(name.trim()) || '';
    setBusy(false);
    setOops(wrong);
    if (wrong) field.current?.focus();
  };
  return (
    <form onSubmit={submit} noValidate>
      <div className="p-sign">
        <Squircle as="input" ref={field} radius={16} className="p-field" placeholder={placeholder} aria-label="Username" aria-invalid={!!oops} aria-describedby="name-note"
          autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={MAX_NAME} value={name} onChange={(e) => { setName(e.target.value); setOops(''); }} />
        <Button type="submit" radius={16} className="strong" disabled={same || busy}>{button}</Button>
      </div>
      <p id="name-note" className={oops ? 'p-oops' : 'p-hint'} role={oops ? 'alert' : undefined}>{oops || (now || name ? NAME_RULE : '')}</p>
    </form>
  );
}
function PicturePicker({ st }) {
  const data = useGames();
  const a = st.avatar;
  const mine = yourGames(st, data).slice(0, 8);
  const option = (key, value, on, name) => (
    <button key={key} type="button" title={name} aria-label={name} aria-pressed={!!on} className={`p-face${on ? ' on' : ''}`} onClick={() => setState({ avatar: value })}>
      <AvatarImg avatar={value} own={st.ownAvatar} size="100%" />
    </button>
  );
  const games = (list) => list.map((g) => option(g.slug, { game: g.slug }, a?.game === g.slug, g.name));
  return (
    <>
      <section className="p-group p-faces">
        <Upload what="avatar" own="ownAvatar" w={320} h={320} className="p-face p-face-up"><Icon icon={ImageUpload01Icon} size={22} /><span>Upload</span></Upload>
        {st.ownAvatar && option('own', { own: true }, a?.own, 'Your upload')}
        {option('default', null, !a, 'Julio’s')}
        {games(some(mine, shelf(data, mine), a?.game && data?.bySlug[a.game], st.ownAvatar ? 9 : 10))}
      </section>
    </>
  );
}

function BannerPicker({ st }) {
  const data = useGames();
  const b = st.banner;
  const mine = yourGames(st, data).slice(0, 5);
  const option = (key, value, on, name) => (
    <button key={key} type="button" title={name} aria-label={name} aria-pressed={!!on} className={on ? 'on' : ''} onClick={() => setState({ banner: value })}>
      <Squircle as="span" radius={18} className="p-shot-ring"><Squircle as="span" radius={16} className="p-shot-gap"><Banner banner={value} radius={13} /></Squircle></Squircle>
    </button>
  );
  const games = (list) => list.map((g) => option(g.slug, { game: g.slug }, b?.game === g.slug, g.name));
  return (
    <>
      <section className="p-group p-banners">
        <Upload what="banner" own="ownBanner" w={1000} h={420} className="p-banner-up"><Squircle as="span" radius={13}><Icon icon={ImageUpload01Icon} size={20} /><span className="lbl">Upload</span></Squircle></Upload>
        {option('default', null, !b, 'Julio’s')}
        {st.ownBanner && option('own', { own: true }, b?.own, 'Your upload')}
        {mine.length > 1 && option('top', { top: true }, b?.top, 'All your top games')}
        {games(some(mine, shelf(data, mine), b?.game && data?.bySlug[b.game], 8 - (st.ownBanner ? 1 : 0) - (mine.length > 1 ? 1 : 0)))}
        {COLORS.map((c, i) => option(c, { color: c }, b?.color === c, COLOR_NAMES[i]))}
      </section>
    </>
  );
}

function Privacy({ st, onClose }) {
  const { off: none, demo, google } = useAccount();
  const off = none || demo;      // (the demo account has no username or password to change)
  const [stuck, setStuck] = useState(false);
  return (
    <>
      {st.user && (
        <Group>
          {!off && <Username name={st.user.username} />}
          {!off && <Password name={st.user.username} />}
          <Sure name={google ? <span className="p-with">Signed in <span className="p-with-g" title="Connected to Google" aria-label="with Google"><GoogleG size={12.5} mono /></span></span> : 'Signed in'} note={stuck ? 'Couldn’t sign out. Check your internet.' : undefined} tip={demo ? 'A demo account, on this preview only' : undefined} button="Sign out" onSure={async () => {
            if (none) actions.signOut();
            else if (!await leave()) { setStuck(true); return; }
            if (!window.location.pathname.startsWith('/play/')) navigate('/explore');
          }} />
        </Group>
      )}
      <Group title="Your activity">
        <Toggle name="Save what I play" tip="Used for your stats and the games we pick for you" on={st.remember} onChange={(remember) => setState({ remember })} />
        <Sure name="Play history" tip="Clearing it clears your stats too" empty={!st.history.length && !Object.keys(st.playtime).length} onSure={actions.clearHistory} />
        <Sure name="Favorites" empty={!st.favorites.length} onSure={() => setState({ favorites: [] })} />
      </Group>
      <Group title="Friends">
        <Pick id="add" name="Who can add me" value={st.whoAdds} onChange={(whoAdds) => setState({ whoAdds })} options={[['all', 'Anyone'], ['none', 'No one']]} />
        <Toggle name="Show when I’m online" on={st.showOnline} onChange={(showOnline) => setState({ showOnline })} />
        <Toggle name="Show what I’m playing" tip="Friends also see your top games and playtime" on={st.showPlaying} onChange={(showPlaying) => setState({ showPlaying })} />
      </Group>
      {st.user && !off && <Group><DeleteAccount name={st.user.username} /></Group>}
      <nav className="p-links" aria-label="Help and legal">
        {[['Contact us', '/contact'], ['Terms', '/terms'], ['Privacy', '/privacy']].map(([name, to]) => (
          <button key={to} type="button" onClick={() => { onClose(); window.scrollTo(0, 0); navigate(to); }}>{name}</button>
        ))}
      </nav>
    </>
  );
}

// Text size, the way a phone shows it: a bit of Julio's at the size you pick, over a slider
// from a small A to a big one. The page's own big-text style sizes the sample.
function TextSize({ level, onChange }) {
  const track = useRef(null);
  const last = TEXT_ZOOM.length - 1;
  const pick = (e) => {
    const r = track.current.getBoundingClientRect();
    const at = Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * last);
    if (at !== level) onChange(at);
  };
  const key = (e) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); onChange(e.key === 'Home' ? 0 : last); }
    else if (step) { e.preventDefault(); onChange(Math.max(0, Math.min(last, level + step))); }
  };
  return (
    <>
      <div className="p-size-show" aria-hidden="true">
        <span className="p-words"><span>Games, menus and settings</span><small>will use this size on Julio’s.</small></span>
      </div>
      <div className="p-size">
        <span className="p-size-a" aria-hidden="true">A</span>
        <div ref={track} className="p-size-track" role="slider" tabIndex={0} aria-label="Text size" aria-valuemin={0} aria-valuemax={last} aria-valuenow={level}
          aria-valuetext={level ? `${Math.round(TEXT_ZOOM[level] * 100)}%` : 'Normal'}
          onKeyDown={key}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pick(e); }}
          onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) pick(e); }}>
          <span className="p-size-line" />
          {TEXT_ZOOM.map((_, i) => <span key={i} className="p-size-tick" style={{ left: `${(i / last) * 100}%` }} />)}
          <motion.span className="p-size-knob" initial={false} animate={{ left: `${(level / last) * 100}%` }} transition={spring}>
            <span><Squircle as="span" radius={11} /></span>
          </motion.span>
        </div>
        <span className="p-size-a big" aria-hidden="true">A</span>
      </div>
    </>
  );
}

function Comfort({ st }) {
  return (
    <>
      <Group title="Text size">
        <TextSize level={textLevel(st.bigText)} onChange={(bigText) => setState({ bigText })} />
      </Group>
      <Group>
        <Toggle name="Higher contrast" on={st.contrast} onChange={(contrast) => setState({ contrast })} />
        <Toggle name="Reduce motion" on={st.calm} onChange={(calm) => setState({ calm })} />
      </Group>
    </>
  );
}
