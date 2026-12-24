// The board's sounds: real wooden pieces on a wooden board (recordings in ./sfx, from
// Freesound's community library). A move is one tap, a capture knocks and rattles, castling
// is two taps. The further a piece travels, the higher its tap sits, so a long bishop move
// sounds different from a pawn step. Sounds can be timed to land when the sliding piece does.
import { audio } from './voice.js';

const NAMES = ['move1', 'move2', 'move3', 'capture', 'tick'];
const base = new URL('./sfx/', import.meta.url).href;
let bufs = null;
function load() {
  const ac = audio();
  if (!ac || bufs) return;
  bufs = {};
  for (const n of NAMES) {
    fetch(base + n + '.wav').then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((b) => b && new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))
      .then((buf) => { if (buf) bufs[n] = buf; }).catch(() => {});
  }
}
addEventListener('pointerdown', load, { once: true, capture: true });
addEventListener('keydown', load, { once: true, capture: true });

let lastMove = '';
let on = true;
export const setSfx = (v) => { on = !!v; };
function tap(name, at, rate = 1, vol = 1) {
  if (!on) return;
  const ac = audio();
  const buf = bufs?.[name];
  if (!ac || !buf) return;
  const s = ac.createBufferSource(), g = ac.createGain();
  s.buffer = buf;
  s.playbackRate.value = rate * (0.985 + Math.random() * 0.03);
  g.gain.value = vol;
  s.connect(g); g.connect(ac.destination);
  s.start(at);
}
// a different one of the three move taps each time
function moveTap() {
  const pick = ['move1', 'move2', 'move3'].filter((n) => n !== lastMove);
  lastMove = pick[Math.floor(Math.random() * pick.length)];
  return lastMove;
}
// how far a move goes, in squares (a knight's jump is about 2.2)
export function distance(from, to) {
  return Math.hypot(from.charCodeAt(0) - to.charCodeAt(0), from.charCodeAt(1) - to.charCodeAt(1));
}
// how long a piece takes to slide that far, in ms (the board uses the same)
export const slideMs = (d) => Math.round(90 + 52 * Math.sqrt(Math.max(1, d)));
// the pitch for a move that far: a step sits low, the whole board's length sits high
const pitch = (d) => Math.min(1.2, 0.93 + 0.04 * (Math.max(1, d) - 1));

// kind: 'move' | 'capture' | 'castle' | 'check' | 'promote' | 'end' | 'nudge' | 'nope' | 'hover' | 'select'
// dist: how far the piece went; delay: ms from now (when the piece lands)
export function sound(kind, { dist = 1, delay = 0, capture = false } = {}) {
  load();
  const ac = audio();
  if (!ac || !bufs) return;
  const at = ac.currentTime + delay / 1000 + 0.005, p = pitch(dist);
  const land = () => (capture ? (tap('capture', at, p * 0.98, 0.9), tap(moveTap(), at, p * 0.9, 0.55)) : tap(moveTap(), at, p, 0.9));
  if (kind === 'move') land();
  else if (kind === 'capture') { tap('capture', at, p * 0.98, 0.95); tap(moveTap(), at, p * 0.9, 0.6); }
  else if (kind === 'castle') { tap(moveTap(), at, p, 0.85); tap(moveTap(), at + 0.11, p * 1.05, 0.75); }
  else if (kind === 'check') { land(); tap('tick', at + 0.075, 0.86, 0.55); tap('tick', at + 0.15, 0.8, 0.35); }
  else if (kind === 'promote') { land(); tap('tick', at + 0.09, 1.25, 0.5); }
  else if (kind === 'end') { land(); tap('capture', at + 0.32, 0.78, 0.8); tap('move2', at + 0.47, 0.72, 0.6); }
  else if (kind === 'nudge') { tap('tick', at, 1, 0.6); tap('tick', at + 0.12, 1.12, 0.5); }
  else if (kind === 'nope') tap('tick', at, 0.7, 0.35);
  else if (kind === 'hover') tap('tick', at, 1.45, 0.14);
  else if (kind === 'select') { tap(moveTap(), at, 1.08, 0.7); }
}
// the sound a chess.js move makes
export function moveSound(m, { over = false, check = false, delay = 0 } = {}) {
  if (!m) return;
  const dist = distance(m.from, m.to), capture = !!m.captured;
  const kind = over ? 'end' : check ? 'check' : /[kq]/.test(m.flags) ? 'castle' : m.promotion ? 'promote' : capture ? 'capture' : 'move';
  sound(kind, { dist, delay, capture });
}
