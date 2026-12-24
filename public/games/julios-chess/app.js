// Julio's Chess: the front room (your games, who to play, your friends) and the game itself.
// Signed in, games live with your account (api/chess.js) and friend games are kept in step
// by asking every second or so while it's their move. Signed out, games against the bots are
// kept in this browser. Julio coaches games against the bots; friend games he only watches.
import { Chess } from './chess.js';
import { pieceSvg, PIECE_NAMES } from './pieces.js';
import { Engine, engineLog } from './engine.js';
import { BOTS, botById, botMove } from './bots.js';
import { judge, threatOf, openingOf } from './coach.js';
import { line } from './lines.js';
import { speak, voiceOn, setVoice, preload, audio } from './voice.js';
import { Julio } from './julio.js';
import { sound, moveSound, slideMs, distance } from './sfx.js';

const app = document.getElementById('app');
const inJulios = window.parent !== window;
const JULIO_FACE = './julio-face.webp';

// the site's own settings (its store, in this browser): your name and picture, comfort
const site = () => { try { return JSON.parse(localStorage.getItem('julios:v1')) || {}; } catch { return {}; } };
if (site().calm || matchMedia('(prefers-reduced-motion: reduce)').matches) document.body.classList.add('calm');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const chance = (p) => Math.random() < p;

// ---- corners: Lisse squircles, as everywhere on Julio's. [data-r] (a radius, or "pill") is
// clipped to its squircle; a .btn gets its shape as --lp, for its face and its side ----
let lisse = null;
const lro = new ResizeObserver((es) => es.forEach((e) => lapply(e.target)));
function lapply(n) {
  if (!lisse) return;
  const w = n.offsetWidth, h = n.offsetHeight;
  if (!w || !h) return;
  if (n.classList.contains('btn')) {
    const r = parseFloat(getComputedStyle(n).getPropertyValue('--r')) || 14;
    n.style.setProperty('--lp', lisse.generateClipPath(w, h - 4, { radius: Math.min(r, (h - 4) / 2), smoothing: 0.6 }));
    return;
  }
  const r = n.dataset.r === 'pill' ? Math.min(w, h) / 2 : +n.dataset.r;
  n.style.clipPath = lisse.generateClipPath(w, h, { radius: Math.min(r, w / 2, h / 2), smoothing: 0.6 });
}
function smoothIn(root = document) {
  const all = [...(root.matches?.('[data-r], .btn') ? [root] : []), ...root.querySelectorAll('[data-r], .btn')];
  for (const n of all) { if (!n.__ls) { n.__ls = true; lro.observe(n); } lapply(n); }
}
import('./lisse/path.js').then((m) => { lisse = m; smoothIn(); }).catch(() => {});
new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) smoothIn(n); }).observe(document.body, { childList: true, subtree: true });

// ---- sounds: small wooden taps made here (the Julio's player's mute reaches them) ----
// ---- the games' pictures, for faces (friends' pictures are game icons or their own) ----
let icons = {};
const iconsReady = fetch('/games.json').then((r) => r.json()).then((d) => { icons = Object.fromEntries(d.games.map((g) => [g.slug, g])); }).catch(() => {});

const speaker = () => (voiceOn()
  ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>'
  : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="m16 9 5 6M21 9l-5 6"/></svg>');
const BULB = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21.5h4"/><path d="M12 2.5a6.5 6.5 0 0 0-3.9 11.7c.6.5.9 1.2.9 2V16h6v-.8c0-.8.3-1.5.9-2A6.5 6.5 0 0 0 12 2.5z"/></svg>';
const UNDO = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';
const back = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>';
function face(side, size = 50) {
  const r = Math.round(size * 0.28);
  if (!side) return `<span class="face" data-r="${r}"></span>`;
  if (side.bot) {
    const b = botById(side.bot);
    if (b.julio) return `<span class="face julio-face" data-r="${r}"><img src="${JULIO_FACE}" alt=""></span>`;
    return `<span class="face" data-r="${r}" style="background:${b.color[1]}">${pieceSvg('w', b.piece)}</span>`;
  }
  const mine = side.name && side.name === me.name;
  const s = mine ? site() : null;
  let src = '/avatars/default.webp', bg = '';
  const av = mine ? s.avatar : side.avatar;
  if (av?.game && icons[av.game]) { src = icons[av.game].icon; bg = icons[av.game].color?.[1] || ''; }
  else if (mine && av?.own && s.ownAvatar) src = s.ownAvatar;
  else if (!mine && av?.own) src = `/api/picture?u=${encodeURIComponent(side.name)}&v=${encodeURIComponent(av.own)}`;
  return `<span class="face" data-r="${r}"${bg ? ` style="background:${bg}"` : ''}><img src="${esc(src)}" alt="" onerror="this.src='/avatars/default.webp'"></span>`;
}
const nameOf = (side) => (side?.bot ? botById(side.bot).name : side?.name || 'Someone');

// ---- Julio: one on the screen at a time, with his speech bubble ----
let julio = null;          // the Julio on screen
let stopTalk = null;       // stops what he's saying
let talkPri = -1;          // how much what he's saying matters (a chattier line won't cut it off)
let talkEnd = Promise.resolve();
let talkId = 0;
const TAIL = '<svg class="tail" viewBox="0 0 26 18" aria-hidden="true"><path d="M0 0 H26 C19 4 15 10 11 18 C10 11 6 4 0 0 Z"/></svg>';
function stand(mute = true) {
  return `<div class="bubble-wrap sh"><div class="bubble${mute ? ' has-mute' : ''}" data-r="22"><span class="txt" aria-live="polite"></span>${mute ? `<button class="mute" type="button" data-voice aria-label="Julio’s voice">${speaker()}</button>` : ''}</div>${TAIL}</div>
    <div class="jbox"><canvas class="julio" aria-label="Julio, in his can"></canvas></div>`;
}
function wakeJulio(root) {
  julio?.destroy();
  stopTalk?.(); stopTalk = null; talkPri = -1;
  const cv = root.querySelector('canvas.julio');
  julio = cv ? new Julio(cv) : null;
  if (julio && new URLSearchParams(location.search).get('debug') === 'mouth') julio.holdMouth = true;   // (test copies: hold his mouth open, to look at it)
  cv?.addEventListener('click', () => { julio?.react('poke'); say('poke', {}, { pri: 1 }); });
}
// Julio says something: a key in lines.js (or { text } for words with no clip of their own)
// opts: pri (0 chatter, 1 normal, 2 matters), mood (a reaction to do as he starts)
function say(key, vars = {}, { pri = 1, mood = null } = {}) {
  const l = typeof key === 'string' ? line(key, vars) : key;
  if (!l) return talkEnd;
  if (pri < talkPri) return talkEnd;
  const t = app.querySelector('.bubble .txt');
  if (!t) return talkEnd;
  stopTalk?.();
  const id = ++talkId;
  talkPri = pri;
  if (mood) julio?.react(mood);
  let done;
  const end = new Promise((ok) => { done = ok; });
  talkEnd = end;
  const stop = speak(l, (so) => { t.textContent = so; }, () => { if (talkId === id) talkPri = -1; done(); }, julio);
  stopTalk = () => { stop(); if (talkId === id) talkPri = -1; done(); };
  return end;
}
const shh = () => { stopTalk?.(); talkPri = -1; };

// ---- where games are kept: your account, or (signed out) this browser ----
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
    out += `<rect x="${f * 10}" y="${r * 10}" width="10" height="10" fill="${(rr + ff) % 2 ? '#a3714a' : '#ecd6a8'}"/>`;
    const p = grid[rr][ff];
    if (p) out += pieceSvg(p.color, p.type).replace('<svg ', `<svg x="${f * 10}" y="${r * 10}" width="10" height="10" `);
  }
  return `${out}</svg>`;
}

