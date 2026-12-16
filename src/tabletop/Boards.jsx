// The boards: each draws its game's state, and when it's your turn lets you
// make a move. onMove(nextState) hands the new state back.
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { RefreshIcon } from '@hugeicons/core-free-icons';
import { Icon, Squircle } from '../components/ui.jsx';
import * as checkers from './checkers.js';
import * as chess from './chess.js';
import * as sea from './seabattle.js';
import * as eights from './eights.js';
import { grid } from './log.js';
import { CardBack, ChessPiece, Disc, PlayingCard } from './Pieces.jsx';

const pos = (i) => ({ left: `${(i % 8) * 12.5}%`, top: `${Math.floor(i / 8) * 12.5}%` });

// A square you can press, or (on a little board inside a card that is itself a
// button) just a picture of one.
function Sq({ still, label, children, ...rest }) {
  if (still) return <span className={rest.className} style={rest.style} aria-hidden="true">{children}</span>;
  return <button type="button" aria-label={label} {...rest}>{children}</button>;
}

// ---------- Checkers ----------
export function CheckersBoard({ state, mine, onMove, still }) {
  const legal = useMemo(() => (mine ? checkers.moves(state) : []), [state, mine]);
  const [picked, setPicked] = useState(null);
  const from = state.chain ?? picked;
  useEffect(() => { setPicked(null); }, [state]);
  const can = new Set(legal.map((m) => m.from));
  const to = legal.filter((m) => m.from === from);
  const last = state.last;
  return (
    <div className="tt-board checkers" role="grid" aria-label="Checkers board">
      <span className="tt-board-frame" aria-hidden="true" />
      {Array.from({ length: 64 }, (_, i) => {
        const dark = (Math.floor(i / 8) + (i % 8)) % 2 === 1;
        const target = to.find((m) => m.to === i);
        return (
          <Sq key={i} still={still} className={`tt-sq${dark ? ' dark' : ''}${last && (last.from === i || last.to === i) ? ' last' : ''}`} style={pos(i)}
            disabled={!target && !can.has(i)} onClick={() => (target ? onMove(checkers.play(state, target)) : setPicked(i === picked ? null : i))}
            label={target ? 'Move here' : undefined}>
            {target && <span className="tt-dot" />}
          </Sq>
        );
      })}
      {state.board.map((p, i) => p && (
        <span key={p.id ?? i} className={`tt-disc ${p.s === 'a' ? 'mine' : 'theirs'}${from === i ? ' picked' : ''}${can.has(i) && from == null ? ' can' : ''}`} style={pos(i)}>
          <Disc side={p.s} king={p.k} />
        </span>
      ))}
    </div>
  );
}

// ---------- Chess ----------
export function ChessBoard({ state, mine, onMove, still }) {
  const legal = useMemo(() => (mine ? chess.moves(state) : []), [state, mine]);
  const [from, setFrom] = useState(null);
  useEffect(() => { setFrom(null); }, [state]);
  const can = new Set(legal.map((m) => m.from));
  const to = legal.filter((m) => m.from === from);
  const checked = chess.inCheck(state) ? chess.king(state, state.turn) : -1;
  const last = state.last;
  return (
    <div className="tt-board chess" role="grid" aria-label="Chess board">
      {state.board.map((p, i) => {
        const r = Math.floor(i / 8), c = i % 8;
        const target = to.find((m) => m.to === i);
        return (
          <Sq key={i} still={still}
            className={`tt-sq${(r + c) % 2 ? ' dark' : ''}${state.last && (state.last.from === i || state.last.to === i) ? ' last' : ''}${from === i ? ' picked' : ''}${i === checked ? ' check' : ''}`}
            style={pos(i)} disabled={!target && !can.has(i)}
            onClick={() => (target ? onMove(chess.play(state, target)) : setFrom(i === from ? null : i))}>
            {target && <span className={`tt-dot${p ? ' ring' : ''}`} />}
            {c === 0 && <span className="tt-coord rank">{8 - r}</span>}
            {r === 7 && <span className="tt-coord file">{'abcdefgh'[c]}</span>}
          </Sq>
        );
      })}
      {state.board.map((p, i) => {
        if (!p) return null;
        const slid = last && last.to === i;
        const dx = slid ? (last.from % 8) - (i % 8) : 0, dy = slid ? Math.floor(last.from / 8) - Math.floor(i / 8) : 0;
        return (
          <motion.span key={slid ? `${i}:${last.from}` : i} className={`tt-man${from === i ? ' picked' : ''}`} style={pos(i)}
            initial={slid ? { x: `${dx * 100}%`, y: `${dy * 100}%` } : false} animate={{ x: 0, y: 0 }}
            transition={{ type: 'spring', stiffness: 520, damping: 38 }}>
            <ChessPiece p={p} />
          </motion.span>
        );
      })}
    </div>
  );
}

