// Julio, your coach: how he judges a move. He reads the engine's view of the position before
// and after you move. (What he says is in lines.js.)
import { PIECE_NAMES } from './pieces.js';
import { Chess } from './chess.js';
import { winChance } from './engine.js';

// a few openings, by how they start (the longest that fits wins)
const OPENINGS = [
  ['e4 e5 Nf3 Nc6 Bb5', 'Spanish Game'], ['e4 e5 Nf3 Nc6 Bc4 Bc5', 'Giuoco Piano'], ['e4 e5 Nf3 Nc6 Bc4 Nf6', 'Two Knights Defense'],
  ['e4 e5 Nf3 Nc6 Bc4', 'Italian Game'], ['e4 e5 Nf3 Nc6 d4', 'Scotch Game'], ['e4 e5 Nf3 Nf6', 'Petrov Defense'],
  ['e4 e5 f4', 'King’s Gambit'], ['e4 e5 Nc3', 'Vienna Game'], ['e4 c5', 'Sicilian Defense'], ['e4 e6', 'French Defense'],
  ['e4 c6', 'Caro-Kann Defense'], ['e4 d5', 'Scandinavian Defense'], ['e4 d6', 'Pirc Defense'], ['e4 g6', 'Modern Defense'],
  ['e4 Nf6', 'Alekhine’s Defense'], ['d4 d5 c4 dxc4', 'Queen’s Gambit Accepted'], ['d4 d5 c4 e6', 'Queen’s Gambit Declined'],
  ['d4 d5 c4 c6', 'Slav Defense'], ['d4 d5 c4', 'Queen’s Gambit'], ['d4 d5 Bf4', 'London System'], ['d4 Nf6 Bf4', 'London System'],
  ['d4 Nf6 c4 e6 Nc3 Bb4', 'Nimzo-Indian Defense'], ['d4 Nf6 c4 g6 Nc3 Bg7', 'King’s Indian Defense'], ['d4 Nf6 c4 g6 Nc3 d5', 'Grünfeld Defense'],
  ['d4 f5', 'Dutch Defense'], ['c4', 'English Opening'], ['Nf3 d5', 'Réti Opening'],
];
export function openingOf(sans) {
  const line = sans.join(' ');
  let best = null;
  for (const [moves, name] of OPENINGS) if ((line === moves || line.startsWith(`${moves} `)) && (!best || moves.length > best[0].length)) best = [moves, name];
  return best ? best[1] : null;
}

// how the mover's chances changed: the engine's best line before the move (mover to play)
// and after it (other side to play). Gives { kind, loss, missedMate }
export function judge(before, after, played) {
  if (!before || !after) return null;
  const score = (l) => (l.mate != null ? (l.mate > 0 ? 10000 - l.mate * 10 : -10000 - l.mate * 10) : l.cp);
  const was = winChance(score(before)), now = winChance(-score(after));
  const loss = Math.max(0, was - now);
  const missedMate = before.mate != null && before.mate > 0 && !(after.mate != null && after.mate < 0);
  let kind = 'good';
  if (played === before.move || loss < 2) kind = 'best';
  else if (loss < 7) kind = 'good';
  else if (loss < 14) kind = 'inaccuracy';
  else if (loss < 24) kind = 'mistake';
  else kind = 'blunder';
  if (missedMate && kind !== 'best' && (kind === 'good' || kind === 'inaccuracy')) kind = 'mistake';
  return { kind, loss, missedMate, was, now };
}

// what the other side can do now: { mate: n } | { piece, square } | null
export function threatOf(chess, after) {
  if (!after) return null;
  if (after.mate != null && after.mate > 0) return { mate: after.mate, move: after.move };
  const m = after.move && chess.moves({ verbose: true }).find((x) => x.from + x.to + (x.promotion || '') === after.move);
  if (m?.captured) return { piece: PIECE_NAMES[m.captured], move: after.move };
  return null;
}