// =====================================================================================
// The front room
// =====================================================================================
let home = { games: [], friends: [], record: {} };
let view = 'home';
let homeTimer = 0;
let greeted = false;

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
    home = { games: d.games.filter((g) => g.state !== 'over' || Date.now() - g.at < 30 * 864e5), friends: [], record: localRecord(d.games) };
  }
}

function recordLine(r) {
  if (!r || !(r.won + r.lost + r.drawn)) return '';
  return `${r.won} won · ${r.lost} lost${r.drawn ? ` · ${r.drawn} drawn` : ''}`;
}
function gameStatus(g) {
  const them = g.you === 'w' ? g.black : g.white;
  if (g.state === 'asked') return g.asked === g.you ? `<span class="chip" data-r="9">Waiting for ${esc(nameOf(them))}</span>` : '<span class="chip you" data-r="9">Wants to play</span>';
  if (g.state === 'over') {
    if (g.result === '1/2-1/2') return '<span class="chip" data-r="9">Draw</span>';
    const won = (g.result === '1-0') === (g.you === 'w');
    return won ? '<span class="chip win" data-r="9">You won</span>' : '<span class="chip loss" data-r="9">You lost</span>';
  }
  const turn = g.moves.length % 2 === 0 ? 'w' : 'b';
  if (turn === g.you) return '<span class="chip you" data-r="9">Your move</span>';
  return `<span class="chip" data-r="9">${g.bot ? 'Their move' : `${esc(nameOf(them))}’s move`}</span>`;
}
const sides = (pick) => `<div class="seg" role="group" aria-label="Your pieces">${['w', 'random', 'b'].map((c) => `<button type="button" data-side="${c}" aria-pressed="${c === pick}" data-r="12"><span class="sw ${c}"></span><span class="lbl">${{ w: 'White', random: 'Either', b: 'Black' }[c]}</span></button>`).join('')}</div>`;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const movesIn = (g) => (g.moves.length ? `${plural(Math.ceil(g.moves.length / 2), 'move', 'moves')} in` : 'Just started');
// a game you can go back to: a little board on a card
function gameTile(g, i) {
  const them = g.you === 'w' ? g.black : g.white;
  const answer = g.state === 'asked' && g.asked !== g.you;
  const turn = g.moves.length % 2 === 0 ? 'w' : 'b';
  const yours = g.state === 'on' && turn === g.you;
  return `<div class="tile sh" style="--i:${i}"><div class="tile-in${yours ? ' yours' : ''}" data-open="${esc(g.id)}" role="button" tabindex="0" data-r="20">
    <span class="tboard" data-r="12">${miniBoard(g.moves, g.you)}</span>
    <div class="tmeta">${face(them, 30)}<div><div class="nm">${esc(nameOf(them))}</div><div class="sub">${esc(g.bot ? movesIn(g) : `You have ${g.you === 'w' ? 'white' : 'black'}`)}</div></div></div>
    <div class="tstatus">${answer ? `<span class="as"><button class="btn small strong" data-yes="${esc(g.id)}"><span class="lbl">Play</span></button><button class="btn small" data-no="${esc(g.id)}"><span class="lbl">No thanks</span></button></span>` : gameStatus(g)}</div>
  </div></div>`;
}
// how hard a bot is, as six pips
const pips = (n) => `<span class="pips" aria-label="${n} of 6">${[1, 2, 3, 4, 5, 6].map((k) => `<i class="${k <= n ? 'on' : ''}"></i>`).join('')}</span>`;
function botArt(b) {
  return b.julio ? `<img class="art-julio" src="${JULIO_FACE}" alt="">` : pieceSvg('w', b.piece);
}
// a bot, as a card to pick
function botCard(b, i) {
  const rec = home.record[b.id];
  const won = rec?.won || 0;
  return `<div class="card-wrap sh" style="--i:${i}"><button type="button" class="card${pickId === b.id ? ' picked' : ''}" data-bot="${b.id}" data-r="24" style="--c1:${b.color[0]};--c2:${b.color[1]}" aria-pressed="${pickId === b.id}">
    <span class="glow"></span>
    <span class="art" style="--d:${(i * 0.37).toFixed(2)}s">${botArt(b)}</span>
    <span class="ctxt"><span class="nm">${esc(b.name)}</span>${pips(BOTS.indexOf(b) + 1)}<span class="lv">${esc(b.level)}</span></span>
    ${won ? `<span class="beat" data-r="pill" title="Games you’ve won against ${esc(b.name)}">${won} ${won === 1 ? 'win' : 'wins'}</span>` : ''}
  </button></div>`;
}
// a friend, as a card to pick
function friendCard(p, i) {
  return `<div class="card-wrap sh" style="--i:${i}"><button type="button" class="card friend${pickId === 'f:' + p.name ? ' picked' : ''}" data-friend="${esc(p.name)}" data-r="24" aria-pressed="${pickId === 'f:' + p.name}">
    <span class="glow"></span>
    <span class="art pic">${face(p, 74)}${p.online ? '<span class="dot"></span>' : ''}</span>
    <span class="ctxt"><span class="nm">${esc(p.name)}</span><span class="lv">${p.playing ? 'Playing chess' : p.online ? 'Online' : 'Offline'}</span></span>
  </button></div>`;
}
function friendsShelf() {
  if (!cloud) return `<div class="note-card" data-r="20"><p>Sign in and Julio remembers your games. Then you can play your friends here, too.</p>${inJulios ? '<button class="btn strong" data-signin><span class="lbl">Sign in</span></button>' : ''}</div>`;
  if (!home.friends.length) return `<div class="note-card" data-r="20"><p>Add friends on Julio’s and you can play them here.</p>${inJulios ? '<button class="btn" data-signin><span class="lbl">Find friends</span></button>' : ''}</div>`;
  const sorted = [...home.friends].sort((a, b) => (b.playing - a.playing) || (b.online - a.online) || a.name.localeCompare(b.name));
  return `<div class="deck">${sorted.map(friendCard).join('')}</div>`;
}
// the stage: you against whoever you picked, and the button to start
function versus() {
  const friend = pickId?.startsWith('f:') ? home.friends.find((p) => p.name === pickId.slice(2)) : null;
  const b = friend ? null : botById(pickId);
  const side = friend ? 'random' : (localStorage.getItem('julios-chess-side') || 'w');
  const rec = friend ? recordLine(home.record.friends) : recordLine(home.record[b.id]);
  const meSide = { name: me.name || 'You' };
  return `<div class="vs" style="--c1:${b ? b.color[0] : '#9fd6b5'};--c2:${b ? b.color[1] : '#3f8f62'}">
    <div class="fighter you">${face(meSide, 84)}<div class="fn">${esc(me.name || 'You')}</div></div>
    <div class="vs-mark"><span>VS</span></div>
    <div class="fighter them">
      <div class="big-art" data-r="30">${friend ? face(friend, 84) : botArt(b)}</div>
      <div class="fn">${esc(friend ? friend.name : b.name)}</div>
    </div>
    <div class="vs-about">${friend ? (friend.online ? 'Online now' : 'They’ll get your challenge next time they’re on') : esc(b.about)}${rec ? `<span class="rec">${rec}</span>` : ''}</div>
    <div class="vs-go">
      ${sides(side)}
      ${friend ? `<button class="btn big strong go" data-send="${esc(friend.name)}"><span class="lbl">Send challenge</span></button>`
        : `<button class="btn big green go" data-play="${b.id}"><span class="lbl">Play ${esc(b.name)}</span></button>`}
    </div>
    <p class="err"></p>
  </div>`;
}
// faint pieces drifting up behind everything
function drift() {
  const kinds = ['n', 'q', 'p', 'b', 'r', 'k', 'p', 'n', 'b', 'q'];
  return `<div class="drift" aria-hidden="true">${kinds.map((k, i) => `<span style="--x:${(i * 10.3 + 4) % 100}%;--s:${46 + (i * 23) % 50}px;--t:${26 + (i * 7) % 22}s;--dl:-${(i * 5.1).toFixed(1)}s">${pieceSvg(i % 2 ? 'b' : 'w', k)}</span>`).join('')}</div>`;
}
let pickId = null;
function renderHome(keep) {
  view = 'home';
  clearTimeout(pollTimer);
  try { pickId ||= localStorage.getItem('julios-chess-opp') || 'marlowe'; } catch { pickId ||= 'marlowe'; }
  if (pickId.startsWith('f:') && !home.friends.some((p) => p.name === pickId.slice(2))) pickId = 'marlowe';
  if (!pickId.startsWith('f:') && !BOTS.some((b) => b.id === pickId)) pickId = 'marlowe';
  const live = home.games.filter((g) => g.state !== 'over');
  const done = home.games.filter((g) => g.state === 'over').slice(0, 8);
  const tot = Object.entries(home.record).filter(([k]) => k !== 'friends').reduce((a, [, r]) => ({ won: a.won + (r.won || 0), n: a.n + (r.won || 0) + (r.lost || 0) + (r.drawn || 0) }), { won: 0, n: 0 });
  const said = keep ?? null;
  const node = el(`<div class="home">
    ${drift()}
    <header class="top"><h1 class="wordmark">Julio’s <span>Chess</span></h1>
      ${tot.n ? `<div class="stats"><span class="stat" data-r="pill"><b>${tot.won}</b> ${tot.won === 1 ? 'win' : 'wins'}</span><span class="stat" data-r="pill"><b>${tot.n}</b> ${tot.n === 1 ? 'game' : 'games'}</span></div>` : ''}
    </header>
    <section class="arena">
      <div class="stage"><div class="spot"></div>${stand()}</div>
      <div class="vs-wrap sh"><div class="vs-panel" data-r="32">${versus()}</div></div>
    </section>
    <section class="shelf"><h2>Pick your opponent</h2><div class="deck bots">${BOTS.map(botCard).join('')}</div></section>
    ${live.length ? `<section class="shelf"><h2>Your games <span class="count" data-r="pill">${live.length}</span></h2><div class="strip">${live.map(gameTile).join('')}</div></section>` : ''}
    <section class="shelf"><h2>Friends</h2>${friendsShelf()}</section>
    ${done.length ? `<section class="shelf"><h2>Finished</h2><div class="strip small">${done.map(gameTile).join('')}</div></section>` : ''}
    <p class="credits">The bots think with Stockfish, a free chess engine (GPL-3.0). Rules by chess.js. Julio’s voice is made with Kokoro (Apache-2.0). The piece sounds are a recording from the Freesound community.</p>
  </div>`);
  app.replaceChildren(node);
  smoothIn(node);
  wakeJulio(node);
  tilt(node);
  node.addEventListener('click', onHomeClick);
  node.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.tile-in')) { e.preventDefault(); e.target.click(); } });
  if (said) node.querySelector('.bubble .txt').textContent = said;
  else {
    const late = new Date().getHours() >= 23 || new Date().getHours() < 5;
    say(greeted ? 'hello' : late ? 'helloLate' : 'hello', {}, { pri: 1, mood: greeted ? null : 'happy' });
    greeted = true;
  }
  preload(['poke-0', 'poke-1', 'poke-2']);
  clearInterval(homeTimer);
  if (cloud) homeTimer = setInterval(refreshHome, 8000);
}
// cards lean toward the pointer, and tick as you pass over them
function tilt(root) {
  if (document.body.classList.contains('calm')) return;
  root.querySelectorAll('.card, .tile-in').forEach((c) => {
    c.addEventListener('pointerenter', () => { if (c.classList.contains('card')) sound('hover'); });
    c.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      c.style.setProperty('--ry', `${(x * 14).toFixed(2)}deg`); c.style.setProperty('--rx', `${(-y * 12).toFixed(2)}deg`);
      c.style.setProperty('--mx', `${((x + 0.5) * 100).toFixed(1)}%`); c.style.setProperty('--my', `${((y + 0.5) * 100).toFixed(1)}%`);
    });
    c.addEventListener('pointerleave', () => { c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); });
  });
}
// put whoever you picked on the stage
function pick(id) {
  if (pickId === id) return false;
  pickId = id;
  try { localStorage.setItem('julios-chess-opp', id); } catch { /* fine */ }
  app.querySelectorAll('.card').forEach((c) => {
    const on = (c.dataset.bot || 'f:' + c.dataset.friend) === id;
    c.classList.toggle('picked', on); c.setAttribute('aria-pressed', on);
  });
  const panel = app.querySelector('.vs-panel');
  if (panel) {
    panel.innerHTML = versus();
    panel.classList.remove('swap'); void panel.offsetWidth; panel.classList.add('swap');
    smoothIn(panel);
  }
  sound('select');
  return true;
}
async function refreshHome() {
  if (view !== 'home' || document.hidden || app.querySelector('.vs-go [disabled]')) return;
  const before = JSON.stringify([home.games.map((g) => [g.id, g.v, g.state]), home.friends]);
  await loadHome();
  if (view !== 'home') return;
  if (JSON.stringify([home.games.map((g) => [g.id, g.v, g.state]), home.friends]) !== before) {
    const y = window.scrollY;
    renderHome(app.querySelector('.bubble .txt')?.textContent || '');
    window.scrollTo(0, y);
  }
}
function signIn() {
  // the Julio's player bar opens your account panel
  try { window.parent.dispatchEvent(new Event('julios:game-sign-in')); } catch { /* not inside Julio's */ }
}
async function onHomeClick(e) {
  const t = e.target.closest('[data-voice], [data-side], [data-play], [data-send], [data-yes], [data-no], [data-signin], [data-open], [data-bot], [data-friend]');
  if (!t) return;
  if (t.dataset.voice !== undefined) return toggleVoice(t);
  if (t.dataset.signin !== undefined) return signIn();
  if (t.dataset.side) {
    t.parentElement.querySelectorAll('[data-side]').forEach((b) => b.setAttribute('aria-pressed', b === t));
    sound('hover');
    return;
  }
  const sideOf = () => app.querySelector('.vs [data-side][aria-pressed="true"]')?.dataset.side || 'random';
  const err = (text) => { const p = app.querySelector('.vs .err'); if (p) p.textContent = text; };
  if (t.dataset.play) {
    t.disabled = true;
    const b = botById(t.dataset.play), color = sideOf();
    try { localStorage.setItem('julios-chess-side', color); } catch { /* fine */ }
    app.querySelector('.home')?.classList.add('leaving');
    const r = await act('bot', { bot: b.id, color, coached: true });
    if (r.error || !r.game) { t.disabled = false; app.querySelector('.home')?.classList.remove('leaving'); err(r.error || 'Couldn’t start a game. Try again.'); return; }
    return openGame(r.game, true);
  }
  if (t.dataset.send) {
    t.disabled = true;
    const r = await act('challenge', { name: t.dataset.send, color: sideOf() });
    if (r.error || !r.game) { t.disabled = false; err(r.error || 'Couldn’t send it. Try again.'); return; }
    return openGame(r.game, true);
  }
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
  if (t.dataset.bot) {
    if (pick(t.dataset.bot)) {
      const b = botById(t.dataset.bot);
      julio?.lookAt(0.6);
      say(`meet${b.name}`, {}, { pri: 1, mood: b.julio ? 'shock' : 'nod' });
      preload(['start-0', 'start-1', 'start-2']);
    }
    // on a narrow screen the stage is above: bring it into view
    if (innerWidth < 900) app.querySelector('.vs-wrap')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  if (t.dataset.friend) {
    pick('f:' + t.dataset.friend);
    if (innerWidth < 900) app.querySelector('.vs-wrap')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}


function toggleVoice(btn) {
  setVoice(!voiceOn());
  app.querySelectorAll('[data-voice]').forEach((b) => { b.innerHTML = speaker(); });
  if (!voiceOn()) shh(); else say('voiceOn', {}, { pri: 2 });
  void btn;
}

let toastTimer = 0;
function toast(text) {
  document.querySelector('.toast')?.remove();
  const t = el(`<div class="toast sh"><div data-r="14">${esc(text)}</div></div>`);
  document.body.appendChild(t);
  smoothIn(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), 3400);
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
    // right-click: circle a square, or drag to draw an arrow (for your own thinking)
    this.marks = { squares: new Set(), arrows: new Set() };
    root.addEventListener('contextmenu', (e) => e.preventDefault());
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
    if (this.shownFen && this.shownFen !== chess.fen()) { this.marks.squares.clear(); this.marks.arrows.clear(); }
    this.shownFen = chess.fen();
    this.chess = chess;
    this.clearSel();
    const want = new Map();
    chess.board().forEach((row) => row.forEach((p) => { if (p) want.set(p.square, p.color + p.type); }));
    const had = new Map(this.els), next = new Map();
    let slide = 0;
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
      if (best) {
        n = had.get(best); had.delete(best);
        const ms = animate ? slideMs(distance(best, sq)) : 0;
        n.style.transitionDuration = `${ms}ms, 200ms`;
        if (ms) { slide = Math.max(slide, ms); n.classList.add('moving'); setTimeout(() => n.classList.remove('moving'), ms + 30); }
      }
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
    // (a taken piece leaves as the piece taking it arrives)
    for (const [, n] of had) {
      n.style.transitionDuration = '0ms, 80ms';
      n.style.transitionDelay = `0ms, ${Math.max(0, slide - 60)}ms`;
      n.classList.add('gone');
      setTimeout(() => n.remove(), slide + 200);
    }
    this.els = next;
    // (each square says what's on it, for screen readers)
    for (const [sq, c] of Object.entries(this.cells)) {
      const p = chess.get(sq);
      c.setAttribute('aria-label', p ? `${sq}, ${p.color === 'w' ? 'white' : 'black'} ${PIECE_NAMES[p.type]}` : sq);
    }
    for (const c of Object.values(this.cells)) c.classList.remove('last', 'check', 'hint');
    if (last) { this.cells[last[0]]?.classList.add('last'); this.cells[last[1]]?.classList.add('last'); }
    // the piece that just moved settles as it lands
    if (animate && last && slide) {
      const n = this.els.get(last[1]);
      if (n) { n.classList.remove('land'); setTimeout(() => { n.classList.add('land'); setTimeout(() => n.classList.remove('land'), 200); }, slide); }
    }
    if (chess.inCheck()) {
      const k = chess.board().flat().find((p) => p && p.type === 'k' && p.color === chess.turn());
      if (k) this.cells[k.square].classList.add('check');
    }
    this.slide = slide;
  }
  // where a square is on the board, as % of its size: [x, y] of its middle
  centre(sq) { const [x, y] = this.xy(sq); return [x / 8 + 6.25, y / 8 + 6.25]; }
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
  clearMarks() {
    if (!this.marks.squares.size && !this.marks.arrows.size) return;
    this.marks.squares.clear(); this.marks.arrows.clear();
    this.drawArrows(this.arrowList || []);
  }
  markDown(e) {
    const from = this.sqAt(e.clientX, e.clientY);
    if (!from) return;
    e.preventDefault();
    const up = (ev) => {
      window.removeEventListener('pointerup', up);
      if (ev.button !== 2) return;
      const to = this.sqAt(ev.clientX, ev.clientY);
      if (!to) return;
      const set = to === from ? this.marks.squares : this.marks.arrows, key = to === from ? to : from + to;
      if (set.has(key)) set.delete(key); else set.add(key);
      this.drawArrows(this.arrowList || []);
    };
    window.addEventListener('pointerup', up);
  }
  down(e) {
    if (e.button === 2) { this.markDown(e); return; }
    if (e.button !== undefined && e.button !== 0) return;
    this.clearMarks();
    if (this.root.querySelector('.promo')) return;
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
        this.dropped = true;
        this.clearSel(); this.tryMove(sq, to, true); return;
      }
      if (moved && to && to !== sq) sound('nope');
      n.style.transitionDuration = '';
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
      const box = el(`<div class="promo" data-r="12">${['q', 'n', 'r', 'b'].map((t) => `<button type="button" data-t="${t}" aria-label="${PIECE_NAMES[t]}">${pieceSvg(color, t)}</button>`).join('')}</div>`);
      const shade = el('<div class="promo-shade"></div>');
      box.style.left = `${x / 8}%`;
      if (top) box.style.top = '0'; else box.style.bottom = '0';
      if (!top) box.style.flexDirection = 'column-reverse';
      const done = (t) => { box.remove(); shade.remove(); ok(t); };
      box.addEventListener('pointerdown', (e) => e.stopPropagation());
      box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) done(b.dataset.t); });
      shade.addEventListener('pointerdown', (e) => { e.stopPropagation(); done(''); });
      this.root.append(shade, box);
      smoothIn(this.root);
    });
  }
  // arrows: [{ from, to, color }]
  drawArrows(list) {
    this.arrowList = list;
    const c = (sq) => { const [x, y] = this.xy(sq); return [x / 100 + 0.5, y / 100 + 0.5]; };
    const mine = '#e8902c';
    const rings = [...this.marks.squares].map((sq) => { const [x, y] = c(sq); return `<circle cx="${x}" cy="${y}" r=".44" fill="none" stroke="${mine}" stroke-width=".075" opacity=".9"/>`; }).join('');
    const all = [...list, ...[...this.marks.arrows].map((k) => ({ from: k.slice(0, 2), to: k.slice(2, 4), color: mine }))];
    this.arrows.innerHTML = rings + all.map((a, i) => {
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
let analysis = new Map();    // ply -> promise of { lines, top } for the position after that many moves
let verdicts = new Map();    // ply (the move that made it) -> { kind, best }
let hintStage = 0, hintPly = -1, hintMove = null;
let botBusy = false;
let reviewOn = false;
let lastOpening = '';
let overShown = '';
let cheered = '';           // the game that got its confetti
let advice = null;          // arrows Julio is pointing at: { ply, list }
let hold = Promise.resolve();   // the bot waits for this (Julio finishing a thought about your move)
let idleTimer = 0;

const turnOf = (n) => (n % 2 === 0 ? 'w' : 'b');
const myTurn = () => G && G.state === 'on' && turnOf(G.moves.length) === G.you;
const opp = () => (G.you === 'w' ? G.black : G.white);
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
  analysis = new Map(); verdicts = new Map(); advice = null; hold = Promise.resolve();
  hintStage = 0; hintPly = -1; reviewOn = false; cheered = G.state === 'over' ? G.id : ''; lastOpening = openingOf(sansOf(G.moves)) || '';
  overShown = G.state === 'over' && !fresh ? G.id : '';
  view = 'game';
  renderGame();
  if (G.state === 'asked') say(G.asked === G.you ? 'waitingFriend' : 'askedYou');
  else if (G.state === 'over') sayEnd(false);
  else if (G.bot) {
    if (G.moves.length) say('resume');
    else say(G.bot === 'julio' ? 'startJulio' : G.you === 'w' ? 'start' : 'startBlack', {}, { mood: 'nod' });
  } else say(myTurn() ? 'startFriend' : 'theirMove');
  if (G.bot && G.state === 'on') {
    engines();
    eyes.start().catch(() => {}); brain.start().catch(() => {});
    if (!myTurn()) botTurn();
    else if (G.coached) analyze(G.moves.length);
  }
  preload(['good-0', 'good-1', 'best-0', 'youCapture-0', 'youCapture-1', 'check-0']);
  waitForYou();
  poll();
}

function renderGame() {
  const node = el(`<div class="game">
    <div class="board-col">
      <div class="topbar"><button class="btn dark small" data-back>${back}<span class="lbl">Back</span></button></div>
      <div class="stack">
        <div class="plate" data-side="top"></div>
        <div class="frame-wrap"><div class="frame" data-r="18"><div class="board-wrap"><div class="squares"></div><div class="pieces"></div><svg class="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg><div class="fx"></div></div><div class="lab files"></div><div class="lab ranks"></div></div></div>
        <div class="plate" data-side="bottom"></div>
      </div>
    </div>
    <div class="coach">${stand()}<div class="controls"></div></div>
  </div>`);
  app.replaceChildren(node);
  window.scrollTo(0, 0);
  board = new Board(node.querySelector('.board-wrap'), { onMove: playerMove });
  board.setFlip(G.you === 'b');
  node.addEventListener('click', onGameClick);
  smoothIn(node);
  wakeJulio(node);
  julio?.lookAt(window.innerWidth > 900 ? -0.5 : 0);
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
  if (viewPly != null || !myTurn()) board.hintSquare(null);
  // arrows: Julio's hint, what he'd have played, or in a review the better move
  if (advice && advice.ply === ply) board.drawArrows(advice.list);
  else if (viewPly == null && hintStage === 2 && hintPly === G.moves.length && hintMove) board.drawArrows([{ from: hintMove.slice(0, 2), to: hintMove.slice(2, 4), color: '#3d8bff' }]);
  else board.drawArrows([]);
  if (viewPly == null && hintStage >= 1 && hintPly === G.moves.length && hintMove) board.hintSquare(hintMove.slice(0, 2));
  plates(shown);
  controls();
  overlay();
}

function material(c) {
  const vals = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const start = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
  const have = { w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 } };
  c.board().flat().forEach((p) => { if (p) have[p.color][p.type]++; });
  const taken = { w: [], b: [] };   // what each side has taken
  const score = { w: 0, b: 0 };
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
function plates(shown) {
  const { taken, diff } = material(shown);
  const draw = (where, color) => {
    const plate = app.querySelector(`.plate[data-side="${where}"]`);
    if (!plate) return;
    const side = color === 'w' ? G.white : G.black;
    const mine = color === G.you;
    const active = G.state === 'on' && turnOf(G.moves.length) === color;
    const adv = color === 'w' ? diff : -diff;
    const thinking = active && !mine;
    plate.className = `plate${active ? ' active' : ''}${mine ? ' me' : ''}`;
    plate.innerHTML = `${face(side, 38)}<span class="nm">${esc(mine ? 'You' : nameOf(side))}</span>
      <span class="taken">${taken[color].map((k) => pieceSvg(k[0], k[1])).join('')}</span>${adv > 0 ? `<span class="plus">+${adv}</span>` : ''}
      <span class="turn">${thinking ? `<span class="think"><i></i><i></i><i></i></span><span class="lbl">${G.bot ? 'Thinking' : 'Their move'}</span>` : '<span class="lbl">Your move</span>'}</span>`;
    smoothIn(plate);
  };
  const bottom = board.flip ? 'b' : 'w';
  draw('bottom', bottom);
  draw('top', bottom === 'w' ? 'b' : 'w');
}
function controls() {
  const box = app.querySelector('.controls');
  if (!box) return;
  const b = (k, label, cls = '') => `<button class="btn ${cls}" data-do="${k}"><span class="lbl">${label}</span></button>`;
  let html = '';
  if (G.state === 'asked') {
    html = G.asked === G.you ? b('abort', 'Call it off') : `${b('yes', 'Play', 'strong')}${b('no', 'No thanks')}`;
  } else if (viewPly != null && G.state === 'on') {
    html = b('live', 'Back to the game', 'strong');
  } else if (G.state === 'on') {
    if (G.bot) {
      const showMe = hintStage === 1 && hintPly === G.moves.length;
      html = `<button class="btn gold icon wide${showMe ? ' lit' : ''}" data-do="hint" aria-label="${showMe ? 'Show me the move' : 'Hint'}" title="${showMe ? 'Show me' : 'Hint'}">${BULB}</button>`
        + `<button class="btn icon wide" data-do="undo" aria-label="Undo" title="Undo">${UNDO}</button>` + b('resign', 'Give up', 'red');
    }
    else {
      if (G.draw && G.draw !== G.you) html += `<div class="ask"><span>They’re offering a draw.</span>${b('draw', 'Take it', 'small strong')}${b('nodraw', 'No', 'small')}</div>`;
      html += G.moves.length < 2 ? b('abort', 'Call it off') : (G.draw === G.you ? '<button class="btn" disabled><span class="lbl">Draw offered</span></button>' : b('draw', 'Offer a draw'));
      html += b('resign', 'Give up', 'red');
    }
  } else {
    html = b('rematch', 'Play again', 'strong') + (reviewOn ? (viewPly != null ? b('live', 'See the end') : '') : b('review', 'Go over it', 'green'));
  }
  box.innerHTML = html;
  box.querySelectorAll('[data-do="hint"], [data-do="undo"]').forEach((x) => { x.disabled = !myTurn() || botBusy || viewPly != null; });
  const undo = box.querySelector('[data-do="undo"]');
  if (undo && !G.moves.some((_, i) => turnOf(i) === G.you)) undo.disabled = true;
  smoothIn(box);
}

// what Julio says when it's over (and how he takes it)
function sayEnd(react = true) {
  const draw = G.result === '1/2-1/2';
  const won = !draw && (G.result === '1-0') === (G.you === 'w');
  let key, mood;
  if (draw) { key = G.why === 'stalemate' ? 'stalemate' : 'draw'; mood = 'think'; }
  else if (G.bot) {
    if (won) { key = G.bot === 'julio' ? 'winJulio' : 'win'; mood = G.bot === 'julio' ? 'sad' : 'dance'; }
    else if (G.why === 'resigned') { key = 'resigned'; mood = 'nod'; }
    else { key = G.bot === 'julio' ? 'loseJulio' : 'lose'; mood = G.bot === 'julio' ? 'dance' : 'sad'; }
  } else { key = won ? 'friendWin' : 'friendLose'; mood = won ? 'dance' : 'sad'; }
  return say(key, {}, { pri: 2, mood: react ? mood : null });
}
function overlay() {
  const wrap = app.querySelector('.board-wrap');
  wrap.querySelector('.over')?.remove();
  if (G.state !== 'over' || overShown === G.id || viewPly != null) return;
  const draw = G.result === '1/2-1/2';
  const won = !draw && (G.result === '1-0') === (G.you === 'w');
  const title = draw ? 'Draw' : won ? 'You won!' : `${esc(nameOf(opp()))} won`;
  const sub = { checkmate: 'Checkmate.', resigned: won ? `${esc(nameOf(opp()))} gave up.` : 'You gave up.', stalemate: 'Stalemate: no moves, but no check.', material: 'Not enough pieces left to checkmate.', repetition: 'The same position, three times.', fifty: 'Fifty moves without a capture or a pawn move.', agreed: 'You agreed to a draw.' }[G.why] || '';
  const card = el(`<div class="over" title="See the board"><div class="sh"><div class="note" data-r="22"><h3>${title}</h3><p>${sub}</p></div></div></div>`);
  card.addEventListener('click', () => { overShown = G.id; overlay(); });
  wrap.appendChild(card);
  smoothIn(card);
  if (won && cheered !== G.id) { cheered = G.id; confetti(); }
}

// confetti over the whole table, for a win
function confetti() {
  if (document.body.classList.contains('calm')) return;
  const cv = el('<canvas class="confetti"></canvas>');
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; ctx.scale(dpr, dpr);
  const colors = ['#f6c93a', '#67d79b', '#ff9585', '#8fb4f5', '#fffcf4', '#b49cf2'];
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

// ---- moving ----
function applyMove(uci, { mine = false } = {}) {
  let m;
  try { m = C.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch { return null; }
  G.moves.push(uci);
  const over = ending(C);
  if (over) { G.state = 'over'; [G.result, G.why] = over; G.draw = null; }
  else if (G.draw && mine) G.draw = null;
  viewPly = null;
  advice = null;
  moveSound(m, { over: !!over, check: C.inCheck(), delay: landDelay(m) });
  return m;
}
// when a move's piece lands: straight away if it was dragged there, else after its slide
function landDelay(m) {
  const dropped = board?.dropped; if (board) board.dropped = false;
  if (dropped || document.body.classList.contains('calm')) return 0;
  return slideMs(distance(m.from, m.to));
}
function send(body) {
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
  if (grew) { const last = C.history({ verbose: true }).pop(); moveSound(last, { over: G.state === 'over' && !wasOver, check: C.inCheck(), delay: landDelay(last) }); }
  else if (G.state === 'over' && !wasOver) sound('end');
  if (G.state === 'over' && !wasOver) sayEnd();
  refresh(true);
  waitForYou();
}

// it's your move: if you sit there long enough, Julio says something
function waitForYou() {
  clearTimeout(idleTimer);
  if (!G || !myTurn() || !G.bot) return;
  const id = G.id, ply = G.moves.length;
  idleTimer = setTimeout(() => {
    if (G?.id === id && G.moves.length === ply && myTurn() && view === 'game' && !document.hidden) say('idle', {}, { pri: 0, mood: chance(0.5) ? 'think' : null });
  }, 38000 + Math.random() * 15000);
}

async function playerMove(uci) {
  if (!myTurn() || viewPly != null) return;
  const ply = G.moves.length;
  const m = applyMove(uci, { mine: true });
  if (!m) return;
  hintStage = 0;
  clearTimeout(idleTimer);
  refresh(true);
  send({ move: uci, ply });
  if (G.state === 'over') { sayEnd(); return; }
  if (G.bot && G.coached) hold = coachMove(ply, uci, m);
  else hold = Promise.resolve();
  if (G.bot) botTurn();
  else poll();
}

// Julio's take on your move. Resolves when the bot may answer (after he's said his piece,
// if it was something you should see on the board)
async function coachMove(ply, uci, m) {
  const id = G.id;
  const sansNow = sansOf(G.moves);
  // the special moves get their moment straight away
  let quick = null;
  if (m.flags.includes('e')) quick = ['enPassant', {}, 'dance'];
  else if (m.promotion) quick = m.promotion === 'q' ? ['promote', {}, 'happy'] : ['underpromote', { piece: PIECE_NAMES[m.promotion] }, 'shock'];
  const before = await analyze(ply), after = await analyze(ply + 1);
  if (!G || G.id !== id || G.moves.length > ply + 2) return;
  const j = judge(before?.top, after?.top, uci);
  if (!j) { if (quick) say(quick[0], quick[1], { mood: quick[2] }); return; }
  verdicts.set(ply + 1, { kind: j.kind, best: before?.top?.move });
  const bestArrow = () => { const b = before?.top?.move; return b && b !== uci ? [{ from: b.slice(0, 2), to: b.slice(2, 4), color: '#3fae74' }] : []; };
  const c = toChess(G.moves.slice(0, ply + 1));
  const threat = threatOf(c, after?.top);
  const threatArrow = () => (threat?.move ? [{ from: threat.move.slice(0, 2), to: threat.move.slice(2, 4), color: '#e2574a' }] : []);
  const show = (list) => { if (!list.length) return; advice = { ply: ply + 1, list }; refresh(false); };
  // a bad move: Julio says so, points at the board, and the bot waits for him
  if (j.kind === 'blunder' || j.kind === 'mistake' || (j.missedMate && j.kind !== 'best')) {
    show([...bestArrow(), ...threatArrow()]);
    let talk;
    if (j.missedMate) talk = say('missedMate', {}, { pri: 2, mood: 'shock' });
    else if (threat?.mate && j.kind === 'blunder') talk = say('mateThreat', {}, { pri: 2, mood: 'shock' });
    else if (threat?.piece && chance(0.45)) talk = say('threat', { piece: threat.piece }, { pri: 2, mood: 'wince' });
    else talk = say(j.kind, {}, { pri: 2, mood: j.kind === 'blunder' ? 'shock' : 'wince' });
    return Promise.race([talk, sleep(5500)]);
  }
  if (j.kind === 'inaccuracy') {
    show(bestArrow());
    if (quick) { say(quick[0], quick[1], { mood: quick[2] }); return; }
    return Promise.race([say('inaccuracy', {}, { pri: 1, mood: 'think' }), sleep(4500)]);
  }
  // a good one
  if (quick) { say(quick[0], quick[1], { pri: 2, mood: quick[2] }); return; }
  const op = openingOf(sansNow);
  const san = m.san;
  if (op && op !== lastOpening && ply < 14) { lastOpening = op; say('opening', { opening: op }, { mood: 'nod' }); }
  else if (san.includes('+') && chance(0.7)) say('check', {}, { mood: 'happy' });
  else if (m.captured === 'q') say('youCaptureQueen', {}, { pri: 2, mood: 'dance' });
  else if (m.flags.includes('k') || m.flags.includes('q')) say('castle', {}, { mood: 'nod' });
  else if (m.captured && chance(0.4)) say('youCapture', {}, { pri: 0, mood: 'nod' });
  else if (j.kind === 'best' && chance(0.55)) say('best', {}, { pri: 0, mood: chance(0.5) ? 'happy' : 'nod' });
  else if (j.kind === 'good' && chance(0.3)) say('good', {}, { pri: 0, mood: 'nod' });
  else julio?.react('nod');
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
  // (a person-ish pause, so moves don't appear out of nowhere; and Julio finishes his thought)
  const wait = 450 + Math.random() * 500 - (Date.now() - started);
  if (wait > 0) await sleep(wait);
  await Promise.race([hold, sleep(6000)]);
  botBusy = false;
  if (!G || G.id !== id || G.state !== 'on' || myTurn() || !uci) { refresh(false); return; }
  const ply = G.moves.length;
  const m = applyMove(uci);
  refresh(true);
  send({ move: uci, ply });
  waitForYou();
  if (G.state === 'over') { sayEnd(); return; }
  if (!G.coached) return;
  // what Julio thinks of that
  if (m?.captured === 'q') say('loseQueen', {}, { pri: 2, mood: 'shock' });
  else if (C.inCheck() && chance(0.6)) say('inCheck', {}, { pri: 1, mood: 'shock' });
  else if (m?.captured && chance(0.35)) say('theyCapture', {}, { pri: 0, mood: 'wince' });
  // did the bot just leave something? (only worth a nudge if you weren't already winning)
  const now = await analyze(ply + 1), was = await analyze(ply);
  if (!G || G.id !== id || G.moves.length !== ply + 1) return;
  const j = judge(was?.top, now?.top, uci);
  verdicts.set(ply + 1, j ? { kind: j.kind, best: was?.top?.move } : undefined);
  if (j && (j.kind === 'blunder' || j.kind === 'mistake') && j.now < 75 && 100 - j.now > 62 && j.was > 35) {
    say('freebie', {}, { pri: 1, mood: 'think' });
    sound('nudge');
  }
}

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
    if (a.top.mate > 0) say('hintMate', {}, { pri: 2, mood: 'think' });
    else say('hint1', { piece: PIECE_NAMES[m.piece] }, { pri: 2, mood: 'think' });
  } else {
    hintStage = 2;
    say('hint2', {}, { pri: 2, mood: 'nod' });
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
    hintStage = 0; advice = null;
    say('undo', {}, { pri: 1, mood: 'nod' });
    refresh(true);
    waitForYou();
    if (G.coached) analyze(G.moves.length);
  }
}

// ---- Julio goes back through a finished game, and shows you the moment it turned ----
async function review() {
  if (reviewOn) return;
  reviewOn = true;
  controls();
  say('review', {}, { pri: 2, mood: 'think' });
  engines();
  await eyes.start().catch(() => {});
  const id = G.id, n = G.moves.length;
  const tops = [];
  for (let i = 0; i <= n; i++) {
    if (!G || G.id !== id) return;
    const c = toChess(G.moves.slice(0, i));
    if (c.isGameOver()) { tops.push(null); continue; }
    if (!analysis.has(i)) analysis.set(i, eyes.search(c.fen(), 'depth 10').then((r) => ({ ...r, top: r.lines[0] || null })).catch(() => null));
    tops.push((await analysis.get(i))?.top || null);
  }
  let bad = 0, worst = null;
  for (let i = 0; i < n; i++) {
    const before = tops[i], after = tops[i + 1];
    const j = after ? judge(before, after, G.moves[i]) : { kind: toChess(G.moves.slice(0, i + 1)).isCheckmate() ? 'best' : 'good', loss: 0 };
    if (!j) continue;
    verdicts.set(i + 1, { kind: j.kind, best: before?.move });
    if (turnOf(i) === G.you) {
      if (j.kind === 'mistake' || j.kind === 'blunder') bad++;
      if (!worst || j.loss > worst.loss) worst = { ...j, ply: i + 1, best: before?.move, threat: after?.move };
    }
  }
  await talkEnd;
  if (!G || G.id !== id) return;
  if (!worst || worst.loss < 14) { say('reviewGood', {}, { pri: 2, mood: 'happy' }); return; }
  // the moment it turned: the position before your move, with what you played and what was better
  const played = G.moves[worst.ply - 1];
  viewPly = worst.ply - 1;
  advice = { ply: viewPly, list: [{ from: played.slice(0, 2), to: played.slice(2, 4), color: '#e2574a' }, ...(worst.best ? [{ from: worst.best.slice(0, 2), to: worst.best.slice(2, 4), color: '#3fae74' }] : [])] };
  overShown = G.id;
  refresh(true);
  say(bad <= 2 ? 'reviewSome' : 'reviewMany', {}, { pri: 2, mood: 'think' });
}

// ---- looking back (the arrow keys) ----
function goTo(ply) {
  const n = G.moves.length;
  ply = Math.max(0, Math.min(n, ply));
  const was = viewPly ?? n;
  viewPly = ply === n ? null : ply;
  if (ply === was + 1) { const c = toChess(G.moves.slice(0, ply)); const m = c.history({ verbose: true }).pop(); moveSound(m, { check: c.inCheck(), delay: landDelay(m) }); }
  else if (ply !== was) sound('move', { dist: 1 });
  refresh(true);
}

async function onGameClick(e) {
  const t = e.target.closest('[data-back], [data-do], [data-voice]');
  if (!t) return;
  if (t.dataset.voice !== undefined) return toggleVoice(t);
  if (t.dataset.back !== undefined) { stopGame(); await loadHome(); renderHome(); return; }
  const what = t.dataset.do;
  if (what === 'hint') return giveHint();
  if (what === 'undo') return takeBack();
  if (what === 'live') { viewPly = null; advice = null; refresh(true); return; }
  if (what === 'review') { overShown = G.id; overlay(); return review(); }
  if (what === 'resign') {
    if (!t.dataset.sure) {
      t.dataset.sure = '1'; t.querySelector('.lbl').textContent = 'Really?';
      setTimeout(() => { if (t.isConnected) { delete t.dataset.sure; t.querySelector('.lbl').textContent = 'Give up'; } }, 3500);
      return;
    }
    await sending;
    const r = await act('resign', { id: G.id });
    if (r.game) adopt(r.game); else if (r.error) toast(r.error);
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
    if (r.game) adopt(r.game);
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
      const wasAsked = G.state === 'asked', had = G.moves.length;
      adopt(r.game);
      if (wasAsked && G.state === 'on') { say('startFriend', {}, { mood: 'happy' }); sound('nudge'); }
      else if (G.state === 'on' && G.draw && G.draw !== G.you) say('drawOffered', {}, { pri: 2 });
      else if (G.state === 'on' && myTurn() && G.moves.length > had && chance(0.5)) say('friendMoved', {}, { pri: 0, mood: 'nod' });
    }
    poll();
  }, wait);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (view === 'game') poll(); else refreshHome(); } });

function stopGame() {
  clearTimeout(pollTimer); clearTimeout(idleTimer);
  eyes?.stop();
  shh();
  G = null; C = null; board = null; botBusy = false;
}

document.addEventListener('keydown', (e) => {
  if (view !== 'game' || !G || e.target.closest?.('input, textarea')) return;
  const cur = viewPly ?? G.moves.length;
  if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(cur - 1); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); goTo(cur + 1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); goTo(0); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); goTo(G.moves.length); }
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
  setInterval(() => { pre.textContent = `julio ${JSON.stringify(julio?.state())}\n${engineLog.slice(-20).join('\n')}`; }, 300);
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
