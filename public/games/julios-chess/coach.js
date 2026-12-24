// Julio, your coach: how he judges a move. He reads the engine's view of the position before
// and after you move. (What he says is in lines.js.)
import { PIECE_NAMES } from './pieces.js';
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
