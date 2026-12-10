// What the cloud functions share. Each player has one row in Neon: their username
// and everything the site remembers for them. The table makes itself on first use.
import { neon } from '@neondatabase/serverless';
import { verifyToken } from '@clerk/backend';
import { nameProblem } from '../src/names.js';
import { SAVED } from '../src/merge.js';

const MAX_BODY = 2_000_000;       // room for the two uploaded pictures
const reply = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

let sql;
const db = () => (sql ||= neon(process.env.DATABASE_URL));

// who's asking: their Clerk id, or null
async function signedIn(req) {
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!token) return null;
  try {
    const { sub } = await verifyToken(token, { secretKey: process.env.CLERK_SECRET_KEY, authorizedParties: [new URL(req.url).origin] });
    return sub;
  } catch { return null; }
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
}

// `who` and `getSql` can be swapped out, for tests
export function makeHandlers({ who = signedIn, getSql = db } = {}) {
  const guard = (fn) => async (req) => {
    try {
      const id = await who(req);
      if (!id) return reply({ error: 'Sign in first.' }, 401);
      let body = null;
      if (req.method !== 'GET') {
        const text = await req.text();
        if (text.length > MAX_BODY) return reply({ error: 'Too big.' }, 413);
        try { body = JSON.parse(text); } catch { /* below */ }
        if (!body || typeof body !== 'object') return reply({ error: 'Bad request.' }, 400);
      }
      const q = getSql();
      try { return await fn(q, id, body); } catch (e) {
        if (e.code !== '42P01') throw e;       // no table yet
        try { await makeTable(q); } catch { /* someone else is making it this very moment */ }
        return await fn(q, id, body);
      }
    } catch (e) {
      console.error(e);
      return reply({ error: 'Something went wrong.' }, 500);
    }
  };

  const read = async (q, id) => {
    const [row] = await q`select username, data, version, last_push as "lastPush" from players where user_id = ${id}`;
    return row || { username: null, data: {}, version: 0, lastPush: null };
  };

  return {
    load: guard(async (q, id) => reply(await read(q, id))),

    // Saves only what changed, and only on top of the version it was changed from;
    // otherwise another device got in first: 409, with what's there now.
    save: guard(async (q, id, { version, patch, push }) => {
      if (!Number.isInteger(version) || typeof push !== 'string' || push.length > 64 || !patch || typeof patch !== 'object') return reply({ error: 'Bad request.' }, 400);
      const clean = JSON.stringify(Object.fromEntries(Object.entries(patch).filter(([k]) => SAVED.includes(k))));
      await q`insert into players (user_id) values (${id}) on conflict do nothing`;
      const [row] = await q`update players
        set data = data || ${clean}::jsonb, version = version + 1, last_push = ${push}, updated_at = now()
        where user_id = ${id} and version = ${version} returning version`;
      return row ? reply(row) : reply(await read(q, id), 409);
    }),

    rename: guard(async (q, id, { username }) => {
      const wrong = typeof username === 'string' ? nameProblem(username) : 'Type a name first.';
      if (wrong) return reply({ error: wrong }, 400);
      const name = username.trim();
      try {
        await q`insert into players (user_id, username, username_key) values (${id}, ${name}, ${name.toLowerCase()})
          on conflict (user_id) do update set username = excluded.username, username_key = excluded.username_key, updated_at = now()`;
      } catch (e) {
        if (e.code === '23505') return reply({ error: 'That name is taken.' }, 409);
        throw e;
      }
      return reply({ username: name });
    }),
  };
}