// ---------- Sea Battle ----------
// which sides of a ship this square joins, so a ship reads as one hull
function shipEdge(fleet, i, show) {
  if (!show) return '';
  const s = sea.shipAt(fleet, i);
  if (!s) return '';
  const has = (j) => s.cells.includes(j);
  const n = sea.SIZE, c = i % n;
  return `${c > 0 && has(i - 1) ? ' jl' : ''}${c < n - 1 && has(i + 1) ? ' jr' : ''}${has(i - n) ? ' jt' : ''}${has(i + n) ? ' jb' : ''}`;
}

export function Sea({ fleet, shots, show, fire, small, label, lastShot, still }) {
  const sunkCells = new Set(fleet.filter((s) => sea.sunk(s, shots)).flatMap((s) => s.cells));
  return (
    <div className={`tt-sea${small ? ' small' : ''}`}>
      {label && <div className="tt-sea-label">{label}</div>}
      <div className="tt-sea-cols" aria-hidden="true">{'ABCDEFGH'.split('').map((c) => <span key={c}>{c}</span>)}</div>
      <div className="tt-sea-rows" aria-hidden="true">{Array.from({ length: sea.SIZE }, (_, k) => <span key={k}>{k + 1}</span>)}</div>
      <div className="tt-sea-grid" style={{ '--n': sea.SIZE }}>
        {Array.from({ length: sea.SIZE * sea.SIZE }, (_, i) => {
          const shot = shots.includes(i), ship = sea.shipAt(fleet, i);
          const cls = sunkCells.has(i) ? 'sunk' : shot && ship ? 'hit' : shot ? 'miss' : show && ship ? 'ship' : '';
          return (
            <Sq key={i} still={still} className={`tt-cell ${cls}${shipEdge(fleet, i, show || sunkCells.has(i))}${lastShot === i ? ' fresh' : ''}`} disabled={!fire || shot} onClick={() => fire?.(i)} label={fire && !shot ? `Fire at ${grid(i)}` : undefined}>
              {cls === 'miss' && <span className="tt-splash" />}
              {(cls === 'hit' || cls === 'sunk') && <span className="tt-boom" />}
            </Sq>
          );
        })}
      </div>
    </div>
  );
}

export function SeaBattleBoard({ state, mine, onMove }) {
  if (!state.ready.a) {
    return (
      <div className="tt-place">
        <Sea fleet={state.fleets.a} shots={[]} show label="Your fleet" />
        <p className="muted small">Your ships are hidden from them. Shuffle until you like where they are.</p>
        <div className="tt-actions">
          <Squircle as="button" radius={20} type="button" className="tt-btn" onClick={() => onMove({ ...state, fleets: { ...state.fleets, a: sea.randomFleet() } })}>
            <Icon icon={RefreshIcon} size={17} /><span className="lbl">Shuffle</span>
          </Squircle>
          <Squircle as="button" radius={20} type="button" className="tt-btn primary" onClick={() => onMove({ ...state, ready: { ...state.ready, a: true } })}>
            <span className="lbl">Ready</span>
          </Squircle>
        </div>
      </div>
    );
  }
  const left = (fleet, shots) => fleet.filter((s) => !sea.sunk(s, shots));
  const last = state.last;
  return (
    <div className="tt-seas">
      <Sea fleet={state.fleets.b} shots={state.shots.b} label="Their sea" lastShot={last?.by === 'a' ? last.i : null} fire={mine ? (i) => onMove(sea.fire(state, i)) : null} />
      <div className="tt-sea-side">
        <Sea fleet={state.fleets.a} shots={state.shots.a} show small label="Your fleet" lastShot={last?.by === 'b' ? last.i : null} />
        <ul className="tt-fleet">
          {sea.FLEET.map(([n, len]) => {
            const s = state.fleets.b.find((x) => x.n === n);
            const down = sea.sunk(s, state.shots.b);
            return <li key={n} className={down ? 'down' : ''}><span className="tt-hull">{Array.from({ length: len }, (_, k) => <i key={k} />)}</span>{n}</li>;
          })}
        </ul>
        <p className="muted small tt-sea-note">
          {last?.i != null ? `${last.by === 'a' ? 'You' : 'They'} fired at ${grid(last.i)} and ${last.hit ? 'hit' : 'missed'}${last.hit && last.by === 'a' ? '. Fire again!' : '.'}` : 'A hit lets you fire again.'}
          {' '}{left(state.fleets.b, state.shots.b).length} of their ships left.
        </p>
      </div>
    </div>
  );
}

