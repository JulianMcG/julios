// Small table sounds, made on the spot with Web Audio (no files to load): a wooden
// tap for a move, a sharper knock for a capture, a card flick, a splash, and a
// little chord when someone wins.
let ctx = null;
const audio = () => {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
};

function tone(c, { f = 440, to, t = 0, len = 0.12, type = 'sine', gain = 0.2 }) {
  const o = c.createOscillator(), g = c.createGain(), at = c.currentTime + t;
  o.type = type;
  o.frequency.setValueAtTime(f, at);
  if (to) o.frequency.exponentialRampToValueAtTime(to, at + len);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(c.destination);
  o.start(at); o.stop(at + len + 0.02);
}

function noise(c, { t = 0, len = 0.08, gain = 0.25, freq = 1800, q = 1 }) {
  const n = Math.floor(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), at = c.currentTime + t;
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain;
  s.connect(f).connect(g).connect(c.destination);
  s.start(at);
}

const SOUNDS = {
  move: (c) => { noise(c, { freq: 900, q: 3, len: 0.05, gain: 0.5 }); tone(c, { f: 210, to: 140, len: 0.07, gain: 0.12 }); },
  capture: (c) => { noise(c, { freq: 1400, q: 2, len: 0.06, gain: 0.6 }); noise(c, { t: 0.045, freq: 700, q: 3, len: 0.06, gain: 0.45 }); },
  check: (c) => { SOUNDS.move(c); tone(c, { t: 0.05, f: 880, len: 0.16, type: 'triangle', gain: 0.08 }); },
  card: (c) => noise(c, { freq: 3200, q: 0.7, len: 0.07, gain: 0.35 }),
  draw: (c) => noise(c, { freq: 2400, q: 0.6, len: 0.12, gain: 0.22 }),
  splash: (c) => { noise(c, { freq: 600, q: 0.5, len: 0.35, gain: 0.3 }); },
  hit: (c) => { tone(c, { f: 120, to: 45, len: 0.35, type: 'sawtooth', gain: 0.12 }); noise(c, { freq: 300, q: 0.4, len: 0.3, gain: 0.5 }); },
  win: (c) => [523, 659, 784, 1047].forEach((f, k) => tone(c, { f, t: k * 0.09, len: 0.4, type: 'triangle', gain: 0.1 })),
  lose: (c) => [392, 330, 262].forEach((f, k) => tone(c, { f, t: k * 0.12, len: 0.35, type: 'triangle', gain: 0.08 })),
};

export function play(name) {
  const c = audio();
  if (c && SOUNDS[name]) { try { SOUNDS[name](c); } catch { /* no sound, then */ } }
}
