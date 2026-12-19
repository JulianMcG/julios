// Shared bits for the Featured clip jobs: the catalogue, today's picks, the clip list.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dailyPicks } from '../../src/data.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const GAMES_JSON = path.join(ROOT, 'public/games.json');
export const CLIPS_DIR = path.join(ROOT, 'public/clips');
export const MANIFEST = path.join(CLIPS_DIR, 'manifest.json');
export const SITE = process.env.JULIOS_SITE || 'https://julios.games';
export const MODEL = process.env.CLIPS_MODEL || 'claude-haiku-5-5';
export const TZ = process.env.CLIPS_TZ || 'America/New_York';

export const readJson = (f, fallback) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fallback; } };
export const writeJson = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n');

export function args(argv = process.argv.slice(2)) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const [k, v] = a.slice(2).split('=');
    out[k] = v ?? (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true);
  }
  return out;
}

// a calendar day as Julio's visitors see it (the picks change at their local midnight)
export function dayIn(tz, offsetDays = 0) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return new Date(+p.year, +p.month - 1, +p.day + offsetDays);
}

// the Featured games for the next `days` days, in order, without repeats
export function upcomingPicks(data, days = 1, perDay = 5) {
  const seen = new Set(), out = [];
  for (let d = 0; d < days; d++) {
    for (const g of dailyPicks(data, perDay, dayIn(TZ, d))) if (!seen.has(g.slug)) { seen.add(g.slug); out.push(g); }
  }
  return out;
}
