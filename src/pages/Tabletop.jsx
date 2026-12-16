// Tabletop: turn-based board and card games with friends (a prototype; see
// src/tabletop/store.js for what's pretend). /tabletop is the home of your
// matches. /tabletop/<id> opens one over it in Julio's own game player, the same
// way any game opens: <id> is a match, or new-<game> (pick who to play),
// with-<friend> (pick a game) or invite-<invite>.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Flag02Icon, MoreHorizontalIcon, Robot01Icon, SentIcon, PlayIcon,
  UserBlock01Icon, Alert02Icon, MessageBlockedIcon, Search01Icon, RefreshIcon,
} from '@hugeicons/core-free-icons';
import { Thumb } from '../components/GameCard.jsx';
import GradualBlur from '../components/GradualBlur.jsx';
import { Avatar, AvatarImg, Icon, Name, Squircle } from '../components/ui.jsx';
import { toast } from '../components/Toast.jsx';
import { SIGN_UP } from '../components/Welcome.jsx';
import Player from '../player/Player.jsx';
import { navigate, useRoute } from '../router.js';
import { useStore } from '../store.js';
import { useGames } from '../data.js';
import {
  COMPUTER, FRIENDS, GAMES, PEOPLE, REACTIONS, STRANGERS, accept, ago, board, decline, filtered, gameBySlug, move, person,
  rematch, reset, resign, rules, say, setAs, setMatch, start, useTabletop, whoseTurn,
} from '../tabletop/store.js';
import { BOARDS, Card, CheckersBoard, ChessBoard, Sea } from '../tabletop/Boards.jsx';
import { ChessPiece, Disc } from '../tabletop/Pieces.jsx';
import * as eights from '../tabletop/eights.js';
import * as seabattle from '../tabletop/seabattle.js';
import '../tabletop/demo.js';
import '../tabletop/tabletop.css';

export default function Tabletop({ match }) {
  const as = useTabletop((s) => s.as);
  return (
    <>
      <div className="page-inner has-hero tabletop">
        <TableHero />
        {as === 'young' ? <Gate /> : <Home as={as} />}
      </div>
      {as !== 'young' && <Room id={match} as={as} />}
      <ProtoBar as={as} />
    </>
  );
}

// Each game's table, from the seamless textures: wood, leather and felt.
const TABLE = { chess: 'wood', checkers: 'leather', 'sea-battle': 'wood', 'crazy-eights': 'felt' };

// Someone's picture: a friend's is their Julio's picture; the computer has its own.
export function Face({ p, size = 40, dot = false }) {
  if (p.you) return <span className="tt-face" style={{ width: size, height: size }}><Avatar size={size} /></span>;
  if (p.computer) return <span className="tt-bot" style={{ width: size, height: size }}><Icon icon={Robot01Icon} size={size * 0.48} /></span>;
  return (
    <span className="tt-face" style={{ width: size, height: size }}>
      <AvatarImg avatar={p.avatar} size={size} />
      {dot && p.online && <span className="tt-online" />}
    </span>
  );
}
const ME = { you: true };
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// ---------- opening a match in the player ----------
// The card it opens from, so the player can grow out of it (and shrink back in).
let from = null;
function openRoom(id, el) {
  const card = el?.closest('[data-card]');
  const thumb = card?.querySelector('[data-thumb]');
  from = card ? { key: card.dataset.card, rect: thumb?.getBoundingClientRect() || null } : null;
  navigate(`/tabletop/${id}`, { state: { fromTabletop: true } });
}
// from one thing in the player to the next (a lobby to its match, a rematch): the
// back button still goes straight home
const swapRoom = (id) => navigate(`/tabletop/${id}`, { replace: true, state: window.history.state });
function closeRoom() {
  if (window.history.state?.fromTabletop) window.history.back();
  else navigate('/tabletop');
}

// The player, over the Tabletop page, for as long as the address names something.
function Room({ id, as }) {
  const route = useRoute();
  const data = useGames();
  const [open, setOpen] = useState(null);      // { id, key, rect, closing, n }
  const n = useRef(0);
  useEffect(() => {
    if (id && (!open || open.closing)) {
      setOpen({ id, key: from?.key || `tt:${id}`, rect: from?.rect || null, n: ++n.current });
      from = null;
    } else if (id && open.id !== id) setOpen({ ...open, id });
    else if (!id && open && !open.closing) setOpen({ ...open, closing: true });
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open || open.closing) return undefined;
    const key = (e) => {
      if (e.key !== 'Escape' || document.fullscreenElement || e.defaultPrevented) return;
      if (/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) { document.activeElement.blur(); return; }
      closeRoom();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open]);

  const matches = useTabletop((s) => s.matches);
  const invites = useTabletop((s) => s.invites);
  const onClosed = useCallback(() => setOpen((o) => (o?.closing ? null : o)), []);
  if (!open || route.page === 'play') return null;

  // what the player shows as the "game": the card's picture while it opens
  const what = open.id;
  let g = null, texture = 'felt';
  const m = matches.find((x) => x.id === what);
  if (m) g = gameBySlug[m.game];
  else if (what.startsWith('new-')) g = gameBySlug[what.slice(4)];
  else if (what.startsWith('invite-')) g = gameBySlug[invites.find((i) => `invite-${i.id}` === what)?.game];
  if (g) texture = TABLE[g.slug] || 'felt';
  const friend = what.startsWith('with-') && PEOPLE[what.slice(5)];
  const face = friend && data?.bySlug?.[friend.avatar.game];
  const game = g ? { ...g, slug: open.key } : { slug: open.key, name: friend ? `Challenge ${friend.name}` : 'Tabletop', icon: face?.icon, color: face?.color };

  return createPortal(
    <Player
      key={open.n}
      game={game}
      fromRect={open.rect}
      closing={!!open.closing}
      onClosed={onClosed}
      onNavigate={(path) => navigate(path)}
      onSwitch={(slug) => navigate(`/play/${encodeURIComponent(slug)}`)}
      table={(
        <div className={`tabletop tt-room ${texture}`} style={g ? { '--c1': g.color[0], '--c2': g.color[1] } : null}>
          {m ? <Match m={m} as={as} />
            : what.startsWith('new-') && g ? <Lobby key={what} as={as} game={g.slug} />
              : friend ? <Lobby key={what} as={as} friend={friend.name} />
                : what.startsWith('invite-') && g ? <Invite id={what.slice(7)} />
                  : <Missing />}
        </div>
      )}
    />,
    document.body,
  );
}

