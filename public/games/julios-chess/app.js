// Julio's Chess: the front room (your games, who to play, your friends) and the game itself.
// Signed in, games live with your account (api/chess.js) and friend games are kept in step
// by asking every second or so while it's their move. Signed out, games against the bots are
// kept in this browser. Julio coaches games against the bots; friend games he only watches.
import { Chess } from './chess.js';
import { pieceSvg, PIECE_NAMES } from './pieces.js';
import { Engine, engineLog, whiteCp, winChance } from './engine.js';
import { BOTS, botById, botMove, levelOf } from './bots.js';
import { judge, openingOf, explain, danger, gift } from './coach.js';
import { line } from './lines.js';
import { speak, voiceOn, setVoice, preload, audio } from './voice.js';
import { Julio } from './julio.js';
import { sound, moveSound, slideMs, distance, setSfx } from './sfx.js';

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
  // (no data-r: the corner its stylesheet gives it)
  const r = n.dataset.r === 'pill' ? Math.min(w, h) / 2 : n.dataset.r != null ? +n.dataset.r : parseFloat(getComputedStyle(n).borderTopLeftRadius) || 0;
  if (!r) { n.style.clipPath = ''; return; }
  n.style.clipPath = lisse.generateClipPath(w, h, { radius: Math.min(r, w / 2, h / 2), smoothing: 0.6 });
}
// everything with a rounded corner in the stylesheet that isn't marked with data-r
const LZ = '.mute, .crumb, .ib, .plate .turn, .evalbar, .brow, .switch i, .trow i, .lrow, .mr, .mc, .vd, .result, .trow, .woods button, .mi, .sw2, kbd';
const LISSE = `[data-r], .btn, ${LZ}`;
function smoothIn(root = document) {
  const all = [...(root.matches?.(LISSE) ? [root] : []), ...root.querySelectorAll(LISSE)];
  for (const n of all) { if (!n.__ls) { n.__ls = true; lro.observe(n); } lapply(n); }
}
import('./lisse/path.js').then((m) => { lisse = m; smoothIn(); }).catch(() => {});
new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { smoothIn(n); if (n.matches('.seg') || n.querySelector('.seg')) segMount(n.parentElement || n); } }).observe(document.body, { childList: true, subtree: true });

