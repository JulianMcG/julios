// Who you can play. Each bot is the same engine held back by a different amount, with a
// little personality on top. Julio himself plays at full strength.
export const BOTS = [
  { id: 'pebble', name: 'Pebble', level: 'Just learning', about: 'Just found out the horse goes in an L.', color: ['#7fcf9b', '#3f8f62'], piece: 'p',
    random: 0.4, go: 'depth 1', opts: { 'Skill Level': 0 } },
  { id: 'biscuit', name: 'Biscuit', level: 'Easy', about: 'Trades everything. Thinks about nothing.', color: ['#f2b36b', '#b8722b'], piece: 'n',
    random: 0.14, go: 'depth 3', opts: { 'Skill Level': 0 } },
  { id: 'marlowe', name: 'Marlowe', level: 'Medium', about: 'Knows a few openings, then wings it.', color: ['#8fb4f5', '#4a6fc0'], piece: 'b',
    random: 0.04, go: 'depth 6', opts: { 'Skill Level': 4 } },
  { id: 'vesper', name: 'Vesper', level: 'Tricky', about: 'Quiet. Patient. Waits for you to slip.', color: ['#b49cf2', '#6c4fc2'], piece: 'r',
    random: 0, go: 'movetime 500', opts: { UCI_LimitStrength: 'true', UCI_Elo: 1500 } },
  { id: 'atlas', name: 'Atlas', level: 'Hard', about: 'Lifts weights. With the rooks.', color: ['#f08a8a', '#b04848'], piece: 'q',
    random: 0, go: 'movetime 700', opts: { UCI_LimitStrength: 'true', UCI_Elo: 2000 } },
  { id: 'julio', name: 'Julio', level: 'Hardest', about: 'Me. At full strength. Good luck.', color: ['#f5d04a', '#c99a14'], piece: 'k', julio: true,
    random: 0, go: 'movetime 1200', opts: {} },
];
export const botById = (id) => BOTS.find((b) => b.id === id) || BOTS[0];

// The bot's move in this position (chess: a chess.js game at that position)
export async function botMove(bot, chess, engine) {
  const legal = chess.moves({ verbose: true });
  if (!legal.length) return null;
  const uci = (m) => m.from + m.to + (m.promotion || '');
  if (Math.random() < bot.random) {
    // a careless move: a beginner grabs what's in front of them about half the time
    const grabs = legal.filter((m) => m.captured);
    const pool = grabs.length && Math.random() < 0.5 ? grabs : legal;
    return uci(pool[Math.floor(Math.random() * pool.length)]);
  }
  try {
    const { best } = await engine.search(chess.fen(), bot.go, bot.opts);
    if (best && legal.some((m) => uci(m) === best)) return best;
  } catch { /* the engine couldn't start: a move anyway */ }
  return uci(legal[Math.floor(Math.random() * legal.length)]);
}