// ---------- the top: the table running off into the distance ----------
// Pinned to the top of the screen, like the header on the home page and Explore:
// as the page scrolls it rises a little, blurs and fades.
function TableHero() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    let raf = 0;
    const frame = () => {
      raf = 0;
      const t = Math.min(Math.max(window.scrollY, 0) / 420, 1);
      el.style.setProperty('--t', t.toFixed(3));
      el.style.visibility = t >= 1 ? 'hidden' : '';
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    frame();
    window.addEventListener('scroll', kick, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', kick); };
  }, []);
  return (
    <div className="hero tt-hero" ref={ref} aria-hidden="true">
      <div className="tt-hero-move">
        <div className="tt-floor" />
        <div className="tt-lights" />
      </div>
      <GradualBlur target="parent" position="bottom" height="62%" strength={2} layers={8} curve="bezier" exponential tint="var(--bg)" zIndex={1} />
      <div className="tt-hero-top" />
    </div>
  );
}

// Game Center's bubbles: flat, a little oval, leaning toward the pointer. Each
// takes you to its part of the page.
function Bubbles({ items }) {
  const ref = useRef(null);
  useEffect(() => {
    const box = ref.current;
    if (!box || reduced()) return undefined;
    let raf = 0, x = 0, y = 0;
    const paint = () => {
      raf = 0;
      const b = box.getBoundingClientRect();
      box.style.setProperty('--mx', ((x - (b.left + b.width / 2)) / window.innerWidth).toFixed(3));
      box.style.setProperty('--my', ((y - (b.top + b.height / 2)) / window.innerHeight).toFixed(3));
      box.querySelectorAll('.tt-bubble').forEach((el) => {
        const r = el.getBoundingClientRect();
        const dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2);
        const near = Math.max(0, 1 - Math.hypot(dx, dy) / 260);
        el.style.setProperty('--px', `${(dx * near * 0.14).toFixed(1)}px`);
        el.style.setProperty('--py', `${(dy * near * 0.14).toFixed(1)}px`);
        el.style.setProperty('--near', near.toFixed(3));
      });
    };
    const moved = (e) => { x = e.clientX; y = e.clientY; if (!raf) raf = requestAnimationFrame(paint); };
    window.addEventListener('pointermove', moved, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', moved); };
  }, []);
  const go = (target) => document.getElementById(target)?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
  return (
    <div className="tt-bubbles" ref={ref}>
      {items.map((it, k) => (
        <button key={it.label} type="button" className={`tt-bubble b${k}`} onClick={() => go(it.target)} aria-label={`${it.n} ${it.label}`}>
          <motion.span key={it.n} className="tt-bubble-n" initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 24 }}>{it.n}</motion.span>
          <span className="tt-bubble-l">{it.label}</span>
        </button>
      ))}
    </div>
  );
}

// ---------- Little live boards, for cards ----------
function Mini({ game, state }) {
  const none = () => {};
  if (game === 'chess') return <div className="tt-mini"><ChessBoard state={state} mine={false} onMove={none} still /></div>;
  if (game === 'checkers') return <div className="tt-mini"><CheckersBoard state={state} mine={false} onMove={none} still /></div>;
  if (game === 'sea-battle') {
    const placing = !state.ready.a;
    return (
      <div className="tt-mini sea">
        <Sea fleet={placing ? state.fleets.a : state.fleets.b} shots={placing ? [] : state.shots.b} show={placing} lastShot={state.last?.by === 'a' ? state.last.i : null} still />
      </div>
    );
  }
  if (game === 'crazy-eights') {
    const hand = state.hands.a.slice(0, 7);
    return (
      <div className="tt-mini eights">
        <span className="tt-mini-pile"><Card card={eights.top(state)} /></span>
        <span className="tt-mini-hand">{hand.map((c, k) => <Card key={c} card={c} style={{ '--fan': `${(k - (hand.length - 1) / 2) * 7}deg` }} />)}</span>
      </div>
    );
  }
  return null;
}

// A game that plays itself, a move every so often: for the featured cards.
function useAutoplay(slug, every = 1500) {
  const fresh = () => {
    const x = rules(slug).start();
    if (slug === 'sea-battle') x.ready = { a: true, b: true };
    return x;
  };
  const [s, setS] = useState(() => {
    let x = fresh();
    for (let i = 0; i < (slug === 'sea-battle' ? 10 : 6); i++) x = rules(slug).step(x);
    return x;
  });
  const calm = useStore((st) => st.calm);
  useEffect(() => {
    if (calm || reduced()) return undefined;
    const t = setInterval(() => setS((x) => (rules(slug).winner(x) || (x.board && x.board.filter(Boolean).length < 6) ? fresh() : rules(slug).step(x))), every);
    return () => clearInterval(t);
  }, [slug, every, calm]); // eslint-disable-line react-hooks/exhaustive-deps
  return s;
}

