// Julio's Chess: the first screen (your games, the bots, your friends) and the game itself.
// Signed in, games live with your account (api/chess.js) and friend games are kept in step
// by asking every second or so while it's their move. Signed out, games against the bots are
// kept in this browser. Julio coaches games against the bots; friend games he only watches.
import { Chess } from './chess.js';
import { pieceSvg, PIECE_NAMES } from './pieces.js';
import { Engine, engineLog, winChance } from './engine.js';
import { BOTS, botById, botMove } from './bots.js';
import { say, judge, threatOf, openingOf } from './coach.js';
import { speak, voiceOn, setVoice } from './voice.js';

const app = document.getElementById('app');
const inJulios = window.parent !== window;
const JULIO = './julio.webp';
const JULIO_FACE = './julio-face.webp';

// the site's own settings (its store, in this browser): your name and picture, comfort
const site = () => { try { return JSON.parse(localStorage.getItem('julios:v1')) || {}; } catch { return {}; } };
if (site().calm || matchMedia('(prefers-reduced-motion: reduce)').matches) document.body.classList.add('calm');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

// (the room has real shadows under its buttons and cards, which a squircle clip would cut off,
// so corners here are plain CSS ones)
const smoothIn = () => {};

// ---- sounds: small taps made here (the Julio's player's mute reaches them) ----
let ac = null;
function sound(kind) {
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const at = ac.currentTime;
    const blip = (f, t0, len, type = 'triangle', vol = 0.12) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f, at + t0); o.frequency.exponentialRampToValueAtTime(f * 0.7, at + t0 + len);
      g.gain.setValueAtTime(0.0001, at + t0); g.gain.exponentialRampToValueAtTime(vol, at + t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + t0 + len);
      o.connect(g); g.connect(ac.destination); o.start(at + t0); o.stop(at + t0 + len + 0.02);
    };
    if (kind === 'move') blip(420, 0, 0.07);
    else if (kind === 'capture') { blip(260, 0, 0.1, 'square', 0.07); blip(520, 0, 0.05); }
    else if (kind === 'check') { blip(660, 0, 0.08); blip(880, 0.09, 0.1); }
    else if (kind === 'end') { blip(523, 0, 0.16, 'sine', 0.1); blip(659, 0.12, 0.16, 'sine', 0.1); blip(784, 0.24, 0.3, 'sine', 0.1); }
    else if (kind === 'nudge') blip(740, 0, 0.12, 'sine', 0.08);
  } catch { /* no sound here */ }
}

// ---- the games' pictures, for faces (friends' pictures are game icons or their own) ----
let icons = {};
const iconsReady = fetch('/games.json').then((r) => r.json()).then((d) => { icons = Object.fromEntries(d.games.map((g) => [g.slug, g])); }).catch(() => {});

const voiceIcon = () => (voiceOn()
  ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>'
  : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="m16 9 5 6M21 9l-5 6"/></svg>');
const kingIcon = (c) => `<span class="kingico">${pieceSvg(c, 'k')}</span>`;
function face(side, extra = '') {
  if (!side) return '<span class="face"></span>';
  if (side.bot) {
    const b = botById(side.bot);
    if (b.julio) return `<span class="face bot" style="background:#3a2f12"><img src="${JULIO_FACE}" alt=""></span>`;
    return `<span class="face bot" style="background:linear-gradient(160deg, ${b.color[0]}, ${b.color[1]})">${pieceSvg('w', b.piece)}</span>`;
  }
  const mine = side.name && side.name === me.name;
  const s = mine ? site() : null;
  let src = '/avatars/default.webp', bg = '';
  const av = mine ? s.avatar : side.avatar;
  if (av?.game && icons[av.game]) { src = icons[av.game].icon; bg = icons[av.game].color?.[1] || ''; }
  else if (mine && av?.own && s.ownAvatar) src = s.ownAvatar;
  else if (!mine && av?.own) src = `/api/picture?u=${encodeURIComponent(side.name)}&v=${encodeURIComponent(av.own)}`;
  return `<span class="face"${bg ? ` style="background:${bg}"` : ''}><img src="${esc(src)}" alt="" onerror="this.src='/avatars/default.webp'">${extra}</span>`;
}
const nameOf = (side) => (side?.bot ? botById(side.bot).name : side?.name || 'Someone');

// ---- where games are kept: your account, or (signed out) this browser ----
let stopTalk = null;        // stops what Julio is saying
let cloud = null;           // true: signed in. false: games stay here
let me = { name: null };
const LOCAL = 'julios-chess';
const readLocal = () => { try { return JSON.parse(localStorage.getItem(LOCAL)) || { games: [] }; } catch { return { games: [] }; } };
const writeLocal = (d) => { try { localStorage.setItem(LOCAL, JSON.stringify(d)); } catch { /* full: kept till the tab closes */ } };

async function request(method, body, query = '') {
  try {
    const r = await fetch(`/api/chess${query}`, { method, credentials: 'same-origin', headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    const d = await r.json().catch(() => ({}));
    return { ...d, status: r.status, ok: r.ok };
  } catch { return { ok: false, status: 0, error: 'Couldn’t reach Julio’s. Check your connection.' }; }
}

// is it over? [result, why] or null (the same as api/_server.js)
function ending(c) {
  if (c.isCheckmate()) return [c.turn() === 'w' ? '0-1' : '1-0', 'checkmate'];
  if (c.isStalemate()) return ['1/2-1/2', 'stalemate'];
  if (c.isInsufficientMaterial()) return ['1/2-1/2', 'material'];
  if (c.isThreefoldRepetition()) return ['1/2-1/2', 'repetition'];
  if (c.isDrawByFiftyMoves()) return ['1/2-1/2', 'fifty'];
  return null;
}
const toChess = (moves) => { const c = new Chess(); for (const m of moves) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); return c; };

// games against the bots, kept in this browser: the same moves as the account's
const localPlay = {
  bot({ bot, color, coached = true }) {
    const side = color === 'w' || color === 'b' ? color : Math.random() < 0.5 ? 'w' : 'b';
    const g = { id: `l${Math.random().toString(36).slice(2, 13)}`, local: true, you: side, white: side === 'w' ? { name: me.name || 'You' } : { bot }, black: side === 'b' ? { name: me.name || 'You' } : { bot },
      moves: [], state: 'on', result: null, why: null, bot, coached: !!coached, hints: 0, undos: 0, at: Date.now(), v: 0 };
    const d = readLocal();
    d.games = [g, ...d.games.filter((x) => x.state === 'over' || x.bot)].slice(0, 60);
    // (only your few latest unfinished games wait for you)
    let open = 0;
    d.games = d.games.filter((x) => x.state === 'over' || ++open <= 6);
    writeLocal(d);
    return { game: g };
  },
  change(id, fn) {
    const d = readLocal(), g = d.games.find((x) => x.id === id);
    if (!g) return { error: 'That game is gone.' };
    const oops = fn(g);
    if (oops) return { error: oops, game: g };
    g.v++; g.at = Date.now();
    d.games = [g, ...d.games.filter((x) => x.id !== id)];
    writeLocal(d);
    return { game: g };
  },
  move({ id, move, ply }) {
    return localPlay.change(id, (g) => {
      if (g.state !== 'on') return 'That game isn’t going.';
      if (ply !== g.moves.length) return 'The game moved on.';
      const c = toChess(g.moves);
      try { c.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] }); } catch { return 'That move isn’t allowed.'; }
      g.moves.push(move);
      const over = ending(c);
      if (over) { g.state = 'over'; [g.result, g.why] = over; }
      return null;
    });
  },
  undo({ id, ply }) {
    return localPlay.change(id, (g) => {
      if (g.state !== 'on' || ply !== g.moves.length) return 'The game moved on.';
      const mine = g.you === 'w' ? 0 : 1;
      let n = g.moves.length - 1;
      while (n >= 0 && n % 2 !== mine) n--;
      if (n < 0) return 'Nothing to take back.';
      g.moves = g.moves.slice(0, n); g.undos++;
      return null;
    });
  },
  hint({ id }) { return localPlay.change(id, (g) => { g.hints++; return null; }); },
  resign({ id }) { return localPlay.change(id, (g) => { if (g.state !== 'on') return 'That game isn’t going.'; g.state = 'over'; g.result = g.you === 'w' ? '0-1' : '1-0'; g.why = 'resigned'; return null; }); },
  abort({ id }) { const d = readLocal(); d.games = d.games.filter((x) => x.id !== id); writeLocal(d); return {}; },
  rematch({ id }) {
    const g = readLocal().games.find((x) => x.id === id);
    return g ? localPlay.bot({ bot: g.bot, color: g.you === 'w' ? 'b' : 'w', coached: g.coached }) : { error: 'That game is gone.' };
  },
};
async function act(what, body) {
  if (!cloud || (body.id && body.id.startsWith('l'))) {
    const fn = localPlay[what];
    return fn ? { ok: true, ...fn(body) } : { error: 'Sign in to Julio’s for that.' };
  }
  const r = await request('POST', { do: what, ...body });
  if (r.status === 401) { cloud = false; return { error: 'You’re signed out. Sign in to Julio’s and try again.' }; }
  return r;
}

