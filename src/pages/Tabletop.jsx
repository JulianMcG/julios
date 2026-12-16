// Tabletop: turn-based board and card games with friends (a prototype; see
// src/tabletop/store.js for what's pretend). /tabletop is the home of your
// matches, /tabletop/<match> is one match.
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Add01Icon, ArrowLeft01Icon, Cancel01Icon, Flag02Icon, MoreHorizontalIcon, Robot01Icon, SentIcon,
  UserBlock01Icon, Alert02Icon, MessageBlockedIcon, Search01Icon, ChampionIcon,
} from '@hugeicons/core-free-icons';
import { Thumb } from '../components/GameCard.jsx';
import { AvatarImg, Icon, Name, Squircle } from '../components/ui.jsx';
import { toast } from '../components/Toast.jsx';
import { SIGN_UP } from '../components/Welcome.jsx';
import { navigate } from '../router.js';
import { useStore } from '../store.js';
import {
  COMPUTER, FRIENDS, GAMES, REACTIONS, STRANGERS, accept, ago, board, decline, filtered, gameBySlug, move, person,
  rematch, reset, resign, say, setAs, setMatch, start, useTabletop, whoseTurn,
} from '../tabletop/store.js';
import { BOARDS } from '../tabletop/Boards.jsx';
import '../tabletop/tabletop.css';

export default function Tabletop({ match }) {
  const as = useTabletop((s) => s.as);
  return (
    <div className="page-inner tabletop">
      {as === 'young' ? <Gate /> : match ? <Match id={match} as={as} /> : <Home as={as} />}
      <ProtoBar as={as} />
    </div>
  );
}

// Someone's picture: a friend's is their Julio's picture; the computer has a robot.
export function Face({ p, size = 40, dot = false }) {
  if (p.computer) return <span className="tt-bot" style={{ width: size, height: size }}><Icon icon={Robot01Icon} size={size * 0.5} /></span>;
  return (
    <span className="tt-face" style={{ width: size, height: size }}>
      <AvatarImg avatar={p.avatar} size={size} />
      {dot && p.online && <span className="tt-online" />}
    </span>
  );
}

