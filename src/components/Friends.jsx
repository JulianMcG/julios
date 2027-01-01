// The Friends tab of your panel, and the bell beside your picture.
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, animate, motion, usePresence } from 'motion/react';
import { ArrowLeft02Icon, BellIcon, Cancel01Icon, MoreHorizontalIcon, PlayIcon, Tick02Icon, UserAdd01Icon, UserBlock01Icon, UserMinus01Icon } from '@hugeicons/core-free-icons';
import { AvatarImg, Icon, Name, Squircle } from './ui.jsx';
import { PlayerContext, Thumb } from './GameCard.jsx';
import Panel, { Banner, Button, Words, duration } from './Panel.jsx';
import { OPEN_FRIEND, accept, addFriend, block, clearNotice, clearNotices, getProfile, invite, knownProfile, lookUp, markSeen, nowPlaying, removeFriend, unblock, unseen, useFriends, watch } from '../friends.js';
import { useAccount } from '../account.js';
import { useGames } from '../data.js';
import { navigate } from '../router.js';
import { getState, useStore } from '../store.js';
import { MAX_NAME, VERIFIED, nameProblem } from '../names.js';
import { useLight } from '../theme.js';
import Empty from './Empty.jsx';

// open a game from a list, whether or not you're already in one
export function usePlay(onClose) {
  const { openGame } = useContext(PlayerContext);
  return (slug, el) => {
    const rect = el?.querySelector('[data-thumb]')?.getBoundingClientRect();
    onClose();
    const path = window.location.pathname, to = `/play/${encodeURIComponent(slug)}`;
    if (path === to) return;      // already playing it
    if (path.startsWith('/play/')) navigate(to, { replace: true, state: window.history.state });
    else openGame(slug, rect);
  };
}

// '2 hours ago'
function since(secs) {
  const m = Math.floor(secs / 60), h = Math.floor(m / 60), d = Math.floor(h / 24), w = Math.floor(d / 7);
  const ago = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;
  if (m < 1) return 'Just now';
  if (m < 60) return ago(m, 'minute');
  if (h < 24) return ago(h, 'hour');
  if (d < 7) return d === 1 ? 'Yesterday' : ago(d, 'day');
  return d < 60 ? ago(w, 'week') : 'A while ago';
}

function Face({ p, size = 44, on = false }) {
  const own = p.avatar?.own ? `/api/picture?u=${encodeURIComponent(p.name)}&v=${p.avatar.own}` : null;
  return (
    <span className={`f-face${on ? ' on' : ''}`} data-face={p.name} style={{ width: size, height: size, '--o': `${size * 0.146}px`, '--d': `${Math.round(size * 0.15 + 4.5)}px`, '--gap': `${size > 60 ? 4 : 2.5}px` }}>
      <AvatarImg avatar={p.avatar} own={own} size={size} />
      {on && <span className="f-dot" />}
    </span>
  );
}

// their picture and name, opening their page
const Who = ({ p, onOpen, children }) => (
  <button type="button" className="f-who" onPointerEnter={() => getProfile(p.name, 60000)} onClick={onOpen}><Face p={p} />{children}</button>
);

// yes or no to a friend request
function Answer({ p }) {
  const [busy, setBusy] = useState(false);
  const run = async (fn) => { setBusy(true); await fn(p.name); setBusy(false); };
  return (
    <span className="f-answer">
      <button type="button" className="f-no" aria-label={`Turn down ${p.name}`} title="Turn down" disabled={busy} onClick={() => run(removeFriend)}><Icon icon={Cancel01Icon} size={18} /></button>
      <Button radius={10} className="strong" disabled={busy} onClick={() => run(accept)}>Accept</Button>
    </span>
  );
}