// a record of how you've done, from games kept here
function localRecord(games) {
  const rec = {};
  for (const g of games) {
    if (g.state !== 'over') continue;
    const r = (rec[g.bot] ||= { won: 0, lost: 0, drawn: 0 });
    if (g.result === '1/2-1/2') r.drawn++;
    else if ((g.result === '1-0') === (g.you === 'w')) r.won++;
    else r.lost++;
  }
  return rec;
}

// ---- small boards for the list of games ----
function miniBoard(moves, you) {
  const c = toChess(moves), grid = c.board(), flip = you === 'b';
  let out = '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">';
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const rr = flip ? 7 - r : r, ff = flip ? 7 - f : f;
    out += `<rect x="${f * 10}" y="${r * 10}" width="10" height="10" fill="${(rr + ff) % 2 ? '#9b6a40' : '#ecd3a2'}"/>`;
    const p = grid[rr][ff];
    if (p) out += pieceSvg(p.color, p.type).replace('<svg ', `<svg x="${f * 10}" y="${r * 10}" width="10" height="10" `);
  }
  return `${out}</svg>`;
}

// =====================================================================================
// The first screen
// =====================================================================================
let home = { games: [], friends: [], record: {} };
let view = 'home';
let homeTimer = 0;

async function loadHome() {
  const r = await request('GET');
  if (r.ok) {
    cloud = true;
    me = { name: r.me };
    home = { games: r.games || [], friends: r.friends || [], record: r.record || {} };
  } else {
    cloud = false;
    me = { name: site().user?.username || null };
    const d = readLocal();
    home = { games: d.games.filter((g) => g.state !== 'over' || Date.now() - g.at < 30 * 864e5), friends: [], record: localRecord(d.games), off: r.status !== 401 && r.status !== 0 ? 'off' : '' };
  }
}

function recordLine(r) {
  if (!r || !(r.won + r.lost + r.drawn)) return '<span>No games yet</span>';
  return `<span class="record"><b>${r.won}</b> won · <b>${r.lost}</b> lost${r.drawn ? ` · <b>${r.drawn}</b> drawn` : ''}</span>`;
}

function gameStatus(g) {
  const them = g.you === 'w' ? g.black : g.white;
  if (g.state === 'asked') return g.asked === g.you ? `<span class="tag">Waiting for ${esc(nameOf(them))}</span>` : '<span class="tag you">Wants to play</span>';
  if (g.state === 'over') {
    if (g.result === '1/2-1/2') return '<span class="tag">Draw</span>';
    const won = (g.result === '1-0') === (g.you === 'w');
    return won ? '<span class="tag win">You won</span>' : '<span class="tag loss">You lost</span>';
  }
  const turn = g.moves.length % 2 === 0 ? 'w' : 'b';
  if (turn === g.you) return '<span class="tag you">Your move</span>';
  return g.bot ? '<span class="tag">Their move</span>' : `<span class="tag">${esc(nameOf(them))}’s move</span>`;
}

function renderHome(greeting) {
  view = 'home';
  clearTimeout(pollTimer);
  const live = home.games.filter((g) => g.state !== 'over');
  const done = home.games.filter((g) => g.state === 'over').slice(0, 6);
  const signedIn = cloud;
  const line = greeting || say('hello');
  const node = el(`<div class="home">
    <div class="hero">
      <img class="julio" src="${JULIO}" alt="Julio">
      <div>
        <h1 class="sign">Julio’s Chess</h1>
        <div class="speech"><span class="txt"></span></div>
      </div>
    </div>
    ${live.length ? `<section><h2>Your games <span>${live.length}</span></h2><div class="cards wide">${live.map(gameCard).join('')}</div></section>` : ''}
    <section><h2>Play a bot</h2><div class="cards">${BOTS.map(botCard).join('')}</div></section>
    <section><h2>Play a friend</h2>${friendsBlock(signedIn)}</section>
    ${done.length ? `<section><h2>Finished</h2><div class="cards wide">${done.map(gameCard).join('')}</div></section>` : ''}
    <p class="credits">The bots think with Stockfish, a free chess engine (GPL-3.0). Rules by chess.js.</p>
  </div>`);
  app.replaceChildren(node);
  node.addEventListener('click', onHomeClick);
  // Julio says hello (out loud, once you've clicked something on the page)
  const said = node.querySelector('.hero .txt'), julio = node.querySelector('.hero .julio');
  if (greeting) said.textContent = line;
  else { julio.classList.add('talk'); stopTalk?.(); stopTalk = speak(line, (t) => { said.textContent = t; }, () => julio.classList.remove('talk')); }
  clearInterval(homeTimer);
  if (cloud) homeTimer = setInterval(refreshHome, 8000);
}
function gameCard(g) {
  const them = g.you === 'w' ? g.black : g.white;
  const answer = g.state === 'asked' && g.asked !== g.you;
  return `<div class="card gcard clicky" data-open="${esc(g.id)}" role="button" tabindex="0">
    <div class="mini">${miniBoard(g.moves, g.you)}</div>
    <div class="who">
      <div class="top">${face(them)}<div style="min-width:0"><div class="nm">${esc(nameOf(them))}</div><div class="sub">${g.bot ? esc(botById(g.bot).level) : `You play ${g.you === 'w' ? 'white' : 'black'}`}</div></div></div>
      ${answer ? `<div class="row-actions"><button class="btn small strong" data-yes="${esc(g.id)}"><span class="lbl">Play</span></button><button class="btn small" data-no="${esc(g.id)}"><span class="lbl">No thanks</span></button></div>` : gameStatus(g)}
    </div>
  </div>`;
}
function botCard(b, i) {
  const pips = BOTS.map((_, j) => `<i class="${j <= i ? 'on' : ''}"></i>`).join('');
  return `<button class="card" data-bot="${b.id}">
    <span class="band" style="background:linear-gradient(120deg, ${b.color[0]}, ${b.color[1]})"></span>
    <div class="top">${face({ bot: b.id })}<div class="who"><div class="nm">${esc(b.name)}</div></div></div>
    <div class="foot"><span>${esc(b.level)}</span><span class="pips" style="--c:${b.color[1]}" aria-label="Level ${i + 1} of ${BOTS.length}">${pips}</span></div>
    <div class="about">${esc(b.about)}</div>
    <div class="foot">${recordLine(home.record[b.id])}</div>
  </button>`;
}
function friendsBlock(signedIn) {
  if (!signedIn) {
    return `<div class="empty paper"><span class="face"><img src="${JULIO_FACE}" alt=""></span><p>${esc(say('signedOut'))}</p>
      ${inJulios ? '<button class="btn strong" data-signin><span class="lbl">Sign in</span></button>' : ''}</div>`;
  }
  if (!home.friends.length) {
    return `<div class="empty paper"><span class="face"><img src="${JULIO_FACE}" alt=""></span><p>${esc(say('noFriends'))}</p>
      ${inJulios ? '<button class="btn" data-signin><span class="lbl">Find friends</span></button>' : ''}</div>`;
  }
  const sorted = [...home.friends].sort((a, b) => (b.playing - a.playing) || (b.online - a.online) || a.name.localeCompare(b.name));
  return `<div class="friends paper">${sorted.map((p) => `<div class="friend">
      ${face(p, p.online ? '<span class="dot"></span>' : '')}
      <div class="who"><div class="nm">${esc(p.name)}</div><div class="sub${p.online ? ' on' : ''}">${p.playing ? 'In Julio’s Chess' : p.online ? 'Online' : 'Offline'}</div></div>
      <button class="btn small" data-challenge="${esc(p.name)}"><span class="lbl">Challenge</span></button>
    </div>`).join('')}
    <div class="credits" style="margin:8px 10px 6px">Your all-time record against friends: ${recordLine(home.record.friends).replace('<span>No games yet</span>', 'no games yet')}</div></div>`;
}
async function refreshHome() {
  if (view !== 'home' || document.hidden) return;
  const before = JSON.stringify([home.games.map((g) => [g.id, g.v, g.state]), home.friends]);
  await loadHome();
  if (view !== 'home') return;
  if (JSON.stringify([home.games.map((g) => [g.id, g.v, g.state]), home.friends]) !== before) {
    const bubble = app.querySelector('.hero .speech')?.textContent;
    const y = window.scrollY;
    renderHome(bubble);
    window.scrollTo(0, y);
  }
}
function signIn() {
  // the Julio's player bar opens your account panel
  try { window.parent.dispatchEvent(new Event('julios:game-sign-in')); } catch { /* not inside Julio's */ }
}
async function onHomeClick(e) {
  const t = e.target.closest('[data-bot], [data-open], [data-yes], [data-no], [data-challenge], [data-signin]');
  if (!t) return;
  if (t.dataset.signin !== undefined) return signIn();
  if (t.dataset.yes || t.dataset.no) {
    e.stopPropagation();
    const r = await act('answer', { id: t.dataset.yes || t.dataset.no, yes: !!t.dataset.yes });
    if (r.error) return toast(r.error);
    if (r.game) return openGame(r.game);
    await loadHome(); return renderHome();
  }
  if (t.dataset.open) {
    const g = home.games.find((x) => x.id === t.dataset.open);
    if (g) openGame(g);
    return;
  }
  if (t.dataset.bot) return botSheet(botById(t.dataset.bot));
  if (t.dataset.challenge) return friendSheet(home.friends.find((p) => p.name === t.dataset.challenge));
}