// ---------- Home ----------
function Home({ as }) {
  const { matches, invites } = useTabletop();
  const user = useStore((s) => s.user);
  const guest = as === 'guest';
  const shown = guest ? matches.filter((m) => m.kind === 'computer') : matches;
  const yours = shown.filter((m) => whoseTurn(m) === 'me').sort((a, b) => a.updated - b.updated);
  const theirs = shown.filter((m) => whoseTurn(m) === 'them').sort((a, b) => b.updated - a.updated);
  const done = shown.filter((m) => m.status !== 'play').sort((a, b) => b.updated - a.updated).slice(0, 5);
  const online = FRIENDS.filter((f) => f.online).length;
  const wins = board().find((r) => r.you)?.wins || 0;
  const waiting = yours.length + (guest ? 0 : invites.length);

  return (
    <>
      <header className="tt-head">
        <div className="tt-head-words">
          {guest ? (
            <h1 className="hero-title">Tabletop</h1>
          ) : (
            <div className="welcome tt-welcome">
              <Avatar size={52} />
              <h1>Welcome back{user?.username && <>, <Name name={user.username} /></>}</h1>
            </div>
          )}
          <p className="tt-lede">
            {guest ? 'Board and card games, one turn at a time. Play the computer now, or sign up to play your friends.'
              : waiting ? `${waiting === 1 ? 'One game is' : `${waiting} games are`} waiting on you.` : 'Nothing’s waiting on you.'}
          </p>
          {guest && <Squircle as="button" radius={20} type="button" className="btn-play" onClick={() => window.dispatchEvent(new Event(SIGN_UP))}><span className="lbl">Sign up to play friends</span></Squircle>}
        </div>
        {!guest && (
          <Bubbles items={[
            { n: waiting, label: 'Your turn', target: 'tt-your-turn' },
            { n: online, label: 'Friends on', target: 'tt-friends' },
            { n: wins, label: 'Wins', target: 'tt-week' },
          ]} />
        )}
      </header>

      <Featured guest={guest} />

      {(guest ? yours.length > 0 : invites.length + yours.length > 0) && (
        <Section id="tt-your-turn" title="Your turn">
          <div className="row-scroll tt-cards">
            {!guest && invites.map((inv) => <InviteCard key={inv.id} inv={inv} />)}
            {yours.map((m) => <MatchCard key={m.id} m={m} />)}
          </div>
        </Section>
      )}
      {theirs.length > 0 && (
        <Section title="Waiting on them">
          <div className="row-scroll tt-cards">{theirs.map((m) => <MatchCard key={m.id} m={m} />)}</div>
        </Section>
      )}

      {!guest && (
        <Section id="tt-friends" title="Friends">
          <div className="row-scroll tt-friends">
            {[...FRIENDS].sort((a, b) => b.online - a.online).map((p) => <Friend key={p.name} p={p} />)}
          </div>
        </Section>
      )}

      <Section title="Games">
        <div className="row-scroll">{GAMES.map((g) => <GameCard key={g.slug} g={g} />)}</div>
      </Section>

      {!guest ? (
        <div className="tt-two" id="tt-week">
          <Section title="This week"><Podium /></Section>
          <Section title="Around your friends"><Activity /></Section>
        </div>
      ) : (
        <Squircle radius={24} className="tt-join">
          <div className="tt-join-faces">{FRIENDS.slice(0, 4).map((p) => <Face key={p.name} p={p} size={40} />)}</div>
          <div className="tt-join-words">
            <h2>Your friends are already playing</h2>
            <p className="muted">With an account you can challenge them, chat in matches and see where you rank.</p>
          </div>
          <Squircle as="button" radius={20} type="button" className="btn-play" onClick={() => window.dispatchEvent(new Event(SIGN_UP))}><span className="lbl">Sign up</span></Squircle>
        </Squircle>
      )}

      {done.length > 0 && (
        <Section title="Finished">
          <div className="tt-done-list">{done.map((m) => <DoneRow key={m.id} m={m} />)}</div>
        </Section>
      )}
    </>
  );
}

function Section({ id, title, children }) {
  return (
    <section className="row tt-section" id={id}>
      <header className="row-head"><h2>{title}</h2></header>
      {children}
    </section>
  );
}

// Like Explore's featured cards, with each game playing itself on its own table.
function Featured({ guest }) {
  const playing = { checkers: ['mia', 'leo'], chess: ['kai', 'zoe'], 'sea-battle': ['kai'], 'crazy-eights': ['ava', 'mia'] };
  return (
    <div className="row-scroll tt-featured">
      {GAMES.filter((g) => g.ready).map((g, k) => <Feature key={g.slug} g={g} k={k} who={guest ? [] : playing[g.slug] || []} />)}
    </div>
  );
}
function Feature({ g, k, who }) {
  const s = useAutoplay(g.slug, 1300 + k * 170);
  return (
    <div className="tt-feature" data-card={`tt:feature:${g.slug}`}>
      <Squircle radius={14} className="flow-panel tt-feature-panel" border="#ffffff" borderOpacity={0.1} data-thumb="" style={{ '--tint': g.color[1] }}>
        <div className={`tt-felt ${TABLE[g.slug]}`} />
        <div className="tt-feature-board"><Mini game={g.slug} state={s} /></div>
        <div className="flow-shade" />
        <div className="flow-kicker lbl">{who.length ? `${who.length} ${who.length === 1 ? 'friend' : 'friends'} playing` : 'Tabletop'}</div>
        <div className="flow-copy">
          <div className="flow-words">
            <h2 className="flow-title">{g.name}</h2>
            <div className="flow-desc">{g.blurb}</div>
          </div>
          <Squircle as="button" radius={10} type="button" className="btn-play" onClick={(e) => openRoom(`new-${g.slug}`, e.currentTarget)}>
            <Icon icon={PlayIcon} size={16} stroke={0} fill="currentColor" /><span className="lbl">Play</span>
          </Squircle>
        </div>
      </Squircle>
    </div>
  );
}

