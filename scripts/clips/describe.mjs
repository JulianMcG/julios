// Gives games that have no description a short one (under 10 words), written by
// Claude Haiku from the game's name, categories and tags, and a frame of its
// gameplay clip when there is one. Marked "autoDescription": true in games.json.
//
//   node scripts/clips/describe.mjs              at most 5 games
//   node scripts/clips/describe.mjs --limit 20   --slugs a,b
import fs from 'node:fs';
import path from 'node:path';
import { args, readJson, GAMES_JSON, MANIFEST, ROOT } from './common.mjs';
import { hasKey, describe, spent, usage } from './ai.mjs';

const opt = args();
if (!hasKey()) { console.log('No ANTHROPIC_API_KEY, so no descriptions this time.'); process.exit(0); }
const raw = fs.readFileSync(GAMES_JSON, 'utf8');
const data = JSON.parse(raw);
const clips = readJson(MANIFEST, { clips: {} }).clips || {};
let todo = data.games.filter((g) => !g.description);
if (opt.slugs) { const want = String(opt.slugs).split(','); todo = todo.filter((g) => want.includes(g.slug)); }
todo = todo.slice(0, Number(opt.limit || 5));
console.log(`${todo.length} game(s) to describe`);
for (const g of todo) {
  const c = clips[g.slug];
  const file = c?.poster && path.join(ROOT, 'public', c.poster);
  const image = file && fs.existsSync(file) ? fs.readFileSync(file) : null;
  try {
    let line = await describe({ game: g, image });
    if (line.split(/\s+/).length >= 10) line = line.split(/\s+/).slice(0, 9).join(' ').replace(/[,;:]?$/, '.');
    g.description = line;
    g.autoDescription = true;
    console.log(`  ${g.name}: ${line}`);
  } catch (e) { console.log(`  ${g.name}: skipped (${e.message})`); }
}
// (same compact layout as the file already has)
fs.writeFileSync(GAMES_JSON, JSON.stringify(data));
console.log(`done. ${usage.calls} Claude calls, about $${spent().toFixed(4)}`);
