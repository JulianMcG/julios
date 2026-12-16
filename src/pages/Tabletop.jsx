// Tabletop: turn-based board and card games with friends (a prototype; see
// src/tabletop/store.js for what's pretend). /tabletop is the home of your
// matches, /tabletop/<match> is one match.
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Add01Icon, ArrowLeft01Icon, Cancel01Icon, Flag02Icon, MoreHorizontalIcon, Robot01Icon, SentIcon, PlayIcon,
  UserBlock01Icon, Alert02Icon, MessageBlockedIcon, Search01Icon, VolumeHighIcon, VolumeOffIcon, RefreshIcon,
} from '@hugeicons/core-free-icons';
import { Thumb } from '../components/GameCard.jsx';
import { Avatar, AvatarImg, Icon, Name, Squircle } from '../components/ui.jsx';
import { toast } from '../components/Toast.jsx';
import { SIGN_UP } from '../components/Welcome.jsx';
import { navigate } from '../router.js';
import { useStore } from '../store.js';
import { useGames } from '../data.js';
import {
  COMPUTER, FRIENDS, GAMES, PEOPLE, REACTIONS, STRANGERS, accept, ago, board, decline, filtered, gameBySlug, move, person,
  rematch, reset, resign, rules, say, setAs, setMatch, setSound, start, useTabletop, whoseTurn,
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
    <div className={`page-inner tabletop${match ? ' in-match' : ''}`}>
      {as === 'young' ? <Gate /> : match ? <Match key={match} id={match} as={as} /> : <Home as={as} />}
      <ProtoBar as={as} />
    </div>
  );
}

// Someone's picture: a friend's is their Julio's picture; the computer has its own.
export function Face({ p, size = 40, dot = false, ring = false }) {
  if (p.you) return <span className={`tt-face${ring ? ' ring' : ''}`} style={{ width: size, height: size }}><Avatar size={size} /></span>;
  if (p.computer) return <span className="tt-bot" style={{ width: size, height: size }}><Icon icon={Robot01Icon} size={size * 0.5} /></span>;
  return (
    <span className={`tt-face${ring && p.online ? ' ring' : ''}`} style={{ width: size, height: size }}>
      <AvatarImg avatar={p.avatar} size={size} />
      {dot && p.online && <span className="tt-online" />}
    </span>
  );
}
const ME = { you: true };

// Apple TV-style tilt, the same as the game cards elsewhere on Julio's.
function useTilt() {
  const ref = useRef(null);
  const wrap = () => ref.current?.querySelector('.tt-tilt');
  return {
    ref,
    onPointerMove: (e) => {
      const w = wrap();
      if (e.pointerType === 'touch' || !w) return;
      const b = w.getBoundingClientRect();
      const x = Math.min(Math.max((e.clientX - b.left) / b.width, 0), 1), y = Math.min(Math.max((e.clientY - b.top) / b.height, 0), 1);
      w.style.setProperty('--ry', `${(x - 0.5) * 8}deg`);
      w.style.setProperty('--rx', `${(0.5 - y) * 8}deg`);
      w.style.setProperty('--gx', `${50 + (0.5 - x) * 40}%`);
    },
    onPointerLeave: () => { const w = wrap(); if (w) { w.style.setProperty('--rx', '0deg'); w.style.setProperty('--ry', '0deg'); } },
  };
}

// ---------- Little live boards, for tiles and the featured row ----------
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
    if (calm || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => setS((x) => (rules(slug).winner(x) || (x.board && x.board.filter(Boolean).length < 6) ? fresh() : rules(slug).step(x))), every);
    return () => clearInterval(t);
  }, [slug, every, calm]); // eslint-disable-line react-hooks/exhaustive-deps
  return s;
}

