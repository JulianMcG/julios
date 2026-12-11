// What the cloud functions share. Each player has one row in Neon: their username
// and everything the site remembers for them. The table makes itself on first use.
import { neon } from '@neondatabase/serverless';
import { createHash, createPublicKey, randomBytes, randomUUID, scrypt, timingSafeEqual, verify } from 'node:crypto';
import { promisify } from 'node:util';
import { nameProblem, passwordProblem } from '../src/names.js';
import { SAVED } from '../src/merge.js';

const MAX_BODY = 2_000_000;       // room for the two uploaded pictures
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
  await q`create table if not exists attempts (key text primary key, n integer not null, since timestamptz not null)`;
}

// `who` and `getSql` can be swapped out, for tests
export function makeHandlers({ who = signedIn, getSql = db, swap = askGoogle, clerk = askClerk } = {}) {
  // `open`: for people who aren't signed in too
  const guard = (fn, open = false) => async (req) => {
    try {
      if (getSql === db && !process.env.DATABASE_URL) return reply({ error: 'Sign-ups aren’t open right now.', off: true }, 503);
      let body = null;
      if (req.method !== 'GET') {
        if (!fromHere(req)) return reply({ error: 'Not from here.' }, 403);
        const text = await req.text();
        if (text.length > MAX_BODY) return reply({ error: 'Too big.' }, 413);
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
    return { id: null, ...(row ? { id, ...row } : null), canGoogle: googleOn() || clerkOn() };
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
      const [known] = await q`select user_id from players where google = ${key} or user_id = ${sub} order by (google = ${key}) desc nulls last limit 1`;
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
  };

  // The games most people played today or yesterday (everyone's clock differs, so
  // there's no one 'today'), then by time. Quiet days fill up from the past week.
  // One account can only count for so much: 20 games a day, 4 hours each. Only
  // games and totals come out, never who played them.
  const top = async (q) => q`
    with plays as (
      select p.user_id, d.key as day, g.key as slug,
        case when jsonb_typeof(g.value) = 'number' then least((g.value)::numeric, 14400) else 0 end as secs
      from players p
      cross join lateral jsonb_each(case when jsonb_typeof(p.data->'days') = 'object' then p.data->'days' else '{}' end) d
      cross join lateral jsonb_each(case when jsonb_typeof(d.value) = 'object' then d.value else '{}' end) g
      where p.updated_at > now() - interval '8 days'
        and d.key between to_char((now() at time zone 'utc') - interval '6 days', 'YYYY-MM-DD') and to_char((now() at time zone 'utc') + interval '1 day', 'YYYY-MM-DD')
    ), counted as (
      select *, day >= to_char((now() at time zone 'utc') - interval '1 day', 'YYYY-MM-DD') as fresh
      from (select *, row_number() over (partition by user_id, day order by secs desc) as nth from plays where secs >= 30) x
      where nth <= 20
    )
    select slug from counted group by slug
    order by count(distinct user_id) filter (where fresh) desc, coalesce(sum(secs) filter (where fresh), 0) desc,
      count(distinct user_id) desc, sum(secs) desc, slug
    limit 40`;

  return {
    trending: async () => {
      try {
        let rows = [];
        try { rows = await top(getSql()); } catch (e) { if (e.code !== '42P01') throw e; }     // (nobody has signed up yet)
        // everyone shares one answer, worked out again at most once a minute
        return Response.json({ games: rows.map((r) => r.slug) }, { headers: { 'cache-control': 'public, max-age=0, s-maxage=60' } });
      } catch (e) {
        console.error(e);
        return reply({ error: 'Something went wrong.' }, 500);
      }
    },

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
