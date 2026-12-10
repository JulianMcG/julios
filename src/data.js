// Game catalogue + search and recommendation helpers.
import { useEffect, useState } from 'react';

let cache = null;
let pending = null;

export function loadGames() {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = fetch('/games.json', { cache: 'no-cache' })
      .then((r) => r.json())
      .then((d) => {
        const bySlug = Object.fromEntries(d.games.map((g) => [g.slug, g]));
        cache = { ...d, bySlug };
        return cache;
      });
  }
  return pending;
}

export function useGames() {
  const [data, setData] = useState(cache);
  useEffect(() => { if (!cache) loadGames().then(setData); }, []);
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

export function search(data, query) {
  const q = norm(query).trim();
  if (!q) return [];
  const terms = q.split(/\s+/);
  const scored = [];
  for (const g of data.games) {
    const name = norm(g.name);
    const nameWords = name.split(/\s+/);
    const tags = g.tags.map(norm);
    let score = 0;
    if (name === q) score += 100;
    else if (name.startsWith(q)) score += 60;
    else if (name.includes(q)) score += 40;
    for (const t of terms) {
      if (nameWords.some((w) => w.startsWith(t))) score += 15;
      else if (t.length >= 4 && nameWords.some((w) => close(w, t))) score += 10;
      if (g.categories.some((c) => norm(c).startsWith(t) || norm(label(c)).startsWith(t))) score += 12;
      else if (tags.some((w) => w.startsWith(t))) score += 5;
      else if (t.length >= 4 && tags.some((w) => close(w, t))) score += 3;
    }
    if (score > 0) scored.push([score, g]);
  }
  return scored.sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name)).map((x) => x[1]);
}

export const randomGame = (data) => data.games[Math.floor(Math.random() * data.games.length)];

// ---- Featured: 3 picks a day ------------------------------------------------
// Chosen from the date alone, so everyone sees the same three today and they
// change at local midnight. Only games with an icon and a description qualify.
export function dailyPicks(data, n = 3, date = new Date()) {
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
  const out = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return out;
}