// ---- pick a side (and, against a bot, whether Julio coaches) ----
function sideSeg(initial = 'random') {
  const seg = el(`<div class="seg">
    <span class="fill"></span>
    <button type="button" data-c="w" aria-pressed="false">${kingIcon('w')}<span class="lbl">White</span></button>
    <button type="button" data-c="random" aria-pressed="false"><span class="both">${kingIcon('w')}${kingIcon('b')}</span><span class="lbl">Either</span></button>
    <button type="button" data-c="b" aria-pressed="false">${kingIcon('b')}<span class="lbl">Black</span></button>
  </div>`);
  const fill = seg.querySelector('.fill');
  const set = (c) => {
    seg.value = c;
    seg.querySelectorAll('button').forEach((b) => {
      const on = b.dataset.c === c;
      b.setAttribute('aria-pressed', on);
      if (on) requestAnimationFrame(() => { fill.style.left = `${b.offsetLeft}px`; fill.style.width = `${b.offsetWidth}px`; });
    });
  };
  seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) set(b.dataset.c); });
  set(initial);
  return seg;
}
function openSheet(card) {
  const sheet = el('<div class="sheet"></div>');
  sheet.appendChild(card);
  document.body.appendChild(sheet);
  smoothIn(sheet);
  const close = () => { sheet.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('[data-cancel]')) close(); });
  return close;
}
function botSheet(b) {
  const card = el(`<div class="sheet-card" role="dialog" aria-label="Play ${esc(b.name)}">
    <div class="top">${face({ bot: b.id })}<div><h3>Play ${esc(b.name)}</h3><div class="sub">${esc(b.level)} · ${esc(b.about)}</div></div></div>
    <div><div class="label">Your pieces</div><div class="segbox"></div></div>
    <div class="switch-row"><span class="face"><img src="${JULIO_FACE}" alt=""></span><div class="txt">Julio coaches you<span>Hints, take-backs, and what he thinks of your moves</span></div>
      <button type="button" class="toggle" role="switch" aria-checked="true" aria-label="Julio coaches you"></button></div>
    <div class="go"><button class="btn" data-cancel><span class="lbl">Cancel</span></button><button class="btn strong" data-play><span class="lbl">Play</span></button></div>
  </div>`);
  const seg = sideSeg(localStorage.getItem('julios-chess-side') || 'w');
  card.querySelector('.segbox').appendChild(seg);
  const tog = card.querySelector('.toggle');
  if (localStorage.getItem('julios-chess-coach') === 'off') tog.setAttribute('aria-checked', 'false');
  tog.addEventListener('click', () => tog.setAttribute('aria-checked', tog.getAttribute('aria-checked') !== 'true'));
  const close = openSheet(card);
  card.querySelector('[data-play]').addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    const coached = tog.getAttribute('aria-checked') === 'true';
    try { localStorage.setItem('julios-chess-side', seg.value); localStorage.setItem('julios-chess-coach', coached ? 'on' : 'off'); } catch { /* fine */ }
    const r = await act('bot', { bot: b.id, color: seg.value, coached });
    close();
    if (r.error || !r.game) return toast(r.error || 'Couldn’t start a game. Try again.');
    openGame(r.game, true);
  });
}
function friendSheet(p) {
  if (!p) return;
  const card = el(`<div class="sheet-card" role="dialog" aria-label="Challenge ${esc(p.name)}">
    <div class="top">${face(p)}<div><h3>Challenge ${esc(p.name)}</h3><div class="sub">They’ll get an invite, and the game waits here for them. No clock: play at your own pace.</div></div></div>
    <div><div class="label">Your pieces</div><div class="segbox"></div></div>
    <p class="err"></p>
    <div class="go"><button class="btn" data-cancel><span class="lbl">Cancel</span></button><button class="btn strong" data-send><span class="lbl">Send challenge</span></button></div>
  </div>`);
  const seg = sideSeg('random');
  card.querySelector('.segbox').appendChild(seg);
  const close = openSheet(card);
  card.querySelector('[data-send]').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    const r = await act('challenge', { name: p.name, color: seg.value });
    if (r.error || !r.game) { btn.disabled = false; card.querySelector('.err').textContent = r.error || 'Couldn’t send it. Try again.'; return; }
    close();
    openGame(r.game, true);
  });
}

let toastTimer = 0;
function toast(text) {
  document.querySelector('.toast')?.remove();
  const t = el(`<div class="toast">${esc(text)}</div>`);
  document.body.appendChild(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), 3200);
}