// unfriend, and block behind the dots. Each asks once more before it does it.
function useSure(fn) {
  const [sure, setSure] = useState(0);
  useEffect(() => { if (!sure) return undefined; const t = setTimeout(() => setSure(0), 4000); return () => clearTimeout(t); }, [sure]);
  return [!!sure, () => { if (!sure) setSure(Date.now()); else if (Date.now() - sure > 400) fn(); }];
}
function Actions({ p, asking }) {
  const light = useLight();
  const [menu, setMenu] = useState(false);
  const [unfriending, unfriend] = useSure(() => removeFriend(p.name));
  const more = useRef(null);
  useEffect(() => {
    if (!menu) return undefined;
    const away = (e) => { if (!more.current?.contains(e.target)) setMenu(false); };
    const esc = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); setMenu(false); } };
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', esc, true);
    return () => { document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', esc, true); };
  }, [menu]);
  return (
    <div className="f-actions f-rise">
      {!asking && (
        <Squircle as="button" radius={20} type="button" className={`p-edit f-un${unfriending ? ' f-sure' : ''}`} onClick={unfriend} aria-label={unfriending ? `Unfriend ${p.name}, are you sure?` : `Unfriend ${p.name}`} title="Unfriend">
          {unfriending ? <span className="lbl">Unfriend?</span> : <Icon icon={UserMinus01Icon} size={20} />}
        </Squircle>
      )}
      <div className="more" ref={more}>
        <button type="button" className="p-edit" onClick={() => setMenu(!menu)} aria-label="More" title="More" aria-haspopup="menu" aria-expanded={menu}><Icon icon={MoreHorizontalIcon} size={20} /></button>
        <AnimatePresence>{menu && <MoreMenu p={p} light={light} />}</AnimatePresence>
      </div>
    </div>
  );
}
function MoreMenu({ p, light }) {
  const [blocking, go] = useSure(() => block(p.name));
  return (
    <motion.div className="menu-wrap f-menu" initial={{ opacity: 0, scale: 0.95, y: -5 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }} transition={{ type: 'spring', stiffness: 560, damping: 38 }}>
      <Squircle radius={16} className="m-menu" border={light ? '#e3e3e8' : '#2a2b31'}>
        <Squircle as="button" type="button" radius={10} className={`m-item${blocking ? ' f-sure' : ''}`} onClick={go}>
          <Icon icon={UserBlock01Icon} size={18} /><span className="lbl">{blocking ? 'Are you sure?' : 'Block'}</span>
        </Squircle>
      </Squircle>
    </motion.div>
  );
}

// a game they're in, with the game's own art, like the featured card
function Card({ game, play, className = '', children }) {
  const [a, b] = game.color || ['#26272e', '#16171b'];
  return (
    <Squircle radius={18} className={`f-card ${className}`} border="#ffffff" borderOpacity={0.1} style={{ background: `linear-gradient(100deg, ${b}, ${a})` }}>
      <img src={game.icon} alt="" className="f-art" draggable={false} />
      {children}
      <Squircle as="button" radius={10} type="button" className="btn-play" onClick={() => play(game.slug)} aria-label={`Play ${game.name}`}><Icon icon={PlayIcon} size={16} stroke={0} fill="currentColor" /><span className="lbl">Play</span></Squircle>
    </Squircle>
  );
}

// Everybody in the Friends tab is one of these: a picture, a name, what they're
// up to, and what you can do about it.
function Person({ p, note, onOpen, away, children }) {
  return (
    <Squircle radius={14} className={`f-row${away ? ' away' : ''}`}>
      <button type="button" className="f-who" disabled={!onOpen} onPointerEnter={onOpen && (() => getProfile(p.name, 60000))} onClick={onOpen}>
        <Face p={p} on={p.online} />
        <Words name={<Name name={p.name} />} note={note} />
      </button>
      {children}
    </Squircle>
  );
}
function Friend({ p, onOpen }) {
  const note = p.online ? 'Online' : p.ago != null ? `Last online ${since(p.ago).replace(/^[A-Z]/, (c) => c.toLowerCase())}` : 'Offline';
  return <Person p={p} note={note} away={!p.online} onOpen={onOpen} />;
}
// someone in a game gets its art, and a way in
function Playing({ p, onOpen, play }) {
  const game = useGames()?.bySlug[p.game];
  if (!game) return <Friend p={p} onOpen={onOpen} />;
  return (
    <Card game={game} play={play}>
      <button type="button" className="f-card-who" onPointerEnter={() => getProfile(p.name, 60000)} onClick={onOpen}><Face p={p} on /><Words name={<Name name={p.name} />} note={game.name} /></button>
    </Card>
  );
}