// A match, as a card: its board as it stands on its table, who it's with, where it's at.
function MatchCard({ m }) {
  const p = person(m), mine = whoseTurn(m) === 'me';
  const placing = m.game === 'sea-battle' && !m.state.ready.a;
  const last = m.feed.filter((f) => f.by === 'them').pop();
  const said = last?.react ? REACTIONS.find((r) => r.id === last.react)?.text : last?.text;
  const who = p.computer ? 'Computer' : p.name;
  return (
    <button type="button" className="tt-card-btn" data-card={`tt:${m.id}`} onClick={(e) => openRoom(m.id, e.currentTarget)}>
      <Squircle radius={14} className={`tt-art ${m.game}`} border="#ffffff" borderOpacity={0.08} data-thumb="">
        <span className={`tt-felt ${TABLE[m.game]}`} />
        <span className="tt-art-board"><Mini game={m.game} state={m.state} /></span>
        {said && <span className="tt-said">{said}</span>}
      </Squircle>
      <span className="tt-card-who">
        <Face p={p} size={22} dot />
        <span className="card-name"><Name name={who} /></span>
      </span>
      <span className="tt-card-note">
        {mine ? <span className="tt-yours">{placing ? 'Place your fleet' : 'Your move'}</span>
          : m.hold ? 'Hasn’t looked yet' : <><span className="tt-typing"><i /><i /><i /></span>Thinking</>}
        <span className="muted"> · {ago(m.updated)}</span>
      </span>
    </button>
  );
}

function InviteCard({ inv }) {
  const p = PEOPLE[inv.from], g = gameBySlug[inv.game];
  return (
    <button type="button" className="tt-card-btn" data-card={`tt:invite-${inv.id}`} onClick={(e) => openRoom(`invite-${inv.id}`, e.currentTarget)}>
      <Squircle radius={14} className="tt-art invite" border="#ffffff" borderOpacity={0.08} data-thumb="" style={{ '--c1': g.color[0], '--c2': g.color[1] }}>
        <span className={`tt-felt ${TABLE[g.slug]}`} />
        <span className="tt-invite"><Face p={p} size={64} /><span className="tt-invite-icon"><Thumb game={g} size={30} /></span></span>
      </Squircle>
      <span className="tt-card-who">
        <span className="card-name"><Name name={p.name} /> challenged you</span>
      </span>
      <span className="tt-card-note"><span className="tt-yours">{g.name}</span><span className="muted"> · {ago(inv.at)}</span></span>
    </button>
  );
}

// Game Center's friends: who's around, and what they're playing on Julio's.
function Friend({ p }) {
  const data = useGames();
  const playing = p.playing && data?.bySlug?.[p.playing];
  return (
    <button type="button" className={`tt-friend${p.online ? ' on' : ''}`} data-card={`tt:with-${p.name}`} onClick={(e) => openRoom(`with-${p.name}`, e.currentTarget)}>
      <span className="tt-friend-face" data-thumb=""><Face p={p} size={72} dot /></span>
      <span className="tt-friend-name"><Name name={p.name} /></span>
      <span className="tt-friend-note">{playing ? `Playing ${playing.name}` : p.online ? 'Online' : `On ${ago(Date.now() - p.seen)} ago`}</span>
    </button>
  );
}

// The same as a game card on Explore, without the tilt.
function GameCard({ g }) {
  return (
    <button type="button" className="card tt-game" data-card={`tt:game:${g.slug}`} disabled={!g.ready} onClick={(e) => openRoom(`new-${g.slug}`, e.currentTarget)}>
      <Thumb game={g} />
      <span className="card-name">{g.name}</span>
      {!g.ready && <span className="tt-soon">Coming soon</span>}
    </button>
  );
}

function DoneRow({ m }) {
  const p = person(m), g = gameBySlug[m.game];
  const them = p.computer ? 'the computer' : p.name;
  const words = m.status === 'won' ? `You beat ${them}` : m.status === 'lost' ? (m.resigned ? `You resigned to ${them}` : `${p.computer ? 'The computer' : p.name} won`) : `Drew with ${them}`;
  return (
    <div className="tt-done" data-card={`tt:${m.id}`}>
      <button type="button" className="tt-done-open" onClick={(e) => openRoom(m.id, e.currentTarget)}>
        <Thumb game={g} size={44} />
        <span className="tt-row-words"><span>{words}</span><span className="muted small">{g.name} · {ago(m.updated)} ago</span></span>
      </button>
      <span className={`tt-result ${m.status}`}>{m.status === 'won' ? 'Won' : m.status === 'lost' ? 'Lost' : 'Draw'}</span>
      <button type="button" className="see-all" onClick={(e) => openRoom(rematch(m.id), e.currentTarget)}>Rematch</button>
    </div>
  );
}

