// Your panel: slides in from the side your picture is on. The nav's own tab pill
// along the top, and one plain page of settings under it at a time.
import { useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { UserIcon, UserMultipleIcon, PaintBoardIcon, SquareLock02Icon, UniversalAccessIcon, Cancel01Icon, ImageUpload01Icon, Camera01Icon, PencilEdit02Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { Avatar, AvatarImg, Icon, LogoMark, Squircle } from './ui.jsx';
import Week, { thisWeek } from './Week.jsx';
import GradualBlur from './GradualBlur.jsx';
import { PlayerContext, Thumb } from './GameCard.jsx';
import { switchNav } from '../navMove.js';
import { useLight } from '../theme.js';
import { useGames } from '../data.js';
import { actions, getState, setState, useStore } from '../store.js';
import { navigate } from '../router.js';
import { MAX_NAME, NAME_RULE, nameProblem } from '../names.js';
import { claimName, cloud, leave, manage, openSignIn, openSignUp, useAccount } from '../account.js';

const TABS = [
  { id: 'you', name: 'You', icon: UserIcon },
  { id: 'friends', name: 'Friends', icon: UserMultipleIcon },
  { id: 'look', name: 'Look', icon: PaintBoardIcon },
  { id: 'privacy', name: 'Account', icon: SquareLock02Icon },
  { id: 'access', name: 'Comfort', icon: UniversalAccessIcon },
];
const EDIT = [
  { id: 'picture', name: 'Picture' },
  { id: 'banner', name: 'Banner' },
];
const spring = { type: 'spring', stiffness: 500, damping: 38 };   // the nav's

function duration(secs) {
  if (secs < 60) return secs > 0 ? 'Under 1 min' : '0 min';
  const m = Math.round(secs / 60), h = Math.floor(m / 60);
  return h ? `${h} hr${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`;
}

/* ---------- pieces ---------- */
const Group = ({ title, children }) => (
  <section className="p-group">
    {title && <h3>{title}</h3>}
    <Squircle radius={20} className="p-box">{children}</Squircle>
  </section>
);
const Words = ({ name, note }) => <span className="p-words"><span>{name}</span>{note && <small>{note}</small>}</span>;

function Toggle({ name, note, on, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={!!on} className="p-row" onClick={() => onChange(!on)}>
      <Words name={name} note={note} />
      <Squircle as="span" radius={14} className={`p-switch${on ? ' on' : ''}`} aria-hidden="true">
        <span className="p-knob"><Squircle as="span" radius={11} /></span>
      </Squircle>
    </button>
  );
}

function Pick({ id, name, note, value, options, onChange }) {
  return (
    <div className="p-row">
      <Words name={name} note={note} />
      <Squircle as="span" radius={18} className="p-pick" role="group" aria-label={name}>
        {options.map(([v, l]) => (
          <button key={String(v)} type="button" aria-pressed={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>
            {v === value && <motion.span layoutId={`pick-${id}`} className="nav-active" transition={spring}><Squircle radius={14} className="nav-active-fill" /></motion.span>}
            <span className="lbl">{l}</span>
          </button>
        ))}
      </Squircle>
    </div>
  );
}

const Button = ({ className = '', radius = 17, children, ...rest }) => (
  <Squircle as="button" type="button" radius={radius} className={`p-btn ${className}`} {...rest}><span className="lbl">{children}</span></Squircle>
);

// a button that asks once more before it does anything
function Sure({ name, note, empty, button = 'Clear', onSure }) {
  const [sure, setSure] = useState(0);     // when it asked
  useEffect(() => { if (!sure) return undefined; const t = setTimeout(() => setSure(0), 4000); return () => clearTimeout(t); }, [sure]);
  const click = () => {
    if (!sure) setSure(Date.now());
    else if (Date.now() - sure > 400) { setSure(0); onSure(); }     // (a double click isn't a yes)
  };
  return (
    <div className="p-row">
      <Words name={name} note={note} />
      <Button className={sure ? 'sure' : ''} disabled={empty} onClick={click}>{sure ? 'Are you sure?' : button}</Button>
    </div>
  );
}

/* ---------- the panel ---------- */
export default function Panel({ open, onClose }) {
  return createPortal(<AnimatePresence>{open && <Sheet key="panel" onClose={onClose} />}</AnimatePresence>, document.body);
}

function Sheet({ onClose }) {
  const st = useStore((s) => s);
  const [tab, setTab] = useState(0);
  const [editing, setEditing] = useState(null);   // changing your 'picture' or 'banner'
  const [side] = useState(st.navPosition === 'left' ? 'left' : 'right');   // stays put while open
  const sheet = useRef(null);
  const body = useRef(null);
  const close = useRef(onClose); close.current = onClose;
  const go = (i) => { setEditing(null); setTab(i); body.current?.scrollTo(0, 0); };
  const edit = (what) => { setEditing(what); body.current?.scrollTo(0, 0); };
  const tabs = editing ? EDIT : TABS;
  const at = editing ? EDIT.findIndex((t) => t.id === editing) : tab;
  const pick = (i) => (editing ? edit(EDIT[i].id) : go(i));

  useEffect(() => {
    const was = document.activeElement;
    sheet.current?.focus({ preventScroll: true });
    // first in line for keys: Escape closes this, not the game behind it
    const key = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close.current(); return; }
      if (e.key !== 'Tab') return;
      const all = [...sheet.current.querySelectorAll('button:not(:disabled), input')].filter((x) => x.offsetParent);
      const a = document.activeElement, end = e.shiftKey ? all[0] : all[all.length - 1];
      if (a === end || !sheet.current.contains(a) || (e.shiftKey && a === sheet.current)) { e.preventDefault(); (e.shiftKey ? all[all.length - 1] : all[0])?.focus(); }
    };
    window.addEventListener('keydown', key, true);
    const root = document.documentElement;
    root.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', key, true); root.style.overflow = ''; if (was?.isConnected) was.focus?.({ preventScroll: true }); };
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
  const guest = !st.user?.username;      // no account, or a new one without a name yet
  const off = side === 'left' ? '-104%' : '104%';

  return (
    <div className="panel-layer">
      <motion.div className="panel-dim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} />
      <motion.div className={`panel-slide ${side}`} initial={{ x: off }} animate={{ x: 0 }} exit={{ x: off, transition: { duration: 0.24, ease: [0.4, 0, 0.7, 0.2] } }} transition={{ type: 'spring', stiffness: 400, damping: 40 }}>
        <Squircle ref={sheet} radius={32} tabIndex={-1} role="dialog" aria-modal="true" aria-label={guest ? 'Sign up' : 'Account and settings'} className="panel">
          {guest ? <Welcome user={st.user} onClose={onClose} /> : <>
          <header className="p-head">
            <button type="button" className="p-change p-change-banner" onClick={() => edit('banner')} aria-label="Change your banner">
              <Banner banner={st.banner} className="p-banner" radius={0} />
              <span className="p-change-hint" aria-hidden="true"><Icon icon={Camera01Icon} size={19} /><span className="lbl">Change banner</span></span>
            </button>
            <div className="p-corner">
              <button type="button" onClick={onClose} aria-label="Close"><Icon icon={Cancel01Icon} size={20} /></button>
            </div>
            <div className="p-me">
              <button type="button" className="p-change p-change-pic" onClick={() => edit('picture')} aria-label="Change your picture">
                <Avatar size={96} />
                <span className="p-change-hint" aria-hidden="true"><Icon icon={Camera01Icon} size={24} /></span>
              </button>
              <h2>{st.user?.username}</h2>
              <button type="button" className={`p-edit${editing ? ' done' : ''}`} onClick={() => (editing ? go(tab) : edit('picture'))} aria-label={editing ? 'Done editing' : 'Edit profile'} title={editing ? 'Done' : 'Edit profile'}>
                <Icon icon={editing ? Tick02Icon : PencilEdit02Icon} size={20} />
              </button>
            </div>
          </header>

          <div className={`p-main${editing ? ' editing' : ''}`}>
          <Squircle key={editing ? 'edit' : 'all'} radius={editing ? 22 : 26} className="p-tabs" role="tablist" aria-label="Sections" onKeyDown={tabKeys}>
            {tabs.map((t, i) => (
              <button key={t.id} type="button" role="tab" id={`pt-${t.id}`} aria-selected={i === at} tabIndex={i === at ? 0 : -1} className={`p-tab${i === at ? ' on' : ''}`} onClick={() => pick(i)}>
                {i === at && <motion.span layoutId={editing ? 'edit-tab' : 'panel-tab'} className="nav-active" transition={spring}><Squircle radius={editing ? 18 : 21} className="nav-active-fill" /></motion.span>}
                <span className="p-tab-in">{t.icon && <Icon icon={t.icon} size={21} />}<span>{t.name}</span></span>
              </button>
            ))}
          </Squircle>

          {/* pages swap at once, like the site's own: only the highlight moves */}
          <div className="p-body" ref={body} role="tabpanel" aria-labelledby={`pt-${id}`}>
            {id === 'picture' && <PicturePicker st={st} />}
            {id === 'banner' && <BannerPicker st={st} />}
            {id === 'you' && <You st={st} onClose={onClose} />}
            {id === 'friends' && <Friends toPrivacy={() => go(3)} />}
            {id === 'look' && <Look st={st} />}
            {id === 'privacy' && <Privacy st={st} onClose={onClose} />}
            {id === 'access' && <Comfort st={st} />}
          </div>
          {/* scrolled things blur away behind the tabs, like under the site's own nav; none until
              you scroll. (after the page, so it can find it) */}
          <GradualBlur position="top" height={editing ? '90px' : '112px'} strength={1} layers={6} curve="ease-out" tint="var(--bg)" zIndex={1} autoHide container={body} style={{ borderRadius: 0 }} />
          </div>
          </>}
        </Squircle>
      </motion.div>
    </div>
  );
}

// No account: a wall of games drifting by, Julio popping up, and a way in.
const WALL = [
  ['slope', 'subway-surfers', 'granny', 'cookie-clicker', 'temple-run', 'run-3'],
  ['crossy-road', 'geometry-dash', '2048', 'iron-snout', 'paper-io-2', 'happy-wheels'],
  ['cut-the-rope', 'google-snake', 'angry-birds', 'red-ball-4', 'plants-vs-zombies', 'bloxorz'],
  ['fruit-ninja', '8-ball-pool', 'stickman-hook', 'getaway-shootout', 'brawl-stars', 'house-of-hazards'],
];
function Welcome({ user, onClose }) {
  const data = useGames();
  const { ready, loaded } = useAccount();
  // Clerk's own window opens over the site, so this one gets out of its way
  const go = (open) => { onClose(); open(); };
  const naming = cloud && !!user;       // signed in, but new here
  return (
    <div className="j-join">
      <div className="j-sky" aria-hidden="true">
        <div className="j-wall">
          {[...WALL, ...WALL].map((row, i) => {
            const games = row.map((x) => data?.bySlug[x]).filter((g) => g?.icon);
            return (
              <div key={i} className="j-row" style={{ animationDuration: `${46 + (i % 4) * 7}s`, animationDirection: i % 2 ? 'reverse' : 'normal' }}>
                {[...games, ...games, ...games].map((g, k) => <img key={k} src={g.icon} alt="" draggable={false} style={{ background: g.color?.[1] }} />)}
              </div>
            );
          })}
        </div>
      </div>
      <div className="p-corner"><button type="button" onClick={onClose} aria-label="Close"><Icon icon={Cancel01Icon} size={20} /></button></div>
      <div className="j-words">
        <motion.div className="j-julio" aria-hidden="true" initial={{ y: 70, rotate: -10, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 15, delay: 0.16 }}>
          <LogoMark height={124} />
        </motion.div>
        <h2>{naming ? 'What’s your name?' : 'Make it yours'}</h2>
        <p>{naming ? 'Pick a username. It’s how you’ll show up on Julio’s.' : `Save your favorites, see your stats and get games picked for you${cloud ? ', on any device' : ''}.`}</p>
        {cloud && !user && (
          <div className="j-ways">
            <Button radius={18} className="strong" disabled={!ready} onClick={() => go(openSignUp)}>Sign up</Button>
            <Button radius={18} disabled={!ready} onClick={() => go(openSignIn)}>I have an account</Button>
          </div>
        )}
        {(!cloud || (naming && loaded)) && <NameForm button={naming ? 'Let’s play' : 'Sign up'} placeholder="Pick a username" focus={naming} onName={cloud ? claimName : actions.signIn} />}
        {naming && <button type="button" className="j-out" onClick={leave}>Sign out</button>}
      </div>
    </div>
  );
}

function You({ st, onClose }) {
  const { openGame } = useContext(PlayerContext);
  const play = (e, slug) => {
    const rect = e.currentTarget.querySelector('[data-thumb]')?.getBoundingClientRect();
    onClose();
    const path = window.location.pathname;
    if (path === `/play/${encodeURIComponent(slug)}`) return;      // already playing it
    if (path.startsWith('/play/')) navigate(`/play/${encodeURIComponent(slug)}`, { replace: true, state: window.history.state });
    else openGame(slug, rect);
  };
  const data = useGames();
  const top = mostPlayed(st, data);
  const total = top.reduce((n, x) => n + x.secs, 0);
  const games = new Set([...st.history, ...top.map((x) => x.game.slug)]).size;
  const [day, setDay] = useState(null);      // a day picked on the chart
  const picked = day && thisWeek().find((d) => d.key === day);
  const list = picked ? mostPlayed({ playtime: st.days[day] || {} }, data) : top;
  return (
    <>
      {games > 0 && (
        <>
          <p className="p-sum">You’ve played <b>{games} {games === 1 ? 'game' : 'games'}</b>{total > 0 && <> for <b>{duration(total).replace('Under', 'under')}</b></>}.</p>
          <div className="p-week"><Week day={day} onDay={setDay} duration={duration} /></div>
        </>
      )}
      <section className="p-group">
        <h3>{picked ? (picked.today ? 'Played today' : `Played on ${picked.name}`) : 'Most played'}</h3>
        {list.length > 0 ? (
          <div className="p-games">
            {list.slice(0, 5).map(({ game, secs }) => (
              <button key={game.slug} type="button" className="p-top" onClick={(e) => play(e, game.slug)}>
                <Thumb game={game} size={48} radius={12} />
                <span className="p-words"><span>{game.name}</span></span>
                <span className="p-time">{duration(secs)}</span>
              </button>
            ))}
          </div>
        ) : <p className="p-none">Games you play will show up here.</p>}
      </section>
    </>
  );
}

function Friends({ toPrivacy }) {
  return (
    <div className="p-soon">
      <Icon icon={UserMultipleIcon} size={34} stroke={1.5} />
      <h3>Friends are coming soon</h3>
      <p>You’ll be able to add people and see what they’re playing.</p>
      <Button onClick={toPrivacy}>Friend settings</Button>
    </div>
  );
}

// A drawing of the site: its nav, the featured card and a row of games.
const INK = {
  dark: { page: '#101115', nav: '#26272e', on: '#4a4b55', block: '#2c2d35', soft: '#1e1f25', text: '#f0f0f1' },
  light: { page: '#f5f5f7', nav: '#ffffff', on: '#d3d3db', block: '#d6d6de', soft: '#e6e6ec', text: '#26272c' },
};
function Drawing({ look, left, mark, className }) {
  const c = INK[look];
  const x = left ? 20 : 8, y = left ? -12 : 0;      // the page sits further in, and higher, beside a side nav
  return (
    <svg viewBox="0 0 120 80" className={className} aria-hidden="true">
      <rect width="120" height="80" fill={c.page} />
      <rect x="-14" y={28 + y} width="36" height="26" rx="4" fill={c.soft} />
      <rect x="98" y={28 + y} width="36" height="26" rx="4" fill={c.soft} />
      <rect x="28" y={24 + y} width="64" height="34" rx="5" fill={c.block} />
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={x + i * 23} y={66 + y} width="19" height="19" rx="4.5" fill={c.block} />)}
      {left ? (
        <>
          <rect width="16" height="80" fill={c.page} />
          <rect x="6.5" y="6" width="5" height="7" rx="1.5" fill={c.text} />
          <rect x="4" y="18" width="10" height="31" rx="5" fill={mark ? c.text : c.nav} />
          <rect x="5.5" y="28.5" width="7" height="10" rx="3.5" fill={mark ? c.page : c.on} />
          <circle cx="9" cy="71" r="4" fill={c.on} />
        </>
      ) : (
        <>
          <rect x="8" y="8" width="17" height="6" rx="2" fill={c.text} />
          <rect x="39" y="6" width="42" height="10" rx="5" fill={mark ? c.text : c.nav} />
          <rect x="53" y="7.5" width="14" height="7" rx="3.5" fill={mark ? c.page : c.on} />
          <circle cx="108" cy="11" r="4" fill={c.on} />
        </>
      )}
    </svg>
  );
}
function Shot({ art, half }) {
  return (
    <Squircle as="span" radius={13} className="p-shot">
      <Drawing {...art} />
      {half && <Drawing {...half} className="half" />}
    </Squircle>
  );
}
function Shots({ title, value, options, onChange }) {
  return (
    <section className="p-group">
      <h3>{title}</h3>
      <div className="p-shots">
        {options.map(([v, l, art, half]) => (
          <button key={v} type="button" aria-pressed={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>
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
    <>
      <Shots title="Theme" value={st.theme} onChange={(theme) => setState({ theme })}
        options={[['dark', 'Dark', { look: 'dark', left }], ['light', 'Light', { look: 'light', left }], ['auto', 'Auto', { look: 'dark', left }, { look: 'light', left }]]} />
      <Shots title="Menu" value={at} onChange={switchNav}
        options={[['top', 'Top', { look, mark: true }], ['left', 'Left', { look, left: true, mark: true }]]} />
      <Group title="Games">
        <Toggle name="Ambient mode" note="A soft glow around the game" on={st.ambient} onChange={actions.toggleAmbient} />
      </Group>
    </>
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

function Banner({ banner, className = '', radius = 24 }) {
  const data = useGames();
  const own = useStore((s) => s.ownBanner);
  const st = useStore((s) => s);
  const Tag = radius ? Squircle : 'span';     // the panel's own corners round the big one
  const game = banner?.game ? data?.bySlug[banner.game] : null;
  // your top games on a tilted wall, like Julio's own
  const wall = banner?.top ? yourGames(st, data).slice(0, 8) : [];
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
async function shrink(file, W, H) {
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
  return (
    <>
      {st.user && (
        <Group>
          {cloud && <div className="p-row"><Words name="Email and sign-in" note="Connected accounts, like Google" /><Button onClick={() => { onClose(); manage(); }}>Manage</Button></div>}
          <Sure name={st.user.username} note="Signed in" button="Sign out" onSure={() => { if (cloud) { leave(); return; } actions.signOut(); if (!window.location.pathname.startsWith('/play/')) navigate('/explore'); }} />
        </Group>
      )}
      <Group title="Your activity">
        <Toggle name="Save what I play" note="Used for your stats and recommendations" on={st.remember} onChange={(remember) => setState({ remember })} />
        <Sure name="Play history" note="Also clears your stats" empty={!st.history.length && !Object.keys(st.playtime).length} onSure={actions.clearHistory} />
        <Sure name="Favorites" empty={!st.favorites.length} onSure={() => setState({ favorites: [] })} />
      </Group>
      <Group title="Friends (coming soon)">
        <Pick id="add" name="Who can add me" value={st.whoAdds} onChange={(whoAdds) => setState({ whoAdds })} options={[['all', 'Anyone'], ['none', 'No one']]} />
        <Toggle name="Show when I’m online" on={st.showOnline} onChange={(showOnline) => setState({ showOnline })} />
        <Toggle name="Show what I’m playing" on={st.showPlaying} onChange={(showPlaying) => setState({ showPlaying })} />
      </Group>
    </>
  );
}

function Comfort({ st }) {
  return (
    <>
      <Group title="Text">
        <Pick id="text" name="Text size" value={st.bigText} onChange={(bigText) => setState({ bigText })} options={[[false, 'Normal'], [true, 'Large']]} />
        <Toggle name="Higher contrast" on={st.contrast} onChange={(contrast) => setState({ contrast })} />
      </Group>
      <Group title="Motion">
        <Toggle name="Reduce motion" on={st.calm} onChange={(calm) => setState({ calm })} />
      </Group>
    </>
  );
}
