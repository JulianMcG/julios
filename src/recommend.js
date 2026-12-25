// Recommendations, worked out on the device from what this person plays.
//
// 1. How much do they like each game they've touched? Time played counts most,
//    favourites count a lot, and it all fades over a few weeks. A game they
//    opened and left within seconds counts for next to nothing.
// 2. How alike are any two games? Same kind of game (traits.js) first, then the
//    words of their descriptions, categories, and being in the same series.
// 3. A game scores by how alike it is to the games they like, and loses points
//    for being shown for days without a click.
// 4. The best are then picked one at a time, each marked down for being too like
//    those already picked, so the result is a mix and not fourteen racing games.
import TRAITS from './traits.js';

// the kinds good enough to head a row of their own
export const KINDS = {
  runner: 'Endless runners', platformer: 'Platformers', shooter: 'Shooters', fighting: 'Fighting games',
  racing: 'Racing games', sports: 'Sports games', twoplayer: 'Games for two', io: '.io games',
  'tower-defense': 'Tower defense', strategy: 'Strategy games', puzzle: 'Puzzles', word: 'Word games and trivia',
  board: 'Board and card games', management: 'Run a business', clicker: 'Clickers and idle games',
  horror: 'Scary games', pointclick: 'Point and click', rpg: 'Role-playing games', sandbox: 'Sandbox games',
  physics: 'Physics games', launch: 'Launch and upgrade', reflex: 'Quick reflexes', retro: 'Retro classics',
  funny: 'Weird and funny', stealth: 'Sneaky games', zombie: 'Zombie games',
};

// series long enough to get a row
const SERIES = {
  papas: 'More Papa’s games', 'adam and eve': 'More Adam and Eve', 'bloons tower defense': 'More Bloons',
  'henry stickmin': 'More Henry Stickmin', 'duck life': 'More Duck Life', 'bob the robber': 'More Bob the Robber',
};

const DAY = 86400000;
const STOP = new Set(('a an and the of to in is it its you your as with for on by or at from that this are be can will into up out ' +
  'where through use each features unique against new based variety while using must like time set all game games play player players ' +
  'other their his her they has have more one two various simple fun exciting classic different goal control controls series try across ' +
  'between which when who but not than then also make makes get online fast paced filled filled inspired popular levels level').split(' '));

function words(s) {
  return s.toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w));
}

