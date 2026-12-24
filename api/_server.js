// What the cloud functions share. Each player has one row in Neon: their username
// and everything the site remembers for them. The table makes itself on first use.
import { neon } from '@neondatabase/serverless';
import { createHash, createPublicKey, randomBytes, randomUUID, scrypt, timingSafeEqual, verify } from 'node:crypto';
import { promisify } from 'node:util';
import { DEVS, RENAMES, RENAME_DAYS, VERIFIED, nameProblem, passwordProblem } from '../src/names.js';
import { SAVED } from '../src/merge.js';
import { Oops, publishGames, toGitHub } from './_publish.js';
import { Chess } from 'chess.js';

const MAX_BODY = 2_000_000;       // room for the two uploaded pictures
const MAX_GAME = 4_000_000;       // or a game (Vercel takes a little more than this)
const reply = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

let sql;
const db = () => (sql ||= neon(process.env.DATABASE_URL));

const hash = (text) => createHash('sha256').update(text).digest('hex');

// ---- passwords: only ever kept scrambled (scrypt), each with its own salt ----
const scramble = promisify(scrypt);
const COST = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
async function lock(password) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await scramble(password.normalize('NFKC'), salt, 32, COST)).toString('hex')}`;
}
async function opens(password, locked) {
  // (an account that isn't there takes just as long to say no)
  const [salt, want] = (locked || `${'0'.repeat(32)}:${'0'.repeat(64)}`).split(':').map((x) => Buffer.from(x, 'hex'));
  const got = await scramble(String(password).slice(0, 200).normalize('NFKC'), salt, 32, COST);
  return timingSafeEqual(got, want) && !!locked;
}

// ---- staying signed in: a random cookie scripts can't read; we keep its hash ----
const COOKIE = 'julios', YEAR = 365 * 24 * 3600;
const tokenOf = (req) => req.headers.get('cookie')?.match(/(?:^|;\s*)julios=([a-f0-9]{64})/)?.[1] || null;
const cookie = (req, token, age, name = COOKIE) => `${name}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${new URL(req.url).protocol === 'https:' ? '; Secure' : ''}`;

// ---- Google: a little window goes there and comes back with a code, which is
// swapped for who they are. We ask for nothing but an id: no name, no email. ----
const GOOGLE = 'julios_google';
const googleOn = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
const comeBack = (req) => `${new URL(req.url).origin}/api/google`;
async function askGoogle(code, verifier, back) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ code, code_verifier: verifier, redirect_uri: back, grant_type: 'authorization_code', client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET }),
  });
  if (!res.ok) throw new Error(`Google said ${res.status}`);
  // (straight from Google over https, so its signature needn't be checked again)
  const who = JSON.parse(Buffer.from((await res.json()).id_token.split('.')[1], 'base64url'));
  if (who.aud !== process.env.GOOGLE_CLIENT_ID || !/^(https:\/\/)?accounts\.google\.com$/.test(who.iss) || !who.sub) throw new Error('Not for us');
  return who.sub;
}
// ---- or Google by way of Clerk, until Julio's has Google keys of its own. The
// little window comes back with a note signed by Clerk saying who it is. ----
const CLERK = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || process.env.VITE_CLERK_PUBLISHABLE_KEY;
const clerkOn = () => !!CLERK;
let clerkKeys;
async function askClerk(token, origin) {
  const home = `https://${Buffer.from(CLERK.split('_')[2], 'base64').toString().replace('$', '')}`;
  const [head, body, sig] = token.split('.');
  const { alg, kid } = JSON.parse(Buffer.from(head, 'base64url'));
  if (alg !== 'RS256') throw new Error('Not signed right');
  if (!clerkKeys?.some((k) => k.kid === kid)) clerkKeys = (await (await fetch(`${home}/.well-known/jwks.json`)).json()).keys;
  const jwk = clerkKeys.find((k) => k.kid === kid);
  if (!jwk || !verify('RSA-SHA256', Buffer.from(`${head}.${body}`), createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(sig, 'base64url'))) throw new Error('Not from Clerk');
  const who = JSON.parse(Buffer.from(body, 'base64url')), now = Date.now() / 1000;
  if (who.iss !== home || who.azp !== origin || !(who.exp > now - 5) || !(who.nbf < now + 10) || who.sts === 'pending' || !/^user_\w+$/.test(who.sub)) throw new Error('Not for us');
  return who.sub;
}

