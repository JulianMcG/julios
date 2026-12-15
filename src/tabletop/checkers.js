// Checkers. You ('a') start at the bottom, they ('b') at the top. Taking is a
// must, a piece keeps jumping while it can, and reaching the far row crowns it.
// state: { board: 64 × null | { s: 'a'|'b', k: bool }, turn: 'a'|'b', chain: index|null }

const at = (r, c) => r * 8 + c;
const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

export function start() {
  const board = Array(64).fill(null);
  let id = 0;      // (each piece keeps its id, so it can slide to where it goes)
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    if ((r + c) % 2 === 0) continue;
    if (r < 3) board[at(r, c)] = { s: 'b', k: false, id: id++ };
    if (r > 4) board[at(r, c)] = { s: 'a', k: false, id: id++ };
  }
  return { board, turn: 'a', chain: null };
}

const steps = (p) => (p.k ? [-1, 1] : p.s === 'a' ? [-1] : [1]).flatMap((dr) => [[dr, -1], [dr, 1]]);

function jumps(board, i) {
  const p = board[i], r = Math.floor(i / 8), c = i % 8, out = [];
  for (const [dr, dc] of steps(p)) {
    const mr = r + dr, mc = c + dc, tr = r + 2 * dr, tc = c + 2 * dc;
    if (!on(tr, tc)) continue;
    const mid = board[at(mr, mc)];
    if (mid && mid.s !== p.s && !board[at(tr, tc)]) out.push({ from: i, to: at(tr, tc), cap: at(mr, mc) });
  }
  return out;
}

function slides(board, i) {
  const p = board[i], r = Math.floor(i / 8), c = i % 8, out = [];
  for (const [dr, dc] of steps(p)) if (on(r + dr, c + dc) && !board[at(r + dr, c + dc)]) out.push({ from: i, to: at(r + dr, c + dc) });
  return out;
}

// every move the side to play may make now
export function moves(state) {
  const { board, turn, chain } = state;
  if (chain != null) return jumps(board, chain);
  const mine = board.map((p, i) => (p?.s === turn ? i : -1)).filter((i) => i >= 0);
  const takes = mine.flatMap((i) => jumps(board, i));
  return takes.length ? takes : mine.flatMap((i) => slides(board, i));
}

export function play(state, move) {
  const board = state.board.slice();
  const p = { ...board[move.from] };
  board[move.from] = null;
  if (move.cap != null) board[move.cap] = null;
  const row = Math.floor(move.to / 8);
  const crowned = !p.k && ((p.s === 'a' && row === 0) || (p.s === 'b' && row === 7));
  if (crowned) p.k = true;
  board[move.to] = p;
  // (a piece that just took keeps going if it can, unless it was just crowned)
  if (move.cap != null && !crowned && jumps(board, move.to).length) return { board, turn: state.turn, chain: move.to, last: move };
  return { board, turn: state.turn === 'a' ? 'b' : 'a', chain: null, last: move };
}

// 'a', 'b' or null: whoever has no pieces or no moves left loses
export function winner(state) {
  if (!state.board.some((p) => p?.s === state.turn) || !moves(state).length) return state.turn === 'a' ? 'b' : 'a';
  return null;
}

export const count = (state, s) => state.board.filter((p) => p?.s === s).length;

// The computer: takes the most it can, likes crowning, keeps its back row, then
// picks at random among what's left.
export function pick(state) {
  const all = moves(state);
  const score = (m) => {
    let n = Math.random();
    if (m.cap != null) n += 5;
    const next = play(state, m);
    if (next.board[m.to].k && !state.board[m.from].k) n += 3;
    if (next.chain != null) n += 4;
    if (Math.floor(m.from / 8) === (state.turn === 'b' ? 0 : 7)) n -= 1;
    return n;
  };
  return all.reduce((b, m) => (score(m) > score(b) ? m : b), all[0]);
}