// ---- the why, like a real coach: what a move hangs, wins, misses or sets up ----
// Material is counted the usual way (pawn 1, knight and bishop 3, rook 5, queen 9). A line
// of moves is played out from the engine's best line, long enough to see an exchange
// through, so "you lose your knight" means the knight really goes (not that it's traded).
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const other = (c) => (c === 'w' ? 'b' : 'w');
function balance(c, color) {
  let t = 0;
  for (const row of c.board()) for (const sq of row) if (sq) t += sq.color === color ? VAL[sq.type] : -VAL[sq.type];
  return t;
}
const asMove = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { return null; } };
// play up to `plies` moves of a line from `fen` (going on while captures keep coming);
// how the material changed for `color`, and the first piece each side lost
function playOut(fen, pv, color, plies = 6) {
  const c = new Chess(fen);
  const start = balance(c, color);
  const moves = [];
  let lost = null, won = null;
  for (let i = 0; i < (pv || []).length && i < plies + 3; i++) {
    if (i >= plies && !moves[moves.length - 1]?.captured) break;
    const m = asMove(c, pv[i]);
    if (!m) break;
    moves.push(m);
    if (m.captured && m.color !== color && !lost) lost = { piece: m.captured, by: m };
    if (m.captured && m.color === color && !won) won = { piece: m.captured, by: m };
  }
  return { swing: balance(c, color) - start, lost, won, moves };
}
// pieces of `side` that `c`'s side to move could win right now: attacked by something
// cheaper, or attacked and not defended
function loose(c, side) {
  const out = [];
  for (const row of c.board()) for (const sq of row) {
    if (!sq || sq.color !== side || sq.type === 'k' || sq.type === 'p') continue;
    const by = c.attackers(sq.square, other(side));
    if (!by.length) continue;
    const cheapest = Math.min(...by.map((s) => VAL[c.get(s).type] || 99));
    if (cheapest < VAL[sq.type] || !c.attackers(sq.square, side).length) out.push(sq);
  }
  return out.sort((a, b) => VAL[b.type] - VAL[a.type]);
}
const CENTER = ['d4', 'e4', 'd5', 'e5'];
// the same position with the other side to move (to ask "what could they take?"); null if
// that's not a position chess allows
function flipped(fen) {
  const f = fen.split(' ');
  f[1] = other(f[1]); f[3] = '-';
  try { return new Chess(f.join(' ')); } catch { return null; }
}