// This week's friends leaderboard: the top three on a podium.
function Podium() {
  const all = useTabletop();
  const rows = useMemo(() => board(all), [all]);
  const user = useStore((s) => s.user);
  const top = [rows[1], rows[0], rows[2]];
  const label = (r) => (r.you ? (user?.username ? <Name name={user.username} /> : 'You') : <Name name={r.name} />);
  return (
    <Squircle radius={20} className="tt-panel tt-podium">
      <div className="tt-steps">
        {top.map((r, k) => r && (
          <div key={r.name} className={`tt-step s${[2, 1, 3][k]}${r.you ? ' you' : ''}`}>
            <Face p={r.you ? ME : r.person} size={[46, 56, 42][k]} />
            <span className="tt-step-name">{label(r)}</span>
            <span className="tt-step-block"><span className="tt-step-n">{[2, 1, 3][k]}</span><span className="tt-step-wins">{r.wins} wins</span></span>
          </div>
        ))}
      </div>
      <div className="tt-rest">
        {rows.slice(3).map((r, k) => (
          <div key={r.name} className={`tt-rank${r.you ? ' you' : ''}`}>
            <span className="tt-rank-n">{k + 4}</span><Face p={r.you ? ME : r.person} size={26} /><span className="tt-rank-name">{label(r)}</span><span className="muted">{r.wins} wins</span>
          </div>
        ))}
      </div>
    </Squircle>
  );
}

// What your friends are up to, as it happens (made up, every few seconds).
const HAPPENINGS = [
  (f) => [f[0], 'beat pawnstar at Chess', 'chess'],
  (f) => [f[1], `crowned a king against ${f[2].name}`, 'checkers'],
  (f) => [f[2], `sank ${f[0].name}’s flagship`, 'sea-battle'],
  (f) => [f[0], 'is on a 4-game streak', null],
  (f) => [f[1], `started Crazy Eights with ${f[0].name}`, 'crazy-eights'],
  (f) => [f[2], 'castled, then won in 31 moves', 'chess'],
  (f) => [f[0], 'went out with an eight', 'crazy-eights'],
  (f) => [f[1], 'jumped three pieces in one turn', 'checkers'],
];
function happening(k, at) {
  const f = [...FRIENDS].sort(() => Math.random() - 0.5);
  const [p, text, game] = HAPPENINGS[k % HAPPENINGS.length](f);
  return { id: `${k}-${at}`, p, text, game, at };
}
function Activity() {
  const [items, setItems] = useState(() => [0, 1, 2, 3].map((k) => happening(k, Date.now() - (k + 1) * 7 * 60e3)));
  useEffect(() => {
    let k = 4;
    const t = setInterval(() => setItems((x) => [happening(k++, Date.now()), ...x].slice(0, 5)), 11000);
    return () => clearInterval(t);
  }, []);
  return (
    <Squircle radius={20} className="tt-panel tt-activity">
      <AnimatePresence initial={false}>
        {items.map((it) => (
          <motion.div key={it.id} className="tt-act" layout initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 34 }}>
            <Face p={it.p} size={32} dot />
            <span className="tt-act-words"><span><span className="tt-strong"><Name name={it.p.name} /></span> {it.text}</span><span className="muted small">{ago(it.at) === 'now' ? 'Just now' : `${ago(it.at)} ago`}</span></span>
            {it.game && <Thumb game={gameBySlug[it.game]} size={28} />}
          </motion.div>
        ))}
      </AnimatePresence>
    </Squircle>
  );
}

// ---------- In the player: picking who (or what) to play ----------
function Lobby({ as, game, friend }) {
  const guest = as === 'guest';
  const [finding, setFinding] = useState(false);
  const g = game && gameBySlug[game];
  const f = friend && PEOPLE[friend];
  useEffect(() => {
    if (!finding) return undefined;
    const t = setTimeout(() => { const s = STRANGERS[Math.floor(Math.random() * STRANGERS.length)]; swapRoom(start(game, s.name, 'random')); }, 1800);
    return () => clearTimeout(t);
  }, [finding, game]);
  const go = (opp, kind, slug = game) => swapRoom(start(slug, opp, kind));

  if (f) {
    return (
      <div className="tt-lobby">
        <div className="tt-lobby-head">
          <Face p={f} size={88} dot />
          <h1>Challenge <Name name={f.name} /></h1>
          <p>{f.online ? 'Online now. Pick a game and make the first move.' : 'They’ll get a notification. You can make the first move.'}</p>
        </div>
        <div className="tt-lobby-games">
          {GAMES.map((x) => (
            <button key={x.slug} type="button" className="card tt-game" disabled={!x.ready} onClick={() => go(f.name, 'friend', x.slug)}>
              <Thumb game={x} />
              <span className="card-name">{x.name}</span>
              {!x.ready && <span className="tt-soon">Coming soon</span>}
            </button>
          ))}
        </div>
      </div>
    );
  }
  if (finding) {
    return (
      <div className="tt-lobby">
        <div className="tt-lobby-head">
          <span className="tt-radar"><Face p={ME} size={80} /><i /><i /><i /></span>
          <h1>Finding a player</h1>
          <p>Someone new near your level. Anyone you’ve blocked is skipped.</p>
          <button type="button" className="tt-ghost" onClick={() => setFinding(false)}>Cancel</button>
        </div>
      </div>
    );
  }
  return (
    <div className="tt-lobby">
      <div className="tt-lobby-head">
        <Thumb game={g} size={96} />
        <h1>{g.name}</h1>
        <p>{guest ? 'Play the computer now. Sign up to play your friends.' : 'Who are you playing?'}</p>
      </div>
      <div className="tt-who-list">
        {!guest && [...FRIENDS].sort((a, b) => b.online - a.online).map((p) => (
          <button key={p.name} type="button" className="tt-who" onClick={() => go(p.name, 'friend')}>
            <Face p={p} size={56} dot />
            <span className="tt-who-name"><Name name={p.name} /></span>
            <span className="tt-who-note">{p.online ? 'Online' : 'Invite'}</span>
          </button>
        ))}
        <button type="button" className="tt-who" onClick={() => go('computer', 'computer')}>
          <Face p={COMPUTER} size={56} />
          <span className="tt-who-name">Computer</span>
          <span className="tt-who-note">Practice</span>
        </button>
        {!guest && g.random && (
          <button type="button" className="tt-who" onClick={() => setFinding(true)}>
            <span className="tt-bot find" style={{ width: 56, height: 56 }}><Icon icon={Search01Icon} size={24} /></span>
            <span className="tt-who-name">Someone new</span>
            <span className="tt-who-note">Chat starts off</span>
          </button>
        )}
      </div>
      {guest && <button type="button" className="tt-link" onClick={() => { closeRoom(); window.dispatchEvent(new Event(SIGN_UP)); }}>Sign up to play friends</button>}
    </div>
  );
}

