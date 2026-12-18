// Puts games on the site: each change is one commit on GitHub, and Vercel puts that live.
import { createHash } from 'node:crypto';
import { gamePage, slugOf } from '../src/embed.js';

const REPO = 'JulianMcG/julios', BRANCH = 'main';
export const LIST = 'public/games.json';

export class Oops extends Error {}       // something to tell the person

async function github(path, method = 'GET', body, raw = false) {
  const res = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20000),
    headers: { authorization: `Bearer ${process.env.JULIOS_GITHUB_KEY}`, accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'julios' },
  });
  if (res.status === 401 || res.status === 403) throw new Oops('GitHub didn’t accept the key. It may have run out: make a new one and put it in Vercel.');
  if (!res.ok) throw Object.assign(new Error(`GitHub said ${res.status} to ${method} ${path}: ${(await res.text()).slice(0, 300)}`), { status: res.status });
  return raw ? res.text() : res.json();
}

// `plan`: given the list of games, gives back { list, files } to save; a file that's
// null is deleted. If someone else saves at the same moment, it's planned again.
export async function toGitHub(plan) {
  if (!process.env.JULIOS_GITHUB_KEY) throw new Oops('The panel isn’t connected to GitHub yet.');
  for (let go = 0; ; go++) {
    const head = (await github(`git/ref/heads/${BRANCH}`)).object.sha;
    const { message, list, files } = plan(JSON.parse(await github(`contents/${LIST}?ref=${head}`, 'GET', null, true)));
    const all = { ...files, [LIST]: JSON.stringify(list) };
    const tree = await Promise.all(Object.entries(all).map(async ([path, data]) => ({
      path, mode: '100644', type: 'blob',
      ...(typeof data === 'string' ? { content: data } : null),
      ...(typeof data !== 'string' && { sha: data === null ? null : (await github('git/blobs', 'POST', { encoding: 'base64', content: Buffer.from(data).toString('base64') })).sha }),
    })));
    const base = (await github(`git/commits/${head}`)).tree.sha;
    const made = await github('git/trees', 'POST', { base_tree: base, tree });
    const commit = await github('git/commits', 'POST', { message, tree: made.sha, parents: [head] });
    try { await github(`git/refs/heads/${BRANCH}`, 'PATCH', { sha: commit.sha }); return; } catch (e) {
      if (go >= 3 || e.status !== 422) throw e;
    }
  }
}

const UNPICKED = ['trending'];
const SPECIAL = ['holiday', 'julios-originals'];     // picked, but a game needs an ordinary genre too
const STOP = new Set('the and for with your you are his her its this that from into game games play player players online free unblocked can will'.split(' '));
function tagsFor(name, description, categories) {
  const words = [...new Set(`${name} ${description}`.toLowerCase().match(/[a-z0-9]+/g) || [])].filter((w) => w.length > 2 && !STOP.has(w));
  return [...new Set([...categories, ...words.slice(0, 25)])];
}

const pagePath = (slug) => `public/games/${slug}/index.html`;
const text = (x, max) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, max) : '');