// What Julio can say about your move, with the reason. fenBefore: the position you moved
// in. played: your move (uci). before/after: the engine's best line before your move (you
// to move) and after it (them to move). j: judge()'s verdict. Gives { key, vars, note } :
// the line to say (lines.js) and a short written note with the moves (SAN) that show why.
export function explain(fenBefore, played, before, after, j) {
  const c0 = new Chess(fenBefore), me = c0.turn();
  const m = asMove(c0, played);
  if (!m) return null;
  const c1 = c0;                                   // (now the position after your move)
  const best = before?.move ? new Chess(fenBefore).move({ from: before.move.slice(0, 2), to: before.move.slice(2, 4), promotion: before.move[4] }) : null;
  const bestSan = best?.san;
  const bad = j && (j.kind === 'blunder' || j.kind === 'mistake' || j.kind === 'inaccuracy');

  // ---- something went wrong ----
  if (j?.missedMate && j.kind !== 'best') {
    const n = before.mate;
    return { key: 'missedMate', note: n === 1 ? `${bestSan} was checkmate.` : `${bestSan} started a mate in ${n}.` };
  }
  if (bad && after?.mate != null && after.mate > 0 && after.mate <= 4) {
    const theirs = after.move ? new Chess(c1.fen()).move({ from: after.move.slice(0, 2), to: after.move.slice(2, 4), promotion: after.move[4] }) : null;
    return { key: 'allowsMate', note: `${theirs?.san || 'Their reply'} ${after.mate === 1 ? 'is checkmate' : `starts a mate in ${after.mate}`}. ${bestSan ? `${bestSan} was safe.` : ''}`.trim() };
  }
  const yours = playOut(fenBefore, [played, ...(after?.pv || [])], me);
  const ideal = before?.pv ? playOut(fenBefore, before.pv, me) : null;
  if (bad && yours.swing <= -2 && yours.lost) {
    const t = yours.lost;
    const movedIt = t.by.to === m.to;
    return {
      key: movedIt ? 'hungMoved' : 'hung', vars: { piece: PIECE_NAMES[t.piece] },
      note: `${t.by.san} wins your ${PIECE_NAMES[t.piece]}.${bestSan && bestSan !== m.san ? ` ${bestSan} was better.` : ''}`,
    };
  }
  if (bad && ideal && ideal.swing >= 2 && ideal.won && ideal.swing - yours.swing >= 2) {
    const t = ideal.won;
    const forked = t.by !== ideal.moves[0] && ideal.moves[0]?.san.includes('+') ? ' (it’s a check, then you take)' : '';
    return { key: 'missedWin', vars: { piece: PIECE_NAMES[t.piece] }, note: `${ideal.moves[0].san} wins their ${PIECE_NAMES[t.piece]}${forked}.` };
  }
  if (bad) {
    // no tactic to point at: say what the better move does
    let why = '';
    if (best) {
      if (best.flags.includes('k') || best.flags.includes('q')) why = 'Castling was better: it gets your king safe.';
      else if (best.san.includes('+')) why = `${best.san}, with check, was stronger.`;
      else if (best.captured) why = `${best.san} was better: take first.`;
      else if ('nb'.includes(best.piece) && /[18]$/.test(best.from)) why = `${best.san} was better: get your pieces out.`;
      else if (best.piece === 'p' && CENTER.includes(best.to)) why = `${best.san} was better: take the middle.`;
      else why = `${best.san} was the move here.`;
    }
    return { key: j.kind, note: why };
  }

  // ---- it was fine: say what it does ----
  if (m.flags.includes('e')) return { key: 'enPassant' };
  if (m.promotion) return m.promotion === 'q' ? { key: 'promote' } : { key: 'underpromote', vars: { piece: PIECE_NAMES[m.promotion] } };
  if (yours.swing >= 2 && yours.won && m.captured) return { key: 'wins', vars: { piece: PIECE_NAMES[m.captured] } };
  // a fork: the piece you moved now hits two things it can win
  const c2 = new Chess(c1.fen());
  const hits = [];
  for (const row of c2.board()) for (const sq of row) {
    if (!sq || sq.color === me || sq.type === 'p') continue;
    if (!c2.attackers(sq.square, me).includes(m.to)) continue;
    if (sq.type === 'k' || VAL[sq.type] > VAL[m.piece] || !c2.attackers(sq.square, other(me)).length) hits.push(sq);
  }
  if (hits.length >= 2 && yours.swing >= 2) return { key: 'fork', note: `Your ${PIECE_NAMES[m.piece]} hits the ${hits.map((h) => PIECE_NAMES[h.type]).join(' and the ')}.` };
  if (m.flags.includes('k') || m.flags.includes('q')) return { key: 'castle' };
  if (m.san.includes('+') && yours.swing >= 1) return { key: 'checkWins' };
  // a threat: something of theirs is now loose
  const now = flipped(c1.fen());   // (as if it were your move again)
  const prey = now ? loose(now, other(me)).filter((sq) => now.attackers(sq.square, me).includes(m.to)) : [];
  if (prey.length && j?.kind === 'best') return { key: 'threatens', vars: { piece: PIECE_NAMES[prey[0].type] } };
  const plies = fenBefore.split(' ')[5] * 2;
  if (plies <= 16) {
    if ('nb'.includes(m.piece) && /[18]$/.test(m.from)) return { key: 'develop', vars: { piece: PIECE_NAMES[m.piece] } };
    if (m.piece === 'p' && CENTER.includes(m.to)) return { key: 'center' };
    if (m.piece === 'q' && plies <= 8 && j?.kind !== 'best') return { key: 'earlyQueen' };
  }
  if (m.san.includes('+')) return { key: 'check' };
  return { key: j?.kind || 'good' };
}

// After their move: is one of your pieces in trouble? (you to move) Gives { piece, square } or null
export function danger(fen) {
  const me = fen.split(' ')[1];
  const flip = flipped(fen);
  if (!flip) return null;
  const l = loose(flip, me);
  return l.length && VAL[l[0].type] >= 3 ? { piece: PIECE_NAMES[l[0].type], square: l[0].square } : null;
}
// After their move: did they leave something you can take for free? (you to move)
export function gift(fen, line) {
  if (!line?.pv) return null;
  const c = new Chess(fen);
  const r = playOut(fen, line.pv, c.turn());
  return r.swing >= 2 && r.won ? { piece: PIECE_NAMES[r.won.piece] } : null;
}