// ---------- Home ----------
function Home({ as }) {
  const { matches, invites } = useTabletop();
  const user = useStore((s) => s.user);
  const [picking, setPicking] = useState(null);      // null, or { game, friend } for the new match sheet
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
      <section className="tt-stage">
        <div className="tt-floor" aria-hidden="true" />
        <div className="tt-stage-words">
          {guest ? (
            <h1 className="tt-hello">Tabletop</h1>
          ) : (
            <div className="welcome tt-welcome">
              <Avatar size={52} />
              <h1>Welcome back{user?.username && <>, <Name name={user.username} /></>}</h1>
            </div>
          )}
          <p className="tt-lede">{guest ? 'Board and card games, one turn at a time. Play the computer now, or sign up to play your friends.' : waiting ? `${waiting === 1 ? 'One game is' : `${waiting} games are`} waiting on you.` : 'Nothing’s waiting on you. Start something.'}</p>
          <div className="tt-stage-acts">
            <Squircle as="button" radius={20} type="button" className="btn-play" onClick={() => setPicking({})}><Icon icon={Add01Icon} size={17} stroke={2.2} /><span className="lbl">New match</span></Squircle>
            {guest && <button type="button" className="tt-ghost" onClick={() => window.dispatchEvent(new Event(SIGN_UP))}><span className="lbl">Sign up to play friends</span></button>}
          </div>
        </div>
        {!guest && (
          <div className="tt-bubbles" aria-label="Your Tabletop">
            <Bubble n={waiting} label="Your turn" tone="a" k={0} />
            <Bubble n={online} label="Friends on" tone="b" k={1} />
            <Bubble n={wins} label="Wins" tone="c" k={2} />
          </div>
        )}
      </section>

      <Featured onPlay={(game) => setPicking({ game })} guest={guest} />

      {!guest && (invites.length > 0 || yours.length > 0) && (
        <Section title="Your turn" count={waiting}>
          <div className="row-scroll tt-tiles">
            {invites.map((inv) => <InviteTile key={inv.id} inv={inv} />)}
            {yours.map((m) => <MatchTile key={m.id} m={m} />)}
          </div>
        </Section>
      )}
      {guest && yours.length > 0 && (
        <Section title="Your turn"><div className="row-scroll tt-tiles">{yours.map((m) => <MatchTile key={m.id} m={m} />)}</div></Section>
      )}
      {theirs.length > 0 && (
        <Section title="Waiting on them">
          <div className="row-scroll tt-tiles">{theirs.map((m) => <MatchTile key={m.id} m={m} />)}</div>
        </Section>
      )}

      {!guest && (
        <Section title="Friends">
          <div className="row-scroll tt-friends">
            {[...FRIENDS].sort((a, b) => b.online - a.online).map((p) => <FriendBubble key={p.name} p={p} onPlay={() => setPicking({ friend: p.name })} />)}
          </div>
        </Section>
      )}

      <Section title="Games">
        <div className="row-scroll">
          {GAMES.map((g) => <GameTile key={g.slug} g={g} onPlay={() => setPicking({ game: g.slug })} />)}
        </div>
      </Section>

      {!guest ? (
        <div className="tt-two">
          <Section title="This week"><Podium /></Section>
          <Section title="Around your friends"><Activity /></Section>
        </div>
      ) : (
        <Squircle radius={28} className="tt-join">
          <div className="tt-join-faces">{FRIENDS.slice(0, 4).map((p, k) => <span key={p.name} style={{ '--k': k }}><Face p={p} size={44} /></span>)}</div>
          <div className="tt-join-words">
            <h2>Your friends are already playing</h2>
            <p className="muted">With an account you can challenge them, chat in matches and climb your friends’ leaderboard.</p>
          </div>
          <Squircle as="button" radius={20} type="button" className="btn-play" onClick={() => window.dispatchEvent(new Event(SIGN_UP))}><span className="lbl">Sign up</span></Squircle>
        </Squircle>
      )}

      {done.length > 0 && (
        <Section title="Finished">
          <div className="tt-done-list">{done.map((m) => <DoneRow key={m.id} m={m} />)}</div>
        </Section>
      )}

      <AnimatePresence>{picking && <NewMatch key="new" as={as} first={picking.game} friend={picking.friend} onClose={() => setPicking(null)} />}</AnimatePresence>
    </>
  );
}