// =====================================================================================
// The board
// =====================================================================================
const FILES = 'abcdefgh';
class Board {
  constructor(root, { onMove }) {
    this.root = root;
    this.onMove = onMove;
    this.flip = false;
    this.squares = root.querySelector('.squares');
    this.layer = root.querySelector('.pieces');
    this.arrows = root.querySelector('.arrows');
    this.cells = {};
    this.els = new Map();     // square -> piece element
    this.chess = null;
    this.movable = null;      // 'w' | 'b' | null: whose pieces you can move now
    this.sel = null;
    this.build();
    root.addEventListener('pointerdown', (e) => this.down(e));
  }
  build() {
    this.squares.replaceChildren();
    this.cells = {};
    for (let i = 0; i < 64; i++) {
      const r = Math.floor(i / 8), f = i % 8;
      const rank = this.flip ? r + 1 : 8 - r, file = this.flip ? 7 - f : f;
      const sq = FILES[file] + rank;
      const d = (file + rank) % 2 === 1;   // (a1 is dark)
      const cell = el(`<div class="sq${d ? ' d' : ''}" data-sq="${sq}" role="button" aria-label="${sq}"></div>`);
      this.squares.appendChild(cell);
      this.cells[sq] = cell;
    }
    // the files and ranks, inlaid in the frame
    const frame = this.root.parentElement;
    const files = this.flip ? [...FILES].reverse() : [...FILES], ranks = this.flip ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];
    const fl = frame.querySelector('.lab.files'), rl = frame.querySelector('.lab.ranks');
    if (fl) fl.innerHTML = files.map((x) => `<span>${x}</span>`).join('');
    if (rl) rl.innerHTML = ranks.map((x) => `<span>${x}</span>`).join('');
  }
  setFlip(flip) {
    if (this.flip === flip) return;
    this.flip = flip;
    const keep = [...this.root.querySelectorAll('.sq.last')].map((c) => c.dataset.sq);
    this.build();
    keep.forEach((s) => this.cells[s]?.classList.add('last'));
    this.els.forEach((n, sq) => this.place(n, sq));
    this.drawArrows(this.arrowList || []);
  }
  xy(sq) {
    const f = FILES.indexOf(sq[0]), r = +sq[1];
    return this.flip ? [(7 - f) * 100, (r - 1) * 100] : [f * 100, (8 - r) * 100];
  }
  place(n, sq) { const [x, y] = this.xy(sq); n.style.transform = `translate(${x}%, ${y}%)`; }
  // show a position. last: [from, to] to mark
  show(chess, { last = null, animate = true } = {}) {
    this.chess = chess;
    this.clearSel();
    const want = new Map();
    chess.board().forEach((row) => row.forEach((p) => { if (p) want.set(p.square, p.color + p.type); }));
    const had = new Map(this.els), next = new Map();
    const kindOf = (n) => n.dataset.k;
    // pieces that stayed
    for (const [sq, k] of want) { const n = had.get(sq); if (n && kindOf(n) === k) { next.set(sq, n); had.delete(sq); want.delete(sq); } }
    // pieces that moved: the nearest of the same kind that's no longer where it was
    for (const [sq, k] of want) {
      let best = null, bestD = 99;
      for (const [from, n] of had) {
        if (kindOf(n) !== k) continue;
        const d = Math.abs(FILES.indexOf(from[0]) - FILES.indexOf(sq[0])) + Math.abs(from[1] - sq[1]);
        if (d < bestD) { bestD = d; best = from; }
      }
      let n;
      if (best) { n = had.get(best); had.delete(best); }
      else {
        n = el(`<div class="pc" data-k="${k}">${pieceSvg(k[0], k[1])}</div>`);
        n.style.transition = 'none';
        this.layer.appendChild(n);
        requestAnimationFrame(() => { n.style.transition = ''; });
      }
      if (!animate) n.style.transition = 'none';
      this.place(n, sq);
      if (!animate) requestAnimationFrame(() => { n.style.transition = ''; });
      next.set(sq, n);
    }
    // pieces taken
    for (const [, n] of had) { n.classList.add('gone'); setTimeout(() => n.remove(), 220); }
    this.els = next;
    // (each square says what's on it, for screen readers)
    for (const [sq, c] of Object.entries(this.cells)) {
      const p = chess.get(sq);
      c.setAttribute('aria-label', p ? `${sq}, ${p.color === 'w' ? 'white' : 'black'} ${PIECE_NAMES[p.type]}` : sq);
    }
    for (const c of Object.values(this.cells)) c.classList.remove('last', 'check', 'hint');
    if (last) { this.cells[last[0]]?.classList.add('last'); this.cells[last[1]]?.classList.add('last'); }
    // the piece that just moved lands with a little bounce
    if (animate && last) {
      const n = this.els.get(last[1]);
      if (n) { n.classList.remove('land'); setTimeout(() => { n.classList.add('land'); setTimeout(() => n.classList.remove('land'), 400); }, 200); }
    }
    if (chess.inCheck()) {
      const k = chess.board().flat().find((p) => p && p.type === 'k' && p.color === chess.turn());
      if (k) {
        this.cells[k.square].classList.add('check');
        const n = this.els.get(k.square);
        if (animate && n) setTimeout(() => { n.classList.add('shake'); setTimeout(() => n.classList.remove('shake'), 520); }, 220);
      }
    }
  }
  // where a square is on the board, as % of its size: [x, y] of its middle
  centre(sq) { const [x, y] = this.xy(sq); return [x / 8 + 6.25, y / 8 + 6.25]; }
  // bits of wood flying off a taken piece
  burst(sq, color) {
    const fx = this.root.querySelector('.fx');
    if (!fx || document.body.classList.contains('calm')) return;
    const [x, y] = this.centre(sq);
    const shades = color === 'w' ? ['#fbf4e6', '#e9d9b8', '#d9c6a3'] : ['#4a372b', '#2c1f17', '#6b5442'];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.random() * 0.5, d = 30 + Math.random() * 40;
      const s = el(`<span class="spark" style="left:${x}%;top:${y}%;background:${shades[i % 3]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px"></span>`);
      fx.appendChild(s);
      setTimeout(() => s.remove(), 700);
    }
  }
  // a move's grade, popping off its square
  badge(sq, kind) {
    const fx = this.root.querySelector('.fx');
    if (!fx) return;
    fx.querySelector('.badge')?.remove();
    const [x, y] = this.centre(sq);
    const word = { best: 'Best!', good: 'Good', inaccuracy: 'Hmm…', mistake: 'Mistake', blunder: 'Blunder!' }[kind];
    const b = el(`<span class="badge ${kind}" style="left:${x}%;top:${y - 5}%">${word}</span>`);
    fx.appendChild(b);
    setTimeout(() => b.remove(), 1800);
  }
  clearSel() {
    this.sel = null;
    for (const c of Object.values(this.cells)) { c.classList.remove('sel', 'hover'); c.querySelector('.mv')?.remove(); }
  }
  select(sq) {
    this.clearSel();
    this.sel = sq;
    this.cells[sq].classList.add('sel');
    for (const m of this.chess.moves({ square: sq, verbose: true })) {
      if (this.cells[m.to].querySelector('.mv')) continue;
      this.cells[m.to].appendChild(el(`<span class="mv${m.captured ? ' cap' : ''}"></span>`));
    }
  }
  sqAt(x, y) {
    const r = this.root.getBoundingClientRect();
    const f = Math.floor(((x - r.left) / r.width) * 8), k = Math.floor(((y - r.top) / r.height) * 8);
    if (f < 0 || f > 7 || k < 0 || k > 7) return null;
    return this.flip ? FILES[7 - f] + (k + 1) : FILES[f] + (8 - k);
  }
  // the king dropped on its own rook castles that way: where the king ends up, or null
  castleTo(from, to) {
    const k = this.chess.get(from), r = this.chess.get(to);
    if (!k || k.type !== 'k' || !r || r.type !== 'r' || r.color !== k.color) return null;
    const dest = (to[0] > from[0] ? 'g' : 'c') + from[1];
    return this.chess.moves({ square: from, verbose: true }).some((m) => m.to === dest && /[kq]/.test(m.flags)) ? dest : null;
  }
  mine(sq) { const p = this.chess?.get(sq); return p && this.movable && p.color === this.movable && this.chess.turn() === this.movable; }
  down(e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (this.root.querySelector('.promo, .over')) return;
    const sq = this.sqAt(e.clientX, e.clientY);
    if (!sq || !this.chess) return;
    // a square you can move the picked piece to (or the king onto its own rook: castling)
    const castle = this.sel && this.castleTo(this.sel, sq);
    if (this.sel && sq !== this.sel && (castle || this.chess.moves({ square: this.sel, verbose: true }).some((m) => m.to === sq))) {
      const from = this.sel; this.clearSel(); this.tryMove(from, castle || sq); return;
    }
    if (!this.mine(sq)) { this.clearSel(); return; }
    e.preventDefault();
    const again = this.sel === sq;
    this.select(sq);
    const n = this.els.get(sq);
    if (!n) return;
    const r = this.root.getBoundingClientRect(), size = r.width / 8;
    let moved = false;
    const startX = e.clientX, startY = e.clientY;
    const follow = (ev) => {
      if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 4) return;
      moved = true;
      n.classList.add('drag');
      n.style.transform = `translate(${ev.clientX - r.left - size / 2}px, ${ev.clientY - r.top - size / 2}px)`;
      const over = this.sqAt(ev.clientX, ev.clientY);
      for (const c of Object.values(this.cells)) c.classList.toggle('hover', c.dataset.sq === over && over !== sq);
    };
    const up = (ev) => {
      window.removeEventListener('pointermove', follow);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      n.classList.remove('drag');
      let to = this.sqAt(ev.clientX, ev.clientY);
      to = (to && this.castleTo(sq, to)) || to;
      if (moved && to && to !== sq && this.chess.moves({ square: sq, verbose: true }).some((m) => m.to === to)) {
        // dropped where it goes: no slide back first
        n.style.transition = 'none'; this.place(n, to); requestAnimationFrame(() => { n.style.transition = ''; });
        this.clearSel(); this.tryMove(sq, to, true); return;
      }
      this.place(n, sq);
      for (const c of Object.values(this.cells)) c.classList.remove('hover');
      if (!moved && again) this.clearSel();
    };
    window.addEventListener('pointermove', follow);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }
  async tryMove(from, to) {
    const options = this.chess.moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (!options.length) return;
    let promo = '';
    if (options.length > 1 && options[0].promotion) {
      promo = await this.askPromotion(to, this.chess.turn());
      if (!promo) { this.show(this.chess, { last: this.lastShown, animate: true }); return; }
    }
    this.onMove(from + to + promo);
  }
  askPromotion(to, color) {
    return new Promise((ok) => {
      const [x, y] = this.xy(to);
      const top = y === 0;
      const box = el(`<div class="promo">${['q', 'n', 'r', 'b'].map((t) => `<button type="button" data-t="${t}" aria-label="${PIECE_NAMES[t]}">${pieceSvg(color, t)}</button>`).join('')}</div>`);
      const shade = el('<div class="promo-shade"></div>');
      box.style.left = `${x / 8}%`;
      if (top) box.style.top = '0'; else box.style.bottom = '0';
      if (!top) box.style.flexDirection = 'column-reverse';
      const done = (t) => { box.remove(); shade.remove(); ok(t); };
      box.addEventListener('pointerdown', (e) => e.stopPropagation());
      box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) done(b.dataset.t); });
      shade.addEventListener('pointerdown', (e) => { e.stopPropagation(); done(''); });
      this.root.append(shade, box);
    });
  }
  // arrows: [{ from, to, color }]
  drawArrows(list) {
    this.arrowList = list;
    const c = (sq) => { const [x, y] = this.xy(sq); return [x / 100 + 0.5, y / 100 + 0.5]; };
    this.arrows.innerHTML = list.map((a, i) => {
      const [x1, y1] = c(a.from), [x2, y2] = c(a.to);
      const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
      const ex = x2 - ux * 0.32, ey = y2 - uy * 0.32;
      return `<defs><marker id="ah${i}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="2.6" markerHeight="2.6" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="${a.color}"/></marker></defs>
        <line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="${a.color}" stroke-width="0.17" stroke-linecap="round" marker-end="url(#ah${i})" opacity=".85"/>`;
    }).join('');
  }
  hintSquare(sq) { for (const c of Object.values(this.cells)) c.classList.remove('hint'); if (sq) this.cells[sq]?.classList.add('hint'); }
}

// =====================================================================================
// A game
// =====================================================================================
let G = null;               // the game, as the account (or this browser) has it
let C = null;               // chess.js at the live position
let board = null;
let viewPly = null;          // looking back at an earlier position (null: the live one)
let pollTimer = 0;
let sending = Promise.resolve();
let eyes = null, brain = null;   // Julio's engine, and the bots'
const engines = () => { eyes ||= new Engine(); brain ||= new Engine(); };
let analysis = new Map();    // ply -> promise of { lines } for the position after that many moves
let verdicts = new Map();    // ply (the move that made it) -> { kind, text }
let hintStage = 0, hintPly = -1;
let botBusy = false;
let reviewOn = false;
let lastOpening = '';
let coachText = '', coachVerdict = null;
let overShown = '';
let streak = 0;             // your good moves in a row (against a coached bot)
let cheered = '';           // the game that got its confetti

