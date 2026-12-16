// One line for each move, the way each game's players write it down:
// chess in short algebraic (Nf3, exd5, O-O, e8=Q+), checkers by square number
// (11-15, 22x15), sea battle by grid square, cards by what was played.
import * as chess from './chess.js';
import * as sea from './seabattle.js';
import * as eights from './eights.js';

const sq = (i) => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8));
const dark = (i) => Math.floor(i / 8) * 4 + Math.floor((i % 8) / 2) + 1;   // checkers squares 1–32
export const grid = (i) => 'ABCDEFGH'[i % sea.SIZE] + (Math.floor(i / sea.SIZE) + 1);

export function describe(game, prev, next) {
  const l = next.last;
  if (!l) return null;
  if (game === 'chess') {
    const p = prev.board[l.from].toUpperCase();
    let t;
    if (p === 'K' && Math.abs(l.to - l.from) === 2) t = l.to > l.from ? 'O-O' : 'O-O-O';
    else if (p === 'P') t = (l.took ? `${'abcdefgh'[l.from % 8]}x` : '') + sq(l.to) + (next.board[l.to].toUpperCase() === 'Q' && /[18]$/.test(sq(l.to)) ? '=Q' : '');
    else t = p + (l.took ? 'x' : '') + sq(l.to);
    const w = chess.winner(next);
    return t + (w && w !== 'draw' ? '#' : chess.inCheck(next) ? '+' : '');
  }
  if (game === 'checkers') return `${dark(l.from)}${l.cap != null ? 'x' : '-'}${dark(l.to)}`;
  if (game === 'sea-battle') {
    if (l.i == null) return null;
    const target = l.by === 'a' ? 'b' : 'a';
    const ship = l.hit && next.fleets[target].find((s) => s.cells.includes(l.i));
    const down = ship && sea.sunk(ship, next.shots[target]);
    return `${grid(l.i)} ${down ? `sank the ${ship.n}` : l.hit ? 'hit' : 'miss'}`;
  }
  if (game === 'crazy-eights') {
    if (l.passed) return 'Passed';
    if (l.drew) return 'Drew a card';
    const c = l.card, r = eights.rank(c);
    return `${r}${eights.SUIT_SIGN[eights.suit(c)]}${r === '8' ? ` (${eights.SUIT_NAME[next.suit].toLowerCase()})` : ''}`;
  }
  return null;
}

// Who made it, by whose turn it was before.
export const entry = (game, prev, next) => {
  const text = describe(game, prev, next);
  return text ? { by: prev.turn === 'a' ? 'me' : 'them', text } : null;
};

// The computer's eights turn can draw and then play; log both.
export function entries(game, prev, next) {
  if (game === 'crazy-eights' && next.last && !next.last.drew && next.hands[prev.turn].length >= prev.hands[prev.turn].length && !next.last.passed) {
    const by = prev.turn === 'a' ? 'me' : 'them';
    return [{ by, text: 'Drew a card' }, entry(game, prev, next)].filter(Boolean);
  }
  if (game === 'crazy-eights' && next.last?.passed && prev.drew === false) return [{ by: prev.turn === 'a' ? 'me' : 'them', text: 'Drew a card' }, entry(game, prev, next)];
  const e = entry(game, prev, next);
  return e ? [e] : [];
}