// Clerk gives everyone a new id in each of its setups, the test one Julio's began on
// and the live one on julios.games. Someone whose account was made through the test
// setup is found again by their Google account: same Google id, in both. (Needs the
// test setup's secret key as CLERK_DEV_SECRET_KEY; without it, nobody is found.)
async function askClerkApi(path, secret) {
  const res = await fetch(`https://api.clerk.com/v1${path}`, { headers: { authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`Clerk said ${res.status}`);
  return res.json();
}
const googleOf = (user) => user?.external_accounts?.find((a) => /google/.test(a.provider || '') && a.provider_user_id);
async function earlierClerk(id) {
  // (just the key, even if more was pasted in with it)
  const live = process.env.CLERK_SECRET_KEY, test = process.env.CLERK_DEV_SECRET_KEY?.match(/sk_test_\w+/)?.[0];
  if (!live || !test || live === test) return [];
  const google = googleOf(await askClerkApi(`/users/${encodeURIComponent(id)}`, live));
  if (!google?.email_address) return [];
  const them = await askClerkApi(`/users?${new URLSearchParams({ email_address: google.email_address, limit: '10' })}`, test);
  return (Array.isArray(them) ? them : them.data || [])
    .filter((u) => u.id !== id && googleOf(u)?.provider_user_id === google.provider_user_id)
    .map((u) => u.id);
}

// Someone who's deleting their account leaves Clerk too. (If that can't be reached,
// they're still gone from here.)
async function leaveClerk(id) {
  if (!process.env.CLERK_SECRET_KEY) return;
  const res = await fetch(`https://api.clerk.com/v1/users/${id}`, { method: 'DELETE', headers: { authorization: `Bearer ${process.env.CLERK_SECRET_KEY}` }, signal: AbortSignal.timeout(5000) });
  if (!res.ok && res.status !== 404) throw new Error(`Clerk said ${res.status}`);
}

// what the little window shows, for the moment before it closes
function done(oops, cookies) {
  const res = new Response(`<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Julio's</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#101115;color:#f0f0f1;font:16px system-ui"><a href="/" style="color:inherit">Back to Julio’s</a>
<script>new BroadcastChannel('julios').postMessage(${JSON.stringify({ google: oops })});window.close()</script>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
  cookies.forEach((c) => res.headers.append('set-cookie', c));
  return res;
}

// who's asking: their id, or null
async function signedIn(req, q) {
  const token = tokenOf(req);
  if (!token) return null;
  const [row] = await q`select user_id from sessions where token = ${hash(token)} and expires > now()`;
  return row?.user_id || null;
}

// a page on another site can't make your browser do things here
function fromHere(req) {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try { return [new URL(req.url).host, req.headers.get('x-forwarded-host'), req.headers.get('host')].includes(new URL(origin).host); } catch { return false; }
}

// (Vercel says where a request came from; it's only ever kept hashed)
const ipOf = (req) => req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'here';

// how many times this has been tried in the last 15 minutes, counting this one
async function tries(q, key) {
  const [row] = await q`insert into attempts (key, n, since) values (${hash(key)}, 1, now())
    on conflict (key) do update set
      n = case when attempts.since < now() - interval '15 minutes' then 1 else attempts.n + 1 end,
      since = case when attempts.since < now() - interval '15 minutes' then now() else attempts.since end
    returning n`;
  return row.n;
}

// (username_key: the name in small letters, and the database itself refuses two the
// same. It's part of the table, so there's never a moment without it.)
async function makeTable(q) {
  await q`create table if not exists players (
    user_id text primary key,
    username text,
    username_key text unique,
    data jsonb not null default '{}',
    version integer not null default 0,
    last_push text,
    updated_at timestamptz not null default now()
  )`;
  await q`alter table players add column if not exists password text`;
  await q`alter table players add column if not exists google text unique`;
  await q`create table if not exists sessions (
    token text primary key,
    user_id text not null references players (user_id) on delete cascade,
    expires timestamptz not null
  )`;
  // one row for each pair: from whoever asked
  await q`create table if not exists friends (
    from_id text not null references players (user_id) on delete cascade,
    to_id text not null references players (user_id) on delete cascade,
    accepted boolean not null default false,
    at timestamptz not null default now(),
    primary key (from_id, to_id)
  )`;
  await q`create unique index if not exists friends_pair on friends (least(from_id, to_id), greatest(from_id, to_id))`;
  await q`create index if not exists friends_to on friends (to_id)`;
  await q`create table if not exists blocks (
    by_id text not null references players (user_id) on delete cascade,
    who_id text not null references players (user_id) on delete cascade,
    primary key (by_id, who_id)
  )`;
  await q`create table if not exists presence (
    user_id text primary key references players (user_id) on delete cascade,
    seen timestamptz not null, here boolean not null, game text
  )`;
  await q`create table if not exists notices (
    id text primary key,
    user_id text not null references players (user_id) on delete cascade,
    from_id text not null references players (user_id) on delete cascade,
    kind text not null, game text, read boolean not null default false,
    at timestamptz not null default now()
  )`;
  await q`create index if not exists notices_user on notices (user_id)`;
  // developers who've been let in (anyone could have signed up with the name first)
  await q`create table if not exists devs (user_id text primary key references players (user_id) on delete cascade)`;
  await q`create table if not exists attempts (key text primary key, n integer not null, since timestamptz not null)`;
  // what people who aren't signed in played, for Trending: a random id their browser
  // keeps, never tied to an account or an address
  await q`create table if not exists guest_plays (
    guest text not null, day text not null, slug text not null, secs integer not null,
    primary key (guest, day, slug)
  )`;
  // which games people opened from a search, for the search page's 'What people are
  // searching for': who is an account's id or a guest's random browser id, never an
  // address, and the words they typed are never sent at all
  await q`create table if not exists search_picks (
    who text not null, day text not null, slug text not null, at timestamptz not null default now(),
    primary key (who, day, slug)
  )`;
  // Julio's Emulator saves: the game files themselves never come here, only the saves, filed
  // under a fingerprint of the game file so the same game on another computer finds them.
  // kind 'sram': the game's own save (one per game); 'state': a save from the saves menu
  await q`create table if not exists emu_saves (
    user_id text not null references players (user_id) on delete cascade,
    game text not null, key text not null, kind text not null, at bigint not null,
    data text not null, thumb text, size integer not null,
    primary key (user_id, game, key)
  )`;
  // what people send from Report a problem and Contact us, kept even when the email to
  // Julian can't go (no address of theirs is kept: only what they wrote, and where from)
  await q`create table if not exists inbox (
    id text primary key, kind text not null, at timestamptz not null default now(),
    game text, body jsonb not null, mailed boolean not null default false
  )`;
  await q`create index if not exists inbox_at on inbox (at)`;
  // Julio's Chess: one row a game, against a friend or one of the bots. A side with no
  // player is the bot's. The moves are kept as written (e2e4 e7e5 …), and checked here.
  await q`create table if not exists chess_games (
    id text primary key,
    white text references players (user_id) on delete cascade,
    black text references players (user_id) on delete cascade,
    bot text, moves text not null default '', state text not null,
    result text, why text, asked_by text, draw text,
    coached boolean not null default false, hints integer not null default 0, undos integer not null default 0,
    at timestamptz not null default now(), moved timestamptz not null default now(),
    v integer not null default 0
  )`;
  await q`create index if not exists chess_white on chess_games (white)`;
  await q`create index if not exists chess_black on chess_games (black)`;
}

// ---- Report a problem and Contact us: each one is an email to Julian, by Resend
// (RESEND_API_KEY). With no key yet they're still kept, in the inbox table. ----
const MAIL_TO = () => process.env.MAIL_TO || 'julianmcg08@gmail.com';
// (from julios.games, which is set up in Resend; MAIL_FROM can change it)
const MAIL_FROM = () => process.env.MAIL_FROM || 'Julio’s <messages@julios.games>';
const MAILS_A_DAY = 90;           // Resend's free plan sends 100 a day; the rest wait in the inbox
const TOPICS = { idea: 'An idea', bug: 'Something’s broken', game: 'About a game', other: 'Something else' };
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const EMAILISH = /^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/i;

// a browser's long name, cut down to what helps find a bug: "Chrome 131 on ChromeOS"
function browserOf(ua = '') {
  const os = /CrOS/.test(ua) ? 'ChromeOS' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'something else';
  const b = ua.match(/(Edg|OPR|Firefox|CriOS|Chrome|Version)\/(\d+)/);
  const name = !b ? 'A browser' : { Edg: 'Edge', OPR: 'Opera', CriOS: 'Chrome', Version: /Safari/.test(ua) ? 'Safari' : 'A browser' }[b[1]] || b[1];
  return `${name}${b ? ` ${b[2]}` : ''} on ${os}`;
}

async function sendMail({ subject, lines, text, replyTo }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const html = `<div style="font:15px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#111">
${text ? `<p style="white-space:pre-wrap;margin:0 0 20px;font-size:16px">${esc(text)}</p>` : ''}
<table style="border-collapse:collapse;font-size:14px">${lines.map(([k, v]) => `<tr><td style="padding:3px 16px 3px 0;color:#888">${esc(k)}</td><td style="padding:3px 0">${esc(v)}</td></tr>`).join('')}</table></div>`;
  const plain = `${text ? `${text}\n\n` : ''}${lines.map(([k, v]) => `${k}: ${v}`).join('\n')}`;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: MAIL_FROM(), to: [MAIL_TO()], subject, html, text: plain, ...(replyTo ? { reply_to: replyTo } : {}) }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) console.error('Resend said', res.status, await res.text().catch(() => ''));
  return res.ok;
}

// Julio's Emulator saves, per account: all of them together stay under this (the game's own
// saves are small; a save from the saves menu can be big, so those are what it limits)
const EMU_ROOM = 25_000_000;
const EMU_GAME = /^[0-9a-f]{64}$/, EMU_KEY = /^(sram|auto|s\d{1,15})$/;
const EMU_DATA = /^[A-Za-z0-9+/=]+$/, EMU_THUMB = /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/;

// When someone last changed their username: kept with their things, under a key the
// site itself can't write (it isn't in SAVED), so only the cloud ever changes it.
// The limit is RENAMES in any RENAME_DAYS days, counted back from now.
const RENAMED = 'nameChanges';
const DAY = 864e5;
function renamesOf(list) {
  const recent = (Array.isArray(list) ? list : []).map((t) => Date.parse(t)).filter((t) => t > Date.now() - RENAME_DAYS * DAY).sort();
  return { left: Math.max(0, RENAMES - recent.length), again: recent.length >= RENAMES ? new Date(recent[recent.length - RENAMES] + RENAME_DAYS * DAY).toISOString() : null };
}
// a name with a blue check, or one the developer panel goes by, never changes hands:
// nobody takes one, and whoever has one keeps it
const keptName = (key) => VERIFIED.includes(key) || DEVS.includes(key);

// `who` and `getSql` can be swapped out, for tests
export function makeHandlers({ who = signedIn, getSql = db, swap = askGoogle, clerk = askClerk, unclerk = leaveClerk, before = earlierClerk, publish = toGitHub } = {}) {
  // `open`: for people who aren't signed in too
  const guard = (fn, open = false, max = MAX_BODY) => async (req) => {
    try {
      if (getSql === db && !process.env.DATABASE_URL) return reply({ error: 'Sign-ups aren’t open right now.', off: true }, 503);
      let body = null;
      if (req.method !== 'GET') {
        if (!fromHere(req)) return reply({ error: 'Not from here.' }, 403);
        const text = await req.text();
        if (text.length > max) return reply({ error: 'Too big.' }, 413);
        try { body = JSON.parse(text); } catch { /* below */ }
        if (!body || typeof body !== 'object') return reply({ error: 'Bad request.' }, 400);
      }
      const q = getSql();
      const run = async () => {
        const id = await who(req, q);
        return id || open ? fn(q, id, body, req) : reply({ error: 'Sign in first.' }, 401);
      };
      try { return await run(); } catch (e) {
        if (e.code !== '42P01' && e.code !== '42703') throw e;       // a table or column that isn't there yet
        try { await makeTable(q); } catch (x) { console.warn(x); /* or someone else is making it this very moment */ }
        return await run();
      }
    } catch (e) {
      console.error(e);
      return reply({ error: 'Something went wrong. Try again.' }, 500);
    }
  };

  const read = async (q, id) => {
    const [row] = await q`select username, data, version, last_push as "lastPush", password is not null as "hasPassword", google is not null as google from players where user_id = ${id}`;
    if (!row) return { id: null, canGoogle: googleOn() || clerkOn() };
    const { [RENAMED]: was, ...data } = row.data || {};
    return { id, ...row, data, renames: renamesOf(was), canGoogle: googleOn() || clerkOn() };
  };

  const session = async (q, id) => {
    const token = randomBytes(32).toString('hex');
    await q`insert into sessions (token, user_id, expires) values (${hash(token)}, ${id}, now() + interval '1 year')`;
    return token;
  };
  const enter = async (q, req, id) => {
    const token = await session(q, id);
    const res = reply(await read(q, id));
    res.headers.set('set-cookie', cookie(req, token, YEAR));
    return res;
  };
  const SLOW_DOWN = { error: 'Too many tries. Wait 15 minutes and try again.' };

  const doing = {
    // `claim`: the id of an account from when Julio's used Clerk, which has no
    // password yet. Only a device that was signed in to it knows the id.
    async signup(q, req, me, { username, password, claim }) {
      const wrong = typeof username === 'string' ? nameProblem(username) || passwordProblem(password, username) : 'Type a name first.';
      if (wrong) return reply({ error: wrong }, 400);
      if (await tries(q, `up ${ipOf(req)}`) > 60) return reply(SLOW_DOWN, 429);      // (a whole school can share one address)
      const name = username.trim(), key = name.toLowerCase(), locked = await lock(password);
      let id = randomUUID();
      try {
        if (typeof claim === 'string' && claim.startsWith('user_')) {
          const [row] = await q`update players set username = ${name}, username_key = ${key}, password = ${locked}, updated_at = now()
            where user_id = ${claim} and password is null and google is null returning user_id`;
          if (!row) return reply({ error: 'This account already has a sign-in. Use that instead.', claimed: true }, 409);
          id = row.user_id;
        } else await q`insert into players (user_id, username, username_key, password) values (${id}, ${name}, ${key}, ${locked})`;
      } catch (e) {
        if (e.code === '23505') return reply({ error: 'That name is taken.' }, 409);
        throw e;
      }
      return enter(q, req, id);
    },

    async signin(q, req, me, { username, password }) {
      if (typeof username !== 'string' || typeof password !== 'string') return reply({ error: 'Bad request.' }, 400);
      const key = username.trim().toLowerCase(), ip = ipOf(req);
      const here = `in ${key} ${ip}`;
      if (await tries(q, here) > 10 || await tries(q, `in ${key}`) > 50 || await tries(q, `in ip ${ip}`) > 300) return reply(SLOW_DOWN, 429);
      const [row] = await q`select user_id, password from players where username_key = ${key}`;
      if (!await opens(password, row?.password)) return reply({ error: 'That username and password don’t match.' }, 401);
      await q`delete from attempts where key = ${hash(here)} or key = ${hash(`in ${key}`)} or since < now() - interval '1 day'`;
      await q`delete from sessions where expires < now()`;
      return enter(q, req, row.user_id);
    },

    async signout(q, req) {
      const token = tokenOf(req);
      if (token) await q`delete from sessions where token = ${hash(token)}`;
      const res = reply({});
      res.headers.set('set-cookie', cookie(req, '', 0));
      return res;
    },

    // off to Google. `link`: add it to the account you're in
    async google(q, req, me, { claim, link }) {
      if (!googleOn() && clerkOn()) return reply({ url: `/google.html${link && me ? '?link=1' : ''}` });
      if (!googleOn()) return reply({ error: 'Google sign-in isn’t set up yet.' }, 503);
      const state = randomBytes(16).toString('hex'), verifier = randomBytes(32).toString('hex');
      const old = typeof claim === 'string' && /^user_\w+$/.test(claim) ? claim : '';
      const res = reply({ url: `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: comeBack(req), response_type: 'code', scope: 'openid', state, prompt: 'select_account',
        code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
      })}` });
      res.headers.set('set-cookie', cookie(req, [state, verifier, link && me ? 'link' : '', old].join('.'), 600, GOOGLE));
      return res;
    },

    // back from Google, by way of Clerk
    async clerk(q, req, me, { token, link }) {
      const failed = reply({ error: 'Google sign-in didn’t work. Try again.' }, 401);
      if (!clerkOn() || typeof token !== 'string') return failed;
      let sub;
      // (the page's own address, as Vercel and Clerk both know it)
      try { sub = await clerk(token, req.headers.get('origin') || new URL(req.url).origin); } catch (e) { console.error(e); return failed; }
      const key = `clerk:${sub}`;
      // accounts from when Julio's was all Clerk go by Clerk's id
      let [known] = await q`select user_id, username from players where google = ${key} or user_id = ${sub} order by (google = ${key}) desc nulls last limit 1`;
      // new to this Clerk setup: maybe they had an account through the earlier one.
      // (a nameless account here is one that was just made for them by mistake)
      if (!known || (known.user_id === sub && known.username == null)) {
        const old = await before(sub).catch((e) => { console.error(e); return []; });
        for (const was of old) {
          const [found] = await q`select user_id, username from players where google = ${`clerk:${was}`} or user_id = ${was} order by (google = ${`clerk:${was}`}) desc nulls last limit 1`;
          if (!found) continue;
          if (known) await q`delete from players where user_id = ${known.user_id} and username is null and password is null`;
          await q`update players set google = ${key} where user_id = ${found.user_id}`;
          known = found;
          break;
        }
      }
      if (link) {
        if (!me) return reply({ error: 'Sign in first.' }, 401);
        if (known && known.user_id !== me) return reply({ error: 'That Google account already has its own Julio’s account.' }, 409);
        await q`update players set google = ${key} where user_id = ${me}`;
        return reply({});
      }
      await q`insert into players (user_id, google) values (${known?.user_id || sub}, ${key}) on conflict (user_id) do update set google = coalesce(players.google, excluded.google)`;
      return enter(q, req, known?.user_id || sub);
    },

    // a new Google account picks its name
    async name(q, req, me, { username }) {
      if (!me) return reply({ error: 'Sign in first.' }, 401);
      const wrong = typeof username === 'string' ? nameProblem(username) : 'Type a name first.';
      if (wrong) return reply({ error: wrong }, 400);
      try {
        await q`update players set username = ${username.trim()}, username_key = ${username.trim().toLowerCase()} where user_id = ${me} and username is null`;
      } catch (e) {
        if (e.code === '23505') return reply({ error: 'That name is taken.' }, 409);
        throw e;
      }
      return reply(await read(q, me));
    },

    // a new username for an account that has one, at most RENAMES times in RENAME_DAYS
    // days. The count and the change are one step, so two at once can't both get in.
    async rename(q, req, me, { username }) {
      if (!me) return reply({ error: 'Sign in first.' }, 401);
      const wrong = typeof username === 'string' ? nameProblem(username) : 'Type a name first.';
      if (wrong) return reply({ error: wrong }, 400);
      if (await tries(q, `rename ${me}`) > 20) return reply(SLOW_DOWN, 429);
      const name = username.trim(), key = name.toLowerCase();
      const [row] = await q`select username, username_key as key, data->${RENAMED}::text as was from players where user_id = ${me}`;
      if (!row?.username) return reply({ error: 'Pick a username first.' }, 400);
      if (name === row.username) return reply({ error: 'That’s already your username.' }, 400);
      if (keptName(row.key)) return reply({ error: 'This username has a blue check, so it can’t be changed.' }, 403);
      if (keptName(key)) return reply({ error: 'That name is reserved. Try another.' }, 400);
      const left = renamesOf(row.was);
      if (!left.left) return reply({ error: 'You’ve used both username changes for now.', renames: left }, 429);
      let done;
      try {
        [done] = await q`update players set username = ${name}, username_key = ${key}, updated_at = now(),
            data = jsonb_set(data, array[${RENAMED}::text], coalesce((
              select jsonb_agg(t) from jsonb_array_elements(case when jsonb_typeof(data->${RENAMED}::text) = 'array' then data->${RENAMED}::text else '[]'::jsonb end) t
              where (t #>> '{}')::timestamptz > now() - make_interval(days => ${RENAME_DAYS}::int)), '[]'::jsonb) || jsonb_build_array(now()))
          where user_id = ${me} and username is not null and (
            select count(*) from jsonb_array_elements(case when jsonb_typeof(data->${RENAMED}::text) = 'array' then data->${RENAMED}::text else '[]'::jsonb end) t
            where (t #>> '{}')::timestamptz > now() - make_interval(days => ${RENAME_DAYS}::int)) < ${RENAMES}::int
          returning user_id`;
      } catch (e) {
        if (e.code === '23505') return reply({ error: 'That name is taken.' }, 409);
        throw e;
      }
      if (!done) {
        const [now] = await q`select data->${RENAMED}::text as was from players where user_id = ${me}`;
        return reply({ error: 'You’ve used both username changes for now.', renames: renamesOf(now?.was) }, 429);
      }
      return reply(await read(q, me));
    },

    // signs you out everywhere else, too
    async password(q, req, me, { current, next }) {
      if (!me) return reply({ error: 'Sign in first.' }, 401);
      if (await tries(q, `pw ${me}`) > 10) return reply(SLOW_DOWN, 429);
      const [row] = await q`select username, password from players where user_id = ${me}`;
      // (one who signed up with Google has no password yet, and this is their first)
      if (row?.password && !await opens(typeof current === 'string' ? current : '', row.password)) return reply({ error: 'That’s not your current password.' }, 403);
      const wrong = passwordProblem(next, row.username || '');
      if (wrong) return reply({ error: wrong }, 400);
      await q`update players set password = ${await lock(next)} where user_id = ${me}`;
      await q`delete from sessions where user_id = ${me} and token <> ${hash(tokenOf(req) || '')}`;
      return reply({});
    },

    // for good, everywhere. Your password proves it's you; without one, your username.
    async delete(q, req, me, { current, username }) {
      if (!me) return reply({ error: 'Sign in first.' }, 401);
      if (await tries(q, `pw ${me}`) > 10) return reply(SLOW_DOWN, 429);
      const [row] = await q`select username_key, password, google from players where user_id = ${me}`;
      if (row?.password) {
        if (!await opens(typeof current === 'string' ? current : '', row.password)) return reply({ error: 'That’s not your password.' }, 403);
      } else if (row?.username_key && String(username).trim().toLowerCase() !== row.username_key) return reply({ error: 'That’s not your username.' }, 403);
      await q`delete from players where user_id = ${me}`;       // (and with it, everywhere it's signed in)
      const clerks = new Set([me, row?.google?.replace(/^clerk:/, '')].filter((x) => /^user_\w+$/.test(x || '')));
      for (const id of clerks) await unclerk(id).catch((e) => console.error(e));
      const res = reply({});
      res.headers.set('set-cookie', cookie(req, '', 0));
      return res;
    },
  };

  // The games most people played today or yesterday (everyone's clock differs, so
  // there's no one 'today'), then by time. Quiet days fill up from the past week.
  // People who aren't signed in count too, each by their browser's guest id.
  // One account or guest can only count for so much: 20 games a day, 4 hours each.
  // Only games and totals come out, never who played them.
  const top = async (q) => q`
    with plays as (
      select p.user_id, d.key as day, g.key as slug,
        case when jsonb_typeof(g.value) = 'number' then least((g.value)::numeric, 14400) else 0 end as secs
      from players p
      cross join lateral jsonb_each(case when jsonb_typeof(p.data->'days') = 'object' then p.data->'days' else '{}' end) d
      cross join lateral jsonb_each(case when jsonb_typeof(d.value) = 'object' then d.value else '{}' end) g
      where p.updated_at > now() - interval '8 days'
        and d.key between to_char((now() at time zone 'utc') - interval '6 days', 'YYYY-MM-DD') and to_char((now() at time zone 'utc') + interval '1 day', 'YYYY-MM-DD')
      union all
      select 'guest ' || guest, day, slug, least(secs, 14400)::numeric
      from guest_plays
      where day between to_char((now() at time zone 'utc') - interval '6 days', 'YYYY-MM-DD') and to_char((now() at time zone 'utc') + interval '1 day', 'YYYY-MM-DD')
    ), counted as (
      select *, day >= to_char((now() at time zone 'utc') - interval '1 day', 'YYYY-MM-DD') as fresh
      from (select *, row_number() over (partition by user_id, day order by secs desc) as nth from plays where secs >= 30) x
      where nth <= 20
    )
    select slug from counted group by slug
    order by count(distinct user_id) filter (where fresh) desc, coalesce(sum(secs) filter (where fresh), 0) desc,
      count(distinct user_id) desc, sum(secs) desc, slug
    limit 40`;

  // For Explore's rows: how each game did over the week before the current two-day
  // stretch began. The stretch (and so the week) only moves every two UTC days, so
  // everyone sees the same rows until then. Counted like Trending (accounts and
  // guests, 20 games a day, 4 hours each). Only games played by two people or more
  // come out, and only totals: [players, players in the last 2 days, before that, secs].
  const PERIOD_DAYS = 2;
  const week = (now = Date.now()) => {
    const period = Math.floor(now / DAY / PERIOD_DAYS), start = period * PERIOD_DAYS;
    const at = (n) => new Date((start + n) * DAY).toISOString().slice(0, 10);
    return { period, from: at(-7), recent: at(-2), to: at(-1) };
  };
  const explored = async (q, { from, recent, to }) => q`
    with plays as (
      select p.user_id, d.key as day, g.key as slug,
        case when jsonb_typeof(g.value) = 'number' then least((g.value)::numeric, 14400) else 0 end as secs
      from players p
      cross join lateral jsonb_each(case when jsonb_typeof(p.data->'days') = 'object' then p.data->'days' else '{}' end) d
      cross join lateral jsonb_each(case when jsonb_typeof(d.value) = 'object' then d.value else '{}' end) g
      where p.updated_at > now() - interval '10 days' and d.key between ${from} and ${to}
      union all
      select 'guest ' || guest, day, slug, least(secs, 14400)::numeric
      from guest_plays where day between ${from} and ${to}
    ), counted as (
      select * from (select *, row_number() over (partition by user_id, day order by secs desc) as nth from plays where secs >= 30) x
      where nth <= 20
    )
    select slug, count(distinct user_id)::int as players,
      count(distinct user_id) filter (where day >= ${recent})::int as recent,
      count(distinct user_id) filter (where day < ${recent})::int as earlier,
      round(sum(secs))::int as secs
    from counted group by slug having count(distinct user_id) >= 2`;

  // ---- friends. Other people only ever go by their username here: an id is as good
  // as a key to an account from when Julio's used Clerk, so it's never sent out. ----
  const circle = async (q, me) => {
    const [people, notices, blocked] = await Promise.all([
      q`select p.username as name, f.accepted, f.from_id = ${me} as mine,
          case when p.data->'avatar'->>'game' is not null then jsonb_build_object('game', p.data->'avatar'->>'game')
            when p.data->'avatar'->>'own' = 'true' and p.data->>'ownAvatar' is not null then jsonb_build_object('own', left(md5(p.data->>'ownAvatar'), 12)) end as avatar,
          case when f.accepted and coalesce(p.data->>'showOnline', 'true') <> 'false' then floor(extract(epoch from now() - r.seen))::int end as ago,
          (f.accepted and coalesce(p.data->>'showOnline', 'true') <> 'false' and coalesce(r.here and r.seen > now() - interval '90 seconds', false)) as online,
          case when f.accepted and coalesce(p.data->>'showOnline', 'true') <> 'false' and coalesce(p.data->>'showPlaying', 'true') <> 'false'
            and r.here and r.seen > now() - interval '90 seconds' then r.game end as game
        from friends f
        join players p on p.user_id = case when f.from_id = ${me} then f.to_id else f.from_id end
        left join presence r on r.user_id = p.user_id
        where (f.from_id = ${me} or f.to_id = ${me}) and p.username is not null
        order by p.username_key`,
      q`select n.id, n.kind, n.game, n.read, p.username as name, floor(extract(epoch from now() - n.at))::int as ago,
          case when p.data->'avatar'->>'game' is not null then jsonb_build_object('game', p.data->'avatar'->>'game') end as avatar
        from notices n join players p on p.user_id = n.from_id where n.user_id = ${me} order by n.at desc limit 30`,
      q`select p.username as name from blocks b join players p on p.user_id = b.who_id where b.by_id = ${me} order by p.username_key`,
    ]);
    const some = (is) => people.filter(is).map(({ accepted, mine, ...p }) => p);
    return {
      friends: some((p) => p.accepted), incoming: some((p) => !p.accepted && !p.mine), outgoing: some((p) => !p.accepted && p.mine),
      notices, blocked: blocked.map((b) => b.name),
    };
  };
  const find = async (q, name) => (typeof name === 'string' ? (await q`select user_id as id, username as name, data->>'whoAdds' as adds from players where username_key = ${name.trim().toLowerCase()}`)[0] : null);
  const tell = (q, to, from, kind, game = null) => q`insert into notices (id, user_id, from_id, kind, game) values (${randomUUID()}, ${to}, ${from}, ${kind}, ${game})`;
  const slug = (x) => (typeof x === 'string' && /^[\w.-]{1,80}$/.test(x) ? x : null);

  // each gives back what went wrong, or nothing
  const befriend = {
    // "I'm here", every half minute or so
    async beat(q, me, { game, hidden, leaving }) {
      if (hidden) await q`delete from presence where user_id = ${me}`;
      else await q`insert into presence (user_id, seen, here, game) values (${me}, now(), ${!leaving}, ${slug(game)})
        on conflict (user_id) do update set seen = now(), here = excluded.here, game = excluded.game`;
    },
    async add(q, me, { name }) {
      if (await tries(q, `add ${me}`) > 30) return 'That’s a lot of requests. Wait 15 minutes and try again.';
      const [[my], them] = await Promise.all([q`select username from players where user_id = ${me}`, find(q, name)]);
      if (!my?.username) return 'Pick a username first.';
      if (!them) return 'Nobody has that username.';
      if (them.id === me) return 'That’s you!';
      const block = await q`select by_id from blocks where (by_id = ${me} and who_id = ${them.id}) or (by_id = ${them.id} and who_id = ${me})`;
      if (block.some((b) => b.by_id === me)) return `You blocked ${them.name}. Unblock them first.`;
      // did they ask first? then that's a yes
      const [was] = await q`select accepted, from_id from friends where (from_id = ${me} and to_id = ${them.id}) or (from_id = ${them.id} and to_id = ${me})`;
      if (was?.accepted) return `You’re already friends with ${them.name}.`;
      if (was?.from_id === me) return `You already asked ${them.name}.`;
      if (was) return befriend.accept(q, me, { name });
      if (block.length || them.adds === 'none') return `${them.name} isn’t taking friend requests.`;
      const [{ n }] = await q`select count(*)::int as n from friends where from_id = ${me} or (to_id = ${me} and accepted)`;
      if (n >= 200) return 'Your friends list is full.';
      const made = await q`insert into friends (from_id, to_id) values (${me}, ${them.id}) on conflict do nothing returning to_id`;
      if (!made.length) return befriend.accept(q, me, { name });      // (you both asked at the very same moment)
    },
    async accept(q, me, { name }) {
      const them = await find(q, name);
      const [row] = them ? await q`update friends set accepted = true, at = now() where from_id = ${them.id} and to_id = ${me} and not accepted returning from_id` : [];
      if (!row) return 'That request is gone.';
      await tell(q, them.id, me, 'accepted');
    },
    // unfriend, turn down, or take a request back
    async remove(q, me, { name }) {
      const them = await find(q, name);
      if (!them) return;
      await q`delete from friends where (from_id = ${me} and to_id = ${them.id}) or (from_id = ${them.id} and to_id = ${me})`;
      await q`delete from notices where (user_id = ${me} and from_id = ${them.id}) or (user_id = ${them.id} and from_id = ${me})`;
    },
    async block(q, me, { name }) {
      const them = await find(q, name);
      if (!them || them.id === me) return 'Nobody has that username.';
      await q`insert into blocks (by_id, who_id) values (${me}, ${them.id}) on conflict do nothing`;
      await befriend.remove(q, me, { name });
    },
    async unblock(q, me, { name }) {
      const them = await find(q, name);
      if (them) await q`delete from blocks where by_id = ${me} and who_id = ${them.id}`;
    },
    async invite(q, me, { name, game }) {
      if (!slug(game)) return 'Open a game first.';
      const them = await find(q, name);
      const [row] = them ? await q`select 1 from friends where accepted and ((from_id = ${me} and to_id = ${them.id}) or (from_id = ${them.id} and to_id = ${me}))` : [];
      if (!row) return 'You’re not friends yet.';
      if (await tries(q, `invite ${me}`) > 30) return 'That’s a lot of invites. Wait a bit.';
      // (a new one takes the last one's place)
      await q`delete from notices where user_id = ${them.id} and ((from_id = ${me} and kind = 'invite') or at < now() - interval '30 days')`;
      await tell(q, them.id, me, 'invite', game);
    },
    // Someone's page: their banner, how many friends they have, and (for friends, if
    // they share it) what they play most. Someone who's asked to be friends has
    // one too; of someone you asked, it's only the banner.
    async profile(q, me, { name }, out) {
      const them = await find(q, name);
      const [row] = them ? await q`select data->'banner' as banner, left(md5(data->>'ownBanner'), 12) as "ownBanner", data->'playtime' as playtime, data->'history' as history,
          coalesce(data->>'showPlaying', 'true') <> 'false' as shares, f.accepted, f.from_id = ${me} as mine,
          (select count(*)::int from friends c where c.accepted and (c.from_id = ${them.id} or c.to_id = ${them.id})) as friends
        from players join friends f on (f.from_id = ${them.id} and f.to_id = ${me}) or (f.from_id = ${me} and f.to_id = ${them.id})
        where user_id = ${them.id}` : [];
      if (!row) return 'You’re not friends.';
      const b = row.banner, text = (x) => (typeof x === 'string' && x.length < 100 ? x : undefined);
      out.profile = {
        banner: !b ? null : b.own ? (row.ownBanner ? { own: row.ownBanner } : null) : b.top ? { top: true } : b.game ? { game: text(b.game) } : /^#[0-9a-f]{6}$/i.test(b.color) ? { color: b.color } : null,
        ...(row.accepted || !row.mine ? { friends: row.friends } : null),
      };
      if (!row.accepted) return;
      out.profile.shares = row.shares;
      if (!row.shares) return;
      const played = Object.entries(row.playtime || {}).filter(([k, n]) => slug(k) && Number.isFinite(n) && n > 0).sort((x, y) => y[1] - x[1]);
      out.profile.top = played.slice(0, 12).map(([game, secs]) => ({ game, secs: Math.round(secs) }));
      out.profile.secs = Math.round(played.reduce((n, x) => n + x[1], 0));
      out.profile.games = new Set([...played.map((x) => x[0]), ...(Array.isArray(row.history) ? row.history : [])]).size;
    },
    // who has this exact username? only what anyone may see of them
    async look(q, me, { name }, out) {
      if (await tries(q, `look ${me}`) > 300) return 'That’s a lot of looking. Wait 15 minutes and try again.';
      const them = await find(q, name);
      const [row] = them ? await q`select username as name, data->'avatar'->>'game' as avatar, data->'banner' as banner from players where user_id = ${them.id}` : [];
      const b = row?.banner;
      out.found = row ? {
        name: row.name, avatar: slug(row.avatar) ? { game: row.avatar } : null,
        banner: slug(b?.game) ? { game: b.game } : /^#[0-9a-f]{6}$/i.test(b?.color) ? { color: b.color } : null,
      } : null;
    },
    async seen(q, me) { await q`update notices set read = true where user_id = ${me} and not read`; },
    // (one, or with no id the lot)
    async clear(q, me, { id = null }) { await q`delete from notices where user_id = ${me} and (${id === null ? null : String(id)}::text is null or id::text = ${id === null ? null : String(id)}::text)`; },
  };

  // ---- Julio's Chess. Like friends, people only go by their username; ids stay here. ----
  const BOTS = ['pebble', 'biscuit', 'marlowe', 'vesper', 'atlas', 'julio'];
  const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
  const CHESS_GAME = /^[a-z0-9]{12}$/;
  // the game so far, for chess.js (moves as written: e2e4 e7e5 …)
  const board = (moves) => {
    const c = new Chess();
    for (const m of moves) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
    return c;
  };
  // is it over? [result, why] or null
  const ending = (c) => {
    if (c.isCheckmate()) return [c.turn() === 'w' ? '0-1' : '1-0', 'checkmate'];
    if (c.isStalemate()) return ['1/2-1/2', 'stalemate'];
    if (c.isInsufficientMaterial()) return ['1/2-1/2', 'material'];
    if (c.isThreefoldRepetition()) return ['1/2-1/2', 'repetition'];
    if (c.isDrawByFiftyMoves()) return ['1/2-1/2', 'fifty'];
    return null;
  };
  const chessRows = (q, where) => q`
    select g.*, w.username as wname, b.username as bname,
      case when w.data->'avatar'->>'game' is not null then jsonb_build_object('game', w.data->'avatar'->>'game')
        when w.data->'avatar'->>'own' = 'true' and w.data->>'ownAvatar' is not null then jsonb_build_object('own', left(md5(w.data->>'ownAvatar'), 12)) end as wavatar,
      case when b.data->'avatar'->>'game' is not null then jsonb_build_object('game', b.data->'avatar'->>'game')
        when b.data->'avatar'->>'own' = 'true' and b.data->>'ownAvatar' is not null then jsonb_build_object('own', left(md5(b.data->>'ownAvatar'), 12)) end as bavatar,
      floor(extract(epoch from now() - g.moved))::int as ago
    from chess_games g left join players w on w.user_id = g.white left join players b on b.user_id = g.black
    where ${where}`;
  // what a player may see of a game: no ids, only names (and whose side is whose)
  const chessView = (g, me) => {
    const you = g.white === me ? 'w' : g.black === me ? 'b' : null;
    const side = (id, name, avatar) => (id ? { name: name || 'Someone', avatar: avatar || null } : { bot: g.bot });
    const who = (id) => (id === g.white ? 'w' : id === g.black ? 'b' : null);
    return {
      id: g.id, you, white: side(g.white, g.wname, g.wavatar), black: side(g.black, g.bname, g.bavatar),
      moves: g.moves ? g.moves.split(' ') : [], state: g.state, result: g.result, why: g.why,
      asked: who(g.asked_by), draw: who(g.draw), bot: g.bot, coached: g.coached, hints: g.hints, undos: g.undos, ago: g.ago, v: g.v,
    };
  };
  const oneGame = async (q, me, id) => {
    if (typeof id !== 'string' || !CHESS_GAME.test(id)) return null;
    const [g] = await chessRows(q, q`g.id = ${id} and (g.white = ${me} or g.black = ${me})`);
    return g || null;
  };
  const newChessId = () => randomBytes(9).toString('base64url').toLowerCase().replace(/[^a-z0-9]/g, '').padEnd(12, '0').slice(0, 12);
  const friendsWith = async (q, me, them) => (await q`select 1 from friends where accepted and ((from_id = ${me} and to_id = ${them}) or (from_id = ${them} and to_id = ${me}))`).length > 0;
  const blockedBetween = async (q, me, them) => (await q`select 1 from blocks where (by_id = ${me} and who_id = ${them}) or (by_id = ${them} and who_id = ${me})`).length > 0;
  // a changed game, saved only over the version it was changed from (else someone got in first)
  const putGame = async (q, g, set) => {
    const rows = await q`update chess_games set
        moves = ${set.moves ?? g.moves}, state = ${set.state ?? g.state}, result = ${set.result === undefined ? g.result : set.result},
        why = ${set.why === undefined ? g.why : set.why}, draw = ${set.draw === undefined ? g.draw : set.draw},
        hints = ${set.hints ?? g.hints}, undos = ${set.undos ?? g.undos},
        moved = case when ${!!set.touch} then now() else moved end, v = v + 1
      where id = ${g.id} and v = ${g.v} returning id`;
    return rows.length > 0;
  };
  // each gives back what went wrong, or nothing; out.game: the game it made or changed
  const playing = {
    // a new game against one of the bots. color: 'w', 'b' or 'random'
    async bot(q, me, { bot, color, coached = true }, out) {
      if (!BOTS.includes(bot)) return 'Pick a bot.';
      const side = color === 'w' || color === 'b' ? color : Math.random() < 0.5 ? 'w' : 'b';
      const id = newChessId();
      await q`insert into chess_games (id, white, black, bot, state, coached) values (${id}, ${side === 'w' ? me : null}, ${side === 'b' ? me : null}, ${bot}, 'on', ${!!coached})`;
      // (only your few latest unfinished bot games wait for you)
      await q`delete from chess_games where id in (select id from chess_games where bot is not null and state = 'on' and (white = ${me} or black = ${me}) order by moved desc offset 6)`;
      out.game = await oneGame(q, me, id);
    },
    // ask a friend for a game: it waits for them in Julio's Chess, and they get an invite
    async challenge(q, me, { name, color }, out) {
      const them = await find(q, name);
      if (!them || them.id === me) return 'Nobody has that username.';
      if (!(await friendsWith(q, me, them.id)) || await blockedBetween(q, me, them.id)) return 'You’re not friends yet.';
      if (await tries(q, `chess ${me}`) > 40) return 'That’s a lot of games. Wait a bit.';
      const [{ n }] = await q`select count(*)::int as n from chess_games where bot is null and state <> 'over' and (white = ${me} or black = ${me})`;
      if (n >= 30) return 'You have a lot of games going. Finish a few first.';
      // (a new ask takes the place of one still waiting between you two)
      await q`delete from chess_games where state = 'asked' and asked_by = ${me} and (white = ${them.id} or black = ${them.id})`;
      const side = color === 'w' || color === 'b' ? color : Math.random() < 0.5 ? 'w' : 'b';
      const id = newChessId();
      await q`insert into chess_games (id, white, black, state, asked_by) values (${id}, ${side === 'w' ? me : them.id}, ${side === 'w' ? them.id : me}, 'asked', ${me})`;
      await q`delete from notices where user_id = ${them.id} and ((from_id = ${me} and kind = 'invite') or at < now() - interval '30 days')`;
      await tell(q, them.id, me, 'invite', 'julios-chess');
      out.game = await oneGame(q, me, id);
    },
    // yes or no to a friend's game
    async answer(q, me, { id, yes }, out) {
      const g = await oneGame(q, me, id);
      if (!g || g.state !== 'asked') return 'That game is gone.';
      if (g.asked_by === me) return 'Wait for them to say yes.';
      if (!yes) { await q`delete from chess_games where id = ${g.id}`; return; }
      if (!(await putGame(q, g, { state: 'on', touch: true }))) return 'Something changed. Try again.';
      out.game = await oneGame(q, me, g.id);
    },
    // ply: how many moves the game had when you moved (so a move can't land twice)
    async move(q, me, { id, move, ply }, out) {
      const g = await oneGame(q, me, id);
      if (!g) return 'That game is gone.';
      if (g.state !== 'on') { out.game = g; return 'That game isn’t going.'; }
      const moves = g.moves ? g.moves.split(' ') : [];
      if (ply !== moves.length) { out.game = g; return 'The game moved on. Here it is now.'; }
      if (typeof move !== 'string' || !UCI.test(move)) return 'That isn’t a move.';
      let c;
      try { c = board(moves); } catch { return 'This game can’t go on.'; }
      const turn = c.turn() === 'w' ? g.white : g.black;
      // (against a bot, your page plays the bot's moves too)
      if (!g.bot && turn !== me) { out.game = g; return 'It’s their move.'; }
      try { c.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] }); } catch { out.game = g; return 'That move isn’t allowed.'; }
      const over = ending(c);
      // moving turns down a draw they offered
      const ok = await putGame(q, g, { moves: [...moves, move].join(' '), draw: null, touch: true, ...(over ? { state: 'over', result: over[0], why: over[1] } : null) });
      out.game = await oneGame(q, me, g.id);
      if (!ok) return 'The game moved on. Here it is now.';
    },
    async resign(q, me, { id }, out) {
      const g = await oneGame(q, me, id);
      if (!g || g.state === 'over') return 'That game isn’t going.';
      if (g.state === 'asked') { await q`delete from chess_games where id = ${g.id}`; return; }
      if (!(await putGame(q, g, { state: 'over', result: g.white === me ? '0-1' : '1-0', why: 'resigned', draw: null, touch: true }))) return 'Something changed. Try again.';
      out.game = await oneGame(q, me, g.id);
    },
    // offer a draw, or take theirs
    async draw(q, me, { id }, out) {
      const g = await oneGame(q, me, id);
      if (!g || g.state !== 'on' || g.bot) return 'That game isn’t going.';
      const theirs = g.draw && g.draw !== me;
      if (!(await putGame(q, g, theirs ? { state: 'over', result: '1/2-1/2', why: 'agreed', draw: null, touch: true } : { draw: me }))) return 'Something changed. Try again.';
      out.game = await oneGame(q, me, g.id);
    },
    async nodraw(q, me, { id }, out) {
      const g = await oneGame(q, me, id);
      if (!g || !g.draw || g.draw === me) return;
      await putGame(q, g, { draw: null });
      out.game = await oneGame(q, me, g.id);
    },
    // a game that's barely started (or a bot game) can go without counting
    async abort(q, me, { id }) {
      const g = await oneGame(q, me, id);
      if (!g) return;
      const n = g.moves ? g.moves.split(' ').length : 0;
      if (g.state === 'over') return 'That game is over.';
      if (!g.bot && g.state === 'on' && n >= 2) return 'It’s too late to call it off. You can resign.';
      await q`delete from chess_games where id = ${g.id}`;
    },
    // against a bot, with Julio coaching: take your last move back
    async undo(q, me, { id, ply }, out) {
      const g = await oneGame(q, me, id);
      if (!g || !g.bot || g.state !== 'on') return 'You can only take moves back against a bot.';
      const moves = g.moves ? g.moves.split(' ') : [];
      if (ply !== moves.length) { out.game = g; return 'The game moved on. Here it is now.'; }
      const mine = g.white === me ? 0 : 1;
      // back to the last time it was your move, before your last move
      let n = moves.length - 1;
      while (n >= 0 && n % 2 !== mine) n--;
      if (n < 0) return 'Nothing to take back.';
      if (!(await putGame(q, g, { moves: moves.slice(0, n).join(' '), undos: g.undos + 1, touch: true }))) return 'Something changed. Try again.';
      out.game = await oneGame(q, me, g.id);
    },
    async hint(q, me, { id }, out) {
      const g = await oneGame(q, me, id);
      if (!g || !g.bot || g.state !== 'on') return 'Julio only gives hints against a bot.';
      await putGame(q, g, { hints: g.hints + 1 });
      out.game = await oneGame(q, me, g.id);
    },
    // the same again, sides swapped
    async rematch(q, me, { id }, out) {
      const g = await oneGame(q, me, id);
      if (!g || g.state !== 'over') return 'That game isn’t over.';
      const was = g.white === me ? 'w' : 'b', next = was === 'w' ? 'b' : 'w';
      if (g.bot) return playing.bot(q, me, { bot: g.bot, color: next, coached: g.coached }, out);
      const them = g.white === me ? g.bname : g.wname;
      return playing.challenge(q, me, { name: them, color: next }, out);
    },
  };
  // your games, your friends and how you've done, for Julio's Chess's first screen
  const chessHome = async (q, me) => {
    const [rows, people, [mine], record] = await Promise.all([
      chessRows(q, q`(g.white = ${me} or g.black = ${me}) and (g.state <> 'over' or g.moved > now() - interval '30 days') order by g.moved desc limit 40`),
      circle(q, me),
      q`select username as name from players where user_id = ${me}`,
      q`select coalesce(bot, '') as bot,
          count(*) filter (where (result = '1-0' and white = ${me}) or (result = '0-1' and black = ${me}))::int as won,
          count(*) filter (where (result = '0-1' and white = ${me}) or (result = '1-0' and black = ${me}))::int as lost,
          count(*) filter (where result = '1/2-1/2')::int as drawn
        from chess_games where state = 'over' and (white = ${me} or black = ${me}) group by coalesce(bot, '')`,
    ]);
    if (Math.random() < 0.01) await q`delete from chess_games where (state = 'asked' and at < now() - interval '14 days') or (bot is not null and state = 'on' and moved < now() - interval '60 days')`;
    return {
      me: mine?.name || null, games: rows.map((g) => chessView(g, me)),
      friends: people.friends.map(({ name, avatar, online, game }) => ({ name, avatar, online, playing: game === 'julios-chess' })),
      record: Object.fromEntries(record.map((r) => [r.bot || 'friends', { won: r.won, lost: r.lost, drawn: r.drawn }])),
    };
  };

  return {
    friends: guard(async (q, me, body) => {
      if (!Object.hasOwn(befriend, body.do)) return reply({ error: 'Bad request.' }, 400);
      const out = {};
      const oops = await befriend[body.do](q, me, body, out);
      if (body.leaving) return reply({});
      if (body.do === 'profile' || body.do === 'look') return reply(oops ? { error: oops } : out, oops ? 400 : 200);
      return reply({ ...(await circle(q, me)), ...(oops ? { error: oops } : null) }, oops ? 400 : 200);
    }),

    // Julio's Chess. GET: your games, friends and record, or one game (?id=, and ?v= to hear
    // only when it changed). POST { do: … }: start, answer, move, resign, draw and the rest.
    chess: guard(async (q, me, body, req) => {
      if (!body) {
        const ask = new URL(req.url).searchParams;
        if (!ask.get('id')) return reply(await chessHome(q, me));
        const g = await oneGame(q, me, ask.get('id'));
        if (!g) return reply({ error: 'That game is gone.' }, 404);
        return reply(String(g.v) === ask.get('v') ? { same: true } : { game: chessView(g, me) });
      }
      if (!Object.hasOwn(playing, body.do)) return reply({ error: 'Bad request.' }, 400);
      const out = {};
      const oops = await playing[body.do](q, me, body, out);
      const game = out.game ? chessView(out.game, me) : undefined;
      return reply(oops ? { error: oops, game } : { game }, oops ? (game ? 409 : 400) : 200);
    }, false, 20_000),

    // an uploaded picture (or banner: `k`), for friends, and either side of a request. (`v` changes when it does, so it keeps for good)
    picture: guard(async (q, me, body, req) => {
      const ask = new URL(req.url).searchParams, key = ask.get('k') === 'banner' ? 'ownBanner' : 'ownAvatar';
      const them = await find(q, ask.get('u'));
      const [row] = them ? await q`select data->>(${key}::text) as src from players where user_id = ${them.id} and exists (
        select 1 from friends where ((from_id = ${me} and to_id = ${them.id}) or (from_id = ${them.id} and to_id = ${me})))` : [];
      const [, type, code] = row?.src?.match(/^data:image\/(webp|png|jpeg);base64,([A-Za-z0-9+/=]+)$/) || [];
      if (!type) return reply({ error: 'No picture.' }, 404);
      return new Response(Buffer.from(code, 'base64'), { headers: { 'content-type': `image/${type}`, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'", 'cache-control': 'private, max-age=31536000, immutable' } });
    }),

    trending: async () => {
      try {
        let rows = [];
        const q = getSql();
        try { rows = await top(q); } catch (e) {
          if (e.code !== '42P01') throw e;       // (a table that isn't there yet: make them, and ask once more)
          try { await makeTable(q); rows = await top(q); } catch (x) { console.warn(x); }
        }
        // everyone shares one answer, worked out again at most once a minute
        return Response.json({ games: rows.map((r) => r.slug) }, { headers: { 'cache-control': 'public, max-age=0, s-maxage=60' } });
      } catch (e) {
        console.error(e);
        return reply({ error: 'Something went wrong.' }, 500);
      }
    },

    // GET: the games most people opened from a search in the last day (then the last
    // week, to fill a quiet day). Only games come out, never who picked them.
    searched: async () => {
      try {
        const q = getSql();
        const ask = () => q`
          select slug from search_picks where at > now() - interval '7 days'
          group by slug
          order by count(distinct who) filter (where at > now() - interval '1 day') desc, count(distinct who) desc, max(at) desc
          limit 30`;
        let rows = [];
        try { rows = await ask(); } catch (e) {
          if (e.code !== '42P01') throw e;
          try { await makeTable(q); rows = await ask(); } catch (x) { console.warn(x); }
        }
        return Response.json({ games: rows.map((r) => r.slug) }, { headers: { 'cache-control': 'public, max-age=0, s-maxage=60' } });
      } catch (e) {
        console.error(e);
        return reply({ error: 'Something went wrong.' }, 500);
      }
    },

    explore: async () => {
      const span = week();
      try {
        let rows = [];
        const q = getSql();
        try { rows = await explored(q, span); } catch (e) {
          if (e.code !== '42P01') throw e;
          try { await makeTable(q); rows = await explored(q, span); } catch (x) { console.warn(x); }
        }
        const games = Object.fromEntries(rows.filter((r) => slug(r.slug)).map((r) => [r.slug, [r.players, r.recent, r.earlier, r.secs]]));
        // (it only changes every two days, so it can be kept a while)
        return Response.json({ period: span.period, games }, { headers: { 'cache-control': 'public, max-age=0, s-maxage=900, stale-while-revalidate=3600' } });
      } catch (e) {
        console.error(e);
        return reply({ error: 'Something went wrong.' }, 500);
      }
    },

    // POST: someone opened a game from a search: { guest, slug }. One count per person,
    // game and day, and one address can only send so often.
    pick: guard(async (q, me, { guest, slug: game }, req) => {
      if (!slug(game) || (!me && (typeof guest !== 'string' || !/^[a-f0-9]{32}$/.test(guest)))) return reply({ error: 'Bad request.' }, 400);
      if (await tries(q, `searched ${ipOf(req)}`) > 120) return reply(SLOW_DOWN, 429);
      const day = new Date().toISOString().slice(0, 10);
      await q`insert into search_picks (who, day, slug) values (${me ? `user ${me}` : `guest ${guest}`}, ${day}, ${game})
        on conflict (who, day, slug) do update set at = now()`;
      if (Math.random() < 0.02) await q`delete from search_picks where at < now() - interval '8 days'`;
      return reply({});
    }, true, 2000),

    // What someone who isn't signed in played today: { guest, day, games: { slug: secs } }.
    // Each game only ever goes up, and one address can only send so often.
    played: guard(async (q, me, { guest, day, games }, req) => {
      if (me) return reply({});           // (an account counts by itself)
      const utc = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
      if (typeof guest !== 'string' || !/^[a-f0-9]{32}$/.test(guest) || typeof day !== 'string' || day < utc(-1) || day > utc(1)
        || !games || typeof games !== 'object' || Array.isArray(games)) return reply({ error: 'Bad request.' }, 400);
      if (await tries(q, `played ${ipOf(req)}`) > 200) return reply(SLOW_DOWN, 429);     // (a whole school can share one address)
      const list = Object.entries(games).filter(([k, n]) => slug(k) && Number.isFinite(n) && n >= 30)
        .sort((a, b) => b[1] - a[1]).slice(0, 20);
      for (const [k, n] of list) {
        await q`insert into guest_plays (guest, day, slug, secs) values (${guest}, ${day}, ${k}, ${Math.min(Math.round(n), 14400)})
          on conflict (guest, day, slug) do update set secs = greatest(guest_plays.secs, excluded.secs)`;
      }
      if (Math.random() < 0.02) await q`delete from guest_plays where day < ${utc(-8)}`;     // (now and then, the old ones go)
      return reply({});
    }, true, 20_000),

    // (nobody signed in is an answer too, not an error)
    load: guard(async (q, id) => reply(id ? await read(q, id) : { id: null, canGoogle: googleOn() || clerkOn() }), true),

    // back from Google
    google: guard(async (q, me, body, req) => {
      const gone = cookie(req, '', 0, GOOGLE);
      const url = new URL(req.url), [state, verifier, link, claim] = (req.headers.get('cookie')?.match(/(?:^|;\s*)julios_google=([\w.]+)/)?.[1] || '').split('.');
      const [code, back] = [url.searchParams.get('code'), url.searchParams.get('state')];
      if (!code) return done('', [gone]);                // changed their mind
      if (!state || back !== state) return done('That took too long. Try again.', [gone]);
      let sub;
      try { sub = await swap(code, verifier, comeBack(req)); } catch (e) { console.error(e); return done('Google sign-in didn’t work. Try again.', [gone]); }
      const [known] = await q`select user_id from players where google = ${sub}`;
      if (link) {
        if (!me) return done('Sign in first.', [gone]);
        if (known) return done(known.user_id === me ? '' : 'That Google account already has its own Julio’s account.', [gone]);
        await q`update players set google = ${sub} where user_id = ${me}`;
        return done('', [gone]);
      }
      let id = known?.user_id;
      if (!id && claim) id = (await q`update players set google = ${sub}, updated_at = now() where user_id = ${claim} and password is null and google is null returning user_id`)[0]?.user_id;
      if (!id) {
        await q`insert into players (user_id, google) values (${randomUUID()}, ${sub}) on conflict (google) do nothing`;      // (two windows at once)
        id = (await q`select user_id from players where google = ${sub}`)[0].user_id;
      }
      return done('', [gone, cookie(req, await session(q, id), YEAR)]);
    }, true),

    account: guard(async (q, me, body, req) => (Object.hasOwn(doing, body.do) ? doing[body.do](q, req, me, body) : reply({ error: 'Bad request.' }, 400)), true),

    // The developer panel.
    dev: guard(async (q, me, body) => {
      const [row] = await q`select username, username_key as key, exists (select 1 from devs where devs.user_id = players.user_id) as let_in from players where user_id = ${me}`;
      const boss = row?.key === DEVS[0];
      if (!DEVS.includes(row?.key)) return reply({ error: 'This is only for Julio’s developers.', nope: true }, 403);
      if (body.do === 'hello') {
        const connected = publish !== toGitHub || !!process.env.JULIOS_GITHUB_KEY;
        if (!boss) return reply({ ready: row.let_in, connected });
        const waiting = await q`select username from players where username_key = any(${DEVS.slice(1)}) and user_id not in (select user_id from devs)`;
        return reply({ ready: true, connected, waiting: waiting.map((x) => x.username) });
      }
      if (body.do === 'let' && boss) {
        const name = String(body.name).toLowerCase();
        if (DEVS.includes(name)) await q`insert into devs (user_id) select user_id from players where username_key = ${name} on conflict do nothing`;
        return reply({});
      }
      if (!boss && !row.let_in) return reply({ error: 'You haven’t been let in yet.' }, 403);
      try {
        if (body.do !== 'publish') return reply({ error: 'Bad request.' }, 400);
        const job = publishGames(row.username, body.changes);
        await publish(job.plan);
        return reply(job.done());
      } catch (e) {
        if (e instanceof Oops) return reply({ error: e.message }, 400);
        throw e;
      }
    }, false, MAX_GAME),

    // Julio's Emulator saves. GET ?g=<fingerprint>: that game's saves, without their data;
    // with &k=<key>: one, with its data. POST { do: 'put' | 'del', g, k, ... }
    emuSaves: guard(async (q, me, body, req) => {
      if (req.method === 'GET') {
        const ask = new URL(req.url).searchParams, g = ask.get('g') || '', k = ask.get('k');
        if (!EMU_GAME.test(g) || (k !== null && !EMU_KEY.test(k))) return reply({ error: 'Bad request.' }, 400);
        if (k !== null && ask.get('only') === 'thumb') {
          const [row] = await q`select thumb from emu_saves where user_id = ${me} and game = ${g} and key = ${k}`;
          return row ? reply({ thumb: row.thumb }) : reply({ error: 'No save.' }, 404);
        }
        if (k !== null) {
          const [row] = await q`select key, kind, at, data, thumb from emu_saves where user_id = ${me} and game = ${g} and key = ${k}`;
          return row ? reply({ ...row, at: Number(row.at) }) : reply({ error: 'No save.' }, 404);
        }
        // (without their pictures, which come one at a time: a reply has to stay small)
        const rows = await q`select key, kind, at, size from emu_saves where user_id = ${me} and game = ${g} order by at desc limit 5000`;
        return reply({ saves: rows.map((r) => ({ ...r, at: Number(r.at) })) });
      }
      const { do: act, g, k } = body;
      if (typeof g !== 'string' || !EMU_GAME.test(g) || typeof k !== 'string' || !EMU_KEY.test(k)) return reply({ error: 'Bad request.' }, 400);
      if (act === 'del') {
        await q`delete from emu_saves where user_id = ${me} and game = ${g} and key = ${k}`;
        return reply({});
      }
      if (act !== 'put') return reply({ error: 'Bad request.' }, 400);
      const { at, data } = body, thumb = body.thumb ?? null, kind = k === 'sram' ? 'sram' : k === 'auto' ? 'auto' : 'state';
      if (!Number.isSafeInteger(at) || at <= 0 || typeof data !== 'string' || !data || !EMU_DATA.test(data)
        || (thumb !== null && (typeof thumb !== 'string' || thumb.length > 400_000 || !EMU_THUMB.test(thumb)))) return reply({ error: 'Bad request.' }, 400);
      const size = data.length + (thumb?.length || 0);
      const [{ used }] = await q`select coalesce(sum(size), 0)::bigint as used from emu_saves where user_id = ${me} and not (game = ${g} and key = ${k})`;
      if (Number(used) + size > EMU_ROOM) return reply({ error: 'There’s no more room for saves on your account.', full: true }, 413);
      // (a newer copy of the game's own save that's already there stays: another computer saved later)
      const [row] = await q`insert into emu_saves (user_id, game, key, kind, at, data, thumb, size)
        values (${me}, ${g}, ${k}, ${kind}, ${at}, ${data}, ${thumb}, ${size})
        on conflict (user_id, game, key) do update set at = excluded.at, data = excluded.data, thumb = excluded.thumb, size = excluded.size
          where emu_saves.at <= excluded.at
        returning at`;
      return row ? reply({ at: Number(row.at) }) : reply({ error: 'A newer save is already there.', newer: true }, 409);
    }, false, MAX_GAME),

    // Report a problem (kind 'report') and Contact us (kind 'contact'). Both say yes
    // to anything that looks like a bot, and quietly keep it out of the email.
    message: guard(async (q, me, body, req) => {
      const { kind, hp, ms } = body;
      if (kind !== 'report' && kind !== 'contact') return reply({ error: 'Bad request.' }, 400);
      const ip = ipOf(req), ua = req.headers.get('user-agent') || '';
      const where = [req.headers.get('x-vercel-ip-city'), req.headers.get('x-vercel-ip-country')].filter(Boolean).map((x) => decodeURIComponent(x)).join(', ');
      const [who] = me ? await q`select username from players where user_id = ${me}` : [];
      const from = who?.username ? `@${who.username}` : 'Someone not signed in';
      const site = new URL(req.url).host;
      let row, mail;
      if (kind === 'report') {
        const { slug: s, name, page, emu } = body;
        if (typeof s !== 'string' || !slug(s) || (name != null && typeof name !== 'string')) return reply({ error: 'Bad request.' }, 400);
        if (await tries(q, `report ${ip}`) > 40) return reply(SLOW_DOWN, 429);      // (a whole class can share one address)
        const game = String(name || s).slice(0, 120), system = typeof emu === 'string' ? emu.slice(0, 20) : null;
        // the same game from the same place again within 15 minutes: kept, but only the first is an email
        const again = await tries(q, `report ${s} ${ip}`) > 1;
        const [{ n }] = await q`select count(*)::int as n from inbox where kind = 'report' and game = ${s} and at > now() - interval '1 day'`;
        row = { kind, game: s, body: { name: game, system, page: typeof page === 'string' ? page.slice(0, 300) : null, from, browser: browserOf(ua), where }, skip: again };
        mail = {
          subject: `Report: ${game}`,
          lines: [
            ['Game', `${game} (${s})`], ...(system ? [['System', system]] : []),
            ['Page', `https://${site}${typeof page === 'string' && page.startsWith('/') ? page.slice(0, 300) : `/play/${s}`}`],
            ['From', from], ['Browser', browserOf(ua)], ...(where ? [['Where', where]] : []),
            ['Reports today', String(n + 1)],
          ],
        };
      } else {
        const { topic, text, reach } = body;
        if (typeof text !== 'string' || (reach != null && typeof reach !== 'string') || !(topic in TOPICS)) return reply({ error: 'Bad request.' }, 400);
        const words = text.trim().slice(0, 3000), back = (reach || '').trim().slice(0, 200);
        if (words.length < 2) return reply({ error: 'Write a little more first.' }, 400);
        if (await tries(q, `contact ${ip}`) > 15) return reply({ error: 'That’s a lot of messages. Wait a few minutes and try again.' }, 429);
        // a bot: filled in the box people can't see, sent faster than anyone types, or mostly links
        const bot = (typeof hp === 'string' && hp !== '') || !(Number(ms) > 2500) || (words.match(/https?:\/\//g) || []).length > 3;
        row = { kind, game: null, body: { topic, text: words, reach: back || null, from, browser: browserOf(ua), where }, skip: bot };
        mail = {
          subject: `${TOPICS[topic]}${who?.username ? ` from @${who.username}` : ''}: ${words.replace(/\s+/g, ' ').slice(0, 60)}${words.length > 60 ? '…' : ''}`,
          text: words,
          replyTo: EMAILISH.test(back) ? back : undefined,
          lines: [['About', TOPICS[topic]], ['Reply to', back || 'They didn’t say'], ['From', from], ['Browser', browserOf(ua)], ...(where ? [['Where', where]] : []), ['Sent from', site]],
        };
      }
      const id = randomUUID();
      await q`insert into inbox (id, kind, game, body) values (${id}, ${row.kind}, ${row.game}, ${JSON.stringify({ ...row.body, ...(row.skip ? { held: kind === 'report' ? 'again' : 'bot' } : {}) })}::jsonb)`;
      if (row.skip) return reply({});
      const [{ today }] = await q`select count(*)::int as today from inbox where mailed and at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'`;
      if (today >= MAILS_A_DAY) return reply({});
      try {
        if (await sendMail(mail)) await q`update inbox set mailed = true where id = ${id}`;
      } catch (e) { console.error(e); }     // (it's kept either way)
      if (Math.random() < 0.02) await q`delete from inbox where at < now() - interval '180 days'`;
      return reply({});
    }, true, 20_000),

    // Saves only what changed, and only on top of the version it was changed from;
    // otherwise another device got in first: 409, with what's there now.
    save: guard(async (q, id, { version, patch, push }) => {
      if (!Number.isInteger(version) || typeof push !== 'string' || push.length > 64 || !patch || typeof patch !== 'object') return reply({ error: 'Bad request.' }, 400);
      const clean = JSON.stringify(Object.fromEntries(Object.entries(patch).filter(([k]) => SAVED.includes(k))));
      const [row] = await q`update players
        set data = data || ${clean}::jsonb, version = version + 1, last_push = ${push}, updated_at = now()
        where user_id = ${id} and version = ${version} returning version`;
      return row ? reply(row) : reply(await read(q, id), 409);
    }),
  };
}