const turnOf = (n) => (n % 2 === 0 ? 'w' : 'b');
const myTurn = () => G && G.state === 'on' && turnOf(G.moves.length) === G.you;
const opp = () => (G.you === 'w' ? G.black : G.white);
const coached = () => G && G.bot && G.coached;
function sansOf(moves) { const c = new Chess(), out = []; for (const m of moves) { const x = c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); out.push(x.san); } return out; }

function analyze(ply) {
  if (analysis.has(ply)) return analysis.get(ply);
  engines();
  const c = toChess(G.moves.slice(0, ply));
  const p = c.isGameOver() ? Promise.resolve(null) : eyes.search(c.fen(), 'depth 12').then((r) => ({ ...r, top: r.lines[0] || null })).catch(() => null);
  analysis.set(ply, p);
  return p;
}

function openGame(g, fresh = false) {
  clearInterval(homeTimer);
  G = { ...g, moves: [...g.moves] };
  C = toChess(G.moves);
  viewPly = null;
  analysis = new Map(); verdicts = new Map();
  hintStage = 0; hintPly = -1; reviewOn = false; streak = 0; cheered = G.state === 'over' ? G.id : ''; lastOpening = openingOf(sansOf(G.moves)) || '';
  overShown = G.state === 'over' && !fresh ? G.id : '';
  view = 'game';
  renderGame();
  const them = nameOf(opp());
  if (G.state === 'asked') coach(G.asked === G.you ? say('waitingFriend', { them }) : say('askedYou', { them }));
  else if (G.state === 'over') coach(endLine());
  else if (G.bot) coach(G.coached ? (G.moves.length ? say(myTurn() ? 'resume' : 'thinking', { bot: them }) : say(G.you === 'w' ? 'startBot' : 'startBotBlack', { bot: them })) : say('uncoached'));
  else coach(say(myTurn() ? 'startFriend' : 'theirMove', { them }));
  if (G.bot && G.state === 'on') {
    engines();
    eyes.start().catch(() => {}); brain.start().catch(() => {});
    if (!myTurn()) botTurn();
    else if (G.coached) analyze(G.moves.length);
  }
  poll();
}

function renderGame() {
  const node = el(`<div class="game">
    <div class="left">
      <div class="topbar"><button class="btn dark small" data-back><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg><span class="lbl">Games</span></button><span class="title"></span></div>
      <div class="stage">
        <div class="meter" hidden aria-hidden="true"><div class="fill"></div><div class="mid"></div></div>
        <div class="stack">
          <div class="strip" data-side="top"></div>
          <div class="frame"><div class="board-wrap"><div class="squares"></div><div class="pieces"></div><svg class="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg><div class="fx"></div></div><div class="lab files"></div><div class="lab ranks"></div></div>
          <div class="strip" data-side="bottom"></div>
        </div>
      </div>
    </div>
    <div class="side">
      <div class="coach"><span class="julio-can"><img src="${JULIO}" alt="Julio"></span><div class="speech"><div class="nm">Julio<span class="vslot"></span><button class="say-btn" type="button" data-voice aria-label="Julio’s voice">${voiceIcon()}</button></div><div class="txt"></div><div class="acts"></div></div></div>
      <div class="moves"><div class="clip">SCORECARD</div><div class="opening"></div><div class="mlist"></div></div>
      <div class="nav"><button class="btn" data-nav="first" aria-label="First move"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 18l-6-6 6-6M7 6v12"/></svg></button><button class="btn" data-nav="prev" aria-label="Back one move"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg></button><button class="btn" data-nav="next" aria-label="Forward one move"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg></button><button class="btn" data-nav="last" aria-label="Latest move"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 18l6-6-6-6M17 6v12"/></svg></button></div>
      <div class="controls"></div>
    </div>
  </div>`);
  app.replaceChildren(node);
  window.scrollTo(0, 0);
  board = new Board(node.querySelector('.board-wrap'), { onMove: playerMove });
  board.setFlip(G.you === 'b');
  node.addEventListener('click', onGameClick);
  smoothIn(node);
  refresh(false);
}

// draw everything from G (animate: slide the pieces)
function refresh(animate = true) {
  if (view !== 'game' || !board) return;
  const ply = viewPly ?? G.moves.length;
  const shown = viewPly == null ? C : toChess(G.moves.slice(0, ply));
  const lastMove = ply > 0 ? G.moves[ply - 1] : null;
  board.lastShown = lastMove ? [lastMove.slice(0, 2), lastMove.slice(2, 4)] : null;
  board.show(shown, { last: board.lastShown, animate });
  board.movable = viewPly == null && G.state === 'on' && !botBusy ? G.you : null;
  if (viewPly != null || !myTurn()) { board.hintSquare(null); }
  // arrows: Julio's hint, or in a review the better move
  const v = verdicts.get(ply);
  if (reviewOn && v?.best && v.kind !== 'best' && v.kind !== 'good') {
    const prev = toChess(G.moves.slice(0, ply - 1));
    const m = prev.moves({ verbose: true }).find((x) => x.from + x.to + (x.promotion || '') === v.best);
    board.drawArrows(m ? [{ from: m.from, to: m.to, color: '#4fd18b' }] : []);
  } else if (viewPly == null && hintStage === 2 && hintPly === G.moves.length && hintMove) {
    board.drawArrows([{ from: hintMove.slice(0, 2), to: hintMove.slice(2, 4), color: '#3d8bff' }]);
  } else board.drawArrows([]);
  if (viewPly == null && hintStage >= 1 && hintPly === G.moves.length && hintMove) board.hintSquare(hintMove.slice(0, 2));
  strips(shown);
  moveList();
  controls();
  meter();
  const title = app.querySelector('.topbar .title');
  if (title) title.textContent = G.bot ? `${botById(G.bot).name} · ${botById(G.bot).level}` : G.state === 'asked' ? 'Challenge' : 'Friend game';
  overlay();
}