// ---------- Home ----------
function Home({ as }) {
  const { matches, invites } = useTabletop();
  const [picking, setPicking] = useState(null);      // null, or { game } to open the new match sheet
  const guest = as === 'guest';
  const shown = guest ? matches.filter((m) => m.kind === 'computer') : matches;
  const yours = shown.filter((m) => whoseTurn(m) === 'me').sort((a, b) => a.updated - b.updated);
  const theirs = shown.filter((m) => whoseTurn(m) === 'them').sort((a, b) => b.updated - a.updated);
  const done = shown.filter((m) => m.status !== 'play').sort((a, b) => b.updated - a.updated).slice(0, 6);

  return (
    <>
      <header className="tt-head">
        <div>
          <h1 className="page-title">Tabletop</h1>
          <p className="muted tt-sub">{guest ? 'Board and card games against the computer. Sign up to play your friends.' : 'Board and card games with your friends, one turn at a time.'}</p>
        </div>
        <Squircle as="button" radius={22} type="button" className="tt-btn primary big" onClick={() => setPicking({})}>
          <Icon icon={Add01Icon} size={18} /><span className="lbl">New match</span>
        </Squircle>
      </header>

      {guest && (
        <Squircle radius={22} className="tt-join" border="var(--edge)">
          <div className="tt-join-faces">{FRIENDS.slice(0, 3).map((p) => <Face key={p.name} p={p} size={34} />)}</div>
          <div className="tt-join-words">
            <b>Play your friends</b>
            <span className="muted small">With an account you can challenge friends, chat in matches and climb your friends’ leaderboard.</span>
          </div>
          <Squircle as="button" radius={20} type="button" className="tt-btn primary" onClick={() => window.dispatchEvent(new Event(SIGN_UP))}><span className="lbl">Sign up</span></Squircle>
        </Squircle>
      )}

      {!guest && invites.length > 0 && (
        <Section title="Invites" count={invites.length}>
          <div className="tt-list">
            {invites.map((inv) => {
              const p = FRIENDS.find((f) => f.name === inv.from), g = gameBySlug[inv.game];
              return (
                <Squircle key={inv.id} radius={20} className="tt-invite" border="var(--edge)">
                  <span className="tt-stack"><Thumb game={g} size={48} /><span className="tt-stack-face"><Face p={p} size={26} /></span></span>
                  <span className="tt-row-words"><b><Name name={p.name} /></b><span className="muted small">Invited you to {g.name} · {ago(inv.at)}</span></span>
                  <span className="tt-row-acts">
                    <button type="button" className="tt-link" onClick={() => decline(inv.id)}>Decline</button>
                    <Squircle as="button" radius={18} type="button" className="tt-btn primary small" onClick={() => navigate(`/tabletop/${accept(inv.id)}`)}><span className="lbl">Play</span></Squircle>
                  </span>
                </Squircle>
              );
            })}
          </div>
        </Section>
      )}

      <Section title="Your turn" count={yours.length}>
        {yours.length ? <div className="tt-cards">{yours.map((m) => <MatchCard key={m.id} m={m} />)}</div>
          : <p className="muted tt-empty">Nothing waiting on you. {guest ? 'Start a game against the computer.' : 'Start a match with a friend.'}</p>}
      </Section>

      {theirs.length > 0 && (
        <Section title="Their turn">
          <div className="tt-cards">{theirs.map((m) => <MatchCard key={m.id} m={m} />)}</div>
        </Section>
      )}

      <Section title="Games">
        <div className="tt-games">
          {GAMES.map((g) => (
            <button key={g.slug} type="button" className="card tt-game" disabled={!g.ready} onClick={() => setPicking({ game: g.slug })}>
              <Thumb game={g} />
              <span className="card-name">{g.name}</span>
              <span className="tt-game-blurb muted">{g.ready ? g.blurb : 'Not in the prototype yet'}</span>
            </button>
          ))}
        </div>
      </Section>

      {!guest && (
        <div className="tt-two">
          <Section title="Friends leaderboard">
            <Leaderboard />
          </Section>
          {done.length > 0 && (
            <Section title="Recent">
              <div className="tt-list">{done.map((m) => <DoneRow key={m.id} m={m} />)}</div>
            </Section>
          )}
        </div>
      )}
      {guest && done.length > 0 && <Section title="Recent"><div className="tt-list">{done.map((m) => <DoneRow key={m.id} m={m} />)}</div></Section>}

      <AnimatePresence>{picking && <NewMatch key="new" as={as} first={picking.game} onClose={() => setPicking(null)} />}</AnimatePresence>
    </>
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

function MatchCard({ m }) {
  const p = person(m), g = gameBySlug[m.game], mine = whoseTurn(m) === 'me';
  const placing = m.game === 'sea-battle' && !m.state.ready.a;
  const last = m.feed.filter((f) => f.by === 'them').pop();
  const react = last?.react && REACTIONS.find((r) => r.id === last.react);
  return (
    <Squircle as="button" radius={22} type="button" className={`tt-match${mine ? ' mine' : ''}`} border="var(--edge)" onClick={() => navigate(`/tabletop/${m.id}`)}>
      <span className="tt-match-top">
        <span className="tt-stack"><Thumb game={g} size={52} /><span className="tt-stack-face"><Face p={p} size={28} /></span></span>
        <span className="tt-time muted">{ago(m.updated)}</span>
      </span>
      <span className="tt-match-name"><Name name={p.name} /></span>
      <span className="tt-match-note">
        {g.name} · {mine ? (placing ? 'Place your fleet' : 'Your move') : m.hold ? `Waiting for ${p.name}` : `${p.name} is up`}
      </span>
      {react && <span className="tt-bubble">{react.emoji} {react.text}</span>}
      {!react && last?.text && <span className="tt-bubble">“{last.text}”</span>}
    </Squircle>
  );
}

function DoneRow({ m }) {
  const p = person(m), g = gameBySlug[m.game];
  const words = m.status === 'won' ? `You beat ${p.name}` : m.status === 'lost' ? (m.resigned ? `You resigned to ${p.name}` : `${p.name} won`) : `Drew with ${p.name}`;
  return (
    <div className="tt-done">
      <Thumb game={g} size={36} />
      <span className="tt-row-words"><span>{words}</span><span className="muted small">{g.name} · {ago(m.updated)}</span></span>
      <span className={`tt-result ${m.status}`}>{m.status === 'won' ? 'Won' : m.status === 'lost' ? 'Lost' : 'Draw'}</span>
      <button type="button" className="tt-link" onClick={() => navigate(`/tabletop/${rematch(m.id)}`)}>Rematch</button>
    </div>
  );
}

function Leaderboard() {
  const all = useTabletop();
  const rows = useMemo(() => board(all), [all]);
  const user = useStore((s) => s.user);
  return (
    <Squircle radius={22} className="tt-board-list" border="var(--edge)">
      {rows.map((r, k) => (
        <div key={r.name} className={`tt-rank${r.you ? ' you' : ''}`}>
          <span className="tt-place-n">{k === 0 ? <Icon icon={ChampionIcon} size={17} /> : k + 1}</span>
          {r.you ? <span className="tt-face" style={{ width: 30, height: 30 }}><AvatarMe /></span> : <Face p={r.person} size={30} />}
          <span className="tt-rank-name">{r.you ? (user?.username ? <Name name={user.username} /> : 'You') : <Name name={r.name} />}</span>
          <span className="muted">{r.wins} wins</span>
        </div>
      ))}
    </Squircle>
  );
}
function AvatarMe() {
  const avatar = useStore((s) => s.avatar), own = useStore((s) => s.ownAvatar);
  return <AvatarImg avatar={avatar} own={own} size={30} />;
}

// ---------- New match ----------
function NewMatch({ as, first, onClose }) {
  const guest = as === 'guest';
  const [game, setGame] = useState(first || null);
  const [finding, setFinding] = useState(false);
  const g = game && gameBySlug[game];
  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  const go = (opp, kind) => { const id = start(game, opp, kind); onClose(); navigate(`/tabletop/${id}`); };
  const find = () => {
    setFinding(true);
    setTimeout(() => { const s = STRANGERS[Math.floor(Math.random() * STRANGERS.length)]; go(s.name, 'random'); }, 1600);
  };
  return (
    <motion.div className="tt-sheet-dim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 520, damping: 40 }} onClick={(e) => e.stopPropagation()}>
        <Squircle radius={30} className="tt-sheet" border="var(--edge)" role="dialog" aria-label="New match">
          <header className="tt-sheet-head">
            {game && !first ? <button type="button" className="tt-icon-btn" onClick={() => setGame(null)} aria-label="Back"><Icon icon={ArrowLeft01Icon} size={20} /></button> : <span />}
            <h2>{!game ? 'Pick a game' : guest ? `Play ${g.name}` : `Who are you playing?`}</h2>
            <button type="button" className="tt-icon-btn" onClick={onClose} aria-label="Close"><Icon icon={Cancel01Icon} size={20} /></button>
          </header>
          {!game ? (
            <div className="tt-pick-games">
              {GAMES.map((x) => (
                <button key={x.slug} type="button" className="tt-pick-game" disabled={!x.ready} onClick={() => setGame(x.slug)}>
                  <Thumb game={x} size={64} />
                  <span>{x.name}</span>
                  {!x.ready && <span className="muted tiny">Soon</span>}
                </button>
              ))}
            </div>
          ) : finding ? (
            <div className="tt-finding">
              <span className="tt-spinner" />
              <b>Finding a {g.name} player near your rating…</b>
              <span className="muted small">Anyone you’ve blocked is skipped.</span>
            </div>
          ) : (
            <div className="tt-pick-who">
              <div className="tt-pick-game-head"><Thumb game={g} size={40} /><span><b>{g.name}</b><span className="muted small">{g.blurb}</span></span></div>
              {!guest && (
                <>
                  <div className="tt-pick-label muted small">Friends</div>
                  {[...FRIENDS].sort((a, b) => b.online - a.online).map((p) => (
                    <button key={p.name} type="button" className="tt-who" onClick={() => go(p.name, 'friend')}>
                      <Face p={p} size={40} dot />
                      <span className="tt-row-words"><b><Name name={p.name} /></b><span className="muted small">{p.online ? 'Online now' : 'Gets a notification'}</span></span>
                      <span className="tt-who-go">Invite</span>
                    </button>
                  ))}
                </>
              )}
              <div className="tt-pick-label muted small">{guest ? 'Play now' : 'Or'}</div>
              <button type="button" className="tt-who" onClick={() => go('computer', 'computer')}>
                <Face p={COMPUTER} size={40} />
                <span className="tt-row-words"><b>The computer</b><span className="muted small">Practice, no rating</span></span>
                <span className="tt-who-go">Play</span>
              </button>
              {!guest && g.random && (
                <button type="button" className="tt-who" onClick={find}>
                  <span className="tt-bot find" style={{ width: 40, height: 40 }}><Icon icon={Search01Icon} size={19} /></span>
                  <span className="tt-row-words"><b>Find a match</b><span className="muted small">A random player near your rating</span></span>
                  <span className="tt-who-go">Find</span>
                </button>
              )}
              {guest && <p className="muted small tt-pick-foot">Want to play a friend? <button type="button" className="tt-link inline" onClick={() => { onClose(); window.dispatchEvent(new Event(SIGN_UP)); }}>Sign up</button></p>}
            </div>
          )}
        </Squircle>
      </motion.div>
    </motion.div>
  );
}

// ---------- One match ----------
function Match({ id, as }) {
  const m = useTabletop((s) => s.matches.find((x) => x.id === id));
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
  const status = m.status === 'won' ? 'You won!' : m.status === 'lost' ? (m.resigned ? 'You resigned' : `${p.name} won`) : m.status === 'draw' ? 'A draw' : turn === 'me' ? 'Your turn' : m.hold ? `Waiting for ${p.name}` : `${p.name}’s turn`;
  return (
    <div className="tt-match-page">
      <button type="button" className="back-link" onClick={() => navigate('/tabletop')}><Icon icon={ArrowLeft01Icon} size={16} />Tabletop</button>
      <header className="tt-match-head">
        <Face p={p} size={48} dot />
        <div className="tt-match-who">
          <h1><Name name={p.computer ? 'The computer' : p.name} /></h1>
          <span className="muted"><span className="tt-inline-icon"><Thumb game={g} size={18} /></span>{g.name}{m.kind === 'random' ? ` · Random match · ${p.rating}` : ''}</span>
        </div>
        <span className={`tt-status${turn === 'me' ? ' mine' : ''}${m.status !== 'play' ? ` ${m.status}` : ''}`}>
          {turn === 'them' && !m.hold && <span className="tt-typing"><i /><i /><i /></span>}{status}
        </span>
        <MatchMenu m={m} p={p} />
      </header>
      <div className="tt-match-body">
        <div className="tt-board-wrap">
          {m.done || m.state.done ? <Squircle radius={24} className="tt-over-card" border="var(--edge)"><Thumb game={g} size={64} /><b>{status}</b><span className="muted small">This match is over.</span></Squircle>
            : <Board state={m.state} mine={turn === 'me'} onMove={(next) => move(m.id, next)} />}
          {m.status !== 'play' && (
            <div className="tt-over">
              <span>{m.status === 'won' ? '🎉 ' : ''}{status}</span>
              <Squircle as="button" radius={18} type="button" className="tt-btn primary small" onClick={() => navigate(`/tabletop/${rematch(m.id)}`)}><span className="lbl">Rematch</span></Squircle>
            </div>
          )}
        </div>
        <Talk m={m} p={p} as={as} />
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
      <button type="button" className="tt-icon-btn" onClick={() => setOpen((o) => !o)} aria-label="More" aria-expanded={open}><Icon icon={MoreHorizontalIcon} size={20} /></button>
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

// Reactions for everyone; typed chat for signed-in players (13 and up, by now).
function Talk({ m, p, as }) {
  const [text, setText] = useState('');
  const [bounced, setBounced] = useState(false);
  const feedEl = useRef(null);
  const typed = as === 'member' && !p.computer;
  const chatOn = typed && !m.chatOff;
  useEffect(() => { feedEl.current?.scrollTo({ top: 1e6, behavior: 'smooth' }); }, [m.feed.length]);
  const send = (e) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    if (filtered(t)) { setBounced(true); return; }
    say(m.id, { by: 'me', text: t });
    setText(''); setBounced(false);
  };
  const feed = useMemo(() => m.feed, [m.feed]);
  return (
    <Squircle radius={24} className="tt-talk" border="var(--edge)">
      <div className="tt-feed" ref={feedEl}>
        {!feed.length && <p className="muted small tt-feed-empty">{p.computer ? 'Send a reaction while you play.' : `Say hi to ${p.name}.`}</p>}
        {feed.map((f, k) => {
          if (f.by === 'system') return <p key={k} className="tt-sys muted small">{f.text}</p>;
          const r = f.react && REACTIONS.find((x) => x.id === f.react);
          return (
            <div key={k} className={`tt-msg ${f.by}`}>
              {f.by === 'them' && <Face p={p} size={24} />}
              <span className={r ? 'tt-msg-react' : 'tt-msg-text'}>{r ? <><span className="tt-emoji">{r.emoji}</span>{r.text}</> : f.text}</span>
            </div>
          );
        })}
      </div>
      <div className="tt-reacts">
        {REACTIONS.map((r) => (
          <button key={r.id} type="button" className="tt-react" onClick={() => say(m.id, { by: 'me', react: r.id })} title={r.text} aria-label={r.text}>{r.emoji}</button>
        ))}
      </div>
      {chatOn ? (
        <form className="tt-chat" onSubmit={send}>
          {bounced && <span className="tt-bounce"><Icon icon={MessageBlockedIcon} size={15} />That didn’t send. Keep it kind, and no contact info or links.</span>}
          <input value={text} onChange={(e) => { setText(e.target.value); setBounced(false); }} placeholder={`Message ${p.name}`} maxLength={140} aria-label="Message" />
          <button type="submit" className="tt-icon-btn send" disabled={!text.trim()} aria-label="Send"><Icon icon={SentIcon} size={19} /></button>
        </form>
      ) : typed ? (
        <div className="tt-chat-off small muted">
          Chat with players you don’t know starts off.
          <button type="button" className="tt-link inline" onClick={() => { setMatch(m.id, { chatOff: false }); say(m.id, { by: 'system', text: 'You turned chat on.' }); }}>Turn on chat</button>
        </div>
      ) : (
        <div className="tt-chat-off small muted">
          {p.computer ? 'Reactions only against the computer.' : 'Reactions only.'}
          {as === 'guest' && <button type="button" className="tt-link inline" onClick={() => window.dispatchEvent(new Event(SIGN_UP))}>Sign up to chat with friends</button>}
        </div>
      )}
    </Squircle>
  );
}

// ---------- Under 13 ----------
function Gate() {
  return (
    <div className="tt-gate">
      <div className="tt-gate-art">{GAMES.slice(0, 4).map((g, k) => <span key={g.slug} style={{ '--k': k }}><Thumb game={g} size={72} /></span>)}</div>
      <h1 className="page-title">Tabletop is for players 13 and up</h1>
      <p className="muted">It has chat and matches with other players, so it opens on your 13th birthday. Every other game on Julio’s is still yours to play.</p>
      <Squircle as="button" radius={22} type="button" className="tt-btn primary big" onClick={() => navigate('/explore')}><span className="lbl">Explore games</span></Squircle>
    </div>
  );
}

// ---------- Just for the prototype ----------
function ProtoBar({ as }) {
  const opts = [['member', 'Signed in'], ['guest', 'Guest'], ['young', 'Under 13']];
  return (
    <div className="tt-proto">
      <span className="tt-proto-tag">Prototype</span>
      <span className="muted small">See Tabletop as</span>
      <div className="seg">
        {opts.map(([k, l]) => <button key={k} type="button" className={`seg-btn${as === k ? ' on' : ''}`} onClick={() => setAs(k)}>{l}</button>)}
      </div>
      <button type="button" className="tt-link" onClick={() => { reset(); navigate('/tabletop'); }}>Start over</button>
      <span className="muted small tt-proto-note">Friends, matches and their moves are pretend and stay on this device.</span>
    </div>
  );
}