// Someone's own page, over yours. Their picture flies up from the list, and back
// into it, while the rest of the page rises in around it.
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const still = () => getState().calm || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export function FriendPage({ p, asking, sent, fly, onBack, onClose }) {
  const data = useGames();
  const play = usePlay(onClose);
  const [page, setPage] = useState(() => knownProfile(p.name));      // { profile } or { error }
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const root = useRef(null), top = useRef(null);
  const [here, gone] = usePresence();
  // the same picture in the list underneath, and how to get this one there
  const flight = () => {
    const list = root.current.parentElement.querySelector('.p-body'), big = root.current.querySelector('.p-me .f-face');
    const small = [...(list?.querySelectorAll('[data-face]') || [])].find((x) => x.dataset.face === p.name);
    if (!small) return { big };
    const a = big.getBoundingClientRect(), b = small.getBoundingClientRect(), l = list.getBoundingClientRect();
    if (b.bottom < l.top || b.top > l.bottom) return { big };
    return { big, small, at: `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${b.width / a.width})` };
  };
  useLayoutEffect(() => {
    if (still()) return undefined;
    const { big, small, at } = flight();
    // (with no picture to fly from, it just rises)
    const from = fly && at ? at : 'translateY(90px) scale(0.8)';
    if (small && from === at) small.style.visibility = 'hidden';
    const up = big.animate([{ transform: from }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(0.3, 1.15, 0.35, 1)' });
    const land = () => { if (small) small.style.visibility = ''; };
    up.onfinish = land;
    return () => { up.cancel(); land(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (here) return;
    if (still()) { gone(); return; }
    const { big, small, at } = flight();
    if (at) { small.style.visibility = 'hidden'; big.animate([{ transform: 'none' }, { transform: at }], { duration: 340, easing: EASE, fill: 'forwards' }); }
    const t = setTimeout(() => { if (small) small.style.visibility = ''; gone(); }, at ? 340 : 220);
    return () => { clearTimeout(t); if (small) small.style.visibility = ''; };
  }, [here]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(watch, []);
  useEffect(() => { top.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    let on = true;
    // (already known, say from pointing at them first: it's shown at once, and checked
    // again once the page has finished opening, so nothing changes while it moves)
    const ask = () => getProfile(p.name, asking || sent ? 5000 : 0).then((r) => { if (on) setPage(r); });
    const t = knownProfile(p.name) ? setTimeout(ask, 650) : (ask(), 0);
    return () => { on = false; clearTimeout(t); };
  }, [p.name, asking, sent]);
  const them = page?.profile;
  const game = data?.bySlug[p.game], mine = data?.bySlug[nowPlaying()];
  const played = (them?.top || []).map((x) => ({ game: data?.bySlug[x.game], secs: x.secs })).filter((x) => x.game);
  return (
    <div className={`f-page${here ? '' : ' leaving'}${fly ? '' : ' at-once'}`} ref={root}>
      <div className="p-corner f-back"><button ref={top} type="button" onClick={onBack} aria-label="Back to friends"><Icon icon={ArrowLeft02Icon} size={20} /></button></div>
      <div className="p-corner"><button type="button" onClick={onClose} aria-label="Close"><Icon icon={Cancel01Icon} size={20} /></button></div>
      <div className="p-change-banner f-banner">
        {them && <Banner banner={them.banner} own={them.banner?.own ? `/api/picture?k=banner&u=${encodeURIComponent(p.name)}&v=${them.banner.own}` : null} games={played.map((x) => x.game.slug)} className="p-banner" radius={0} />}
      </div>
      <div className="p-me">
        <Face p={p} size={96} on={p.online} />
        <div className="f-name f-rise">
          <h2><Name name={p.name} /></h2>
          <p>{sent ? 'Request sent' : [them?.friends != null && `${them.friends} ${them.friends === 1 ? 'friend' : 'friends'}`, !p.online && p.ago != null && `last online ${since(p.ago).replace(/^[A-Z]/, (c) => c.toLowerCase())}`].filter(Boolean).join(', ').replace(/^l/, 'L') || '\u00a0'}</p>
        </div>
        <Actions p={p} asking={asking || sent} />
      </div>
      <div className="f-about">
        {asking && (
          <>
            <p className="p-sum f-rise">Wants to be friends.</p>
            <div className="f-ends f-rise">
              <Button radius={14} disabled={busy} onClick={() => removeFriend(p.name)}>Turn down</Button>
              <Button radius={14} className="strong" disabled={busy} onClick={async () => { setBusy(true); await accept(p.name); setBusy(false); }}>Accept</Button>
            </div>
            <p className="p-hint f-rise">You’ll see what they play once you’re friends.</p>
          </>
        )}
        {sent && <div className="f-ends f-go f-rise"><Button radius={14} disabled={busy} onClick={async () => { setBusy(true); await removeFriend(p.name); setBusy(false); }}>Cancel request</Button></div>}
        {game && <Card game={game} play={play} className="f-rise"><div className="f-card-who"><Words name={game.name} note="Playing now" /></div></Card>}
        {mine && p.online && mine.slug !== p.game && <Button radius={14} className="f-invite f-rise" disabled={!!note} onClick={async () => setNote(await invite(p.name) || 'Invited')}>{note || `Invite to ${mine.name}`}</Button>}
        {page?.error && !sent && <p className="p-none">{page.error}</p>}
        {!asking && !sent && them?.shares === false && <p className="p-sum f-rise">{p.name} keeps their games private.</p>}
        {them?.shares && (them.games > 0
          ? <p className="p-sum f-rise">Played <b>{them.games} {them.games === 1 ? 'game' : 'games'}</b>{them.secs > 0 && <> for <b>{duration(them.secs).replace('Under', 'under')}</b></>}.</p>
          : <p className="p-sum f-rise">Hasn’t played anything yet.</p>)}
        {played.length > 0 && (
          <section className="p-group f-rise">
            <h3>Most played</h3>
            <div className="p-games">
              {played.slice(0, 5).map(({ game: g, secs }) => (
                <Squircle as="button" radius={12} key={g.slug} type="button" className="p-top" onClick={(e) => play(g.slug, e.currentTarget)}>
                  <Thumb game={g} size={48} />
                  <span className="p-words"><span>{g.name}</span></span>
                  <span className="p-time">{duration(secs)}</span>
                </Squircle>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

// Who's typed into the bar: friends of yours, and anyone who has that username.
function Results({ text, hit, looking, onFriend, play }) {
  const { friends, incoming, outgoing, blocked } = useFriends();
  const mine = useStore((s) => s.user?.username);
  const key = text.toLowerCase(), is = (p) => (p.name || p).toLowerCase() === key;
  const yours = friends.filter((p) => p.name.toLowerCase().includes(key));
  const found = hit?.found, known = friends.some(is);
  return (
    <>
      {!known && (found ? (
        <div key={found.name} className="f-list f-rise">
          <Person p={[...incoming, ...outgoing].find(is) || found} onOpen={[...incoming, ...outgoing].some(is) ? () => onFriend(found.name) : undefined}>
            {key === mine?.toLowerCase() ? <span className="p-time">That’s you</span>
              : incoming.some(is) ? <Answer p={found} />
                : blocked.some(is) ? <Button radius={10} onClick={() => unblock(found.name)}>Unblock</Button>
                  : <AddButton name={found.name} sent={outgoing.some(is)} />}
          </Person>
        </div>
      ) : !yours.length && <p className="f-nobody">{hit?.error || (looking ? 'Looking…' : hit ? 'Nobody has that username.' : 'Keep typing their username.')}</p>)}
      {yours.length > 0 && <div className="f-list">{yours.map((p) => <Playing key={p.name} p={p} play={play} onOpen={() => onFriend(p.name)} />)}</div>}
    </>
  );
}
function AddButton({ name, sent }) {
  const [busy, setBusy] = useState(false);
  const [oops, setOops] = useState('');
  if (oops) return <span className="p-time f-oops" role="alert">{oops}</span>;
  if (sent) return <span className="f-sent f-rise" role="status"><Icon icon={Tick02Icon} size={18} /><span>Sent</span></span>;
  return <Button radius={10} className="strong f-add" disabled={busy} onClick={async () => { setBusy(true); setOops(await addFriend(name)); setBusy(false); }}>Add</Button>;
}

export default function Friends({ onClose, onFriend }) {
  const { friends, incoming, outgoing, blocked, ready } = useFriends();
  const { off } = useAccount();
  const data = useGames();
  const play = usePlay(onClose);
  useEffect(watch, []);

  // the add button, stretched into a bar to type a username in
  const [view, setView] = useState('all');     // or 'pending'
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [seen, setSeen] = useState(null);      // { who, found } or { who, error }
  const field = useRef(null), opener = useRef(null);
  const text = open ? name.trim().replace(/^@/, '') : '', key = text.toLowerCase();
  const could = !!text && (!nameProblem(text) || VERIFIED.includes(key));      // (a name nobody could have isn't worth asking about)
  useEffect(() => {
    if (!could) return undefined;
    let on = true;
    const t = setTimeout(() => lookUp(key).then((r) => { if (on) setSeen({ who: key, ...r }); }), 300);
    return () => { on = false; clearTimeout(t); };
  }, [key, could]);
  const shut = () => { setOpen(false); setName(''); opener.current.focus({ preventScroll: true }); };
  const hit = could && seen?.who === key ? seen : null;

  if (off) return <p className="p-sum">Friends need the real Julio’s cloud.</p>;
  // in a game, then online, then whoever was on last
  const rank = (p) => (!p.online ? 2 : data?.bySlug[p.game] ? 0 : 1);
  const list = [...friends].sort((a, b) => rank(a) - rank(b) || (a.ago ?? 1e12) - (b.ago ?? 1e12) || a.name.localeCompare(b.name));
  const playing = list.filter((p) => rank(p) === 0);
  return (
    <>
      <div className={`f-top${open ? ' open' : ''}`}>
        <div className="f-tabs" role="tablist" aria-label="Friends" inert={open}>
          {[['all', 'Friends', friends.length], ['pending', 'Pending', incoming.length + outgoing.length]].map(([id, label, n]) => (
            <button key={id} type="button" role="tab" aria-selected={view === id} className={`f-tab${view === id ? ' on' : ''}`} onClick={() => setView(id)}>{label}{n > 0 && <small>{n}</small>}</button>
          ))}
        </div>
        <motion.form className={`f-bar${open ? ' open' : ''}`} initial={false} animate={{ width: open ? '100%' : 72, height: open ? 40 : 32 }} transition={{ type: 'spring', stiffness: 1000, damping: 60 }}
          onSubmit={(e) => { e.preventDefault(); e.currentTarget.parentElement.parentElement.querySelector('.f-add')?.click(); }}
          onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); shut(); } }}>
          <Squircle radius={10} className="f-bar-in">
          <button ref={opener} type="button" className="f-bar-icon f-bar-add" onClick={() => { setOpen(true); field.current.focus({ preventScroll: true }); }} aria-label="Add a friend" title={open ? undefined : 'Add a friend'} aria-expanded={open}><Icon icon={UserAdd01Icon} size={16} stroke={2.1} /><span>Add</span></button>
          <input ref={field} value={name} tabIndex={open ? 0 : -1} aria-hidden={!open} onChange={(e) => setName(e.target.value)} placeholder="Add a friend by username" aria-label="Their username" autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} maxLength={MAX_NAME + 1} enterKeyHint="send" />
          {open && <button type="button" className="f-bar-icon f-bar-x" onClick={shut} aria-label="Cancel"><Icon icon={Cancel01Icon} size={18} /></button>}
          </Squircle>
        </motion.form>
      </div>
      {text ? <Results text={text} hit={hit} looking={could && !hit} onFriend={onFriend} play={play} /> : view === 'pending' ? (
        <div className="f-list">
          {incoming.map((p) => <Person key={p.name} p={p} note="Wants to be friends" onOpen={() => onFriend(p.name)}><Answer p={p} /></Person>)}
          {outgoing.map((p) => <Person key={p.name} p={p} note="Request sent" onOpen={() => onFriend(p.name)}><Button radius={10} onClick={() => removeFriend(p.name)}>Cancel</Button></Person>)}
          {!incoming.length && !outgoing.length && <p className="f-nobody">Nobody’s waiting for an answer.</p>}
        </div>
      ) : (
        <div className="f-list">
          {playing.length > 0 && <div className="f-cards">{playing.map((p) => <Playing key={p.name} p={p} play={play} onOpen={() => onFriend(p.name)} />)}</div>}
          {list.filter((p) => !playing.includes(p)).map((p) => <Friend key={p.name} p={p} onOpen={() => onFriend(p.name)} />)}
          {ready && !friends.length && <Empty art="no-friends" size={168} title="No friends yet" className="f-empty">Add a friend to see what they’re playing.</Empty>}
          {blocked.map((b) => <Person key={b} p={{ name: b }} note="Blocked" away><Button radius={10} onClick={() => unblock(b)}>Unblock</Button></Person>)}
        </div>
      )}
    </>
  );
}

/* ---------- the bell ---------- */
// every one the same height: who, what they did, and yes or no to it
function Notice({ p, what, onOpen, onNo, no, children }) {
  return (
    <div className="n-row">
      <button type="button" className="f-who" onClick={onOpen} disabled={!onOpen}>
        <Face p={p} size={36} />
        <Words name={<Name name={p.name} />} note={what} />
      </button>
      {onNo ? <span className="f-answer"><button type="button" className="f-no" aria-label={no} title={no} onClick={onNo}><Icon icon={Cancel01Icon} size={18} /></button>{children}</span> : children}
    </div>
  );
}
function List({ at, onClose, onWho }) {
  const { incoming, notices, friends } = useFriends();
  // (someone since unfriended has no page to open)
  const page = (name) => (incoming.some((p) => p.name === name) || friends.some((p) => p.name === name) ? () => onWho(name) : undefined);
  const data = useGames();
  const play = usePlay(onClose);
  const light = useLight();
  const box = useRef(null);
  const close = useRef(onClose); close.current = onClose;
  useEffect(watch, []);
  // what's here has been seen, even if it turned up while you were looking
  const unread = unseen({ incoming, notices });
  useEffect(() => { if (unread) markSeen(); }, [unread]);
  useEffect(() => {
    const was = document.activeElement;
    box.current?.focus({ preventScroll: true });
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close.current(); } };
    window.addEventListener('keydown', key, true);
    window.addEventListener('resize', close.current);
    return () => { window.removeEventListener('keydown', key, true); window.removeEventListener('resize', close.current); if (was?.isConnected) was.focus?.({ preventScroll: true }); };
  }, []);
  const none = !incoming.length && !notices.length;
  return (
    <div className="n-layer">
      <div className="n-away" onClick={onClose} />
      <motion.div className="n-pop" style={at} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }} transition={{ type: 'spring', stiffness: 520, damping: 36 }}>
        <Squircle ref={box} radius={20} tabIndex={-1} role="dialog" aria-label="Notifications" className="n-box" border={light ? '#e3e3e8' : '#2c2d34'}>
          <header className="n-head"><h2>Notifications</h2>{notices.length > 1 && <button type="button" className="n-clear" onClick={clearNotices}>Clear all</button>}</header>
          <div className="n-list">
            {incoming.map((p) => <Notice key={`ask ${p.name}`} p={p} what="Friend request" onOpen={page(p.name)}><Answer p={p} /></Notice>)}
            {notices.map((n) => {
              const p = friends.find((x) => x.name === n.name) || n, game = data?.bySlug[n.game];
              const rest = { p, onOpen: page(n.name), onNo: () => clearNotice(n.id), no: 'Remove' };
              if (n.kind !== 'invite') return <Notice key={n.id} {...rest} what="Is now your friend" />;
              return game && <Notice key={n.id} {...rest} what={`Invited you to ${game.name}`}><Button radius={10} className="strong" onClick={(e) => play(n.game, e.currentTarget.closest('.n-row'))}>Play</Button></Notice>;
            })}
            {none && <Empty art="no-notifications" size={112} title="No notifications" className="n-empty">You’re all caught up.</Empty>}
          </div>
        </Squircle>
      </motion.div>
    </div>
  );
}

// Friends in the game you're in, beside the bell. One shows as just their face;
// point at it and it says they're in this game too, click and their page opens.
// Several share one round bubble with their faces clustered inside like a group
// chat's picture, and one online dot; point at it and it says how many are playing
// this too, click it and a list like the notifications one opens. A little faded until pointed at. (Heard about more often while they're here.)
// Where each face sits, by how many there are: [x, y, size], in the 44px spot. No
// container: the faces themselves make the circle, a little wider than the spot
// (about 47px) so it looks as big as a single face does. One big, the rest smaller
// and smaller, a small gap between each, like a group chat's picture, and the green
// dot's corner kept clear.
const SPOTS = [
  [[14.6, 28, 28], [32.8, 11.9, 17.5]],
  [[12.9, 26.3, 26.5], [26.4, 7.4, 16.5], [36.5, 23.2, 17.8]],
  [[11.1, 23.8, 25], [24.6, 6.6, 15.7], [35.7, 22.4, 19.7], [25.4, 38.6, 13.1]],
  [[11.6, 15.7, 22.8], [30.6, 8.4, 14.7], [37.3, 24, 16.1], [24.6, 37.9, 14.7], [10, 34.7, 12.1]],
];
const ownPic = (p) => (p.avatar?.own ? `/api/picture?u=${encodeURIComponent(p.name)}&v=${p.avatar.own}` : null);
export function Together({ game }) {
  const { friends } = useFriends();
  const [who, setWho] = useState(null);
  const [tip, setTip] = useState(false);
  const [at, setAt] = useState(null);      // where the list opens
  const btn = useRef(null);
  // (however it closes, the faces go home first, and the bubble stays bright until
  // they're all in, then fades back softly)
  const [home, setHome] = useState(false);
  const trip = useRef(0);
  const shut = () => {
    const n = ++trip.current;
    setHome(true);
    flyBack(document.querySelector('.together-box')).then(() => { if (trip.current === n) setHome(false); });
    setAt(null);
  };
  // (opening someone's page from it: the list just goes, and the faces are home at once)
  const [snap, setSnap] = useState(false);
  const pick = (name) => {
    trip.current++;
    [...flying].forEach((go) => go.stop());
    setSnap(true); setHome(false); setAt(null); setWho(name);
    // (just for the moment it takes to go; then the bubble fades on hover as ever)
    requestAnimationFrame(() => requestAnimationFrame(() => setSnap(false)));
  };
  const here = friends.filter((p) => p.online && p.game === game.slug);
  const some = here.length > 0, one = here.length === 1;
  useEffect(() => (some ? watch() : undefined), [some]);
  useEffect(() => { if (here.length < 2) setAt(null); }, [here.length]);
  const shown = here.slice(0, SPOTS.at(-1).length), spots = SPOTS[shown.length - 2];
  const open = () => {
    trip.current++;
    const r = btn.current.getBoundingClientRect(), side = r.left < window.innerWidth / 2;
    // centred under it (kept on screen), or beside it in the sidebar (like the bell's)
    const wide = Math.min(316, window.innerWidth - 24), room = document.documentElement.clientWidth;
    const left = Math.max(12, Math.min(room - 12 - wide, r.left + r.width / 2 - wide / 2));
    setAt(side
      ? { left: r.right + 14, bottom: Math.max(12, window.innerHeight - r.bottom), transformOrigin: 'bottom left' }
      : { left, top: r.bottom + 12, transformOrigin: `${r.left + r.width / 2 - left}px 0` });
  };
  return (
    <>
      <AnimatePresence initial={false}>
        {some && (
          <motion.div key="together" className="together" initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }} transition={{ type: 'spring', stiffness: 500, damping: 34 }}>
            <button ref={btn} type="button" className={`together-btn${at || home ? ' on' : ''}${at ? ' out' : ''}${snap ? ' snap' : ''}`}
              aria-label={one ? `${here[0].name} is in this game too. Open their page` : `${here.length} friends are in this game too`} aria-haspopup={one ? undefined : 'dialog'} aria-expanded={one ? undefined : !!at}
              onPointerEnter={(e) => { here.forEach((p) => getProfile(p.name, 60000)); if (e.pointerType === 'mouse' && !at) setTip(true); }} onPointerLeave={() => setTip(false)}
              onFocus={(e) => !at && e.currentTarget.matches(':focus-visible') && setTip(true)} onBlur={() => setTip(false)}
              onClick={() => { setTip(false); if (one) setWho(here[0].name); else if (at) shut(); else open(); }}>
              {one ? <Face p={here[0]} size={36} on /> : (
                <>
                  <span className="together-bubble"><span className="together-faces">
                    <AnimatePresence initial={false}>
                      {shown.map((p, i) => {
                        const [x, y, d] = spots[i];
                        return (
                          <motion.span key={p.name} className="together-spot" data-name={p.name}
                            initial={{ opacity: 0, scale: 0.4, left: x - d / 2, top: y - d / 2, width: d, height: d }} animate={{ opacity: 1, scale: 1, left: x - d / 2, top: y - d / 2, width: d, height: d }} exit={{ opacity: 0, scale: 0.4 }}
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}>
                            <AvatarImg avatar={p.avatar} own={ownPic(p)} size="100%" />
                            <span className="together-ghost" aria-hidden><AvatarImg avatar={p.avatar} own={ownPic(p)} size="100%" /></span>
                          </motion.span>
                        );
                      })}
                    </AnimatePresence>
                  </span></span>
                  <span className="together-dot" />
                </>
              )}
            </button>
            <AnimatePresence>
              {tip && !at && (
                <motion.span key="tip" className="together-tip" role="status"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.15, ease: 'easeOut' }}>
                  {one ? <><b>{here[0].name}</b> is in this game too</> : <><b>{here.length} friends</b> are playing this too</>}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
      {createPortal(<AnimatePresence custom={snap}>{at && <InGame key="list" at={at} game={game} people={here} onClose={shut} onWho={pick} />}</AnimatePresence>, document.body)}
      {/* (tells the player to leave the keyboard alone) */}
      {(who || at) && <span className="profile-menu" hidden />}
      <Panel open={!!who} start={who} onClose={() => setWho(null)} />
    </>
  );
}

// The faces fly out of the bubble to their places in the list, and back in when it
// closes: each along a curve (out of the sidebar, sideways then up; out of the top
// bar, down then sideways; the same curve backwards on the way home), quick, landing with a touch of bounce, one just
// after another.
const moving = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || getState().calm;
const spotOf = (name) => document.querySelector(`.together-spot[data-name="${CSS.escape(name)}"]`);
const flying = new Set();     // the ones in the air, to stop if the list changes its mind
// (two springs: one carries it along the curve, the other sizes it, a bit bouncier,
// so it swells and settles on landing rather than growing in a straight line)
const ALONG = { type: 'spring', stiffness: 260, damping: 24, mass: 0.8 };
const GROW = { type: 'spring', stiffness: 340, damping: 14, mass: 0.7 };
function fly(from, to, i, out) {
  // (the list pops in as they go, so where they're headed is looked up as they fly)
  const a = from.getBoundingClientRect(), full = to.offsetWidth;
  let b = to.getBoundingClientRect();
  const look = out ? from : to;     // (the bubble's picture of them)
  const land = out ? to : to.querySelector('.avatar');
  const plane = document.createElement('span');
  plane.className = 'together-fly';
  plane.style.width = plane.style.height = `${full}px`;
  plane.innerHTML = (look.querySelector(':scope > .avatar') || look).outerHTML;
  // (on the way out it starts as faded as the bubble was, and brightens as it goes)
  const dim = out ? +getComputedStyle(from.closest('.together-faces')).opacity : 1;
  plane.style.opacity = dim;
  document.body.appendChild(plane);
  if (land) land.style.visibility = 'hidden';
  // a curve through the corner the bubble and the list share
  const side = !!document.querySelector('.player-side .together');
  let t = 0, size = a.width;
  const draw = () => {
    if (out) b = to.getBoundingClientRect();
    // (out of the sidebar: sideways, then up; out of the top bar: down, then sideways.
    // Home again along the same curve backwards.)
    const [cx, cy] = out === side ? [b.left, a.top] : [a.left, b.top];
    const u = 1 - t;
    const x = u * u * a.left + 2 * u * t * cx + t * t * b.left, y = u * u * a.top + 2 * u * t * cy + t * t * b.top;
    plane.style.transform = `translate(${x}px, ${y}px) scale(${size / full})`;
    if (dim < 1) plane.style.opacity = dim + (1 - dim) * Math.min(1, Math.max(0, t) * 2.5);
  };
  draw();
  const delay = i * 0.04;
  const runs = [
    animate(0, 1, { ...ALONG, delay, onUpdate: (v) => { t = v; draw(); } }),
    animate(a.width, full, { ...GROW, delay, onUpdate: (v) => { size = v; draw(); } }),
  ];
  let landed;
  const go = { landed: new Promise((r) => { landed = r; }) };
  const done = () => { flying.delete(go); plane.remove(); if (land) land.style.visibility = ''; landed(); };
  go.stop = () => { runs.forEach((r) => r.stop()); done(); };
  flying.add(go);
  Promise.all(runs.map((r) => r.finished)).then(() => { if (flying.has(go)) done(); }, () => {});
  return go;
}
// out of the bubble into the list (gives back a way to stop them, for a list closed before they land)
function flyOut(list) {
  if (moving()) return () => {};
  const all = [];
  list.querySelectorAll('[data-face]').forEach((to, i) => { const from = spotOf(to.dataset.face); if (from) all.push(fly(from, to, i, true)); });
  return () => all.forEach((go) => go.stop());
}
// and home again, from wherever they are in the list (once they're all back in)
function flyBack(list) {
  [...flying].forEach((go) => go.stop());
  if (!list || moving()) return Promise.resolve();
  const all = [];
  list.querySelectorAll('[data-face]').forEach((from, i) => {
    const to = spotOf(from.dataset.face);
    if (!to) return;
    all.push(fly(from, to, i, false).landed);
    from.style.visibility = 'hidden';
  });
  return Promise.all(all);
}

// the friends in your game, in a list like the notifications one
function InGame({ at, game, people, onClose, onWho }) {
  const light = useLight();
  const box = useRef(null);
  const close = useRef(onClose); close.current = onClose;
  useLayoutEffect(() => (box.current ? flyOut(box.current) : undefined), []);
  useEffect(() => {
    const was = document.activeElement;
    box.current?.focus({ preventScroll: true });
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close.current(); } };
    window.addEventListener('keydown', key, true);
    window.addEventListener('resize', close.current);
    return () => { window.removeEventListener('keydown', key, true); window.removeEventListener('resize', close.current); if (was?.isConnected) was.focus?.({ preventScroll: true }); };
  }, []);
  return (
    <div className="n-layer">
      <div className="n-away" onClick={onClose} />
      <motion.div className="n-pop" style={at} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 36 }}
        variants={{ gone: (snap) => (snap ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: 0.97, transition: { duration: 0.12 } }) }} exit="gone">
        <Squircle ref={box} radius={20} tabIndex={-1} role="dialog" aria-label={`Friends in ${game.name}`} className="n-box together-box" border={light ? '#e3e3e8' : '#2c2d34'}>
          <header className="n-head"><h2>Playing with you</h2></header>
          <div className="n-list">
            {people.map((p) => <Notice key={p.name} p={p} what={`In ${game.name}`} onOpen={() => onWho(p.name)} />)}
          </div>
        </Squircle>
      </motion.div>
    </div>
  );
}

