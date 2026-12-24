// Julio's voice: every line he says has a clip of its own in ./voice (made from lines.js with
// scripts/julio-voice). A clip plays through the page's sound (so the Julio's player's pause
// and mute reach it), the words appear in his speech bubble as he says them, and his jaw
// follows how loud he is. With the voice off (or before the page may play sound), the words
// type out and his jaw flaps along with the letters instead.
const KEY = 'julios-chess-voice';
export const voiceOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const setVoice = (on) => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* fine */ } };

let ac = null, out = null;
const clips = new Map();     // id -> promise of an AudioBuffer (or null)
export function audio() {
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    if (!out) { out = ac.createGain(); out.gain.value = 1; out.connect(ac.destination); }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
  } catch { ac = null; }
  return ac;
}
// sound may start once someone has touched the page
let touched = false;
const wake = () => { touched = true; audio(); };
addEventListener('pointerdown', wake, { once: true, capture: true });
addEventListener('keydown', wake, { once: true, capture: true });

const base = new URL('./voice/', import.meta.url).href;
function clip(id) {
  if (!clips.has(id)) {
    clips.set(id, fetch(base + id + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => {
      if (!b) return null;
      const a = audio();
      return a ? new Promise((ok) => a.decodeAudioData(b, ok, () => ok(null))) : null;
    }).catch(() => null));
  }
  return clips.get(id);
}
export const preload = (ids) => ids.forEach((id) => { if (id) clip(id); });

// say a line ({ id, text }). show(textSoFar) fills the bubble; julio (optional) gets his jaw
// moved; done() when it's over. Gives back a function that stops him mid-sentence.
export function speak(line, show, done, julio) {
  let stopped = false, raf = 0, src = null, timer = 0;
  const text = line?.text || '';
  const finish = () => { if (stopped) return; stopped = true; cancelAnimationFrame(raf); clearTimeout(timer); julio?.talking(false); show(text); done?.(); };
  const stop = () => { if (stopped) return; stopped = true; cancelAnimationFrame(raf); clearTimeout(timer); try { src?.stop(); } catch { /* done */ } julio?.talking(false); show(text); };
  julio?.talking(true);
  show('');
  // ends: true when the typing ends the line (no clip); with a clip, the clip ending does
  const typeAlong = (ms, level, ends = true) => {
    const t0 = performance.now();
    let shown = -1;
    const tick = () => {
      if (stopped) return;
      const k = Math.min(1, (performance.now() - t0) / ms);
      const n = Math.round(text.length * k);
      if (n !== shown) { shown = n; show(text.slice(0, n)); }
      if (julio) julio.mouth(level ? level(n) : 0);
      if (k >= 1 && ends) { julio?.mouth(0); timer = setTimeout(finish, 160); return; }
      raf = requestAnimationFrame(tick);
    };
    tick();
  };
  // no voice: letters at a talking pace, his jaw opening on the vowels
  const silent = () => typeAlong(Math.max(500, text.length * 34), (n) => {
    const ch = text[n] || '';
    return /[aeiouy]/i.test(ch) ? 0.75 : /[a-z]/i.test(ch) ? 0.25 : 0;
  });
  if (!voiceOn() || !touched || !line?.id) { silent(); return stop; }
  clip(line.id).then((buf) => {
    if (stopped) return;
    const a = audio();
    if (!buf || !a || a.state !== 'running') { silent(); return; }
    src = a.createBufferSource();
    src.buffer = buf;
    const an = a.createAnalyser();
    an.fftSize = 512;
    src.connect(an); an.connect(out);
    const data = new Float32Array(an.fftSize);
    src.onended = () => finish();
    src.start();
    // the words keep pace with the clip; the jaw with its loudness
    typeAlong(buf.duration * 1000 * 0.92, () => {
      an.getFloatTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
      const rms = Math.sqrt(sum / data.length);
      return Math.max(0, Math.min(1, (rms - 0.015) * 7));
    }, false);
  });
  return stop;
}
