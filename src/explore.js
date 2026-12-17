// Explore's rows: everyone's algorithm, not yours (that's For You). Every two days
// (UTC) the rows are laid out again from what everyone played over the week before:
// the genres move around, more played ones nearer the top; inside each genre the
// most played games come first; and a couple of rows of their own take turns, like
// Up and coming. Everyone sees the same rows until the next two days begin.
import { useEffect, useState } from 'react';
import { inCategory, label } from './data.js';

const PERIOD_DAYS = 2;
export const periodNow = (now = Date.now()) => Math.floor(now / 864e5 / PERIOD_DAYS);

// ---- what everyone played (asked for once a visit; it only moves every two days) ----
let kept = null, asking = null, tried = false;
function ask() {
  asking ||= fetch('/api/explore')
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      if (d && Number.isFinite(d.period) && d.games && typeof d.games === 'object') kept = d;
      return kept;
    })
    .catch(() => null)
    .finally(() => { asking = null; tried = true; });
  return asking;
}

// [stats, whether it's been asked for yet] (if asking failed, the rows go without)
export function useExploreStats() {
  const [[stats, ready], set] = useState([kept, tried]);
  useEffect(() => {
    let on = true;
    // (and again if it's from an earlier two days, say the tab was left open)
    if (!kept || kept.period !== periodNow()) ask().then((d) => { if (on) set([d, true]); });
    return () => { on = false; };
  }, []);
  return [stats, ready];
}

// ---- the same "random" for everyone in the same two days ----
function seeded(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => {              // mulberry32
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffle = (list, rand) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

const ROW = 24;
// a row of its own only shows with at least this many games in it
const ENOUGH = 10;

// The rows that take turns. Each says what's in it, or too few to show.
const TURNS = [
  { key: 'week', title: 'Most played this week',
    pick: ({ played, secs }) => [...played].sort((a, b) => secs(b) - secs(a)) },
  { key: 'gems', title: 'Hidden gems',
    // fewer players than most, but the ones who found them stayed
    pick: ({ played, players, perPlayer }) => {
      const cut = players(played[Math.floor(played.length / 4)]) || 2;
      return played.filter((g) => players(g) < cut).sort((a, b) => perPlayer(b) - perPlayer(a));
    } },
  { key: 'hooked', title: 'Hard to put down',
    pick: ({ played, players, perPlayer }) => played.filter((g) => players(g) >= 4).sort((a, b) => perPlayer(b) - perPlayer(a)) },
  { key: 'quiet', title: 'Waiting to be found',
    pick: ({ data, stat, rand }) => shuffle(data.games.filter((g) => g.icon && !stat(g)), rand) },
];

// `stats`: { period, games: { slug: [players, players lately, players before, secs] } }, or
// nothing yet (then the genres are only shuffled, and no row of its own shows).
// Gives the rows that go between Trending and All Games, in order.
export function planExplore(data, stats, period = stats?.period ?? periodNow()) {
  const all = stats?.games || {};
  const stat = (g) => all[g.slug];
  const players = (g) => stat(g)?.[0] || 0;
  const secs = (g) => stat(g)?.[3] || 0;
  const perPlayer = (g) => secs(g) / Math.max(1, players(g));
  const byPlay = (a, b) => players(b) - players(a) || secs(b) - secs(a);
  const played = data.games.filter(stat).sort(byPlay);
  const ctx = { data, played, stat, players, secs, perPlayer, rand: seeded(`explore ${period} quiet`) };

  // Up and coming: more players lately than before, and not already among the most played
  const top = new Set(played.slice(0, 6).map((g) => g.slug));
  const climb = (g) => { const [, lately, before] = stat(g); return (lately / 2 + 0.5) / (before / 5 + 0.5); };
  const rising = played.filter((g) => !top.has(g.slug) && stat(g)[1] >= 2 && climb(g) >= 1.25)
    .sort((a, b) => climb(b) - climb(a) || stat(b)[1] - stat(a)[1]);

  // two of the rows that take turns, chosen afresh every two days
  const turns = shuffle(TURNS, seeded(`explore ${period} turns`)).map((t) => ({ ...t, games: stats ? t.pick(ctx) : [], least: ENOUGH }))
    .filter((t) => t.games.length >= ENOUGH).slice(0, 2);

  // the genres: each game's place in its row goes by how much it was played (the ones
  // nobody played, shuffled after), and the rows themselves are shuffled, leaning hard
  // towards the more played genres (one played twice as much is twice as likely to come next)
  const rand = seeded(`explore ${period} genres`);
  const cats = data.categories
    .filter((c) => c !== 'trending')
    .map((c) => {
      const games = inCategory(data, c);
      const tried = games.filter(stat).sort(byPlay);
      const rest = shuffle(games.filter((g) => !stat(g)), rand);
      const weight = tried.slice(0, 12).reduce((n, g) => n + players(g), 0) + 1;
      return { key: c, title: label(c), games: [...tried, ...rest], seeAll: `/explore/${c}`, least: 4, order: -Math.log(1 - rand()) / weight };
    })
    .filter((c) => c.games.length >= 4)
    .sort((a, b) => a.order - b.order);

  const rows = [];
  if (rising.length >= ENOUGH) rows.push({ key: 'rising', title: 'Up and coming', games: rising, least: ENOUGH });
  cats.forEach((c, k) => {
    // one after the second genre, the other after the fifth
    if (k === 2 && turns[0]) rows.push(turns[0]);
    if (k === 5 && turns[1]) rows.push(turns[1]);
    rows.push(c);
  });
  turns.forEach((t) => { if (!rows.includes(t)) rows.push(t); });
  // (each with all its games: `apart` trims them, once it knows what's above)
  return rows.map(({ key, title, games, seeAll, least }) => ({ key, title, games, seeAll, least }));
}

// The rows as they're shown, top to bottom: no game in a row that's also in the row
// just above it (one can still turn up further down). A row left with fewer than its
// `least` games isn't shown, and the next row goes by the one above that instead.
// A row marked `fixed` is shown as it is.
export function apart(rows) {
  const shown = [];
  let above = new Set();
  for (const r of rows) {
    const games = (r.fixed ? r.games : r.games.filter((g) => !above.has(g.slug))).slice(0, ROW);
    if (!games.length || games.length < (r.least || 0)) continue;
    shown.push({ ...r, games });
    above = new Set(games.map((g) => g.slug));
  }
  return shown;
}