export function Bell() {
  const { incoming, notices, friends, ready } = useFriends();
  const [at, setAt] = useState(null);      // where the list opens
  const [who, setWho] = useState(null);    // whose page it led to
  const btn = useRef(null);
  const opener = useRef(null);
  // a friend's toast clicked. (There can be a bell in the nav and one in the game's bar:
  // only the one you can see answers.)
  useEffect(() => {
    const go = (e) => {
      const b = btn.current, r = b?.getBoundingClientRect();
      if (!r?.width || !b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))) return;
      if (e.detail.page && [...incoming, ...friends].some((p) => p.name === e.detail.name)) { setAt(null); setWho(e.detail.name); }
      else { setWho(null); opener.current(); }
    };
    window.addEventListener(OPEN_FRIEND, go);
    return () => window.removeEventListener(OPEN_FRIEND, go);
  });
  if (!ready) return null;
  const count = unseen({ incoming, notices });
  const open = opener.current = () => {
    const r = btn.current.getBoundingClientRect(), side = r.left < window.innerWidth / 2;
    // under the bell, or beside it in the sidebar
    setAt(side
      ? { left: r.right + 14, bottom: Math.max(12, window.innerHeight - r.bottom), transformOrigin: 'bottom left' }
      : { right: Math.max(12, Math.min(document.documentElement.clientWidth - r.right, document.documentElement.clientWidth - 12 - Math.min(316, window.innerWidth - 24))), top: r.bottom + 12, transformOrigin: 'top right' });
  };
  return (
    <div className="bell">
      <button ref={btn} type="button" className={`bell-btn${at ? ' on' : ''}`} onClick={() => (at ? setAt(null) : open())} aria-label={count ? `Notifications, ${count} new` : 'Notifications'} title="Notifications" aria-haspopup="dialog" aria-expanded={!!at}>
        <span className={`bell-icon${count ? ' some' : ''}`}><Icon icon={BellIcon} size={24} /></span>
        <AnimatePresence initial={false}>
          {count > 0 && <motion.span key="count" className="bell-count" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 600, damping: 26 }}><span>{count > 9 ? '9+' : count}</span></motion.span>}
        </AnimatePresence>
      </button>
      {/* tells the player to leave the keyboard alone */}
      {(at || who) && <span className="profile-menu" hidden />}
      {createPortal(<AnimatePresence>{at && <List key="list" at={at} onClose={() => setAt(null)} onWho={(name) => { setAt(null); setWho(name); }} />}</AnimatePresence>, document.body)}
      <Panel open={!!who} start={who} onClose={() => setWho(null)} />
    </div>
  );
}
