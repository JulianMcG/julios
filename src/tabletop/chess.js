// Chess. You play white ('a', the capital letters, at the bottom). Castling, en
// passant and promotion (always to a queen, for now) are in; so are check,
// checkmate and stalemate.
// state: { board: 64 × '' | 'P' 'N' 'B' 'R' 'Q' 'K' (white) or lower case (black),
//          turn: 'a'|'b', castle: 'KQkq', ep: index|null, last: { from, to } }

const START = 'rnbqkbnrpppppppp' + ' '.repeat(32) + 'PPPPPPPPRNBQKBNR';
export const start = () => ({ board: [...START].map((c) => (c === ' ' ? '' : c)), turn: 'a', castle: 'KQkq', ep: null });

const white = (p) => p && p === p.toUpperCase();
const sideOf = (p) => (!p ? null : white(p) ? 'a' : 'b');
const R = (i) => Math.floor(i / 8), C = (i) => i % 8;
const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
const LINES = { R: [[1, 0], [-1, 0], [0, 1], [0, -1]], B: [[1, 1], [1, -1], [-1, 1], [-1, -1]] };
LINES.Q = [...LINES.R, ...LINES.B];
const KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];

// is square i attacked by `by`?
function attacked(board, i, by) {
  const r = R(i), c = C(i);
  const is = (rr, cc, kinds) => { if (!on(rr, cc)) return false; const p = board[rr * 8 + cc]; return p && sideOf(p) === by && kinds.includes(p.toUpperCase()); };
  const dir = by === 'a' ? 1 : -1;      // (white pawns attack upward, so they sit below)
  if (is(r + dir, c - 1, 'P') || is(r + dir, c + 1, 'P')) return true;
  if (KNIGHT.some(([dr, dc]) => is(r + dr, c + dc, 'N'))) return true;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if ((dr || dc) && is(r + dr, c + dc, 'K')) return true;
  for (const [kinds, dirs] of [['RQ', LINES.R], ['BQ', LINES.B]]) for (const [dr, dc] of dirs) {
    let rr = r + dr, cc = c + dc;
    while (on(rr, cc)) { const p = board[rr * 8 + cc]; if (p) { if (sideOf(p) === by && kinds.includes(p.toUpperCase())) return true; break; } rr += dr; cc += dc; }
  }
  return false;
}

function pseudo(state) {
  const { board, turn, ep, castle } = state, out = [];
  const foe = turn === 'a' ? 'b' : 'a';
  board.forEach((p, i) => {
    if (sideOf(p) !== turn) return;
    const r = R(i), c = C(i), k = p.toUpperCase();
    const add = (rr, cc, extra) => out.push({ from: i, to: rr * 8 + cc, ...extra });
    if (k === 'P') {
      const d = turn === 'a' ? -1 : 1, home = turn === 'a' ? 6 : 1;
      if (on(r + d, c) && !board[(r + d) * 8 + c]) {
        add(r + d, c);
        if (r === home && !board[(r + 2 * d) * 8 + c]) add(r + 2 * d, c, { double: true });
      }
      for (const dc of [-1, 1]) {
        if (!on(r + d, c + dc)) continue;
        const t = (r + d) * 8 + c + dc;
        if (sideOf(board[t]) === foe) add(r + d, c + dc);
        else if (t === ep) add(r + d, c + dc, { ep: (r) * 8 + c + dc });
      }
    } else if (k === 'N' || k === 'K') {
      const jumps = k === 'N' ? KNIGHT : LINES.Q;
      for (const [dr, dc] of jumps) if (on(r + dr, c + dc) && sideOf(board[(r + dr) * 8 + c + dc]) !== turn) add(r + dr, c + dc);
      if (k === 'K') {
        const row = turn === 'a' ? 7 : 0, [ks, qs] = turn === 'a' ? ['K', 'Q'] : ['k', 'q'];
        if (i === row * 8 + 4 && !attacked(board, i, foe)) {
          if (castle.includes(ks) && !board[row * 8 + 5] && !board[row * 8 + 6] && !attacked(board, row * 8 + 5, foe)) add(row, 6, { rook: [row * 8 + 7, row * 8 + 5] });
          if (castle.includes(qs) && !board[row * 8 + 3] && !board[row * 8 + 2] && !board[row * 8 + 1] && !attacked(board, row * 8 + 3, foe)) add(row, 2, { rook: [row * 8, row * 8 + 3] });
        }
      }
    } else {
      for (const [dr, dc] of LINES[k]) {
        let rr = r + dr, cc = c + dc;
        while (on(rr, cc)) { const t = board[rr * 8 + cc]; if (sideOf(t) === turn) break; add(rr, cc); if (t) break; rr += dr; cc += dc; }
      }
    }
  });
  return out;
}

export function play(state, m) {
  const board = state.board.slice();
  let p = board[m.from];
  board[m.from] = '';
  if (m.ep != null) board[m.ep] = '';
  if (m.rook) { board[m.rook[1]] = board[m.rook[0]]; board[m.rook[0]] = ''; }
  if (p.toUpperCase() === 'P' && (R(m.to) === 0 || R(m.to) === 7)) p = state.turn === 'a' ? 'Q' : 'q';
  const took = board[m.to] || (m.ep != null ? (state.turn === 'a' ? 'p' : 'P') : '');
  board[m.to] = p;
  let castle = state.castle;
  const drop = (s) => { castle = castle.replace(s, ''); };
  if (m.from === 60) { drop('K'); drop('Q'); } if (m.from === 4) { drop('k'); drop('q'); }
  if (m.from === 63 || m.to === 63) drop('K'); if (m.from === 56 || m.to === 56) drop('Q');
  if (m.from === 7 || m.to === 7) drop('k'); if (m.from === 0 || m.to === 0) drop('q');
  return { board, turn: state.turn === 'a' ? 'b' : 'a', castle, ep: m.double ? (m.from + m.to) / 2 : null, last: { from: m.from, to: m.to, took } };
}

export const king = (state, side) => state.board.indexOf(side === 'a' ? 'K' : 'k');
export const inCheck = (state, side = state.turn) => attacked(state.board, king(state, side), side === 'a' ? 'b' : 'a');

export function moves(state) {
  return pseudo(state).filter((m) => !inCheck(play(state, m), state.turn));
}

// 'a', 'b', 'draw' or null
export function winner(state) {
  if (moves(state).length) return null;
  return inCheck(state) ? (state.turn === 'a' ? 'b' : 'a') : 'draw';
}

const WORTH = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };
const worth = (p) => (p ? WORTH[p.toUpperCase()] : 0);

// The computer looks one move ahead: it takes what's worth taking, avoids leaving
// a piece where it can be taken, and gives check when it's free to.
export function pick(state) {
  const foe = state.turn === 'a' ? 'b' : 'a';
  const score = (m) => {
    const next = play(state, m);
    let n = worth(state.board[m.to]) + (m.ep != null ? 1 : 0) + Math.random() * 0.6;
    if (!moves(next).length) return inCheck(next) ? 1000 : -50;
    if (attacked(next.board, m.to, foe)) n -= worth(next.board[m.to]) * 0.9;
    if (inCheck(next)) n += 0.4;
    if (next.board[m.to].toUpperCase() === 'Q' && state.board[m.from].toUpperCase() === 'P') n += 8;
    return n;
  };
  const all = moves(state);
  let best = all[0], top = -Infinity;
  for (const m of all) { const s = score(m); if (s > top) { top = s; best = m; } }
  return best;
}

export const GLYPH = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };
export const glyph = (p) => GLYPH[p.toUpperCase()] + '︎';
export const isWhite = white;
export const side = sideOf;