function material(c) {
  const vals = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const start = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
  const have = { w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 } };
  c.board().flat().forEach((p) => { if (p) have[p.color][p.type]++; });
  const taken = { w: [], b: [] };   // what each side has taken
  let score = { w: 0, b: 0 };
  for (const col of ['w', 'b']) {
    const other = col === 'w' ? 'b' : 'w';
    for (const t of ['q', 'r', 'b', 'n', 'p']) {
      const gone = Math.max(0, start[t] - have[other][t]);
      for (let i = 0; i < gone; i++) taken[col].push(other + t);
      score[col] += have[col][t] * vals[t];
    }
  }
  return { taken, diff: score.w - score.b };
}
function strips(shown) {
  const { taken, diff } = material(shown);
  const draw = (where, color) => {
    const strip = app.querySelector(`.strip[data-side="${where}"]`);
    if (!strip) return;
    const side = color === 'w' ? G.white : G.black;
    const mine = color === G.you;
    const active = G.state === 'on' && turnOf(G.moves.length) === color;
    const adv = color === 'w' ? diff : -diff;
    const thinking = active && !mine && G.bot;
    const online = !side.bot && !mine ? home.friends.find((p) => p.name === side.name) : null;
    strip.className = `strip${active ? ' active' : ''}${mine ? ' me' : ''}${thinking && botBusy ? ' thinking' : ''}`;
    strip.innerHTML = `${face(side, online?.online ? '<span class="dot"></span>' : '')}
      <div class="who"><div class="nm">${esc(mine ? (nameOf(side) === 'You' ? 'You' : `${nameOf(side)} (you)`) : nameOf(side))}</div>
        <div class="sub"><span class="taken">${taken[color].map((k) => pieceSvg(k[0], k[1])).join('')}${adv > 0 ? `<span class="plus">+${adv}</span>` : ''}</span>${!taken[color].length && side.bot ? `<span>${esc(botById(side.bot).level)}</span>` : ''}</div></div>
      <span class="turn">${thinking ? '<span class="think"><i></i><i></i><i></i></span><span class="lbl">Thinking</span>' : `<span class="lbl">${mine ? 'Your move' : 'Their move'}</span>`}</span>`;
  };
  const bottom = board.flip ? 'b' : 'w';
  draw('bottom', bottom);
  draw('top', bottom === 'w' ? 'b' : 'w');
}
function moveList() {
  const box = app.querySelector('.mlist');
  if (!box) return;
  const sans = sansOf(G.moves);
  const cur = viewPly ?? G.moves.length;
  let html = '';
  for (let i = 0; i < sans.length; i += 2) {
    const cell = (j) => {
      if (j >= sans.length) return '<span></span>';
      const v = verdicts.get(j + 1), mineMove = turnOf(j) === G.you;
      const dot = v && (mineMove || reviewOn) && v.kind !== 'good' ? `<i class="k-${v.kind}"></i>` : '';
      return `<button type="button" data-ply="${j + 1}" class="${cur === j + 1 ? 'cur' : ''}">${dot}${esc(sans[j])}</button>`;
    };
    html += `<span class="n">${i / 2 + 1}.</span>${cell(i)}${cell(i + 1)}`;
  }
  box.innerHTML = html || `<div class="none">${G.state === 'asked' ? 'The game starts once you both say yes.' : 'No moves yet.'}</div>`;
  const op = openingOf(sans);
  app.querySelector('.opening').textContent = op || '';
  const at = box.querySelector('.cur');
  if (at && viewPly != null) at.scrollIntoView({ block: 'nearest' });
  else if (viewPly == null) box.parentElement.scrollTop = box.parentElement.scrollHeight;
}
function controls() {
  const box = app.querySelector('.controls');
  if (!box) return;
  const b = (k, label, cls = '') => `<button class="btn ${cls}" data-do="${k}"><span class="lbl">${label}</span></button>`;
  let html = '';
  const them = nameOf(opp());
  if (G.state === 'asked') {
    html = G.asked === G.you ? b('abort', 'Call it off') : `${b('yes', 'Play', 'strong')}${b('no', 'No thanks')}`;
  } else if (G.state === 'on') {
    if (G.bot) {
      html = (G.coached ? `${b('hint', hintStage === 1 && hintPly === G.moves.length ? 'Show me' : 'Hint', 'gold')}${b('undo', 'Take back')}` : '') + b('flip', 'Flip') + b('resign', 'Resign', 'red');
    } else {
      if (G.draw && G.draw !== G.you) html += `<div class="banner" style="flex-basis:100%"><span>${esc(say('drawOffered', { them }))}</span>${b('draw', 'Accept', 'small strong')}${b('nodraw', 'No', 'small')}</div>`;
      html += G.moves.length < 2 ? b('abort', 'Call it off') : (G.draw === G.you ? '<button class="btn" disabled><span class="lbl">Draw offered</span></button>' : b('draw', 'Offer a draw'));
      html += b('flip', 'Flip') + b('resign', 'Resign', 'red');
    }
  } else {
    html = b('rematch', 'Rematch', 'strong') + (reviewOn ? '' : b('review', 'Review with Julio', 'green')) + b('flip', 'Flip');
  }
  box.innerHTML = html;
  const hint = box.querySelector('[data-do="hint"], [data-do="undo"]');
  if (hint) box.querySelectorAll('[data-do="hint"], [data-do="undo"]').forEach((x) => { x.disabled = !myTurn() || botBusy || viewPly != null; });
  const undo = box.querySelector('[data-do="undo"]');
  if (undo && !G.moves.some((_, i) => turnOf(i) === G.you)) undo.disabled = true;
  smoothIn(box);
}
function coach(text, verdict = null, acts = '') {
  coachText = text; coachVerdict = verdict;
  const t = app.querySelector('.coach .txt');
  if (!t) return;
  const can = app.querySelector('.julio-can');
  const slot = app.querySelector('.coach .vslot');
  slot.innerHTML = (verdict ? `<span class="verdict v-${verdict}">${{ best: 'Best move', good: 'Good', inaccuracy: 'Inaccuracy', mistake: 'Mistake', blunder: 'Blunder' }[verdict]}</span>` : '')
    + (streak >= 3 ? `<span class="streak">${streak} good moves in a row</span>` : '');
  app.querySelector('.coach .acts').innerHTML = acts;
  // Julio says it, letter by letter, out loud
  stopTalk?.();
  can?.classList.add('talk');
  stopTalk = speak(text, (so) => { t.textContent = so; }, () => can?.classList.remove('talk'));
}
function endLine() {
  const them = nameOf(opp());
  if (G.result === '1/2-1/2') return say(G.bot ? 'draw' : 'friendDraw', { them });
  const won = (G.result === '1-0') === (G.you === 'w');
  if (G.bot) return won ? say(G.bot === 'julio' ? 'winJulio' : 'win', { bot: them }) : say(G.bot === 'julio' ? 'loseJulio' : 'lose', { bot: them });
  return won ? say('friendWin') : say('friendLose', { them });
}
function overlay() {
  const wrap = app.querySelector('.board-wrap');
  wrap.querySelector('.over')?.remove();
  if (G.state !== 'over' || overShown === G.id || viewPly != null) return;
  const won = G.result !== '1/2-1/2' && (G.result === '1-0') === (G.you === 'w');
  const why = { checkmate: 'by checkmate', resigned: G.result && won ? 'They resigned' : 'by resignation', stalemate: 'Stalemate', material: 'Not enough pieces left to mate', repetition: 'The same position three times', fifty: '50 moves without a capture or pawn move', agreed: 'Agreed' }[G.why] || '';
  const title = G.result === '1/2-1/2' ? 'Draw' : won ? 'You won' : `${esc(nameOf(won ? G.you === 'w' ? G.white : G.black : opp()))} won`;
  const sub = G.why === 'checkmate' ? 'By checkmate.' : G.why === 'resigned' ? (won ? `${esc(nameOf(opp()))} resigned.` : 'You resigned.') : `${why}.`;
  const card = el(`<div class="over"><div class="over-card ${G.result === '1/2-1/2' ? 'drawn' : won ? 'won' : 'lost'}">
    <img class="julio" src="${JULIO}" alt="">
    <h3>${title}</h3><p>${esc(sub)} ${esc(endLine())}</p>
    <div class="row-actions"><button class="btn strong" data-do="rematch"><span class="lbl">Rematch</span></button><button class="btn" data-do="review"><span class="lbl">Review</span></button><button class="btn" data-do="look"><span class="lbl">See board</span></button></div>
  </div></div>`);
  wrap.appendChild(card);
  if (won && cheered !== G.id) { cheered = G.id; confetti(); }
}

// confetti over the whole table, for a win
function confetti() {
  if (document.body.classList.contains('calm')) return;
  const cv = el('<canvas class="confetti"></canvas>');
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; ctx.scale(dpr, dpr);
  const colors = ['#f2c230', '#5fd394', '#ff8f80', '#8fb4f5', '#fffaf0', '#b49cf2'];
  const bits = Array.from({ length: 140 }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 200, y: innerHeight * 0.45, vx: (Math.random() - 0.5) * 14, vy: -6 - Math.random() * 12,
    r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.4, w: 6 + Math.random() * 6, h: 4 + Math.random() * 6, c: colors[Math.floor(Math.random() * colors.length)],
  }));
  const start = performance.now();
  const step = (t) => {
    const age = t - start;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const b of bits) {
      b.vy += 0.35; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.r += b.vr;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.globalAlpha = Math.max(0, 1 - age / 2600);
      ctx.fillStyle = b.c; ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h * Math.abs(Math.cos(b.r * 2)) + 1); ctx.restore();
    }
    if (age < 2600) requestAnimationFrame(step); else cv.remove();
  };
  requestAnimationFrame(step);
}

// Julio's meter: how the game stands for you, from his look at the position
function meter() {
  const m = app.querySelector('.meter');
  if (!m) return;
  const show = G.bot && G.coached && G.state !== 'asked';
  m.hidden = !show;
  if (!show) return;
  m.classList.toggle('black', G.you === 'b');
  const ply = viewPly ?? G.moves.length, id = G.id;
  analyze(ply).then((a) => {
    if (!G || G.id !== id || (viewPly ?? G.moves.length) !== ply) return;
    const c = toChess(G.moves.slice(0, ply));
    let you = 50;
    if (c.isCheckmate()) you = c.turn() === G.you ? 0 : 100;
    else if (c.isDraw()) you = 50;
    else if (a?.top) {
      const s = a.top.mate != null ? (a.top.mate > 0 ? 10000 : -10000) : a.top.cp;
      const forMover = winChance(s);
      you = c.turn() === G.you ? forMover : 100 - forMover;
    } else return;
    // the bottom of the tube is your colour, filling up as you do better
    m.querySelector('.fill').style.height = `${Math.max(3, Math.min(97, you))}%`;
  });
}