function Invite({ id }) {
  const inv = useTabletop((s) => s.invites.find((i) => i.id === id));
  if (!inv) return <Missing />;
  const p = PEOPLE[inv.from], g = gameBySlug[inv.game];
  return (
    <div className="tt-lobby">
      <div className="tt-lobby-head">
        <span className="tt-invite big"><Face p={p} size={96} dot /><span className="tt-invite-icon"><Thumb game={g} size={40} /></span></span>
        <h1><Name name={p.name} /> challenged you to {g.name}</h1>
        <p>{ago(inv.at) === 'now' ? 'Just now' : `${ago(inv.at)} ago`} · You’re {p.record[1]}–{p.record[0]} against them</p>
        <div className="tt-lobby-acts">
          <Squircle as="button" radius={20} type="button" className="btn-play" onClick={() => swapRoom(accept(inv.id))}><span className="lbl">Accept</span></Squircle>
          <button type="button" className="tt-ghost" onClick={() => { decline(inv.id); closeRoom(); }}>Not now</button>
        </div>
      </div>
    </div>
  );
}

function Missing() {
  return (
    <div className="tt-lobby">
      <div className="tt-lobby-head">
        <h1>That match isn’t here</h1>
        <p>It may have been on another device.</p>
        <button type="button" className="tt-ghost" onClick={closeRoom}>Back to Tabletop</button>
      </div>
    </div>
  );
}

// ---------- In the player: one match ----------
const START_MEN = { P: 8, N: 2, B: 2, R: 2, Q: 1 };
// what each side has taken from the other, for the player bars
function taken(m, side) {
  const s = m.state, other = side === 'a' ? 'b' : 'a';
  if (m.game === 'chess') {
    const theirs = side === 'a' ? (c) => c.toLowerCase() : (c) => c;
    const out = [];
    Object.entries(START_MEN).forEach(([k, n]) => {
      const left = s.board.filter((x) => x === theirs(k)).length;
      for (let i = left; i < n; i++) out.push(theirs(k));
    });
    return { kind: 'chess', list: out };
  }
  if (m.game === 'checkers') return { kind: 'checkers', n: 12 - s.board.filter((p) => p && p.s === other).length, side: other };
  if (m.game === 'sea-battle') return { kind: 'sea', n: s.fleets[other].filter((x) => seabattle.sunk(x, s.shots[other])).length };
  if (m.game === 'crazy-eights') return { kind: 'cards', n: s.hands[side].length };
  return null;
}
function Taken({ t }) {
  if (!t) return null;
  if (t.kind === 'chess') return <span className="tt-taken">{t.list.map((p, k) => <span key={k} className="tt-taken-man"><ChessPiece p={p} /></span>)}</span>;
  if (t.kind === 'checkers') return t.n ? <span className="tt-taken"><span className="tt-taken-disc"><Disc side={t.side} /></span>× {t.n}</span> : <span className="tt-taken" />;
  if (t.kind === 'sea') return <span className="tt-taken">{t.n} sunk</span>;
  return <span className="tt-taken">{t.n} {t.n === 1 ? 'card' : 'cards'}</span>;
}

function PlayerBar({ m, who, side, active, thinking, note }) {
  return (
    <div className={`tt-player${active ? ' active' : ''}`}>
      <Face p={who} size={36} dot={!who.you} />
      <span className="tt-player-words">
        <span className="tt-player-name">{who.you ? <YouName /> : <Name name={who.computer ? 'Computer' : who.name} />}</span>
        <span className="tt-player-note">{note}</span>
      </span>
      <Taken t={taken(m, side)} />
      <span className="tt-player-turn">{thinking ? <><span className="tt-typing"><i /><i /><i /></span>Thinking</> : active ? 'To move' : null}</span>
    </div>
  );
}
function YouName() {
  const user = useStore((s) => s.user);
  return user?.username ? <Name name={user.username} /> : 'You';
}

function Match({ m, as }) {
  const [tab, setTab] = useState('moves');
  const p = person(m), g = gameBySlug[m.game], turn = whoseTurn(m);
  const Board = BOARDS[m.game];
  const over = m.status !== 'play';
  const themNote = p.computer ? 'Practice' : m.kind === 'random' ? `Level ${p.rating}` : `${p.record?.[0] ?? 0}–${p.record?.[1] ?? 0} against you`;
  const unread = m.feed.filter((f) => f.by === 'them').length;
  return (
    <div className="tt-match">
      <div className="tt-main">
        <div className={`tt-col ${m.game}`}>
          <PlayerBar m={m} who={p} side="b" active={turn === 'them'} thinking={turn === 'them' && !m.hold} note={turn === 'them' && m.hold ? `Hasn’t seen your move yet · ${ago(m.updated)}` : themNote} />
          <div className={`tt-board-wrap ${m.game}`}>
            <Board state={m.state} mine={turn === 'me'} onMove={(next) => move(m.id, next)} />
            <AnimatePresence>{over && <Over key="over" m={m} p={p} />}</AnimatePresence>
          </div>
          <PlayerBar m={m} who={ME} side="a" active={turn === 'me'} note={m.kind === 'random' ? 'Level 1004' : 'You'} />
        </div>
      </div>
      <aside className="tt-side">
        <header className="tt-side-head">
          <Thumb game={g} size={34} />
          <span className="tt-side-title"><span>{g.name}</span><span className="muted small">{m.kind === 'random' ? 'Someone new' : p.computer ? 'Practice' : 'With a friend'}</span></span>
          <MatchMenu m={m} p={p} />
        </header>
        <div className="seg tt-side-tabs">
          <button type="button" className={`seg-btn${tab === 'moves' ? ' on' : ''}`} onClick={() => setTab('moves')}>Moves</button>
          <button type="button" className={`seg-btn${tab === 'chat' ? ' on' : ''}`} onClick={() => setTab('chat')}>Chat{unread ? <span className="tt-count">{unread}</span> : null}</button>
        </div>
        {tab === 'moves' ? <Moves m={m} p={p} /> : <Talk m={m} p={p} as={as} />}
        <Quick m={m} p={p} />
      </aside>
    </div>
  );
}

