// Pretend friends to try things out with, on localhost only: node scripts/demo-friends.mjs
// Sign in on localhost as demo_me with the password below. Runs until you stop it.
const API = 'http://localhost:5173/api', PASSWORD = 'local-test-1';
const FRIENDS = {
  demo_mia: { game: 'slope', data: { avatar: { game: '2048' }, banner: { top: true }, playtime: { slope: 15240, '2048': 9120, 'geometry-dash': 4380, 'moto-x3m': 2100, chess: 1260, granny: 900 } } },
  demo_kai: { game: 'geometry-dash', data: { avatar: { game: 'geometry-dash' }, banner: { game: 'geometry-dash' }, playtime: { 'geometry-dash': 33600, slope: 2400, chess: 600 } } },
  demo_leo: { game: null, data: { avatar: { game: 'granny' }, banner: { color: '#c4453c' }, playtime: { granny: 5400, 'bloxorz': 1800 } } },
  demo_zoe: { away: true, data: { avatar: { game: 'bloxorz' }, banner: null, showPlaying: false, playtime: { bloxorz: 700 } } },
  demo_sam: { asking: true, data: {} },
};
const jars = {};
async function call(who, path, method, body) {
  const res = await fetch(`${API}/${path}`, { method, body: body && JSON.stringify(body), headers: { 'content-type': 'application/json', cookie: jars[who] || '' } });
  const set = res.headers.get('set-cookie');
  if (set) jars[who] = set.split(';')[0];
  return { status: res.status, ...(await res.json()) };
}
async function enter(who) {
  const r = await call(who, 'account', 'POST', { do: 'signin', username: who, password: PASSWORD });
  return r.status === 200 ? r : call(who, 'account', 'POST', { do: 'signup', username: who, password: PASSWORD });
}
const friends = (who, body) => call(who, 'friends', 'POST', body);

await enter('demo_me');
for (const [who, f] of Object.entries(FRIENDS)) {
  const me = await enter(who);
  await call(who, 'me', 'PUT', { version: me.version, push: crypto.randomUUID(), patch: f.data });
  await friends(who, { do: 'add', name: 'demo_me' });
  if (!f.asking) await friends('demo_me', { do: 'accept', name: who });
  if (f.away) await friends(who, { do: 'beat', leaving: true });
}
await friends('demo_mia', { do: 'invite', name: 'demo_me', game: 'slope' });
await call('demo_me', 'account', 'POST', { do: 'signout' });
console.log('ready');
for (;;) {
  for (const [who, f] of Object.entries(FRIENDS)) if (!f.away && !f.asking) await friends(who, { do: 'beat', game: f.game }).catch(() => {});
  await new Promise((r) => setTimeout(r, 25000));
}