// ---- moving ----
function applyMove(uci, { mine = false } = {}) {
  let m;
  try { m = C.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch { return null; }
  G.moves.push(uci);
  const over = ending(C);
  if (over) { G.state = 'over'; [G.result, G.why] = over; G.draw = null; }
  else if (G.draw && mine) G.draw = null;
  viewPly = null;
  sound(over ? 'end' : C.inCheck() ? 'check' : m.captured ? 'capture' : 'move');
  if (m.captured) setTimeout(() => board?.burst(m.flags.includes('e') ? m.to[0] + m.from[1] : m.to, m.color === 'w' ? 'b' : 'w'), 180);
  return m;
}
function send(body) {
  const ply = G.moves.length;
  const id = G.id;
  const job = sending.then(() => act('move', { id, ...body })).then((r) => {
    if (!G || G.id !== id) return;
    if (r.game) {
      // what the account has is the game (if it differs, someone else's move got there first)
      if (r.error) { toast(r.error); adopt(r.game); }
      else { G.v = r.game.v; if (r.game.state === 'over' && G.state !== 'over') adopt(r.game); }
    } else if (r.error) { toast(r.error); }
  });
  sending = job.catch(() => {});
  return job;
}
// take the account's copy of the game
function adopt(g) {
  const before = G.moves.length;
  const grew = g.moves.length === before + 1 && g.moves.slice(0, before).join() === G.moves.join();
  const wasOver = G.state === 'over';
  // (Julio's notes on positions that are no longer in this game go)
  let same = 0;
  while (same < Math.min(before, g.moves.length) && G.moves[same] === g.moves[same]) same++;
  for (const k of [...analysis.keys()]) if (k > same) analysis.delete(k);
  for (const k of [...verdicts.keys()]) if (k > same) verdicts.delete(k);
  G = { ...g, moves: [...g.moves] };
  C = toChess(G.moves);
  if (grew) { const last = C.history({ verbose: true }).pop(); sound(G.state === 'over' ? 'end' : C.inCheck() ? 'check' : last?.captured ? 'capture' : 'move'); }
  if (G.state === 'over' && !wasOver) { sound('end'); coach(endLine()); }
  refresh(true);
}

async function playerMove(uci) {
  if (!myTurn() || viewPly != null) return;
  const ply = G.moves.length;
  const san = applyMove(uci, { mine: true });
  if (!san) return;
  hintStage = 0;
  refresh(true);
  send({ move: uci, ply });
  if (G.bot && G.coached) coachMove(ply, uci, san);
  else if (G.state === 'over') coach(endLine());
  if (G.bot && G.state === 'on') botTurn();
  if (!G.bot) poll();
}

async function coachMove(ply, uci, san) {
  const id = G.id;
  const sansNow = sansOf(G.moves);
  const before = await analyze(ply), after = await analyze(ply + 1);
  if (!G || G.id !== id) return;
  if (G.state === 'over') { coach(endLine()); return; }
  const j = judge(before?.top, after?.top, uci);
  if (!j) return;
  const bestSan = before?.top?.move ? (() => { const c = toChess(G.moves.slice(0, ply)); try { return c.move({ from: before.top.move.slice(0, 2), to: before.top.move.slice(2, 4), promotion: before.top.move[4] }).san; } catch { return before.top.move; } })() : '';
  const c = toChess(G.moves.slice(0, ply + 1));
  const threat = threatOf(c, after?.top);
  verdicts.set(ply + 1, { kind: j.kind, best: before?.top?.move });
  streak = j.kind === 'best' || j.kind === 'good' ? streak + 1 : 0;
  if (G.moves.length <= ply + 2) board?.badge(uci.slice(2, 4), j.kind);
  let text;
  if (j.missedMate && j.kind !== 'best') text = say('missedMate', { best: bestSan });
  else if (j.kind === 'blunder' || j.kind === 'mistake') text = say(j.kind, { best: bestSan, threat: threat || `${bestSan} was the move.` });
  else if (j.kind === 'inaccuracy') text = say('inaccuracy', { best: bestSan });
  else {
    const op = openingOf(sansNow);
    if (op && op !== lastOpening && ply < 14) { lastOpening = op; text = say('opening', { name: op }); }
    else if (san.flags.includes('k') || san.flags.includes('q')) text = say('castle');
    else if (san.san.includes('+') && Math.random() < 0.6) text = say('check');
    else text = say(j.kind);
  }
  coach(text, j.kind);
  moveList();
}

async function botTurn() {
  if (!G?.bot || G.state !== 'on' || myTurn() || botBusy) return;
  const id = G.id;
  botBusy = true;
  refresh(false);
  engines();
  const bot = botById(G.bot);
  const started = Date.now();
  let uci = null;
  try { uci = await botMove(bot, toChess(G.moves), brain); } catch { /* none */ }
  // (a person-ish pause, so moves don't appear out of nowhere)
  const wait = 450 + Math.random() * 500 - (Date.now() - started);
  if (wait > 0) await sleep(wait);
  botBusy = false;
  if (!G || G.id !== id || G.state !== 'on' || myTurn() || !uci) { refresh(false); return; }
  const ply = G.moves.length;
  applyMove(uci);
  refresh(true);
  send({ move: uci, ply });
  if (G.state === 'over') { coach(endLine()); return; }
  if (G.coached) {
    // did the bot just leave something? (only worth a nudge if you weren't already winning)
    const now = await analyze(ply + 1), was = await analyze(ply);
    if (!G || G.id !== id || G.moves.length !== ply + 1) return;
    const j = judge(was?.top, now?.top, uci);
    if (j && (j.kind === 'blunder' || j.kind === 'mistake') && j.now < 50 + 25 && 100 - j.now > 62 && j.was > 35) {
      verdicts.set(ply + 1, { kind: j.kind, best: was?.top?.move });
      coach(say('freebie', { bot: bot.name }));
      sound('nudge');
    } else verdicts.set(ply + 1, j ? { kind: j.kind, best: was?.top?.move } : undefined);
  }
}

let hintMove = null;
async function giveHint() {
  if (!myTurn() || !G.coached) return;
  const ply = G.moves.length;
  if (hintPly !== ply) { hintStage = 0; hintPly = ply; }
  const a = await analyze(ply);
  if (!a?.top?.move || G.moves.length !== ply) return;
  hintMove = a.top.move;
  const m = C.moves({ verbose: true }).find((x) => x.from + x.to + (x.promotion || '') === hintMove);
  if (!m) return;
  if (hintStage === 0) {
    hintStage = 1;
    act('hint', { id: G.id }).then((r) => { if (r.game && G?.id === r.game.id) G.v = r.game.v; });
    coach(a.top.mate > 0 ? say('hintMate') : say('hint1', { piece: PIECE_NAMES[m.piece], from: m.from }));
  } else {
    hintStage = 2;
    coach(say('hint2', { piece: PIECE_NAMES[m.piece], Piece: PIECE_NAMES[m.piece][0].toUpperCase() + PIECE_NAMES[m.piece].slice(1), to: m.to }));
  }
  refresh(false);
}

async function takeBack() {
  if (!myTurn() || botBusy) return;
  const r = await act('undo', { id: G.id, ply: G.moves.length });
  if (r.error && !r.game) return toast(r.error);
  if (r.game) {
    G = { ...r.game, moves: [...r.game.moves] }; C = toChess(G.moves);
    for (const k of [...verdicts.keys()]) if (k > G.moves.length) verdicts.delete(k);
    for (const k of [...analysis.keys()]) if (k > G.moves.length) analysis.delete(k);
    hintStage = 0;
    coach(say('undo'));
    refresh(true);
    if (G.coached) analyze(G.moves.length);
  }
}

// ---- Julio goes through a finished game ----
async function review() {
  if (reviewOn) return;
  reviewOn = true;
  controls();
  coach(say('reviewing'));
  engines();
  const id = G.id, n = G.moves.length;
  const tops = [];
  for (let i = 0; i <= n; i++) {
    if (!G || G.id !== id) return;
    const c = toChess(G.moves.slice(0, i));
    if (c.isGameOver()) { tops.push(null); continue; }
    if (!analysis.has(i)) analysis.set(i, eyes.search(c.fen(), 'depth 10').then((r) => ({ ...r, top: r.lines[0] || null })).catch(() => null));
    tops.push((await analysis.get(i))?.top || null);
    if (i % 6 === 0) { const t = app.querySelector('.coach .txt'); if (t) t.textContent = `${say('reviewing').replace('…', '')}… ${Math.round((i / n) * 100)}%`; }
  }
  const counts = { blunder: 0, mistake: 0, inaccuracy: 0, best: 0 };
  let worst = null;
  for (let i = 0; i < n; i++) {
    const before = tops[i], after = tops[i + 1];
    let j;
    if (!after) {
      // the move ended the game: checkmate is the best there is
      j = { kind: toChess(G.moves.slice(0, i + 1)).isCheckmate() ? 'best' : 'good', loss: 0 };
    } else j = judge(before, after, G.moves[i]);
    if (!j) continue;
    verdicts.set(i + 1, { kind: j.kind, best: before?.move });
    if (turnOf(i) === G.you) {
      if (counts[j.kind] !== undefined) counts[j.kind]++;
      if (!worst || j.loss > worst.loss) worst = { ...j, ply: i + 1, best: before?.move };
    }
  }
  const sans = sansOf(G.moves);
  const parts = [];
  if (counts.blunder) parts.push(`${counts.blunder} blunder${counts.blunder > 1 ? 's' : ''}`);
  if (counts.mistake) parts.push(`${counts.mistake} mistake${counts.mistake > 1 ? 's' : ''}`);
  if (counts.inaccuracy) parts.push(`${counts.inaccuracy} inaccurac${counts.inaccuracy > 1 ? 'ies' : 'y'}`);
  let text;
  if (!parts.length) text = n < 10 ? 'Short one. Nothing I’d call a mistake from you.' : `No real mistakes from you. ${counts.best === 1 ? '1 of your moves was' : `${counts.best} of your moves were`} exactly what I’d play.`;
  else {
    text = `You had ${parts.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`;
    if (worst && worst.loss >= 14) {
      const c = toChess(G.moves.slice(0, worst.ply - 1));
      let bestSan = worst.best;
      try { bestSan = c.move({ from: worst.best.slice(0, 2), to: worst.best.slice(2, 4), promotion: worst.best[4] }).san; } catch { /* as written */ }
      text += ` The big one was ${Math.ceil(worst.ply / 2)}${worst.ply % 2 ? '.' : '…'} ${sans[worst.ply - 1]}. ${bestSan} was better.`;
    }
  }
  coach(text, null, worst && worst.loss >= 14 ? `<button class="btn small" data-jump="${worst.ply}"><span class="lbl">Show me</span></button>` : '');
  refresh(false);
}

// ---- looking back ----
function goTo(ply) {
  const n = G.moves.length;
  ply = Math.max(0, Math.min(n, ply));
  viewPly = ply === n ? null : ply;
  refresh(true);
  if (reviewOn && ply > 0) {
    const v = verdicts.get(ply);
    if (v) {
      const sans = sansOf(G.moves.slice(0, ply));
      let bestSan = '';
      if (v.best) { try { bestSan = toChess(G.moves.slice(0, ply - 1)).move({ from: v.best.slice(0, 2), to: v.best.slice(2, 4), promotion: v.best[4] }).san; } catch { bestSan = v.best; } }
      const who = turnOf(ply - 1) === G.you ? 'You' : nameOf(opp());
      const line = { best: `${sans[ply - 1]}. Exactly right.`, good: `${sans[ply - 1]}. Fine move.`, inaccuracy: `${sans[ply - 1]} was a bit loose. ${bestSan} was better.`, mistake: `${sans[ply - 1]} was a mistake. ${bestSan} was the move.`, blunder: `${sans[ply - 1]} was a blunder. ${bestSan} was the move.` }[v.kind];
      coach(`${who}: ${line}`, v.kind);
    }
  }
}

async function onGameClick(e) {
  const t = e.target.closest('[data-back], [data-do], [data-ply], [data-nav], [data-jump], [data-voice]');
  if (!t) return;
  if (t.dataset.voice !== undefined) {
    setVoice(!voiceOn());
    t.innerHTML = voiceIcon();
    if (!voiceOn()) stopTalk?.(); else coach(say('voiceBack'));
    return;
  }
  if (t.dataset.back !== undefined) { stopGame(); await loadHome(); renderHome(); return; }
  if (t.dataset.ply) return goTo(+t.dataset.ply);
  if (t.dataset.jump) return goTo(+t.dataset.jump);
  if (t.dataset.nav) {
    const cur = viewPly ?? G.moves.length;
    return goTo({ first: 0, prev: cur - 1, next: cur + 1, last: G.moves.length }[t.dataset.nav]);
  }
  const what = t.dataset.do;
  if (what === 'flip') { board.setFlip(!board.flip); strips(viewPly == null ? C : toChess(G.moves.slice(0, viewPly))); return; }
  if (what === 'hint') return giveHint();
  if (what === 'undo') return takeBack();
  if (what === 'look') { overShown = G.id; overlay(); return; }
  if (what === 'review') { overShown = G.id; overlay(); return review(); }
  if (what === 'resign') {
    if (!t.dataset.sure) { t.dataset.sure = '1'; t.querySelector('.lbl').textContent = 'Sure?'; t.classList.add('strong'); setTimeout(() => { if (t.isConnected) { delete t.dataset.sure; t.querySelector('.lbl').textContent = 'Resign'; t.classList.remove('strong'); } }, 3000); return; }
    await sending;
    const r = await act('resign', { id: G.id });
    if (r.game) { adopt(r.game); coach(endLine()); } else if (r.error) toast(r.error);
    return;
  }
  if (what === 'abort') {
    const r = await act('abort', { id: G.id });
    if (r.error) return toast(r.error);
    stopGame(); await loadHome(); renderHome(); return;
  }
  if (what === 'yes' || what === 'no') {
    const r = await act('answer', { id: G.id, yes: what === 'yes' });
    if (r.error) return toast(r.error);
    if (r.game) { openGame(r.game, true); return; }
    stopGame(); await loadHome(); renderHome(); return;
  }
  if (what === 'draw' || what === 'nodraw') {
    const r = await act(what, { id: G.id });
    if (r.error) toast(r.error);
    if (r.game) { adopt(r.game); if (r.game.state === 'over') coach(endLine()); }
    return;
  }
  if (what === 'rematch') {
    await sending;
    const r = await act('rematch', { id: G.id });
    if (r.error || !r.game) return toast(r.error || 'Couldn’t start one. Try again.');
    openGame(r.game, true);
  }
}

// friend games: hear their moves (quick while it's their move, slower while it's yours)
function poll() {
  clearTimeout(pollTimer);
  if (view !== 'game' || !G || G.local || !cloud || (G.bot && G.state !== 'asked') || G.state === 'over') return;
  const wait = document.hidden ? 10000 : G.state === 'asked' || !myTurn() ? 1500 : 5000;
  pollTimer = setTimeout(async () => {
    if (view !== 'game' || !G) return;
    const id = G.id;
    await sending;
    const r = await request('GET', null, `?id=${encodeURIComponent(id)}&v=${G.v}`);
    if (G?.id !== id) return;
    if (r.status === 404) { toast('That game is gone.'); stopGame(); await loadHome(); renderHome(); return; }
    // (a move of yours still on its way: the next look will have it)
    if (r.game && r.game.v !== G.v && r.game.moves.length >= G.moves.length) {
      const wasAsked = G.state === 'asked';
      adopt(r.game);
      const them = nameOf(opp());
      if (wasAsked && G.state === 'on') { coach(say('startFriend')); sound('nudge'); }
      else if (G.state === 'on' && myTurn()) coach(G.draw && G.draw !== G.you ? say('drawOffered', { them }) : say('startFriend'));
      else if (G.state === 'on') coach(say('theirMove', { them }));
    }
    poll();
  }, wait);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (view === 'game') poll(); else refreshHome(); } });