// The game over card, on the board.
function Over({ m, p }) {
  const g = gameBySlug[m.game];
  const name = p.computer ? 'the computer' : p.name;
  const head = m.status === 'won' ? 'You won' : m.status === 'lost' ? (m.resigned ? 'You resigned' : `${p.computer ? 'The computer' : p.name} won`) : 'It’s a draw';
  const sub = m.status === 'won' ? `Nice game against ${name}.` : m.status === 'lost' ? 'Run it back?' : 'Nobody could finish it.';
  const calm = useStore((s) => s.calm);
  return (
    <motion.div className="tt-over" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      {m.status === 'won' && !calm && <Confetti />}
      <motion.div initial={{ scale: 0.9, y: 16 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 26, delay: 0.1 }}>
        <Squircle radius={22} className={`tt-over-card ${m.status}`}>
          <span className="tt-over-faces"><Face p={ME} size={48} /><span className="tt-over-vs">vs</span><Face p={p} size={48} /></span>
          <h2>{head}</h2>
          <p>{sub} {g.name} · {m.log?.length || 0} moves</p>
          <div className="tt-over-acts">
            <Squircle as="button" radius={20} type="button" className="btn-play" onClick={() => swapRoom(rematch(m.id))}><Icon icon={RefreshIcon} size={16} /><span className="lbl">Rematch</span></Squircle>
            <button type="button" className="tt-ghost" onClick={closeRoom}>Back to Tabletop</button>
          </div>
        </Squircle>
      </motion.div>
    </motion.div>
  );
}

function Confetti() {
  const bits = useMemo(() => Array.from({ length: 46 }, (_, k) => ({
    k, x: Math.random() * 100, d: Math.random() * 0.6, r: Math.random() * 360, w: 6 + Math.random() * 6,
    c: ['#ffd25e', '#ff6b5e', '#5ec8ff', '#7ef0a8', '#c79bff', '#fff'][k % 6], s: 1.6 + Math.random() * 1.4, sway: (Math.random() - 0.5) * 120,
  })), []);
  return (
    <span className="tt-confetti" aria-hidden="true">
      {bits.map((b) => (
        <motion.i key={b.k} style={{ left: `${b.x}%`, width: b.w, height: b.w * 0.45, background: b.c }}
          initial={{ y: -40, x: 0, rotate: b.r, opacity: 1 }} animate={{ y: 620, x: b.sway, rotate: b.r + 540, opacity: [1, 1, 0] }}
          transition={{ duration: b.s, delay: b.d, ease: [0.2, 0.6, 0.4, 1] }} />
      ))}
    </span>
  );
}

// The move list, in pairs, like a scoresheet.
function Moves({ m, p }) {
  const el = useRef(null);
  const log = m.log || [];
  useEffect(() => { el.current?.scrollTo?.({ top: 1e6, behavior: 'smooth' }); }, [log.length]);
  const paired = m.game === 'chess' || m.game === 'checkers';
  const rows = [];
  if (paired) {
    let row = null;
    log.forEach((e) => {
      if (!row || e.by === 'me' || row.them) { row = { n: rows.length + 1 }; rows.push(row); }
      row[e.by] = e.text;
    });
  }
  return (
    <div className="tt-moves" ref={el}>
      {!log.length && <p className="muted small tt-feed-empty">{whoseTurn(m) === 'me' ? 'You go first. Your moves show up here.' : 'Moves show up here.'}</p>}
      {paired ? rows.map((r) => (
        <div key={r.n} className="tt-move-row"><span className="tt-move-n">{r.n}.</span><span className="tt-move me">{r.me || '…'}</span><span className="tt-move them">{r.them || ''}</span></div>
      )) : log.map((e, k) => (
        <div key={k} className={`tt-move-line ${e.by}`}><span className="tt-move-by">{e.by === 'me' ? 'You' : p.computer ? 'Computer' : p.name}</span><span>{e.text}</span></div>
      ))}
    </div>
  );
}