function Bubble({ n, label, tone, k }) {
  return (
    <span className={`tt-bubble-stat ${tone}`} style={{ '--k': k }}>
      <motion.b key={n} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }}>{n}</motion.b>
      <span>{label}</span>
    </span>
  );
}

function Section({ title, count, children }) {
  return (
    <section className="row tt-section">
      <header className="row-head"><h2>{title}{count ? <span className="tt-count">{count}</span> : null}</h2></header>
      {children}
    </section>
  );
}

// Apple Arcade-style: big cards, each with its game playing itself.
function Featured({ onPlay, guest }) {
  const ready = GAMES.filter((g) => g.ready);
  const playing = { checkers: ['mia', 'leo'], chess: ['kai', 'zoe'], 'sea-battle': ['kai'], 'crazy-eights': ['ava', 'mia'] };
  return (
    <div className="row-scroll tt-featured">
      {ready.map((g, k) => <FeatureCard key={g.slug} g={g} k={k} who={guest ? [] : playing[g.slug] || []} onPlay={() => onPlay(g.slug)} />)}
    </div>
  );
}
function FeatureCard({ g, k, who, onPlay }) {
  const s = useAutoplay(g.slug, 1300 + k * 170);
  const tilt = useTilt();
  return (
    <div className="tt-feature" style={{ '--c1': g.color[0], '--c2': g.color[1] }} {...tilt}>
      <Squircle radius={30} className="tt-feature-card tt-tilt">
        <div className="tt-feature-art"><div className="tt-feature-board"><Mini game={g.slug} state={s} /></div></div>
        <div className="tt-feature-shade" />
        <span className="tt-feature-glare" />
        <div className="tt-feature-copy">
          <span className="tt-feature-icon"><Thumb game={g} size={52} /></span>
          <span className="tt-feature-words">
            <span className="tt-kicker">{who.length ? `${who.length} ${who.length === 1 ? 'friend' : 'friends'} playing` : 'Tabletop'}</span>
            <h3>{g.name}</h3>
            <span className="tt-feature-blurb">{g.blurb}</span>
          </span>
          {who.length > 0 && <span className="tt-feature-faces">{who.map((n) => <Face key={n} p={PEOPLE[n]} size={26} />)}</span>}
          <Squircle as="button" radius={18} type="button" className="btn-play small" onClick={onPlay}><Icon icon={PlayIcon} size={15} stroke={2.4} /><span className="lbl">Play</span></Squircle>
        </div>
      </Squircle>
    </div>
  );
}

// A match as a tile: its board as it stands, who it's with, where it's at.
function MatchTile({ m }) {
  const p = person(m), g = gameBySlug[m.game], mine = whoseTurn(m) === 'me';
  const placing = m.game === 'sea-battle' && !m.state.ready.a;
  const last = m.feed.filter((f) => f.by === 'them').pop();
  const said = last?.react ? REACTIONS.find((r) => r.id === last.react)?.text : last?.text;
  const lastMove = m.log?.[m.log.length - 1];
  const tilt = useTilt();
  return (
    <button type="button" className={`tt-tile${mine ? ' mine' : ''}`} style={{ '--c1': g.color[0], '--c2': g.color[1] }} onClick={() => navigate(`/tabletop/${m.id}`)} {...tilt}>
      <Squircle radius={24} className="tt-tile-art tt-tilt">
        <div className="tt-tile-board"><Mini game={m.game} state={m.state} /></div>
        <span className="tt-tile-game"><Thumb game={g} size={30} /></span>
        {said && <span className="tt-said">“{said}”</span>}
        <span className="tt-feature-glare" />
      </Squircle>
      <span className="tt-tile-who">
        <Face p={p} size={34} dot />
        <span className="tt-tile-words">
          <b><Name name={p.computer ? 'Computer' : p.name} /></b>
          <span className="tt-tile-note">
            {mine ? <span className="tt-yours">{placing ? 'Place your fleet' : 'Your move'}</span>
              : m.hold ? `${p.name} hasn’t looked yet` : <><span className="tt-typing"><i /><i /><i /></span>{p.computer ? 'Computer' : p.name} is thinking</>}
            <span className="muted"> · {ago(m.updated)}</span>
          </span>
          {lastMove && <span className="tt-tile-last muted">{lastMove.by === 'me' ? 'You' : p.computer ? 'Computer' : p.name}: {lastMove.text}</span>}
        </span>
      </span>
    </button>
  );
}