// ---- segmented pickers: one highlight that glides between the choices, like the top nav
// on Julio's. Press a choice and it's picked at once; keep holding and slide, and the
// highlight follows your finger (leaning toward it, a little lifted) and picks where you
// let go. Slide well off the bar first and letting go there changes nothing more. The
// highlight's corner is the bar's corner less the gap around it, so the two stay
// concentric. Each bar is known by its data-seg name, so a bar drawn again picks up
// where the old one was and glides on from there. ----
const SEG = new Map();
const SEG_AWAY = 48, SEG_LEAN = 0.3, SEG_LIFT = 1.06;
const segItems = (bar) => [...bar.querySelectorAll(':scope > button')];
const segOn = (bar) => segItems(bar).find((b) => b.getAttribute('aria-selected') === 'true' || b.getAttribute('aria-checked') === 'true');
function segMount(root = app) {
  root.querySelectorAll('.seg, .vglide').forEach((bar) => {
    const name = bar.dataset.seg;
    const s = SEG.get(name) || { x: 0, w: 0, vx: 0, vw: 0, raf: 0, init: false };
    SEG.set(name, s);
    if (s.bar !== bar) { s.bar = bar; s.held = null; s.lean = 0; s.down = null; }
    let fill = bar.querySelector(':scope > .seg-fill');
    if (!fill) {
      const pad = parseFloat(getComputedStyle(bar).paddingLeft) || 0;
      fill = el(`<i class="seg-fill" aria-hidden="true"><b data-r="${bar.dataset.fr || Math.max(2, +bar.dataset.r - pad)}"></b></i>`);
      bar.prepend(fill);
    }
    s.fill = fill;
    s.y = bar.classList.contains('vglide');
    if (!bar.__seg) { bar.__seg = true; if (!s.y) segWire(bar, s); }
    segAim(s, !s.init);
    s.init = true;
  });
}
// where the highlight should be: the choice under your finger, or the picked one
function segAim(s, snap = false) {
  const bar = s.bar, it = s.held || segOn(bar);
  if (!it || !bar.isConnected) return;
  const tx = s.y ? it.offsetTop : it.offsetLeft + (s.held ? s.lean : 0), tw = s.y ? it.offsetHeight : it.offsetWidth;
  if (s.y) { s.fill.style.left = `${it.offsetLeft}px`; s.fill.style.width = `${it.offsetWidth}px`; s.fill.style.top = '0'; }
  else { s.fill.style.top = `${it.offsetTop}px`; s.fill.style.height = `${it.offsetHeight}px`; }
  s.fill.style.scale = s.down && s.held && !calm() ? String(SEG_LIFT) : '1';
  segItems(bar).forEach((b) => b.classList.toggle('lit', b === it));
  if (snap || calm()) { s.x = tx; s.w = tw; s.vx = s.vw = 0; segDraw(s); return; }
  s.tx = tx; s.tw = tw;
  if (!s.raf) { s.t = performance.now(); s.raf = requestAnimationFrame((t) => segStep(s, t)); }
}
// a spring like the site's (stiffness 500, damping 38), stepped in small slices
function segStep(s, now) {
  let dt = Math.min(0.05, (now - s.t) / 1000);
  s.t = now;
  while (dt > 0) {
    const h = Math.min(dt, 1 / 240);
    s.vx += (500 * (s.tx - s.x) - 38 * s.vx) * h; s.x += s.vx * h;
    s.vw += (500 * (s.tw - s.w) - 38 * s.vw) * h; s.w += s.vw * h;
    dt -= h;
  }
  const settled = Math.abs(s.tx - s.x) < 0.2 && Math.abs(s.vx) < 2 && Math.abs(s.tw - s.w) < 0.2 && Math.abs(s.vw) < 2;
  if (settled) { s.x = s.tx; s.w = s.tw; s.vx = s.vw = 0; }
  segDraw(s);
  s.raf = settled ? 0 : requestAnimationFrame((t) => segStep(s, t));
}
function segDraw(s) {
  if (s.y) { s.fill.style.translate = `0 ${s.x}px`; s.fill.style.height = `${s.w}px`; }
  else { s.fill.style.translate = `${s.x}px 0`; s.fill.style.width = `${s.w}px`; }
}
const calm = () => document.body.classList.contains('calm');
function segWire(bar, s) {
  const spot = (e) => {
    const r = bar.getBoundingClientRect();
    const off = Math.max(r.top - e.clientY, e.clientY - r.bottom, r.left - e.clientX, e.clientX - r.right, 0);
    if (off > SEG_AWAY) return null;
    let best = null;
    for (const b of segItems(bar)) {
      const q = b.getBoundingClientRect(), d = e.clientX < q.left ? q.left - e.clientX : e.clientX > q.right ? e.clientX - q.right : 0;
      if (!best || d < best.d) best = { b, d, q };
    }
    if (!best) return null;
    // lean toward the finger, but never past the bar's ends
    const want = (e.clientX - (best.q.left + best.q.right) / 2) * SEG_LEAN;
    const room = [r.left + 2 - best.q.left, r.right - 2 - best.q.right];
    return { b: best.b, lean: Math.min(Math.max(want, Math.min(room[0], 0)), Math.max(room[1], 0)) };
  };
  let skip = false;
  bar.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const p = spot(e);
    if (!p || p.b.disabled) return;
    s.down = e.pointerId; s.first = p.b; s.held = p.b; s.lean = p.lean;
    try { bar.setPointerCapture(e.pointerId); } catch { /* a tap still works */ }
    // picked on the press, not when you let go
    skip = true;
    if (!(p.b.getAttribute('aria-selected') === 'true' || p.b.getAttribute('aria-checked') === 'true')) p.b.click();
    segAim(s);
  });
  bar.addEventListener('pointermove', (e) => {
    if (e.pointerId !== s.down) return;
    const p = spot(e);
    if (!p) { s.held = null; s.lean = 0; } else { s.held = p.b; s.lean = p.lean; }
    segAim(s);
  });
  const end = (pick) => (e) => {
    if (e.pointerId !== s.down) return;
    const h = s.held;
    s.down = null; s.held = null; s.lean = 0;
    if (pick && h && h !== s.first && !h.disabled) h.click();
    segAim(s);
  };
  bar.addEventListener('pointerup', end(true));
  bar.addEventListener('pointercancel', end(false));
  bar.addEventListener('lostpointercapture', end(false));
  // the press already picked: skip the click the mouse sends after it (keyboard clicks,
  // which carry no pointer, go through)
  bar.addEventListener('click', (e) => { if (skip && e.detail !== 0) { e.stopPropagation(); e.preventDefault(); } skip = false; }, true);
  // arrow keys move along the bar
  bar.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const all = segItems(bar).filter((b) => !b.disabled), i = all.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault(); e.stopPropagation();
    const n = all[(i + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length];
    n.focus(); n.click();
  });
}
addEventListener('resize', () => SEG.forEach((s) => s.bar?.isConnected && segAim(s, true)));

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
  return `<div class="bubble-wrap sh"><div class="bubble${mute ? ' has-mute' : ''}" data-r="22"><span class="txt" aria-live="polite"></span><span class="note-line" hidden></span>${mute ? `<button class="mute" type="button" data-voice aria-label="Julio’s voice">${speaker()}</button>` : ''}</div>${TAIL}</div>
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
function say(key, vars = {}, { pri = 1, mood = null, note = '' } = {}) {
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
  const bub = t.closest('.bubble');
  if (bub) { bub.classList.remove('say'); void bub.offsetWidth; bub.classList.add('say'); }
  // the written why (the moves that show it), under his words once he's said them
  const nt = bub?.querySelector('.note-line');
  if (nt) { nt.textContent = ''; nt.hidden = true; }
  const showNote = () => { if (nt && note && talkId === id) { nt.textContent = note; nt.hidden = false; } };
  const stop = speak(l, (so) => { t.textContent = so; }, () => { showNote(); if (talkId === id) talkPri = -1; done(); }, julio);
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
const DEBUG = new URLSearchParams(location.search).has('debug');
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
let advice = null;
let lastDanger = '';          // arrows Julio is pointing at: { ply, list }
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
  hintStage = 0; hintPly = -1; reviewOn = false; review = null; cheered = G.state === 'over' ? G.id : ''; lastOpening = openingOf(sansOf(G.moves)) || '';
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
  preload(['good-0', 'good-1', 'best-0', 'best-1', 'check-0', 'develop-1', 'center-0']);
  waitForYou();
  poll();
}

// =====================================================================================
// The table. One for the lobby and for a game: the board on the left never moves, the
// panel on the right changes (the way chess.com's /play works), and Julio sits at the top
// of the panel beside his bubble. Opponent above the board, you below it.
// =====================================================================================
const svgI = (d, w = 20, sw = 2.2) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = {
  gear: svgI('M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z', 20, 1.9),
  first: svgI('M17 6l-6 6 6 6M7 6v12'),
  prev: svgI('M15 6l-6 6 6 6'),
  next: svgI('M9 6l6 6-6 6'),
  last: svgI('M7 6l6 6-6 6M17 6v12'),
  flip: svgI('M7 3v18M7 3 3.5 6.5M7 3l3.5 3.5M17 21V3M17 21l-3.5-3.5M17 21l3.5-3.5', 20, 2),
  more: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/></svg>',
  close: svgI('M6 6l12 12M18 6 6 18'),
  back: svgI('M15 18l-6-6 6-6'),
  chev: svgI('m9 6 6 6-6 6', 16, 2.4),
};

// ---- settings, kept in this browser ----
const PREFS = 'julios-chess-prefs';
const DEFAULT_PREFS = { sfx: true, dots: true, coords: true, wood: 'walnut' };
const prefs = (() => { try { return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS) || '{}') }; } catch { return { ...DEFAULT_PREFS }; } })();
const WOODS = [['walnut', 'Walnut', '#ecd6a8', '#a3714a'], ['maple', 'Maple', '#f4e8cf', '#c9a271'], ['meadow', 'Meadow', '#eef0d6', '#7d9a5b']];
function applyPrefs() {
  document.body.classList.toggle('no-dots', !prefs.dots);
  document.body.classList.toggle('no-coords', !prefs.coords);
  document.body.dataset.wood = prefs.wood;
  setSfx(prefs.sfx);
}
function savePrefs() { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch { /* fine */ } applyPrefs(); }
applyPrefs();
const pref = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* fine */ } };

const CREDITS = 'The bots think with Stockfish, a free chess engine (GPL-3.0). Rules by chess.js. Julio’s voice is made with Kokoro (Apache-2.0). The piece sounds are a recording from the Freesound community.';
function mountShell() {
  let node = app.querySelector('.shell');
  if (node) return node;
  node = el(`<div class="shell">
    <header class="bar">
      <button type="button" class="crumb" data-lobby aria-label="Back to the lobby">${ICON.back}<span class="lbl">Lobby</span></button>
      <button type="button" class="wordmark" data-lobby>Julio’s <span>Chess</span></button>
      <button type="button" class="ib gear" data-settings aria-label="Settings" aria-expanded="false" title="Settings">${ICON.gear}</button>
    </header>
    <div class="table">
      <div class="board-col">
        <div class="evalbar" aria-hidden="true"><i></i><span></span></div>
        <div class="stack">
          <div class="plate" data-side="top"></div>
          <div class="frame-wrap"><div class="frame" data-r="18"><div class="board-wrap"><div class="squares"></div><div class="pieces"></div><svg class="arrows" viewBox="0 0 8 8" preserveAspectRatio="none"></svg><div class="fx"></div></div><div class="lab files"></div><div class="lab ranks"></div></div></div>
          <div class="plate" data-side="bottom"></div>
        </div>
      </div>
      <aside class="side"><div class="side-in">
        <div class="coachbox">${stand()}</div>
        <div class="panel" data-r="18"></div>
      </div></aside>
    </div>
    <p class="credits">${CREDITS}</p>
  </div>`);
  app.replaceChildren(node);
  board = new Board(node.querySelector('.board-wrap'), { onMove: (uci) => { if (view === 'game') playerMove(uci); } });
  wakeJulio(node);
  node.addEventListener('click', onTableClick);
  node.addEventListener('change', onTableChange);
  node.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.lrow[data-open]')) { e.preventDefault(); e.target.click(); } });
  node.addEventListener('pointerover', onRowHover);
  node.querySelector('.panel').addEventListener('pointerleave', () => { if (view === 'home' && previewing) { previewing = null; lobbyBoard(); } });
  smoothIn(node);
  return node;
}
// one of the bars above and below the board
function setPlate(where, html, cls = '') {
  const p = app.querySelector(`.plate[data-side="${where}"]`);
  if (!p) return;
  p.className = `plate ${cls}`.trim();
  p.innerHTML = html;
  smoothIn(p);
}
const plateBody = (side, name, extra = '') => `${face(side, 38)}<span class="pn"><span class="nm">${esc(name)}</span>${extra}</span>`;

// ---------- the lobby ----------
const SIDE_NAMES = { w: 'White', random: 'Random', b: 'Black' };
const sideIcon = (c) => (c === 'random' ? `<span class="half">${pieceSvg('w', 'k')}${pieceSvg('b', 'k')}</span>` : pieceSvg(c, 'k'));
const sides = (pick, name = 'sides') => `<div class="sides seg" data-seg="${name}" data-r="14" role="radiogroup" aria-label="Play as">${['w', 'random', 'b'].map((c) => `<button type="button" role="radio" data-side="${c}" aria-checked="${c === pick}" aria-label="${SIDE_NAMES[c]}" title="${SIDE_NAMES[c]}">${sideIcon(c)}</button>`).join('')}</div>`;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const movesIn = (g) => (g.moves.length ? `${plural(Math.ceil(g.moves.length / 2), 'move', 'moves')} in` : 'Just started');
const yourTurn = (g) => g.state === 'on' && (g.moves.length % 2 === 0 ? 'w' : 'b') === g.you;
const waitsOnYou = (g) => yourTurn(g) || (g.state === 'asked' && g.asked !== g.you);
let tab = 'play', pickId = null, previewing = null;

function renderHome({ greet = true } = {}) {
  view = 'home';
  clearTimeout(pollTimer);
  const node = mountShell();
  node.classList.remove('in-game', 'reviewing');
  closePop();
  pickId ||= pref('julios-chess-opp', 'marlowe');
  if (!BOTS.some((b) => b.id === pickId)) pickId = 'marlowe';
  app.querySelector('.board-wrap .over')?.remove();
  previewing = null;
  panelLobby();
  lobbyBoard();
  julio?.lookAt(-0.4);
  if (greet) {
    const late = new Date().getHours() >= 23 || new Date().getHours() < 5;
    say(greeted ? 'hello' : late ? 'helloLate' : 'hello', {}, { pri: 1, mood: greeted ? null : 'happy' });
    greeted = true;
    preload(['poke-0', 'poke-1', 'poke-2']);
  }
  clearInterval(homeTimer);
  if (cloud) homeTimer = setInterval(refreshHome, 8000);
}
function panelLobby() {
  const p = app.querySelector('.panel');
  if (!p) return;
  const waiting = home.games.filter(waitsOnYou).length;
  const tabs = [['play', 'Play', 0], ['games', 'Games', waiting], ['friends', 'Friends', 0]];
  const label = ([, name, n]) => `${name}${n ? `<span class="badge" data-r="pill">${n}</span>` : ''}`;
  // the tab bar stays put (so its highlight can glide); only what's under it is drawn again
  let bar = p.querySelector('.seg[data-seg="tabs"]');
  if (!bar) {
    if (p.querySelector('.game-h')) setTimeout(enterPanel);
    p.innerHTML = `<div class="ph"><div class="tabs seg" data-seg="tabs" data-r="13" role="tablist">${tabs.map((t) => `<button type="button" role="tab" data-tab="${t[0]}" aria-selected="${tab === t[0]}">${label(t)}</button>`).join('')}</div></div>
      <div class="pb"></div><div class="pf"></div>`;
    bar = p.querySelector('.seg[data-seg="tabs"]');
  } else {
    for (const t of tabs) {
      const b = bar.querySelector(`[data-tab="${t[0]}"]`);
      b.setAttribute('aria-selected', String(tab === t[0]));
      if (b.innerHTML !== label(t)) b.innerHTML = label(t);
    }
  }
  const pb = p.querySelector('.pb'), pf = p.querySelector('.pf');
  const was = pb.dataset.tab, keepScroll = was === tab ? pb.scrollTop : 0;
  pb.innerHTML = tab === 'play' ? botList() : tab === 'games' ? gamesList() : friendsList();
  pf.innerHTML = tab === 'play' ? playFoot() : '';
  pf.hidden = tab !== 'play';
  // a new tab slides in from the side it's on
  if (was && was !== tab) {
    const order = tabs.map((t) => t[0]), dir = order.indexOf(tab) > order.indexOf(was) ? 'r' : 'l';
    for (const n of [pb, pf]) { n.classList.remove('in-l', 'in-r'); void n.offsetWidth; n.classList.add(`in-${dir}`); }
  } else if (!was) pb.classList.add('rise');
  pb.dataset.tab = tab;
  smoothIn(p);
  segMount(p);
  pb.scrollTop = keepScroll;
  if (tab === 'play' && !was) pb.querySelector('[aria-checked="true"]')?.scrollIntoView({ block: 'nearest' });
}
function botList() {
  return `<div class="blist vglide" data-seg="bots" data-fr="12" role="radiogroup" aria-label="Who to play">${BOTS.map((b, i) => {
    const rec = recordLine(home.record[b.id]);
    return `<button type="button" class="brow" role="radio" data-bot="${b.id}" aria-checked="${b.id === pickId}" data-r="12" style="--i:${i}">
      ${face({ bot: b.id }, 46)}
      <span class="bt"><span class="nm">${esc(b.name)}</span><span class="sub">${esc(b.about)}</span>${rec ? `<span class="rec">${rec}</span>` : ''}</span>
      <span class="lv"><span class="pips" aria-hidden="true">${[1, 2, 3, 4, 5, 6].map((k) => `<i${k <= i + 1 ? ' class="on"' : ''}></i>`).join('')}</span>${esc(levelOf(b))}</span>
    </button>`;
  }).join('')}</div>`;
}
function playFoot() {
  const b = botById(pickId), side = pref('julios-chess-side', 'w'), coached = pref('julios-chess-coached', '1') !== '0';
  return `<div class="opt"><span class="ol">Play as</span>${sides(side)}</div>
    <label class="opt switch"><span class="ol">Julio coaches<small>${coached ? 'Tips, hints and take-backs' : `No help. Just you and ${esc(b.name)}`}</small></span><input type="checkbox" data-coached ${coached ? 'checked' : ''}><i aria-hidden="true"></i></label>
    <button class="btn big green go" data-play="${b.id}"><span class="lbl">Play ${esc(b.name)}</span></button>
    <p class="err"></p>`;
}
function gameRow(g) {
  const them = g.you === 'w' ? g.black : g.white;
  const answer = g.state === 'asked' && g.asked !== g.you;
  const sub = g.bot ? `${botById(g.bot).level} · ${movesIn(g)}` : `You have ${g.you === 'w' ? 'white' : 'black'} · ${movesIn(g)}`;
  return `<div class="lrow" data-open="${esc(g.id)}" role="button" tabindex="0">
    <span class="mini" data-r="7">${miniBoard(g.moves, g.you)}</span>
    <span class="lt"><span class="nm">${esc(nameOf(them))}</span><span class="sub">${esc(sub)}</span></span>
    <span class="le">${answer ? `<button class="btn small green" data-yes="${esc(g.id)}"><span class="lbl">Play</span></button><button class="btn small" data-no="${esc(g.id)}"><span class="lbl">No</span></button>` : `${gameStatus(g)}${ICON.chev}`}</span>
  </div>`;
}
const group = (title, rows) => `<div class="group"><h3>${title}</h3>${rows}</div>`;
const empty = (text, btn = '') => `<div class="empty"><p>${text}</p>${btn}</div>`;
function gamesList() {
  const live = home.games.filter((g) => g.state !== 'over');
  const done = home.games.filter((g) => g.state === 'over').slice(0, 12);
  if (!live.length && !done.length) return empty('No games yet. Pick someone on Play and your games show up here.', '<button class="btn" data-tab="play"><span class="lbl">Find someone to play</span></button>');
  const mine = live.filter(waitsOnYou), rest = live.filter((g) => !waitsOnYou(g));
  return (mine.length ? group('Your move', mine.map(gameRow).join('')) : '')
    + (rest.length ? group('Their move', rest.map(gameRow).join('')) : '')
    + (done.length ? group('Finished', done.map(gameRow).join('')) : '');
}
function friendRow(p) {
  return `<div class="lrow friend" data-friend="${esc(p.name)}">
    <span class="dotwrap">${face(p, 40)}${p.online ? '<span class="dot"></span>' : ''}</span>
    <span class="lt"><span class="nm">${esc(p.name)}</span><span class="sub">${p.playing ? 'Playing Julio’s Chess' : p.online ? 'Online' : 'Offline'}</span></span>
    <span class="le"><button class="btn small" data-challenge="${esc(p.name)}"><span class="lbl">Challenge</span></button></span>
    <div class="lmore"><span class="ol">Play as</span>${sides('random', 'sides-friend')}<button class="btn green" data-send="${esc(p.name)}"><span class="lbl">Send challenge</span></button><p class="err"></p></div>
  </div>`;
}
function friendsList() {
  if (!cloud) return empty('Sign in and Julio remembers your games. Then you can play your friends here, too.', inJulios ? '<button class="btn green" data-signin><span class="lbl">Sign in</span></button>' : '');
  if (!home.friends.length) return empty('Add friends on Julio’s and you can play them here.', inJulios ? '<button class="btn" data-signin><span class="lbl">Find friends</span></button>' : '');
  const sorted = [...home.friends].sort((a, b) => (b.playing - a.playing) || (b.online - a.online) || a.name.localeCompare(b.name));
  const rec = recordLine(home.record.friends);
  return `${rec ? `<p class="note">You against friends: ${rec}</p>` : ''}${sorted.map(friendRow).join('')}`;
}
// the big board in the lobby: the game you'd start (or, while you point at one of your
// games, that game as it stands)
function lobbyBoard(g = null) {
  if (!board) return;
  board.movable = null;
  board.drawArrows([]);
  board.hintSquare(null);
  if (g) {
    const c = toChess(g.moves), last = g.moves.at(-1);
    board.setFlip(g.you === 'b');
    board.show(c, { last: last ? [last.slice(0, 2), last.slice(2, 4)] : null, animate: true });
    const them = g.you === 'w' ? g.black : g.white;
    setPlate('top', plateBody(them, nameOf(them), g.bot ? `<span class="ps">${esc(levelOf(botById(g.bot)))}</span>` : ''));
    setPlate('bottom', plateBody({ name: me.name || 'You' }, 'You', `<span class="ps">${esc(movesIn(g))}</span>`), 'me');
    return;
  }
  const side = pref('julios-chess-side', 'w'), b = botById(pickId);
  board.setFlip(side === 'b');
  board.show(new Chess(), { animate: true });
  setPlate('top', plateBody({ bot: b.id }, b.name, `<span class="ps">${esc(levelOf(b))}</span>`));
  setPlate('bottom', plateBody({ name: me.name || 'You' }, me.name || 'You'), 'me');
}
function onRowHover(e) {
  if (view !== 'home' || e.pointerType === 'touch') return;
  const row = e.target.closest?.('.lrow[data-open]');
  if (!row || previewing === row.dataset.open) return;
  const g = home.games.find((x) => x.id === row.dataset.open);
  if (!g) return;
  previewing = g.id;
  lobbyBoard(g);
}
function pick(id) {
  if (pickId === id) return false;
  pickId = id;
  keep('julios-chess-opp', id);
  app.querySelectorAll('.brow').forEach((x) => x.setAttribute('aria-checked', x.dataset.bot === id));
  const foot = app.querySelector('.pf');
  if (foot) { foot.innerHTML = playFoot(); smoothIn(foot); }
  lobbyBoard();
  segMount();
  return true;
}
async function refreshHome() {
  if (view !== 'home' || document.hidden || app.querySelector('[data-play][disabled], [data-send][disabled], .lrow.open, .pop')) return;
  const before = JSON.stringify([home.games.map((g) => [g.id, g.v, g.state]), home.friends]);
  await loadHome();
  if (view !== 'home') return;
  if (JSON.stringify([home.games.map((g) => [g.id, g.v, g.state]), home.friends]) !== before) panelLobby();
}
function signIn() {
  // the Julio's player bar opens your account panel
  try { window.parent.dispatchEvent(new Event('julios:game-sign-in')); } catch { /* not inside Julio's */ }
}

// ---------- a game ----------
function enterPanel() {
  const p = app.querySelector('.panel');
  if (!p || document.body.classList.contains('calm')) return;
  p.classList.remove('enter'); void p.offsetWidth; p.classList.add('enter');
  clearTimeout(enterPanel.t); enterPanel.t = setTimeout(() => p.classList.remove('enter'), 700);
}
function renderGame() {
  const node = mountShell();
  const fromHome = !app.querySelector('.panel .game-h');
  node.classList.add('in-game');
  node.classList.toggle('reviewing', reviewOn);
  closePop();
  previewing = null;
  board.setFlip(G.you === 'b');
  julio?.lookAt(-0.5);
  refresh(true);
  if (fromHome) enterPanel();
  window.scrollTo(0, 0);
}

// draw everything from G (animate: slide the pieces)
function refresh(animate = true) {
  if (view !== 'game' || !board || !G) return;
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
  gamePanel();
  overlay();
  evalBar();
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
    const side = color === 'w' ? G.white : G.black;
    const mine = color === G.you;
    const active = G.state === 'on' && viewPly == null && turnOf(G.moves.length) === color;
    const adv = color === 'w' ? diff : -diff;
    const thinking = active && !mine;
    const sub = side.bot ? `<span class="ps">${esc(levelOf(botById(side.bot)))}</span>` : '';
    const cap = `<span class="taken">${taken[color].map((k) => pieceSvg(k[0], k[1])).join('')}${adv > 0 ? `<span class="plus">+${adv}</span>` : ''}</span>`;
    const turn = active ? `<span class="turn">${thinking ? `<span class="think"><i></i><i></i><i></i></span><span class="lbl">${G.bot ? 'Thinking' : 'Their move'}</span>` : '<span class="lbl">Your move</span>'}</span>` : '';
    setPlate(where, `${face(side, 38)}<span class="pn"><span class="nm">${esc(mine ? 'You' : nameOf(side))}</span>${sub}${cap}</span>${turn}`, `${active ? 'active' : ''}${mine ? ' me' : ''}`);
  };
  const bottom = board.flip ? 'b' : 'w';
  draw('bottom', bottom);
  draw('top', bottom === 'w' ? 'b' : 'w');
}

// the moves, as a score sheet: figurines for the pieces, Julio's verdicts beside yours
const VERDICT = { brilliant: ['!!', 'Brilliant'], best: ['★', 'Best move'], good: ['', ''], inaccuracy: ['?!', 'Inaccuracy'], mistake: ['?', 'Mistake'], blunder: ['??', 'Blunder'] };
const fig = (san, col) => esc(san)
  .replace(/^([KQRBN])/, (_, p) => `<i class="fg">${pieceSvg(col, p.toLowerCase())}</i>`)
  .replace(/=([QRBN])/, (_, p) => `=<i class="fg">${pieceSvg(col, p.toLowerCase())}</i>`);
function moveSheet(sans, cur) {
  if (!sans.length) {
    const what = G.state === 'asked' ? (G.asked === G.you ? `Waiting for ${esc(nameOf(opp()))} to say yes.` : `${esc(nameOf(opp()))} wants a game.`)
      : G.state === 'over' ? 'No moves were played.' : myTurn() ? 'Your move. Drag a piece, or tap it and then a square.' : `${esc(nameOf(opp()))} moves first.`;
    return `<p class="nomoves">${what}</p>`;
  }
  let out = '';
  for (let i = 0; i < sans.length; i += 2) {
    const cell = (k) => {
      if (k >= sans.length) return '<span class="mc"></span>';
      const ply = k + 1, col = turnOf(k), v = verdicts.get(ply);
      const showV = v && VERDICT[v.kind]?.[0] && (reviewOn || (col === G.you && v.kind !== 'best'));
      return `<button type="button" class="mc${ply === cur ? ' cur' : ''}" data-ply="${ply}">${fig(sans[k], col)}${showV ? `<span class="vd ${v.kind}" title="${VERDICT[v.kind][1]}">${VERDICT[v.kind][0]}</span>` : ''}</button>`;
    };
    out += `<div class="mr"><span class="no">${i / 2 + 1}.</span>${cell(i)}${cell(i + 1)}</div>`;
  }
  return `<div class="sheet">${out}</div>`;
}
const RESULT_WORDS = { checkmate: 'by checkmate', resigned: 'by resignation', stalemate: 'by stalemate', material: 'not enough pieces left', repetition: 'by repetition', fifty: 'by the fifty-move rule', agreed: 'by agreement' };
function gamePanel() {
  const p = app.querySelector('.panel');
  if (!p) return;
  const n = G.moves.length, cur = viewPly ?? n;
  const sans = sansOf(G.moves);
  const b = G.bot ? botById(G.bot) : null;
  const opening = openingOf(sans.slice(0, Math.max(cur, 1))) || '';
  const mode = G.bot ? (G.coached ? 'Julio coaching' : 'On your own') : 'Friend game';
  let line2 = opening;
  if (review?.busy) line2 = `Julio is going over the game… ${Math.round((review.done / (n + 1)) * 100)}%`;
  else if (review?.acc) line2 = `Accuracy: you ${review.acc.you}, ${esc(nameOf(opp()))} ${review.acc.them}`;
  const ended = G.state === 'over';
  const draw = G.result === '1/2-1/2', won = !draw && (G.result === '1-0') === (G.you === 'w');
  const resultLine = ended ? `<div class="result ${draw ? 'drew' : won ? 'won' : 'lost'}">${draw ? 'Draw' : won ? 'You won' : `${esc(nameOf(opp()))} won`} <span>${RESULT_WORDS[G.why] || ''}</span></div>` : '';
  const keepScroll = p.querySelector('.pb')?.scrollTop;
  p.innerHTML = `<div class="ph game-h">
      <div class="gt"><span class="nm">${b ? esc(b.name) : esc(nameOf(opp()))}</span><span class="chip" data-r="8">${mode}</span></div>
      <div class="gs">${line2 || '&nbsp;'}</div>
    </div>
    <div class="pb moves">${moveSheet(sans, cur)}${resultLine}</div>
    <div class="nav">
      <button type="button" class="ib" data-go="first" aria-label="First move" title="First move (↑)" ${cur === 0 ? 'disabled' : ''}>${ICON.first}</button>
      <button type="button" class="ib" data-go="prev" aria-label="Previous move" title="Previous move (←)" ${cur === 0 ? 'disabled' : ''}>${ICON.prev}</button>
      <button type="button" class="ib" data-go="next" aria-label="Next move" title="Next move (→)" ${cur === n ? 'disabled' : ''}>${ICON.next}</button>
      <button type="button" class="ib" data-go="last" aria-label="Last move" title="Last move (↓)" ${cur === n ? 'disabled' : ''}>${ICON.last}</button>
      <span class="sp"></span>
      <button type="button" class="ib" data-do="flip" aria-label="Flip the board" title="Flip the board (F)">${ICON.flip}</button>
      <button type="button" class="ib" data-more aria-label="More" title="More" aria-expanded="false">${ICON.more}</button>
    </div>
    <div class="pf acts">${actions()}</div>`;
  smoothIn(p);
  const pb = p.querySelector('.pb');
  if (keepScroll != null) pb.scrollTop = keepScroll;
  const curEl = pb.querySelector('.mc.cur');
  if (curEl) { const r = curEl.getBoundingClientRect(), q = pb.getBoundingClientRect(); if (r.top < q.top || r.bottom > q.bottom) pb.scrollTop += r.top - q.top - q.height / 2; }
  else if (cur === n) pb.scrollTop = pb.scrollHeight;
  // what's new since the last time: the move just played, and verdicts just in
  if (sheetFor === G.id && n > sheetN) p.querySelector(`.mc[data-ply="${n}"]`)?.classList.add('new');
  p.querySelectorAll('.mc').forEach((c) => {
    const vd = c.querySelector('.vd'), k = `${G.id}:${c.dataset.ply}:${vd?.className}`;
    if (vd && sheetFor === G.id && !vdShown.has(k)) vd.classList.add('vnew');
    if (vd) vdShown.add(k);
  });
  sheetFor = G.id; sheetN = n;
  p.querySelectorAll('[data-do="hint"], [data-do="undo"]').forEach((x) => { x.disabled = !myTurn() || botBusy || viewPly != null; });
  const undo = p.querySelector('[data-do="undo"]');
  if (undo && !G.moves.some((_, i) => turnOf(i) === G.you)) undo.disabled = true;
}
let sheetFor = '', sheetN = 0;
const vdShown = new Set();
const giveUp = () => (Date.now() - sureAt < 4000 ? 'Really give up?' : 'Give up');
function actions() {
  const b = (k, label, cls = '', extra = '') => `<button class="btn ${cls}" data-do="${k}" ${extra}><span class="lbl">${label}</span></button>`;
  if (G.state === 'asked') return G.asked === G.you ? b('abort', 'Call it off') : `${b('yes', 'Play', 'green')}${b('no', 'No thanks')}`;
  if (G.state === 'on' && viewPly != null) return b('live', 'Back to the game', 'strong');
  if (G.state === 'on') {
    if (G.bot) {
      if (!G.coached) return b('resign', giveUp(), 'red');
      const showMe = hintStage === 1 && hintPly === G.moves.length;
      return `<button class="btn gold icon wide${showMe ? ' lit' : ''}" data-do="hint" aria-label="${showMe ? 'Show me the move' : 'Hint'}" title="${showMe ? 'Show me the move' : 'Hint'}">${BULB}</button>`
        + `<button class="btn icon wide" data-do="undo" aria-label="Take back" title="Take back">${UNDO}</button>${b('resign', giveUp(), 'red')}`;
    }
    let h = '';
    if (G.draw && G.draw !== G.you) h += `<div class="ask"><span>${esc(nameOf(opp()))} offers a draw.</span>${b('draw', 'Accept', 'small green')}${b('nodraw', 'Decline', 'small')}</div>`;
    h += G.moves.length < 2 ? b('abort', 'Call it off') : (G.draw === G.you ? '<button class="btn" disabled><span class="lbl">Draw offered</span></button>' : b('draw', 'Offer a draw'));
    return h + b('resign', giveUp(), 'red');
  }
  // over
  if (review?.keys?.length) return `${b('key', `Next key moment <small>${(review.at ?? -1) + 2 > review.keys.length ? 1 : (review.at ?? -1) + 2}/${review.keys.length}</small>`, 'strong')}${b('rematch', 'Rematch')}${b('lobby', 'New game')}`;
  if (review?.busy) return `${b('rematch', 'Rematch')}${b('lobby', 'New game')}`;
  if (review) return `${b('rematch', 'Rematch', 'green')}${b('lobby', 'New game')}`;
  return `${b('review', 'Review the game', 'green')}${b('rematch', 'Rematch')}`;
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
// the end: a card laid over the board, with what to do next
function overlay() {
  const wrap = app.querySelector('.board-wrap');
  wrap?.querySelector('.over')?.remove();
  if (!G || G.state !== 'over' || overShown === G.id || viewPly != null) return;
  const draw = G.result === '1/2-1/2';
  const won = !draw && (G.result === '1-0') === (G.you === 'w');
  const title = draw ? 'Draw' : won ? 'You won!' : `${esc(nameOf(opp()))} won`;
  const sub = { checkmate: 'Checkmate.', resigned: won ? `${esc(nameOf(opp()))} gave up.` : 'You gave up.', stalemate: 'Stalemate: no legal moves, but no check.', material: 'Not enough pieces left to checkmate.', repetition: 'The same position came up three times.', fifty: 'Fifty moves without a capture or a pawn move.', agreed: 'You agreed to a draw.' }[G.why] || '';
  const mine = { name: me.name || 'You' };
  const score = draw ? '½ – ½' : won ? '1 – 0' : '0 – 1';
  const card = el(`<div class="over"><div class="card" data-r="20" role="dialog" aria-label="${title}">
      <button type="button" class="ib x" data-do="closeover" aria-label="Close">${ICON.close}</button>
      <h3>${title}</h3><p>${sub}</p>
      <div class="vs">${face(mine, 56)}<b>${score}</b>${face(opp(), 56)}</div>
      <div class="acts">${G.bot || true ? '<button class="btn green" data-do="review"><span class="lbl">Review the game</span></button>' : ''}<button class="btn" data-do="rematch"><span class="lbl">Rematch</span></button><button class="btn" data-do="lobby"><span class="lbl">New game</span></button></div>
    </div></div>`);
  card.addEventListener('click', (e) => { if (e.target === card) { overShown = G.id; overlay(); } });
  wrap.appendChild(card);
  smoothIn(card);
  if (won && cheered !== G.id) { cheered = G.id; confetti(); }
}
// the bar beside the board in a review: how the game stood at the move you're looking at
function evalBar() {
  const bar = app.querySelector('.evalbar');
  if (!bar) return;
  const on = !!review?.evals && view === 'game';
  app.querySelector('.shell')?.classList.toggle('reviewing', on);
  if (!on) return;
  const ply = viewPly ?? G.moves.length;
  const cp = review.evals[ply] ?? 0;
  const white = winChance(cp);
  bar.classList.toggle('flipped', board.flip);
  bar.querySelector('i').style.height = `${white}%`;
  const mate = Math.abs(cp) >= 9000;
  const txt = Math.abs(cp) >= 10000 ? (cp > 0 ? '1-0' : '0-1') : mate ? `M${Math.max(1, Math.round((10000 - Math.abs(cp)) / 10))}` : (Math.abs(cp) / 100).toFixed(1);
  const s = bar.querySelector('span');
  s.textContent = cp === 0 ? '0.0' : txt;
  s.className = cp >= 0 ? 'w' : 'b';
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

// Julio's take on your move, like a coach beside you: what it does, or what it gives away,
// and why (the moves that show it go in a note under his words). Resolves when the bot may
// answer (after he's said his piece, if it was something you should see on the board)
async function coachMove(ply, uci, m) {
  const id = G.id;
  const sansNow = sansOf(G.moves);
  const before = await analyze(ply), after = await analyze(ply + 1);
  if (!G || G.id !== id || G.moves.length > ply + 2) return;
  const j = judge(before?.top, after?.top, uci);
  const fenBefore = toChess(G.moves.slice(0, ply)).fen();
  const ex = (() => { try { return explain(fenBefore, uci, before?.top, after?.top, j); } catch { return null; } })() || { key: j?.kind || 'good' };
  if (!j) { if (['enPassant', 'promote', 'underpromote', 'castle'].includes(ex.key)) say(ex.key, ex.vars, { mood: 'happy' }); return; }
  verdicts.set(ply + 1, { kind: j.kind, best: before?.top?.move, ex });
  const bestArrow = () => { const b = before?.top?.move; return b && b !== uci ? [{ from: b.slice(0, 2), to: b.slice(2, 4), color: '#3fae74' }] : []; };
  const threatArrow = () => (after?.top?.move && ['hung', 'hungMoved', 'allowsMate'].includes(ex.key) ? [{ from: after.top.move.slice(0, 2), to: after.top.move.slice(2, 4), color: '#e2574a' }] : []);
  const show = (list) => { if (!list.length) return; advice = { ply: ply + 1, list }; refresh(false); };
  const note = ex.note || '';
  // a bad move: Julio says what went wrong, points at the board, and the bot waits for him
  if (j.kind === 'blunder' || j.kind === 'mistake' || (j.missedMate && j.kind !== 'best')) {
    show([...bestArrow(), ...threatArrow()]);
    return Promise.race([say(ex.key, ex.vars, { pri: 2, mood: j.kind === 'blunder' ? 'shock' : 'wince', note }), sleep(7000)]);
  }
  if (j.kind === 'inaccuracy') {
    show(bestArrow());
    return Promise.race([say(ex.key, ex.vars, { pri: 1, mood: 'think', note }), sleep(5500)]);
  }
  // a good one: the opening's name the first time it's clear, then what the move does
  const op = openingOf(sansNow);
  if (op && op !== lastOpening && ply < 14) { lastOpening = op; say('opening', { opening: op }, { mood: 'nod' }); return; }
  const k = ex.key;
  const always = ['wins', 'fork', 'castle', 'checkWins', 'threatens', 'promote', 'underpromote', 'enPassant'];
  if (always.includes(k)) say(k, ex.vars, { pri: 1, mood: k === 'fork' || k === 'wins' || k === 'enPassant' ? 'dance' : 'happy', note });
  else if (['develop', 'center', 'earlyQueen'].includes(k) && chance(k === 'earlyQueen' ? 0.8 : 0.45)) say(k, ex.vars, { pri: 0, mood: k === 'earlyQueen' ? 'think' : 'nod' });
  else if (k === 'check' && chance(0.5)) say('check', {}, { pri: 0, mood: 'happy' });
  else if (k === 'best' && chance(0.4)) say('best', {}, { pri: 0, mood: chance(0.5) ? 'happy' : 'nod' });
  else if (k === 'good' && chance(0.2)) say('good', {}, { pri: 0, mood: 'nod' });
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
  // what Julio thinks of that, and whether you're in trouble or they slipped
  let spoke = false;
  if (m?.captured === 'q') { say('loseQueen', {}, { pri: 2, mood: 'shock' }); spoke = true; }
  const now = await analyze(ply + 1), was = await analyze(ply);
  if (!G || G.id !== id || G.moves.length !== ply + 1) return;
  const j = judge(was?.top, now?.top, uci);
  verdicts.set(ply + 1, j ? { kind: j.kind, best: was?.top?.move } : undefined);
  const fen = C.fen();
  // they left something: say what, not where (finding it is the fun part)
  if (j && (j.kind === 'blunder' || j.kind === 'mistake') && j.now < 75 && j.was > 30) {
    const g = (() => { try { return gift(fen, now?.top); } catch { return null; } })();
    if (g) { say('freebie', g, { pri: 1, mood: 'think' }); sound('nudge'); return; }
  }
  if (spoke) return;
  if (now?.top?.mate != null && now.top.mate < 0 && now.top.mate >= -2) { say('mateThreat', {}, { pri: 2, mood: 'shock' }); return; }
  const d = (() => { try { return danger(fen); } catch { return null; } })();
  if (d && d.square !== lastDanger) { lastDanger = d.square; say('underAttack', { piece: d.piece }, { pri: 1, mood: 'wince', note: `Your ${d.piece} on ${d.square} can be taken.` }); return; }
  if (C.inCheck() && chance(0.5)) say('inCheck', {}, { pri: 1, mood: 'shock' });
  else if (m?.captured && chance(0.3)) say('theyCapture', {}, { pri: 0, mood: 'wince' });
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

// ---- the review: Julio reads the whole game, gives every move a verdict, scores both
// sides, and walks you through the moments that mattered ----
let sureAt = 0;             // when you first pressed Give up
let review = null;          // { busy, done, evals: [white cp after n moves], keys: [ply], at, acc: { you, them } }
const accOf = (loss) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
async function startReview() {
  if (review) return;
  review = { busy: true, done: 0 };
  reviewOn = true;
  overShown = G.id;
  overlay();
  gamePanel();
  say('review', {}, { pri: 2, mood: 'think' });
  engines();
  await eyes.start().catch(() => {});
  const id = G.id, n = G.moves.length;
  const tops = [];
  for (let i = 0; i <= n; i++) {
    if (!G || G.id !== id) return;
    const c = toChess(G.moves.slice(0, i));
    if (c.isGameOver()) tops.push(c.isCheckmate() ? { mate: 0, cp: null, over: true, turn: c.turn() } : { cp: 0, mate: null, over: true });
    else {
      if (!analysis.has(i)) analysis.set(i, eyes.search(c.fen(), 'depth 11').then((r) => ({ ...r, top: r.lines[0] || null })).catch(() => null));
      tops.push((await analysis.get(i))?.top || null);
    }
    review.done = i + 1;
    if (view === 'game' && G?.id === id) { const s = app.querySelector('.game-h .gs'); if (s) s.textContent = `Julio is going over the game… ${Math.round((review.done / (n + 1)) * 100)}%`; }
  }
  if (!G || G.id !== id) return;
  // the bar: White's view of each position
  review.evals = tops.map((t, i) => {
    if (!t) return 0;
    if (t.over) return t.mate === 0 ? (turnOf(i) === 'w' ? -10000 : 10000) : 0;
    return whiteCp(t, turnOf(i));
  });
  const losses = { w: [], b: [] };
  for (let i = 0; i < n; i++) {
    const before = tops[i], after = tops[i + 1];
    let j;
    if (after?.over) j = { kind: after.mate === 0 ? 'best' : 'good', loss: 0 };
    else j = judge(before?.over ? null : before, after, G.moves[i]);
    if (!j) continue;
    let ex = null;
    if (turnOf(i) === G.you && ['inaccuracy', 'mistake', 'blunder'].includes(j.kind)) { try { ex = explain(toChess(G.moves.slice(0, i)).fen(), G.moves[i], before, after?.over ? null : after, j); } catch { /* just the verdict */ } }
    verdicts.set(i + 1, { kind: j.kind, best: before?.move, loss: j.loss, ex });
    losses[turnOf(i)].push(j.loss);
  }
  const avg = (a) => (a.length ? Math.round(a.reduce((s, l) => s + accOf(l), 0) / a.length) : 100);
  const them = G.you === 'w' ? 'b' : 'w';
  review.acc = { you: avg(losses[G.you]), them: avg(losses[them]) };
  // the moments that mattered: your moves that cost you, in order
  review.keys = [...verdicts.entries()].filter(([ply, v]) => turnOf(ply - 1) === G.you && ['inaccuracy', 'mistake', 'blunder'].includes(v.kind)).map(([ply]) => ply).sort((a, b) => a - b);
  review.at = -1;
  review.busy = false;
  await talkEnd;
  if (!G || G.id !== id || view !== 'game') return;
  const bad = review.keys.filter((p) => ['mistake', 'blunder'].includes(verdicts.get(p).kind)).length;
  refresh(false);
  if (!review.keys.length) { say('reviewGood', {}, { pri: 2, mood: 'happy' }); return; }
  await say(bad <= 2 ? 'reviewSome' : 'reviewMany', {}, { pri: 2, mood: 'think' });
  if (G?.id === id && view === 'game' && review.at === -1) keyMoment(0);
}
// one of the moments: the position before your move, what you played (red) and what was better (green)
function keyMoment(k) {
  if (!review?.keys?.length) return;
  k = ((k % review.keys.length) + review.keys.length) % review.keys.length;
  review.at = k;
  const ply = review.keys[k], v = verdicts.get(ply), played = G.moves[ply - 1];
  viewPly = ply - 1;
  const list = [{ from: played.slice(0, 2), to: played.slice(2, 4), color: '#e2574a' }];
  if (v?.best && v.best !== played) list.push({ from: v.best.slice(0, 2), to: v.best.slice(2, 4), color: '#3fae74' });
  advice = { ply: viewPly, list };
  overShown = G.id;
  sound('move', { dist: 1 });
  refresh(true);
  say(v.ex?.key || v.kind, v.ex?.vars || {}, { pri: 2, mood: v.kind === 'blunder' ? 'shock' : 'think', note: v.ex?.note || '' });
}

// ---- looking back (the arrows under the moves, or the arrow keys) ----
function goTo(ply) {
  if (!G) return;
  const n = G.moves.length;
  ply = Math.max(0, Math.min(n, ply));
  const was = viewPly ?? n;
  if (ply === was) return;
  viewPly = ply === n ? null : ply;
  if (advice && advice.ply !== ply) advice = null;
  if (ply === was + 1) { const c = toChess(G.moves.slice(0, ply)); const m = c.history({ verbose: true }).pop(); moveSound(m, { check: c.inCheck(), delay: landDelay(m) }); }
  else sound('move', { dist: 1 });
  refresh(true);
}

// ---- little menus: the gear, and "more" under the moves ----
function closePop() {
  document.querySelector('.pop')?.remove();
  app.querySelectorAll('[aria-expanded="true"][data-settings], [aria-expanded="true"][data-more]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
}
function openPop(anchor, html, cls) {
  const was = anchor.getAttribute('aria-expanded') === 'true';
  closePop();
  if (was) return null;
  anchor.setAttribute('aria-expanded', 'true');
  const pop = el(`<div class="pop ${cls}" data-r="16" role="dialog">${html}</div>`);
  document.body.appendChild(pop);
  const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
  let left = Math.min(innerWidth - w - 12, Math.max(12, r.right - w));
  let top = r.bottom + 8;
  if (top + h > innerHeight - 12) top = Math.max(12, r.top - h - 8);
  pop.style.left = `${left}px`; pop.style.top = `${top + scrollY}px`;
  smoothIn(pop);
  pop.addEventListener('click', onPopClick);
  pop.addEventListener('change', onPopChange);
  return pop;
}
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.pop, [data-settings], [data-more]')) closePop(); }, true);
const toggleRow = (key, label, note, on) => `<label class="trow"><span>${label}${note ? `<small>${note}</small>` : ''}</span><input type="checkbox" data-pref="${key}" ${on ? 'checked' : ''}><i aria-hidden="true"></i></label>`;
function settingsHtml() {
  return `<h4>Settings</h4>
    ${toggleRow('sfx', 'Piece sounds', '', prefs.sfx)}
    ${toggleRow('voice', 'Julio’s voice', 'His words still show in the bubble', voiceOn())}
    ${toggleRow('dots', 'Show where pieces can go', '', prefs.dots)}
    ${toggleRow('coords', 'Letters and numbers on the board', '', prefs.coords)}
    <div class="woods"><span>Board</span><div role="radiogroup" aria-label="Board">${WOODS.map(([id, name, l, d]) => `<button type="button" role="radio" data-wood="${id}" aria-checked="${prefs.wood === id}" title="${name}"><span class="sw2" style="--l:${l};--d:${d}"></span><span>${name}</span></button>`).join('')}</div></div>
    <p class="keys">Keys: ← → step through moves, ↑ ↓ first and last, F flips the board.</p>`;
}
function moreHtml() {
  return `<button type="button" class="mi" data-copy="pgn">Copy the game (PGN)</button>
    <button type="button" class="mi" data-copy="fen">Copy this position (FEN)</button>
    <button type="button" class="mi" data-copy="download">Download the game</button>`;
}
function onPopChange(e) {
  const t = e.target.closest('[data-pref]');
  if (!t) return;
  const k = t.dataset.pref;
  if (k === 'voice') { setVoice(t.checked); app.querySelectorAll('[data-voice]').forEach((b) => { b.innerHTML = speaker(); }); if (!t.checked) shh(); else say('voiceOn', {}, { pri: 2 }); return; }
  prefs[k] = t.checked;
  savePrefs();
  if (k === 'sfx' && t.checked) sound('move', { dist: 2 });
}
function onPopClick(e) {
  const w = e.target.closest('button[data-wood]');
  if (w) { prefs.wood = w.dataset.wood; savePrefs(); w.parentElement.querySelectorAll('button[data-wood]').forEach((x) => x.setAttribute('aria-checked', x === w)); return; }
  const c = e.target.closest('[data-copy]');
  if (!c) return;
  closePop();
  if (!G) return;
  try {
    if (c.dataset.copy === 'download') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([pgnText()], { type: 'application/x-chess-pgn' }));
      a.download = `julios-chess-${today().replaceAll('.', '-')}.pgn`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast('Saved the game.');
    } else {
      const text = c.dataset.copy === 'pgn' ? pgnText() : toChess(G.moves.slice(0, viewPly ?? G.moves.length)).fen();
      copyText(text).then((ok) => toast(ok ? (c.dataset.copy === 'pgn' ? 'Copied the game.' : 'Copied the position.') : 'Couldn’t copy here.'));
    }
  } catch (err) { engineLog.push(`more menu: ${err.message}`); toast('Couldn’t do that here.'); }
}
const today = () => { const d = new Date(); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; };
function pgnText() {
  const c = toChess(G.moves);
  const nm = (s) => (s?.bot ? `${botById(s.bot).name} (Julio’s Chess bot)` : s?.name || (s === (G.you === 'w' ? G.white : G.black) ? me.name || 'You' : 'Someone'));
  c.setHeader('Event', 'Julio’s Chess');
  c.setHeader('Site', 'julios.games');
  c.setHeader('Date', today());
  c.setHeader('White', nm(G.white));
  c.setHeader('Black', nm(G.black));
  c.setHeader('Result', G.state === 'over' ? G.result : '*');
  return c.pgn();
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* the old way */ }
  try {
    const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok;
  } catch { return false; }
}

// ---- every click on the table ----
async function onTableClick(e) {
  const t = e.target.closest('[data-tab], [data-lobby], [data-settings], [data-more], [data-voice], [data-side], [data-play], [data-send], [data-challenge], [data-yes], [data-no], [data-signin], [data-open], [data-bot], [data-go], [data-ply], [data-do]');
  if (!t || t.disabled) return;
  if (t.dataset.settings !== undefined) { openPop(t, settingsHtml(), 'settings'); return; }
  if (t.dataset.more !== undefined) { openPop(t, moreHtml(), 'more'); return; }
  if (t.dataset.voice !== undefined) return toggleVoice(t);
  if (t.dataset.lobby !== undefined || t.dataset.do === 'lobby') {
    if (view === 'game') { stopGame(); await loadHome(); }
    tab = 'play';
    renderHome({ greet: false });
    return;
  }
  if (view === 'home') return onLobbyClick(e, t);
  return onGameClick(t);
}
function onTableChange(e) {
  const t = e.target.closest('[data-coached]');
  if (!t) return;
  keep('julios-chess-coached', t.checked ? '1' : '0');
  const foot = app.querySelector('.pf');
  if (foot) { foot.innerHTML = playFoot(); smoothIn(foot); }
  say(t.checked ? 'coachOn' : 'coachOff', {}, { pri: 1, mood: t.checked ? 'happy' : 'nod' });
}
async function onLobbyClick(e, t) {
  if (t.dataset.tab) { if (tab !== t.dataset.tab) { tab = t.dataset.tab; sound('hover'); panelLobby(); if (previewing) { previewing = null; lobbyBoard(); } } return; }
  if (t.dataset.signin !== undefined) return signIn();
  if (t.dataset.side) {
    t.parentElement.querySelectorAll('[data-side]').forEach((b) => b.setAttribute('aria-checked', b === t));
    segMount();
    if (t.closest('.pf')) { keep('julios-chess-side', t.dataset.side); lobbyBoard(); }
    sound('hover');
    return;
  }
  const scope = t.closest('.pf, .lrow') || app;
  const sideOf = () => scope.querySelector('[data-side][aria-checked="true"]')?.dataset.side || 'random';
  const err = (text) => { const p = scope.querySelector('.err'); if (p) p.textContent = text; };
  if (t.dataset.play) {
    t.disabled = true;
    const b = botById(t.dataset.play), color = sideOf(), coached = pref('julios-chess-coached', '1') !== '0';
    const r = await act('bot', { bot: b.id, color, coached });
    if (r.error || !r.game) { t.disabled = false; err(r.error || 'Couldn’t start a game. Try again.'); return; }
    return openGame(r.game, true);
  }
  if (t.dataset.challenge) {
    const row = t.closest('.lrow'), was = row.classList.contains('open');
    app.querySelectorAll('.lrow.open').forEach((r) => r.classList.remove('open'));
    if (!was) { row.classList.add('open'); smoothIn(row); }
    return;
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
    await loadHome(); return panelLobby();
  }
  if (t.dataset.open) {
    const g = home.games.find((x) => x.id === t.dataset.open);
    if (g) openGame(g);
    return;
  }
  if (t.dataset.bot && pick(t.dataset.bot)) {
    const b = botById(t.dataset.bot);
    sound('select');
    say(`meet${b.name}`, {}, { pri: 1, mood: b.julio ? 'shock' : 'nod' });
    preload(['start-0', 'start-1', 'start-2']);
  }
}
async function onGameClick(t) {
  if (!G) return;
  if (t.dataset.go) {
    const cur = viewPly ?? G.moves.length;
    goTo({ first: 0, prev: cur - 1, next: cur + 1, last: G.moves.length }[t.dataset.go]);
    return;
  }
  if (t.dataset.ply) { goTo(+t.dataset.ply); return; }
  const what = t.dataset.do;
  if (what === 'flip') { board.setFlip(!board.flip); refresh(false); return; }
  if (what === 'closeover') { overShown = G.id; overlay(); return; }
  if (what === 'hint') return giveHint();
  if (what === 'undo') return takeBack();
  if (what === 'live') { viewPly = null; advice = null; refresh(true); return; }
  if (what === 'review') return startReview();
  if (what === 'key') return keyMoment((review?.at ?? -1) + 1);
  if (what === 'resign') {
    // (a second press within a few seconds gives up; the panel can redraw in between)
    if (Date.now() - sureAt > 4000) {
      sureAt = Date.now();
      t.querySelector('.lbl').textContent = 'Really give up?';
      setTimeout(() => { if (Date.now() - sureAt >= 4000 && G) gamePanel(); }, 4100);
      return;
    }
    sureAt = 0;
    await sending;
    const r = await act('resign', { id: G.id });
    if (r.game) adopt(r.game); else if (r.error) toast(r.error);
    return;
  }
  if (what === 'abort') {
    const r = await act('abort', { id: G.id });
    if (r.error) return toast(r.error);
    stopGame(); await loadHome(); renderHome({ greet: false }); return;
  }
  if (what === 'yes' || what === 'no') {
    const r = await act('answer', { id: G.id, yes: what === 'yes' });
    if (r.error) return toast(r.error);
    if (r.game) { openGame(r.game, true); return; }
    stopGame(); await loadHome(); renderHome({ greet: false }); return;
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
  G = null; C = null; botBusy = false; viewPly = null; advice = null; review = null; reviewOn = false;
  if (board) { board.movable = null; board.drawArrows([]); board.hintSquare(null); }
  app.querySelector('.board-wrap .over')?.remove();
  app.querySelector('.shell')?.classList.remove('in-game', 'reviewing');
}

document.addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea, select')) return;
  if (e.key === 'Escape') { closePop(); board?.clearSel(); return; }
  if (view !== 'game' || !G || e.metaKey || e.ctrlKey || e.altKey) return;
  const cur = viewPly ?? G.moves.length;
  if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(cur - 1); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); goTo(cur + 1); }
  else if (e.key === 'ArrowUp' || e.key === 'Home') { e.preventDefault(); goTo(0); }
  else if (e.key === 'ArrowDown' || e.key === 'End') { e.preventDefault(); goTo(G.moves.length); }
  else if (e.key === 'f' || e.key === 'F') { board.setFlip(!board.flip); refresh(false); }
});

// signed in or out in Julio's: start again with the right games
window.addEventListener('storage', (e) => {
  if (e.key !== 'julios:v1') return;
  const was = me.name, now = site().user?.username || null;
  if (was !== now && view === 'home') loadHome().then(() => renderHome());
});

// ---- ?debug: what the engines are saying, in a corner ----
if (DEBUG) {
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