// ---------- Crazy Eights ----------
export function Card({ card, back, onClick, disabled, lift, style }) {
  if (back) return <span className="tt-card" style={style}><CardBack /></span>;
  if (!onClick) return <span className="tt-card" style={style}><PlayingCard card={card} /></span>;
  return <button type="button" className={`tt-card${lift ? ' lift' : ''}`} style={style} disabled={disabled} onClick={onClick}><PlayingCard card={card} /></button>;
}
// a hand fanned out, like it's held
const fan = (k, n, spread = 5) => {
  const mid = (n - 1) / 2, a = (k - mid) * Math.min(spread, 40 / Math.max(n, 1));
  return { '--fan': `${a}deg`, '--drop': `${Math.abs(k - mid) ** 2 * 0.9}px` };
};

export function EightsBoard({ state, mine, onMove }) {
  const [naming, setNaming] = useState(null);     // an eight waiting for its suit
  useEffect(() => { setNaming(null); }, [state]);
  const hand = state.hands.a;
  const ok = mine ? hand.filter((c) => eights.fits(state, c)) : [];
  const top = eights.top(state);
  const sorted = [...hand].sort((x, y) => eights.SUITS.indexOf(eights.suit(x)) - eights.SUITS.indexOf(eights.suit(y)));
  return (
    <div className="tt-eights">
      <div className="tt-hand theirs" aria-label={`They have ${state.hands.b.length} cards`}>
        {state.hands.b.map((_, k) => <Card key={k} back style={fan(k, state.hands.b.length, 3)} />)}
      </div>
      <div className="tt-table">
        <button type="button" className="tt-deck" disabled={!mine || state.drew || ok.length > 0} onClick={() => onMove(eights.draw(state))} aria-label="Draw a card">
          <Card back /><span className="tt-deck-count">{state.deck.length}</span>
        </button>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={top + state.pile.length} initial={{ scale: 0.8, opacity: 0, rotate: -8 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 30 }}>
            <Card card={top} />
          </motion.span>
        </AnimatePresence>
        <div className={`tt-suit${state.suit === 'H' || state.suit === 'D' ? ' red' : ''}`}>
          <span>{eights.SUIT_SIGN[state.suit]}</span><small>{eights.SUIT_NAME[state.suit]}</small>
        </div>
      </div>
      <div className="tt-eights-help muted small">
        {!mine ? 'Their turn.' : state.drew && !ok.length ? 'No match. Pass to them.' : ok.length ? 'Play a card that matches the suit or number. Eights are wild.' : 'Nothing matches. Draw a card.'}
        {mine && state.drew && !ok.length && (
          <Squircle as="button" radius={16} type="button" className="tt-btn small" onClick={() => onMove(eights.pass(state))}><span className="lbl">Pass</span></Squircle>
        )}
      </div>
      <div className="tt-hand mine">
        {sorted.map((c, k) => (
          <Card key={c} card={c} lift={ok.includes(c)} disabled={!ok.includes(c)} style={fan(k, sorted.length)}
            onClick={() => (eights.rank(c) === '8' ? setNaming(c) : onMove(eights.play(state, c)))} />
        ))}
      </div>
      {naming && (
        <div className="tt-name-suit">
          <span className="small muted">Name the next suit</span>
          <div>
            {eights.SUITS.map((s) => (
              <button key={s} type="button" className={s === 'H' || s === 'D' ? 'red' : ''} onClick={() => onMove(eights.play(state, naming, s))} aria-label={eights.SUIT_NAME[s]}>{eights.SUIT_SIGN[s]}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export const BOARDS = { checkers: CheckersBoard, chess: ChessBoard, 'sea-battle': SeaBattleBoard, 'crazy-eights': EightsBoard };