function InviteTile({ inv }) {
  const p = PEOPLE[inv.from], g = gameBySlug[inv.game];
  return (
    <div className="tt-tile invite" style={{ '--c1': g.color[0], '--c2': g.color[1] }}>
      <Squircle radius={24} className="tt-tile-art invite-art">
        <span className="tt-invite-face"><Face p={p} size={64} ring /></span>
        <span className="tt-invite-vs">challenged you to</span>
        <span className="tt-invite-game"><Thumb game={g} size={34} /><b>{g.name}</b></span>
      </Squircle>
      <span className="tt-tile-who">
        <span className="tt-tile-words">
          <b><Name name={p.name} /></b>
          <span className="tt-tile-note muted">Invite · {ago(inv.at)}</span>
        </span>
        <span className="tt-invite-acts">
          <button type="button" className="tt-round" onClick={() => decline(inv.id)} aria-label={`Decline ${p.name}’s invite`}><Icon icon={Cancel01Icon} size={16} /></button>
          <Squircle as="button" radius={16} type="button" className="btn-play small" onClick={() => navigate(`/tabletop/${accept(inv.id)}`)}><span className="lbl">Accept</span></Squircle>
        </span>
      </span>
    </div>
  );
}

// Game Center's friend bubbles: who's around, and what they're playing on Julio's.
function FriendBubble({ p, onPlay }) {
  const data = useGames();
  const playing = p.playing && data?.bySlug[p.playing];
  const [w, l] = p.record;
  return (
    <button type="button" className={`tt-friend${p.online ? ' on' : ''}`} onClick={onPlay}>
      <span className="tt-friend-face"><Face p={p} size={76} ring dot /></span>
      <b><Name name={p.name} /></b>
      <span className="tt-friend-note">{playing ? <>Playing {playing.name}</> : p.online ? 'Online' : `On ${ago(Date.now() - p.seen)} ago`}</span>
      <span className="tt-friend-rec muted">You {l}–{w}</span>
    </button>
  );
}

function GameTile({ g, onPlay }) {
  const tilt = useTilt();
  return (
    <button type="button" className="card tt-game" disabled={!g.ready} onClick={onPlay} {...tilt}>
      <span className="tt-tilt"><Thumb game={g} /></span>
      <span className="card-name">{g.name}</span>
      <span className="tt-game-blurb muted">{g.ready ? g.blurb : 'Coming soon'}</span>
    </button>
  );
}

