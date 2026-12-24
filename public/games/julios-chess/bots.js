// Who you can play. Each bot is the same engine held back to about its rating (a rough
// guide, like the ones on chess sites), with a little personality on top. Julio himself plays
// at full strength.
export const BOTS = [
  { id: 'pebble', name: 'Pebble', level: 'Just learning', rating: 250, about: 'Just found out the horse goes in an L.', color: ['#7fcf9b', '#3f8f62'], piece: 'p',
    depth: 1, margin: 300, slip: 0.22 },
  { id: 'biscuit', name: 'Biscuit', level: 'Easy', rating: 600, about: 'Trades everything. Thinks about nothing.', color: ['#f2b36b', '#b8722b'], piece: 'n',
    depth: 2, margin: 160, slip: 0.09 },
  { id: 'marlowe', name: 'Marlowe', level: 'Medium', rating: 1000, about: 'Knows a few openings, then wings it.', color: ['#8fb4f5', '#4a6fc0'], piece: 'b',
    depth: 3, margin: 75, slip: 0.035 },
  { id: 'vesper', name: 'Vesper', level: 'Tricky', rating: 1400, about: 'Quiet. Patient. Waits for you to slip.', color: ['#b49cf2', '#6c4fc2'], piece: 'r',
    depth: 5, margin: 38, slip: 0.012 },
  { id: 'atlas', name: 'Atlas', level: 'Hard', rating: 1800, about: 'Lifts weights. With the rooks.', color: ['#f08a8a', '#b04848'], piece: 'q',
    depth: 8, margin: 18, slip: 0 },
  { id: 'julio', name: 'Julio', level: 'Full strength', rating: null, about: 'Me. At full strength. Good luck.', color: ['#f5d04a', '#c99a14'], piece: 'k', julio: true,
    full: true },
];
export const botById = (id) => BOTS.find((b) => b.id === id) || BOTS[0];
// how strong, for a label: "Easy · 600"
export const levelOf = (b) => (b.rating ? `${b.level} · ${b.rating}` : b.level);

// The bot's move in this position (chess: a chess.js game at that position).
// A real player at a rating doesn't play the best move and then, now and then, a random one:
// most of their moves are just "good enough", and they miss what's more than a move or two
// deep. So a bot looks only as deep as its level (depth), weighs every move from there, and
// picks among the ones that look about as good as its best (within margin, in hundredths of
// a pawn; the better ones a little more often). Now and then (slip) it plays a careless move
// instead, the way a beginner grabs whatever is in front of them.
export async function botMove(bot, chess, engine) {
  const legal = chess.moves({ verbose: true });
  if (!legal.length) return null;
  const uci = (m) => m.from + m.to + (m.promotion || '');
  const any = (list) => uci(list[Math.floor(Math.random() * list.length)]);
  if (bot.full) {
    try {
      const { best } = await engine.search(chess.fen(), 'movetime 1200', {});
      if (best && legal.some((m) => uci(m) === best)) return best;
    } catch { /* the engine couldn't start: a move anyway */ }
    return any(legal);
  }
  if (Math.random() < bot.slip) {
    const grabs = legal.filter((m) => m.captured);
    return any(grabs.length && Math.random() < 0.5 ? grabs : legal);
  }
  try {
    const { lines } = await engine.search(chess.fen(), `depth ${bot.depth}`, { MultiPV: Math.min(legal.length, bot.depth >= 6 ? 12 : 40) });
    const score = (l) => (l.mate != null ? (l.mate > 0 ? 10000 - l.mate * 10 : -10000 - l.mate * 10) : l.cp ?? 0);
    const seen = lines.filter((l) => l?.move && legal.some((m) => uci(m) === l.move)).map((l) => ({ move: l.move, s: score(l) }));
    if (seen.length) {
      const top = Math.max(...seen.map((x) => x.s));
      // a mate it can see, it plays (even beginners spot mate in one)
      const mating = seen.filter((x) => x.s > 9000);
      if (mating.length && (bot.depth >= 3 || Math.random() < 0.6)) return mating.sort((a, b) => b.s - a.s)[0].move;
      const ok = seen.filter((x) => top - x.s <= bot.margin);
      const w = ok.map((x) => 1 - 0.65 * ((top - x.s) / bot.margin));
      let r = Math.random() * w.reduce((a, b) => a + b, 0);
      for (let i = 0; i < ok.length; i++) { r -= w[i]; if (r <= 0) return ok[i].move; }
      return ok[0].move;
    }
  } catch { /* the engine couldn't start: a move anyway */ }
  return any(legal);
}
