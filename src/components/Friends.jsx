// The Friends tab of your panel, and the bell beside your picture.
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, usePresence } from 'motion/react';
import { ArrowLeft02Icon, BellIcon, Cancel01Icon, MoreHorizontalIcon, PlayIcon, Tick02Icon, UserAdd01Icon, UserBlock01Icon, UserMinus01Icon } from '@hugeicons/core-free-icons';
import { AvatarImg, Icon, Name, Squircle } from './ui.jsx';
import { PlayerContext, Thumb } from './GameCard.jsx';
import Panel, { Banner, Button, Words, duration } from './Panel.jsx';
import { accept, addFriend, block, clearNotice, clearNotices, getProfile, invite, knownProfile, lookUp, markSeen, nowPlaying, removeFriend, unblock, unseen, useFriends, watch } from '../friends.js';
import { useAccount } from '../account.js';
import { useGames } from '../data.js';
import { navigate } from '../router.js';
import { getState, useStore } from '../store.js';
import { MAX_NAME, VERIFIED, nameProblem } from '../names.js';
import { useLight } from '../theme.js';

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

// '2 hr ago'
function since(secs) {
  const m = Math.floor(secs / 60), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min ago`;
  if (h < 24) return `${h} hr ago`;
  if (d < 7) return d === 1 ? 'Yesterday' : `${d} days ago`;
  return d < 60 ? `${Math.floor(d / 7)} wk ago` : 'A while ago';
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
    getProfile(p.name, asking || sent ? 5000 : 0).then((r) => { if (on) setPage(r); });
    return () => { on = false; };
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
                  <Thumb game={g} size={48} radius={9} />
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
          {ready && !friends.length && <p className="f-nobody">Add a friend to see what they’re playing.</p>}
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
            {none && <p className="n-none">You’re all caught up.</p>}
          </div>
        </Squircle>
      </motion.div>
    </div>
  );
}

export function Bell() {
  const { incoming, notices, ready } = useFriends();
  const [at, setAt] = useState(null);      // where the list opens
  const [who, setWho] = useState(null);    // whose page it led to
  const btn = useRef(null);
  if (!ready) return null;
  const count = unseen({ incoming, notices });
  const open = () => {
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
