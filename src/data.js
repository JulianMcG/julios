// Game catalogue + search and recommendation helpers.
import { useEffect, useState } from 'react';

let cache = null;
let pending = null;

export function loadGames() {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    // (index.html starts this fetch before the app has even downloaded; if that one
    // failed, it's asked for again here)
    const early = window.__games;
    window.__games = null;
    const get = () => fetch('/games.json', { cache: 'no-cache' }).then((r) => r.json());
    pending = (early ? early.catch(get) : get())
      .then((d) => {
        const bySlug = Object.fromEntries(d.games.map((g) => [g.slug, g]));
        cache = { ...d, bySlug };
        return cache;
      })
      .catch((e) => { pending = null; throw e; });     // (so the next ask tries again)
  }
  return pending;
}

export function useGames() {
  const [data, setData] = useState(cache);
  useEffect(() => {
    if (cache) { if (data !== cache) setData(cache); return undefined; }
    // offline, or the list couldn't be read: keep trying, a little slower each time,
    // rather than staying on a blank page
    let stop = false, t = 0, wait = 1500;
    const go = () => loadGames().then((d) => { if (!stop) setData(d); }, () => { if (!stop) { t = setTimeout(go, wait); wait = Math.min(wait * 2, 15000); } });
    go();
    const online = () => { if (!cache) { clearTimeout(t); wait = 1500; go(); } };
    window.addEventListener('online', online);
    return () => { stop = true; clearTimeout(t); window.removeEventListener('online', online); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return data;
}

export const label = (c) =>
  ({ io: '.io', 'julios-originals': "Julio's Originals", 'tower-defense': 'Tower Defense' }[c] ||
  c.replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()));

export const inCategory = (data, cat) => data.games.filter((g) => g.categories.includes(cat));

// ---- Search ---------------------------------------------------------------
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ');

function close(a, b) {
  // true when a and b are within one edit (typo tolerance)
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

// Every name, word, genre and tag already lowercased, worked out once per
// catalogue rather than for every game on every key press.
const indexes = new WeakMap();
function indexOf(games) {
  let ix = indexes.get(games);
  if (!ix) {
    ix = games.map((g) => {
      const name = norm(g.name);
      return {
        g, name, words: name.split(/\s+/), tags: g.tags.map(norm),
        cats: g.categories.flatMap((c) => [norm(c), norm(label(c))]),
      };
    });
    indexes.set(games, ix);
  }
  return ix;
}

const byName = new Intl.Collator().compare;    // (much quicker than localeCompare, over hundreds)

export function search(data, query) {
  const q = norm(query).trim();
  if (!q) return [];
  const terms = q.split(/\s+/);
  const scored = [];
  for (const { g, name, words, tags, cats } of indexOf(data.games)) {
    let score = 0;
    if (name === q) score += 100;
    else if (name.startsWith(q)) score += 60;
    else if (name.includes(q)) score += 40;
    for (const t of terms) {
      if (words.some((w) => w.startsWith(t))) score += 15;
      else if (t.length >= 4 && words.some((w) => close(w, t))) score += 10;
      if (cats.some((c) => c.startsWith(t))) score += 12;
      else if (tags.some((w) => w.startsWith(t))) score += 5;
      else if (t.length >= 4 && tags.some((w) => close(w, t))) score += 3;
    }
    if (score > 0) scored.push([score, g]);
  }
  return scored.sort((a, b) => b[0] - a[0] || byName(a[1].name, b[1].name)).map((x) => x[1]);
}

export const randomGame = (data) => data.games[Math.floor(Math.random() * data.games.length)];

// ---- Featured: 3 picks a day ------------------------------------------------
// Chosen from the date alone, so everyone sees the same picks today and they
// change at local midnight. Only games with an icon and a description qualify.
// Each game gets its own score for the day from its address, and the top ones are
// picked: so adding, removing or reordering other games never reshuffles the day.
// (A game added today waits until tomorrow to be picked, so today's stay put.)
export const dayKey = (date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
function dayScore(seed, slug) {
  let h = 2166136261;
  for (const ch of `${seed}|${slug}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  h = (h + 0x6d2b79f5) | 0;           // (one mulberry32 step, to spread it out)
  let t = Math.imul(h ^ (h >>> 15), 1 | h);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const top = (games, seed, n) => games
  .map((g) => [dayScore(seed, g.slug), g]).sort((a, b) => b[0] - a[0] || (a[1].slug < b[1].slug ? -1 : 1))
  .slice(0, n).map(([, g]) => g);
export function dailyPicks(data, n = 3, date = new Date()) {
  // (up to December 20, 2026 they keep the way they were chosen before, so that
  // day's picks don't move)
  if (date < new Date(2026, 11, 21)) return dailyPicksBefore(data, n, date);
  const day = dayKey(date);
  const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const ready = (g) => g.icon && g.description && !(g.added && new Date(g.added) >= midnight);
  const pool = data.games.filter((g) => ready(g));
  // the run up to Christmas: every pick is a holiday game
  if (christmasPicksOn(date)) {
    const picks = christmasPicks(pool, date, n);
    if (picks.length >= n) return picks;
  }
  // the week before a big holiday (and the day itself), a couple of its games are mixed in
  const holiday = holidayNear(date);
  const theirs = holiday ? top(pool.filter((g) => holiday.fits(g)), `${day} ${holiday.id}`, Math.min(2, Math.ceil(n / 2))) : [];
  const out = top(pool.filter((g) => !theirs.includes(g)), day, n - theirs.length);
  // one leads the row, the other sits further along
  theirs.forEach((g, k) => out.splice(k ? Math.min(out.length, 3) : 0, 0, g));
  return out;
}

// The way they were chosen before (by place in the whole list, which moved
// whenever games were added): kept for December 20, 2026 and earlier.
function dailyPicksBefore(data, n, date) {
  const day = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  let h = 2166136261;
  for (const ch of day) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const rand = () => {              // mulberry32, seeded by the day
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pool = data.games.filter((g) => g.icon && g.description);
  const holiday = holidayNear(date);
  const fits = holiday ? pool.filter((g) => holiday.fits(g)) : [];
  const theirs = [];
  while (theirs.length < Math.min(2, Math.ceil(n / 2)) && fits.length) {
    const g = fits.splice(Math.floor(rand() * fits.length), 1)[0];
    theirs.push(g);
    pool.splice(pool.indexOf(g), 1);
  }
  const out = [];
  while (out.length < n - theirs.length && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  theirs.forEach((g, k) => out.splice(k ? Math.min(out.length, 3) : 0, 0, g));
  return out;
}

// ---- Christmas 2026 --------------------------------------------------------------
// December 21 to 25 the Daily Picks are all holiday games; December 20 to 25 Explore
// has a holiday row near the top. Through December 31 the logo wears its Christmas look. All by the
// visitor's own date, and back to normal on their own after.
const on = (date, from, to) => {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return day >= from && day <= to;
};
export const christmasRun = (date = new Date()) => on(date, new Date(2026, 11, 20), new Date(2026, 11, 25));
// (the picks start a day later, on the 21st)
const christmasPicksOn = (date) => on(date, new Date(2026, 11, 21), new Date(2026, 11, 25));
export const christmasLogo = (date = new Date()) => on(date, new Date(2026, 11, 20), new Date(2026, 11, 31));
// the two biggest, in every day's picks (taking turns leading the row)
const STARS = ['santa-tracker', 'tattletail'];
const isHoliday = (g) => g.categories?.includes('holiday');
export const holidayGames = (data) => {
  const games = data.games.filter(isHoliday);
  // the stars first, then the newest
  const rank = (g) => { const k = STARS.indexOf(g.slug); return k < 0 ? STARS.length : k; };
  return games.sort((a, b) => rank(a) - rank(b) || (b.added || '').localeCompare(a.added || ''));
};
function christmasPicks(pool, date, n) {
  const games = pool.filter(isHoliday);
  const stars = STARS.map((s) => games.find((g) => g.slug === s)).filter(Boolean);
  // the rest take turns in a set order, a few a day, so each turns up about as often
  // (the order goes by each game's own score, so it's the same all day)
  const k = Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()) - new Date(date.getFullYear(), 11, 21)) / 864e5);
  const rest = top(games.filter((g) => !stars.includes(g)), `christmas ${date.getFullYear()}`, Infinity);
  const want = Math.min(Math.max(0, n - stars.length), rest.length);
  const others = Array.from({ length: want }, (_, i) => rest[(k * want + i) % rest.length]);
  const lead = k % 2 ? [...stars].reverse() : stars;
  // one star leads, the other sits further along
  const out = [lead[0], ...others];
  if (lead[1]) out.splice(Math.min(out.length, 3), 0, lead[1]);
  return out.filter(Boolean).slice(0, n);
}

// ---- holidays ----------------------------------------------------------------
// Each one's date in a given year, and which games belong to it: by their name
// (or address), by their genre, or by a description that names the holiday.
const nth = (y, m, weekday, k) => { const d = new Date(y, m, 1); d.setDate(1 + ((weekday - d.getDay() + 7) % 7) + (k - 1) * 7); return d; };
function easter(y) {      // (the Western date)
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
}
const words = (re) => new RegExp(`\\b(?:${re})`, 'i');
export const HOLIDAYS = [
  { id: 'new-year', on: (y) => new Date(y, 0, 1), name: words('new year|firework|countdown'), told: words('new year') },
  { id: 'valentines', on: (y) => new Date(y, 1, 14), name: words('valentine|love|heart|kiss|cupid'), told: words('valentine') },
  { id: 'st-patricks', on: (y) => new Date(y, 2, 17), name: words('st\\.? ?patrick|leprechaun|shamrock|clover|irish|lucky'), told: words('st\\.? patrick|leprechaun') },
  { id: 'easter', on: easter, name: words('easter|bunny|bunnies|rabbit|egg'), told: words('easter') },
  { id: 'july-4', on: (y) => new Date(y, 6, 4), name: words('4th of july|fourth of july|independence|firework|america|usa|baseball'), told: words('4th of july|fourth of july|independence day') },
  { id: 'halloween', on: (y) => new Date(y, 9, 31), name: words('halloween|spooky|scary|pumpkin|ghost|witch|vampire|skeleton|haunt|zombie|zombotron|horror|granny|five nights|freddy'), told: words('halloween'), genre: 'horror' },
  { id: 'thanksgiving', on: (y) => nth(y, 10, 4, 4), name: words('thanksgiving|turkey|harvest|pilgrim|feast|cook|chef|food'), told: words('thanksgiving') },
  { id: 'christmas', on: (y) => new Date(y, 11, 25), name: words('christmas|xmas|santa|snow|reindeer|elf|elves|gingerbread|sleigh|winter'), told: words('christmas|santa') },
].map((h) => ({ ...h, fits: (g) => h.name.test(`${g.name} ${g.slug.replace(/-/g, ' ')}`) || (h.genre && g.categories?.includes(h.genre)) || h.told.test(g.description || '') }));

// the holiday that's today or within the next week (the soonest), if there is one
export function holidayNear(date = new Date()) {
  const today = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  let near = null, best = 8;
  for (const h of HOLIDAYS) {
    for (const y of [today.getFullYear(), today.getFullYear() + 1]) {
      const days = Math.round((h.on(y) - today) / 864e5);
      if (days >= 0 && days < best) { near = h; best = days; }
    }
  }
  return near;
}