// "Run 3" and "Run 2" are the same series; so are all the Papa's and Adam and Eves
function seriesOf(name) {
  const n = name.toLowerCase().replace(/['’:.]/g, '');
  const known = n.match(/^(papas|adam and eve|bloons tower defense|henry stickmin|duck life|bob the robber|las vegas|garfields scary|geometry dash|tactical assassin|stickman|minecraft tower|papa louie|red ball|pokemon|worldle|castaway|whack your|super mario|pac-?man)\b/);
  if (known && known[1] !== 'stickman') return known[1];
  return n.replace(/\s+(part\s+)?\d+$/, '').replace(/\s+(deluxe|lite|unlimited|run)$/, '').trim();
}

// ---- what there is to know about the games themselves (worked out once) ----
let cached = null;
function indexOf(data) {
  if (cached?.data === data) return cached;
  const N = data.games.length;
  const kinds = {};
  for (const [k, list] of Object.entries(TRAITS)) for (const s of list.trim().split(/\s+/)) (kinds[s] ||= []).push(k);
  const hits = new Set(TRAITS.hit.trim().split(/\s+/));

  // rarer things in common say more: sharing "ninja" beats sharing "puzzle"
  const vectors = (lists) => {
    const df = {};
    lists.forEach((l) => new Set(l).forEach((w) => { df[w] = (df[w] || 0) + 1; }));
    return lists.map((l) => {
      const v = {};
      new Set(l).forEach((w) => { v[w] = Math.log(1 + N / df[w]); });
      const len = Math.hypot(...Object.values(v)) || 1;
      for (const w in v) v[w] /= len;
      return v;
    });
  };
  const kindVecs = vectors(data.games.map((g) => (kinds[g.slug] || []).filter((k) => k !== 'hit')));
  const textVecs = vectors(data.games.map((g) => words(`${g.name} ${g.description}`)));
  const info = {};
  data.games.forEach((g, i) => {
    info[g.slug] = {
      g, kind: kindVecs[i], text: textVecs[i], series: seriesOf(g.name), hit: hits.has(g.slug),
      cats: g.categories.filter((c) => !['trending', 'julios-originals', 'holiday'].includes(c)),
      trending: g.categories.includes('trending'),
    };
  });
  cached = { data, info, sims: new Map() };
  return cached;
}

const dot = (a, b) => { let s = 0; for (const k in a) if (b[k]) s += a[k] * b[k]; return s; };

function alike(ix, a, b) {            // 0 (nothing in common) to 1
  const key = a < b ? `${a}|${b}` : `${b}|${a}`;
  const known = ix.sims.get(key);
  if (known !== undefined) return known;
  const x = ix.info[a], y = ix.info[b];
  const shared = x.cats.filter((c) => y.cats.includes(c)).length;
  const cats = shared ? shared / Math.sqrt(x.cats.length * y.cats.length) : 0;
  const s = Math.min(1, dot(x.kind, y.kind) * 0.65 + dot(x.text, y.text) * 0.25 + cats * 0.1 + (x.series === y.series ? 0.3 : 0));
  ix.sims.set(key, s);
  return s;
}

// a number from 0 to 1 that's the same all day: keeps ties fresh without the
// page reshuffling on every visit
function luck(day, slug) {
  let h = 2166136261;
  for (const ch of day + slug) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

// ---- how much someone likes each game they've touched ---------------------
function tastes(ix, st, now) {
  const like = {};
  const fav = new Set(st.favorites);
  for (const slug of new Set([...st.history, ...st.favorites, ...Object.keys(st.playtime)])) {
    if (!ix.info[slug]) continue;
    const at = st.lastPlayed?.[slug], rank = st.history.indexOf(slug);
    const secs = st.playtime[slug] || 0;
    // by date where known (older saves only know the order)
    const fresh = at ? Math.pow(0.5, (now - at) / (21 * DAY)) : rank < 0 ? 0.35 : Math.pow(0.94, rank);
    const left = secs < 30 && at;      // opened and left again
    const w = (left ? 0.1 : 0.5 + Math.log2(1 + secs / 60)) * (0.25 + 0.75 * fresh) + (fav.has(slug) ? 2 : 0);
    like[slug] = w;
  }
  return like;
}

function rank(ix, st, like, now) {
  const day = new Date(now).toDateString();
  const liked = Object.entries(like).sort((a, b) => b[1] - a[1]).slice(0, 40);
  const top = liked[0]?.[1] || 1;
  // (a lone, barely-played game shouldn't count as a passion)
  const scale = Math.max(top, 1.5);
  const skip = new Set([...Object.keys(like), ...st.reports.map((r) => r.slug)]);

  // which kinds they like overall
  const kindly = {};
  for (const [s, w] of liked) for (const k in ix.info[s].kind) kindly[k] = (kindly[k] || 0) + ix.info[s].kind[k] * w;
  for (const k of st.tastes || []) kindly[k] = (kindly[k] || 0) + scale * 0.9;
  const len = Math.hypot(...Object.values(kindly)) || 1;
  for (const k in kindly) kindly[k] /= len;

  // of a series, only suggest the one after the last they played
  const seriesPlayed = {};
  for (const s of Object.keys(like)) (seriesPlayed[ix.info[s].series] ||= []).push(ix.info[s].g.name);
  const order = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  const nextIn = {};
  for (const x of Object.values(ix.info)) {
    const seen = seriesPlayed[x.series];
    if (!seen || skip.has(x.g.slug)) continue;
    const last = [...seen].sort(order).pop();
    const cur = nextIn[x.series];
    const after = order(x.g.name, last) > 0;
    if (!cur || (after && !cur.after) || (after === cur.after && order(x.g.name, cur.name) < 0)) nextIn[x.series] = { name: x.g.name, after };
  }

  const out = [];
  for (const x of Object.values(ix.info)) {
    const slug = x.g.slug;
    if (skip.has(slug) || !x.g.icon) continue;
    if (seriesPlayed[x.series] && nextIn[x.series].name !== x.g.name) continue;
    const pulls = liked.map(([s, w]) => [(w / scale) * Math.pow(alike(ix, s, slug), 1.2), s]).sort((a, b) => b[0] - a[0]);
    // the closest match counts in full, the next ones less and less
    let score = 0;
    pulls.slice(0, 5).forEach(([p], i) => { score += p / (i + 1.0); });
    score += dot(kindly, x.kind) * (liked.length ? 0.45 : 1.2);   // with nothing played, it's all there is to go on
    score += (x.hit ? 0.14 : 0) + (x.trending ? 0.08 : 0) + luck(day, slug) * 0.08;
    score -= Math.min(st.shown?.[slug] || 0, 6) * 0.05;
    out.push({ game: x.g, score });
  }
  out.sort((a, b) => b.score - a.score);
  return { list: out, kindly, liked };
}

// The best n, kept varied. `variety`: how hard alike games push each other out.
function pick(ix, list, n, used, variety = 0.5) {
  const best = list.reduce((m, r) => Math.max(m, r.score), 0.01);
  const pool = list.filter((r) => !used.has(r.game.slug)).slice(0, 120).map((r) => ({ ...r, v: r.score / best, near: 0 }));
  const out = [], series = new Set();
  while (out.length < n && pool.length) {
    let b = 0;
    for (let i = 1; i < pool.length; i++) if (pool[i].v - pool[i].near * variety > pool[b].v - pool[b].near * variety) b = i;
    const [r] = pool.splice(b, 1);
    const s = ix.info[r.game.slug].series;
    if (series.has(s)) continue;
    series.add(s);
    out.push(r);
    for (const p of pool) p.near = Math.max(p.near, alike(ix, r.game.slug, p.game.slug));
  }
  out.forEach((r) => used.add(r.game.slug));
  return out;
}

const has = (ix, slug, kind) => !!ix.info[slug].kind[kind];

// Everything the For You page shows. No game appears in two of the suggestion rows.
export function forYou(data, st, now = Date.now()) {
  const ix = indexOf(data);
  const like = tastes(ix, st, now);
  const { list, kindly, liked } = rank(ix, st, like, now);
  const used = new Set();
  const fresh = liked.length === 0 && !(st.tastes || []).length;

  const picks = pick(ix, list, 16, used, 0.65);
  const rows = [];

  // a series they're into that has plenty more to play
  const bySeries = {};
  for (const x of Object.values(ix.info)) (bySeries[x.series] ||= []).push(x.g);
  const into = {};
  for (const [s, w] of liked) into[ix.info[s].series] = Math.max(into[ix.info[s].series] || 0, w);
  let more = null;
  for (const [name, w] of Object.entries(into).sort((a, b) => b[1] - a[1])) {
    if (w < 1 || !SERIES[name]) continue;
    const left = bySeries[name].filter((g) => !like[g.slug] && !used.has(g.slug))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    if (left.length < 4) continue;
    left.forEach((g) => used.add(g.slug));
    more = { type: 'series', title: SERIES[name], games: left };
    break;
  }


  // because you played …: up to three games they like, each unlike the others.
  // The last one played always gets its row, unless they left it straight away.
  const anchors = [];
  const last = st.history.find((s) => ix.info[s]);
  const order = [...(last && like[last] > 0.3 ? [last] : []), ...liked.map(([s]) => s)];
  for (const s of order) {
    if (anchors.length === 3) break;
    if (like[s] <= 0.3 || anchors.some((a) => a === s || alike(ix, a, s) > 0.4)) continue;
    const near = list.map((r) => ({ game: r.game, score: alike(ix, s, r.game.slug) + r.score * 0.06 }))
      .filter((r) => alike(ix, s, r.game.slug) > 0.16).sort((a, b) => b.score - a.score);
    const games = pick(ix, near, 14, new Set(used), 0.15);
    if (games.length < 5) continue;
    games.forEach((r) => used.add(r.game.slug));
    anchors.push(s);
    rows.push({ type: 'because', game: ix.info[s].g, games: games.map((r) => r.game) });
  }

  // their favourite kinds of game
  const kinds = Object.entries(kindly).filter(([k]) => KINDS[k]).sort((a, b) => b[1] - a[1]);
  let n = 0;
  const kindRows = [];
  for (const [k, v] of kinds) {
    if (n === 2 || v < 0.12) break;
    const inKind = list.filter((r) => has(ix, r.game.slug, k) && !used.has(r.game.slug));
    if (inKind.length < 6) continue;
    kindRows.push({ type: 'kind', kind: k, title: KINDS[k], games: pick(ix, inKind, 14, used, 0.2).map((r) => r.game) });
    n++;
  }
  // alternate: because, kind, because, kind …
  const mixed = more ? [more] : [];
  for (let i = 0; i < Math.max(rows.length, kindRows.length); i++) {
    if (rows[i]) mixed.push(rows[i]);
    if (kindRows[i]) mixed.push(kindRows[i]);
  }

  // out of their usual: good games of kinds they haven't touched
  if (!fresh) {
    const day = new Date(now).toDateString();
    const other = Object.values(ix.info)
      .filter((x) => !like[x.g.slug] && !used.has(x.g.slug) && x.g.icon && dot(kindly, x.kind) < 0.12)
      .map((x) => ({ game: x.g, score: (x.hit ? 1 : 0.2) + (x.trending ? 0.2 : 0) + luck(day, x.g.slug) }))
      .sort((a, b) => b.score - a.score);
    const games = pick(ix, other, 14, used, 0.6).map((r) => r.game);
    if (games.length > 4) mixed.push({ type: 'new', title: 'Try something different', games });
  }
  return { fresh, picks, rows: mixed };
}

const VAGUE = new Set(['reflex', 'funny', 'launch', 'stealth']);

// Someone who hasn't played anything yet: no questions, just the kinds of game everyone
// plays most, each row led by its most played games. The first game they open makes the
// page their own. `stats` is everyone's play over the past week (explore.js), or nothing,
// then the well-known games lead. `taken`: games already on the page above.
export function starterRows(data, stats, taken, now = Date.now()) {
  const ix = indexOf(data);
  const all = stats?.games || {};
  const players = (slug) => all[slug]?.[0] || 0;
  const day = new Date(now).toDateString();
  const byPlay = (a, b) => players(b.g.slug) - players(a.g.slug) || b.hit - a.hit || b.trending - a.trending
    || luck(day, a.g.slug) - luck(day, b.g.slug);
  const used = new Set(taken);
  // (only kinds that say plainly what's in them: not "Quick reflexes" or "Weird and funny")
  const kinds = Object.keys(KINDS).filter((k) => !VAGUE.has(k)).map((k) => {
    const games = Object.values(ix.info).filter((x) => x.g.icon && x.kind[k]).sort(byPlay);
    const lead = games.slice(0, 12);
    return { k, games, weight: lead.reduce((n, x) => n + players(x.g.slug), 0) + lead.filter((x) => x.hit).length * 0.5 };
  }).sort((a, b) => b.weight - a.weight);
  const rows = [];
  for (const { k, games } of kinds) {
    if (rows.length === 4) break;
    const left = [];
    const series = new Set();
    for (const x of games) {
      if (used.has(x.g.slug) || series.has(x.series)) continue;
      series.add(x.series);
      left.push(x.g);
      if (left.length === 14) break;
    }
    if (left.length < 8) continue;
    left.forEach((g) => used.add(g.slug));
    rows.push({ type: 'kind', kind: k, title: KINDS[k], games: left });
  }
  return rows;
}