// Quick chat: set phrases anyone can send, Game Center-style.
function Quick({ m, p }) {
  const last = m.feed[m.feed.length - 1];
  const lastText = last && last.by !== 'system' ? (last.react ? REACTIONS.find((r) => r.id === last.react)?.text : last.text) : null;
  return (
    <div className="tt-quick">
      <AnimatePresence mode="popLayout">
        {lastText && (
          <motion.div key={last.at} className={`tt-quick-last ${last.by}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <Face p={last.by === 'them' ? p : ME} size={22} /><span>{lastText}</span>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="tt-reacts">
        {REACTIONS.map((r) => <button key={r.id} type="button" className="tt-react" onClick={() => say(m.id, { by: 'me', react: r.id })}>{r.text}</button>)}
      </div>
    </div>
  );
}

function MatchMenu({ m, p }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') { e.preventDefault(); setOpen(false); } };
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', esc, true);
    return () => { window.removeEventListener('pointerdown', away); window.removeEventListener('keydown', esc, true); };
  }, [open]);
  const items = [
    ...(m.status === 'play' ? [{ icon: Flag02Icon, label: 'Resign', run: () => resign(m.id) }] : []),
    ...(p.computer ? [] : [
      { icon: Alert02Icon, label: 'Report chat', run: () => toast(Alert02Icon, 'Thanks for telling us', { note: 'We’ll look at this chat. AI checks it first.', look: 'good' }) },
      { icon: UserBlock01Icon, label: `Block ${p.name}`, run: () => toast(UserBlock01Icon, `${p.name} is blocked`, { note: 'They can’t invite or match with you.', look: 'bad' }) },
    ]),
  ];
  if (!items.length) return null;
  return (
    <div className="tt-menu-wrap" ref={ref}>
      <button type="button" className="tt-round" onClick={() => setOpen((o) => !o)} aria-label="More" aria-expanded={open}><Icon icon={MoreHorizontalIcon} size={18} /></button>
      <AnimatePresence>
        {open && (
          <motion.div className="tt-menu-pop" initial={{ opacity: 0, scale: 0.96, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.14 }}>
            <Squircle radius={18} className="menu">
              {items.map((it) => (
                <button key={it.label} type="button" className="menu-item" onClick={() => { setOpen(false); it.run(); }}><Icon icon={it.icon} size={18} />{it.label}</button>
              ))}
            </Squircle>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Typed chat: signed-in players 13 and up, with friends (with someone new, once a side turns it on).
function Talk({ m, p, as }) {
  const [text, setText] = useState('');
  const [bounced, setBounced] = useState(false);
  const feedEl = useRef(null);
  const typed = as === 'member' && !p.computer;
  const chatOn = typed && !m.chatOff;
  useEffect(() => { feedEl.current?.scrollTo?.({ top: 1e6, behavior: 'smooth' }); }, [m.feed.length]);
  const send = (e) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    if (filtered(t)) { setBounced(true); return; }
    say(m.id, { by: 'me', text: t });
    setText(''); setBounced(false);
  };
  return (
    <>
      <div className="tt-feed" ref={feedEl}>
        {!m.feed.length && <p className="muted small tt-feed-empty">{p.computer ? 'The computer doesn’t chat, but quick chat still works.' : `Say hi to ${p.name}.`}</p>}
        {m.feed.map((f, k) => {
          if (f.by === 'system') return <p key={k} className="tt-sys muted small">{f.text}</p>;
          const r = f.react && REACTIONS.find((x) => x.id === f.react);
          return (
            <div key={k} className={`tt-msg ${f.by}`}>
              {f.by === 'them' && <Face p={p} size={24} />}
              <span className="tt-msg-text">{r ? r.text : f.text}</span>
            </div>
          );
        })}
      </div>
      {chatOn ? (
        <form className="tt-chat" onSubmit={send}>
          {bounced && <span className="tt-bounce"><Icon icon={MessageBlockedIcon} size={15} />That didn’t send. Keep it kind, and no contact info or links.</span>}
          <input value={text} onChange={(e) => { setText(e.target.value); setBounced(false); }} placeholder={`Message ${p.name}`} maxLength={140} aria-label="Message" />
          <button type="submit" className="tt-round send" disabled={!text.trim()} aria-label="Send"><Icon icon={SentIcon} size={17} /></button>
        </form>
      ) : typed ? (
        <div className="tt-chat-off small muted">
          Chat with someone new starts off.
          <button type="button" className="tt-link" onClick={() => { setMatch(m.id, { chatOff: false }); say(m.id, { by: 'system', text: 'You turned chat on.' }); }}>Turn on chat</button>
        </div>
      ) : (
        <div className="tt-chat-off small muted">
          {p.computer ? 'Quick chat only against the computer.' : 'Quick chat only.'}
          {as === 'guest' && <button type="button" className="tt-link" onClick={() => window.dispatchEvent(new Event(SIGN_UP))}>Sign up to chat with friends</button>}
        </div>
      )}
    </>
  );
}

// ---------- Under 13 ----------
function Gate() {
  return (
    <div className="tt-gate">
      <div className="tt-gate-art">{GAMES.slice(0, 4).map((g) => <Thumb key={g.slug} game={g} size={72} />)}</div>
      <h1 className="hero-title">Tabletop opens at 13</h1>
      <p className="muted">It has chat and matches with other players, so it unlocks on your 13th birthday. Every other game on Julio’s is still yours to play.</p>
      <Squircle as="button" radius={20} type="button" className="btn-play" onClick={() => navigate('/explore')}><span className="lbl">Explore games</span></Squircle>
    </div>
  );
}

// ---------- Just for the prototype ----------
function ProtoBar({ as }) {
  const opts = [['member', 'Signed in'], ['guest', 'Guest'], ['young', 'Under 13']];
  const [open, setOpen] = useState(false);
  return (
    <Squircle radius={22} className={`tt-proto${open ? ' open' : ''}`}>
      <button type="button" className="tt-proto-tag" onClick={() => setOpen((o) => !o)} aria-expanded={open}>Prototype</button>
      {open && (
        <>
          <span className="small muted">See as</span>
          <div className="seg">
            {opts.map(([k, l]) => <button key={k} type="button" className={`seg-btn${as === k ? ' on' : ''}`} onClick={() => setAs(k)}>{l}</button>)}
          </div>
          <button type="button" className="tt-link" onClick={() => { reset(); navigate('/tabletop'); }}>Start over</button>
        </>
      )}
    </Squircle>
  );
}