function stopGame() {
  clearTimeout(pollTimer);
  eyes?.stop();
  G = null; C = null; board = null; botBusy = false;
}

document.addEventListener('keydown', (e) => {
  if (view !== 'game' || !G || e.target.closest?.('input, textarea')) return;
  const cur = viewPly ?? G.moves.length;
  if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(cur - 1); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); goTo(cur + 1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); goTo(0); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); goTo(G.moves.length); }
  else if (e.key === 'f' && !e.metaKey && !e.ctrlKey) { board.setFlip(!board.flip); strips(viewPly == null ? C : toChess(G.moves.slice(0, viewPly))); }
});

// signed in or out in Julio's: start again with the right games
window.addEventListener('storage', (e) => {
  if (e.key !== 'julios:v1') return;
  const was = me.name, now = site().user?.username || null;
  if (was !== now && view === 'home') loadHome().then(() => renderHome());
});

// ---- ?debug: what the engines are saying, in a corner ----
if (new URLSearchParams(location.search).has('debug')) {
  const pre = el('<pre style="position:fixed;right:8px;top:8px;z-index:99;max-width:30vw;max-height:30vh;pointer-events:none;opacity:.85;overflow:auto;margin:0;padding:8px;font:11px/1.3 monospace;background:#000c;color:#9f9;border-radius:8px;white-space:pre-wrap"></pre>');
  document.body.appendChild(pre);
  window.addEventListener('error', (e) => engineLog.push(`page error: ${e.message}`));
  window.addEventListener('unhandledrejection', (e) => engineLog.push(`rejected: ${e.reason?.message || e.reason}`));
  setInterval(() => { pre.textContent = engineLog.slice(-25).join('\n'); }, 500);
}

// ---- start: ?game=<id> opens that game ----
(async () => {
  await Promise.race([iconsReady, sleep(2500)]);
  await loadHome();
  const q = new URLSearchParams(location.search);
  const want = q.get('game');
  const g = want && home.games.find((x) => x.id === want);
  // (test copies only: ?try=e2e4,e7e5,… starts a game against a bot from those moves, to
  // check a position quickly; &bot= and &as=w|b pick who and which side)
  if (q.has('try') && !/(^|\.)julios\.games$/.test(location.hostname)) {
    const moves = q.get('try').split(',').filter(Boolean);
    try { toChess(moves); } catch { moves.length = 0; }
    const was = cloud; cloud = false;
    const r = localPlay.bot({ bot: botById(q.get('bot') || 'pebble').id, color: q.get('as') === 'b' ? 'b' : 'w', coached: true });
    cloud = was;
    const d = readLocal(), x = d.games.find((y) => y.id === r.game.id);
    x.moves = moves; writeLocal(d);
    openGame({ ...x }, true);
  } else if (g) openGame(g); else renderHome();
})();