function picture(icon, slug) {
  const m = /^data:image\/(webp|png);base64,([A-Za-z0-9+/]+=*)$/.exec(icon);
  const data = m && Buffer.from(m[2], 'base64');
  const real = data && (m[1] === 'png' ? data.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' : data.subarray(0, 4).toString() === 'RIFF' && data.subarray(8, 12).toString() === 'WEBP');
  if (!real || data.length > 500_000) throw new Oops('That icon couldn’t be used. Try a different picture.');
  // (named after what's in it, so a new one is never mistaken for the old)
  return { path: `icons/${slug}-${createHash('md5').update(data).digest('hex').slice(0, 6)}.${m[1]}`, data };
}

// A game's banner: the wide picture its Featured card shows instead of the icon.
const KINDS = { webp: (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP', png: (b) => b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a', jpeg: (b) => b.subarray(0, 3).toString('hex') === 'ffd8ff' };
function wide(banner, slug) {
  const m = /^data:image\/(webp|png|jpeg);base64,([A-Za-z0-9+/]+=*)$/.exec(banner);
  const data = m && Buffer.from(m[2], 'base64');
  if (!data || !KINDS[m[1]](data) || data.length > 1_500_000) throw new Oops('That banner couldn’t be used. Try a different picture.');
  return { path: `banners/games/${slug}-${createHash('md5').update(data).digest('hex').slice(0, 6)}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`, data };
}

// Adds a game, or changes the one with this slug. `banner`: a new picture, false to
// take it off, or left out to keep what's there.
function saveGame({ slug: old, name: rawName, code, icon, color, clear, banner, categories: rawCats, description: rawDesc }) {
  const name = text(rawName, 60), description = text(rawDesc, 1000);
  if (!name) throw new Oops('Type the game’s name first.');
  const slug = old ?? slugOf(name);
  if (!slug) throw new Oops('Use at least one letter or number in the name.');
  const made = old === undefined || (typeof code === 'string' && code.trim()) ? gamePage(typeof code === 'string' ? code : '') : null;
  if (made?.error) throw new Oops(made.error);
  if (old === undefined && typeof icon !== 'string') throw new Oops('Add an icon first.');
  const pic = typeof icon === 'string' ? picture(icon, slug) : null;
  const ban = typeof banner === 'string' ? wide(banner, slug) : null;
  // when it went up: a new game is `added`, one whose code changed is `updated` (the
  // cards show New or Updated for a couple of days, see src/fresh.js)
  const when = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const colors = Array.isArray(color) && color.length === 2 && color.every((c) => /^#[0-9a-f]{6}$/.test(c)) ? color : ['#2c2d35', '#1a1a20'];
  let game;
  const plan = (was) => {
    const at = was.games.findIndex((g) => g.slug === slug);
    const before = was.games[at];
    if (old === undefined && before) throw new Oops(`There’s already a game called ${before.name}.`);
    if (old !== undefined && !before) throw new Oops('That game isn’t here anymore.');
    const categories = was.categories.filter((c) => Array.isArray(rawCats) && rawCats.includes(c));
    // (trending isn't for picking: a game keeps it if it has it)
    const genres = categories.filter((c) => !UNPICKED.includes(c));
    if (!genres.some((c) => !SPECIAL.includes(c))) throw new Oops('Choose a genre first.');
    const all = was.categories.filter((c) => genres.includes(c) || (UNPICKED.includes(c) && before?.categories.includes(c)));
    game = { ...before, slug, name, categories: all, description, tags: tagsFor(name, description, all) };
    if (!description) delete game.description;
    if (description !== (before?.description || '')) delete game.controls;       // (worked out from the old one)
    if (made) game.external = made.external;
    if (!before) game.added = when;
    else if (made) game.updated = when;
    if (pic) { game.icon = `/${pic.path}`; game.color = colors; if (clear) game.clear = true; else delete game.clear; }
    if (ban) game.banner = `/${ban.path}`;
    else if (banner === false) delete game.banner;
    const games = [...was.games];
    if (before) games[at] = game;
    else {
      const next = games.findIndex((g) => g.name.toLowerCase() > name.toLowerCase());
      games.splice(next < 0 ? games.length : next, 0, game);
    }
    const files = {};
    if (made) files[pagePath(slug)] = made.html;
    if (pic) files[`public/${pic.path}`] = pic.data;
    if (pic && before?.icon && before.icon !== game.icon && !games.some((g) => g.icon === before.icon)) files[`public${before.icon}`] = null;
    if (ban) files[`public/${ban.path}`] = ban.data;
    if (before?.banner && before.banner !== game.banner && !games.some((g) => g.banner === before.banner)) files[`public${before.banner}`] = null;
    return { message: `${before ? 'Change' : 'Add'} ${name}`, list: { ...was, games }, files };
  };
  return { plan, done: () => ({ game }) };
}

function removeGame({ slug }) {
  const plan = (was) => {
    const game = was.games.find((g) => g.slug === slug);
    if (!game) throw new Oops('That game isn’t here anymore.');
    const games = was.games.filter((g) => g !== game);
    const files = { [pagePath(game.slug)]: null };
    if (game.icon && !games.some((g) => g.icon === game.icon)) files[`public${game.icon}`] = null;
    if (game.banner && !games.some((g) => g.banner === game.banner)) files[`public${game.banner}`] = null;
    return { message: `Remove ${game.name}`, list: { ...was, games }, files };
  };
  return { plan, done: () => ({}) };
}

// Any number of changes, as one commit: games to save, or { remove: true, slug }.
export function publishGames(by, changes) {
  if (!Array.isArray(changes) || !changes.length || changes.length > 200) throw new Oops('There’s nothing to publish.');
  const named = (c, fn) => { try { return fn(); } catch (e) { throw e instanceof Oops ? new Oops(`${text(c?.name, 60) || text(c?.slug, 60) || 'A game'}: ${e.message}`) : e; } };
  const jobs = changes.map((c) => named(c, () => (c?.remove ? removeGame(c) : saveGame(c || {}))));
  const plan = (was) => {
    let list = was;
    const files = {}, said = [];
    jobs.forEach((job, i) => named(changes[i], () => {
      const did = job.plan(list);
      list = did.list;
      Object.assign(files, did.files);
      said.push(did.message);
    }));
    const message = said.length === 1 ? said[0] : `Update ${said.length} games\n\n${said.map((x) => `- ${x}`).join('\n')}`;
    return { message: `${message}\n\nBy ${by}, in the developer panel`, list, files };
  };
  return { plan, done: () => ({ games: jobs.map((j) => j.done().game).filter(Boolean) }) };
}