function DoneRow({ m }) {
  const p = person(m), g = gameBySlug[m.game];
  const them = p.computer ? 'the computer' : p.name;
  const words = m.status === 'won' ? `You beat ${them}` : m.status === 'lost' ? (m.resigned ? `You resigned to ${them}` : `${p.computer ? 'The computer' : p.name} won`) : `Drew with ${them}`;
  return (
    <div className={`tt-done ${m.status}`}>
      <Thumb game={g} size={40} />
      <span className="tt-row-words"><span>{words}</span><span className="muted small">{g.name} · {ago(m.updated)} ago</span></span>
      <span className={`tt-result ${m.status}`}>{m.status === 'won' ? 'Won' : m.status === 'lost' ? 'Lost' : 'Draw'}</span>
      <button type="button" className="tt-ghost small" onClick={() => navigate(`/tabletop/${rematch(m.id)}`)}><Icon icon={RefreshIcon} size={15} /><span className="lbl">Rematch</span></button>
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
    <Squircle radius={28} className="tt-podium">
      <div className="tt-steps">
        {top.map((r, k) => r && (
          <div key={r.name} className={`tt-step s${[2, 1, 3][k]}${r.you ? ' you' : ''}`}>
            <Face p={r.you ? ME : r.person} size={[50, 62, 46][k]} />
            <b>{label(r)}</b>
            <span className="tt-step-block"><span className="tt-step-n">{[2, 1, 3][k]}</span><span className="tt-step-wins">{r.wins} wins</span></span>
          </div>
        ))}
      </div>
      <div className="tt-rest">
        {rows.slice(3).map((r, k) => (
          <div key={r.name} className={`tt-rank${r.you ? ' you' : ''}`}>
            <span className="tt-rank-n">{k + 4}</span><Face p={r.you ? ME : r.person} size={28} /><span className="tt-rank-name">{label(r)}</span><span className="muted">{r.wins} wins</span>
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
    <Squircle radius={28} className="tt-activity">
      <AnimatePresence initial={false}>
        {items.map((it) => (
          <motion.div key={it.id} className="tt-act" layout initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 34 }}>
            <Face p={it.p} size={34} dot />
            <span className="tt-act-words"><span><b><Name name={it.p.name} /></b> {it.text}</span><span className="muted small">{ago(it.at) === 'now' ? 'Just now' : `${ago(it.at)} ago`}</span></span>
            {it.game && <Thumb game={gameBySlug[it.game]} size={30} />}
          </motion.div>
        ))}
      </AnimatePresence>
    </Squircle>
  );
}

// ---------- New match ----------
function NewMatch({ as, first, friend, onClose }) {
  const guest = as === 'guest';
  const [game, setGame] = useState(first || null);
  const [finding, setFinding] = useState(false);
  const g = game && gameBySlug[game];
  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  const go = (opp, kind, slug = game) => { const id = start(slug, opp, kind); onClose(); navigate(`/tabletop/${id}`); };
  const find = () => {
    setFinding(true);
    setTimeout(() => { const s = STRANGERS[Math.floor(Math.random() * STRANGERS.length)]; go(s.name, 'random'); }, 1800);
  };
  const f = friend && PEOPLE[friend];
  return (
    <motion.div className="tt-sheet-dim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 480, damping: 38 }} onClick={(e) => e.stopPropagation()}>
        <Squircle radius={32} className="tt-sheet" role="dialog" aria-label="New match" style={g ? { '--c1': g.color[0], '--c2': g.color[1] } : null}>
          <header className="tt-sheet-head">
            {game && !first ? <button type="button" className="tt-round" onClick={() => setGame(null)} aria-label="Back"><Icon icon={ArrowLeft01Icon} size={18} /></button> : <span />}
            <h2>{f && !game ? <>Challenge <Name name={f.name} /></> : !game ? 'Pick a game' : guest ? g.name : 'Who are you playing?'}</h2>
            <button type="button" className="tt-round" onClick={onClose} aria-label="Close"><Icon icon={Cancel01Icon} size={18} /></button>
          </header>
          {!game ? (
            <div className="tt-pick-games">
              {GAMES.map((x) => (
                <button key={x.slug} type="button" className="tt-pick-game" disabled={!x.ready} onClick={() => (f ? go(f.name, 'friend', x.slug) : setGame(x.slug))}>
                  <Thumb game={x} size={72} />
                  <span>{x.name}</span>
                  <span className="muted tiny">{x.ready ? x.blurb : 'Coming soon'}</span>
                </button>
              ))}
            </div>
          ) : finding ? (
            <div className="tt-finding">
              <span className="tt-radar"><Face p={ME} size={56} /><i /><i /><i /></span>
              <b>Finding a {g.name} player near your level</b>
              <span className="muted small">Anyone you’ve blocked is skipped.</span>
            </div>
          ) : (
            <div className="tt-pick-who">
              <div className="tt-pick-game-head"><Thumb game={g} size={56} /><span><b>{g.name}</b><span className="muted small">{g.blurb}</span></span></div>
              {!guest && (
                <>
                  <div className="tt-pick-label">Friends</div>
                  {[...FRIENDS].sort((a, b) => b.online - a.online).map((p) => (
                    <button key={p.name} type="button" className="tt-who" onClick={() => go(p.name, 'friend')}>
                      <Face p={p} size={42} dot />
                      <span className="tt-row-words"><b><Name name={p.name} /></b><span className="muted small">{p.online ? 'Online now' : 'They’ll get a notification'}</span></span>
                      <span className="tt-who-go">Invite</span>
                    </button>
                  ))}
                </>
              )}
              <div className="tt-pick-label">{guest ? 'Play now' : 'Or'}</div>
              <button type="button" className="tt-who" onClick={() => go('computer', 'computer')}>
                <Face p={COMPUTER} size={42} />
                <span className="tt-row-words"><b>The computer</b><span className="muted small">Practice. It moves right away.</span></span>
                <span className="tt-who-go">Play</span>
              </button>
              {!guest && g.random && (
                <button type="button" className="tt-who" onClick={find}>
                  <span className="tt-bot find" style={{ width: 42, height: 42 }}><Icon icon={Search01Icon} size={19} /></span>
                  <span className="tt-row-words"><b>Someone new</b><span className="muted small">A player near your level. Chat starts off.</span></span>
                  <span className="tt-who-go">Find</span>
                </button>
              )}
              {guest && <p className="muted small tt-pick-foot">Want to play a friend? <button type="button" className="tt-link" onClick={() => { onClose(); window.dispatchEvent(new Event(SIGN_UP)); }}>Sign up</button></p>}
            </div>
          )}
        </Squircle>
      </motion.div>
    </motion.div>
  );
}

// ---------- One match ----------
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
  if (t.kind === 'checkers') return t.n ? <span className="tt-taken"><span className="tt-taken-disc"><Disc side={t.side} /></span>× {t.n}</span> : null;
  if (t.kind === 'sea') return <span className="tt-taken muted">{t.n} sunk</span>;
  return <span className="tt-taken muted">{t.n} {t.n === 1 ? 'card' : 'cards'}</span>;
}

function PlayerBar({ m, who, side, active, thinking, note }) {
  return (
    <div className={`tt-player${active ? ' active' : ''}`}>
      <Face p={who} size={40} dot={!who.you} />
      <span className="tt-player-words">
        <b>{who.you ? <YouName /> : <Name name={who.computer ? 'Computer' : who.name} />}</b>
        <span className="muted small">{note}</span>
      </span>
      <Taken t={taken(m, side)} />
      <span className="tt-player-turn">
        {thinking ? <><span className="tt-typing"><i /><i /><i /></span>Thinking</> : active ? 'To move' : null}
      </span>
    </div>
  );
}
function YouName() {
  const user = useStore((s) => s.user);
  return user?.username ? <Name name={user.username} /> : 'You';
}

function Match({ id, as }) {
  const m = useTabletop((s) => s.matches.find((x) => x.id === id));
  const soundOn = useTabletop((s) => s.sound);
  const [tab, setTab] = useState('moves');
  if (!m) {
    return (
      <div className="tt-missing">
        <button type="button" className="back-link" onClick={() => navigate('/tabletop')}><Icon icon={ArrowLeft01Icon} size={16} />Tabletop</button>
        <h1 className="page-title">That match isn’t here</h1>
        <p className="muted">It may have been on another device.</p>
      </div>
    );
  }
  const p = person(m), g = gameBySlug[m.game], turn = whoseTurn(m);
  const Board = BOARDS[m.game];
  const over = m.status !== 'play';
  const themNote = p.computer ? 'Practice' : m.kind === 'random' ? `Level ${p.rating}` : `${p.record?.[0] ?? 0}–${p.record?.[1] ?? 0} against you`;
  const youNote = m.kind === 'random' ? 'Level 1004' : 'You';
  const unread = m.feed.filter((f) => f.by === 'them').length;
  return (
    <div className="tt-match-page" style={{ '--c1': g.color[0], '--c2': g.color[1] }}>
      <div className="tt-match-top">
        <button type="button" className="back-link" onClick={() => navigate('/tabletop')}><Icon icon={ArrowLeft01Icon} size={16} />Tabletop</button>
        <span className="tt-match-game"><Thumb game={g} size={26} />{g.name}{m.kind === 'random' ? <span className="muted"> · Someone new</span> : null}</span>
        <span className="tt-match-tools">
          <button type="button" className="tt-round" onClick={() => setSound(!soundOn)} aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'} title={soundOn ? 'Sound on' : 'Sound off'}>
            <Icon icon={soundOn ? VolumeHighIcon : VolumeOffIcon} size={18} />
          </button>
          <MatchMenu m={m} p={p} />
        </span>
      </div>
      <div className="tt-match-body">
        <div className="tt-play">
          <PlayerBar m={m} who={p} side="b" active={turn === 'them'} thinking={turn === 'them' && !m.hold} note={turn === 'them' && m.hold ? `Hasn’t seen your move yet · ${ago(m.updated)}` : themNote} />
          <div className={`tt-board-wrap ${m.game}`}>
            <div className="tt-glow" aria-hidden="true" />
            <Board state={m.state} mine={turn === 'me'} onMove={(next) => move(m.id, next)} />
            <AnimatePresence>{over && <Over key="over" m={m} p={p} />}</AnimatePresence>
          </div>
          <PlayerBar m={m} who={ME} side="a" active={turn === 'me'} note={youNote} />
        </div>
        <Squircle radius={28} className="tt-side">
          <div className="seg tt-side-tabs">
            <button type="button" className={`seg-btn${tab === 'moves' ? ' on' : ''}`} onClick={() => setTab('moves')}>Moves</button>
            <button type="button" className={`seg-btn${tab === 'chat' ? ' on' : ''}`} onClick={() => setTab('chat')}>Chat{unread ? <span className="tt-count">{unread}</span> : null}</button>
          </div>
          {tab === 'moves' ? <Moves m={m} p={p} /> : <Talk m={m} p={p} as={as} />}
          <Quick m={m} p={p} />
        </Squircle>
      </div>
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
      <motion.div initial={{ scale: 0.85, y: 20 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 24, delay: 0.1 }}>
        <Squircle radius={30} className={`tt-over-card ${m.status}`}>
          <span className="tt-over-faces"><Face p={ME} size={52} /><span className="tt-over-vs">vs</span><Face p={p} size={52} /></span>
          <h2>{head}</h2>
          <p className="muted">{sub} {g.name} · {m.log?.length || 0} moves</p>
          <div className="tt-over-acts">
            <Squircle as="button" radius={20} type="button" className="btn-play" onClick={() => navigate(`/tabletop/${rematch(m.id)}`)}><Icon icon={RefreshIcon} size={16} /><span className="lbl">Rematch</span></Squircle>
            <button type="button" className="tt-ghost" onClick={() => navigate('/tabletop')}><span className="lbl">Back to Tabletop</span></button>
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
        <div key={k} className={`tt-move-line ${e.by}`}><b>{e.by === 'me' ? 'You' : p.computer ? 'Computer' : p.name}</b><span>{e.text}</span></div>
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
          <motion.div key={last.at} className={`tt-quick-last ${last.by}`} initial={{ opacity: 0, y: 8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}>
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
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [open]);
  const items = [
    ...(m.status === 'play' ? [{ icon: Flag02Icon, label: 'Resign', run: () => resign(m.id) }] : []),
    ...(p.computer ? [] : [
      { icon: Alert02Icon, label: 'Report chat', run: () => toast(Alert02Icon, 'Thanks for telling us', { note: 'We’ll look at this chat. AI checks it first.', look: 'good' }) },
      { icon: UserBlock01Icon, label: `Block ${p.name}`, run: () => toast(UserBlock01Icon, `${p.name} is blocked`, { note: 'They can’t invite or match with you.', look: 'bad' }) },
    ]),
  ];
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
              <span className={`tt-msg-text${r ? ' quick' : ''}`}>{r ? r.text : f.text}</span>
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
      <div className="tt-gate-art">{GAMES.slice(0, 4).map((g, k) => <span key={g.slug} style={{ '--k': k }}><Thumb game={g} size={76} /></span>)}</div>
      <h1 className="tt-hello">Tabletop opens at 13</h1>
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
