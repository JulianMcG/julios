// Julio's voice: a little made-up babble, one blip for every couple of letters, made
// right here (no recordings). Low, a bit goofy, rising at a question. The Julio's
// player's mute reaches it; the speaker button beside Julio turns just him off.
const KEY = 'julios-chess-voice';
let ac = null;
let on = (() => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } })();
export const voiceOn = () => on;
export function setVoice(v) { on = v; try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch { /* fine */ } }

const VOWEL = { a: 1.18, e: 1.32, i: 1.45, o: 1.08, u: 1.0, y: 1.25 };
function blip(at, f, len, loud) {
  const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
  o.type = 'square'; o2.type = 'triangle';
  o.frequency.setValueAtTime(f, at); o.frequency.linearRampToValueAtTime(f * 1.09, at + len * 0.6); o.frequency.linearRampToValueAtTime(f * 0.96, at + len);
  o2.frequency.setValueAtTime(f * 2, at);
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(1500, at); lp.Q.value = 6;
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(ac.destination);
  o.start(at); o2.start(at); o.stop(at + len + 0.02); o2.stop(at + len + 0.02);
}

const STEP = 34;        // ms for each letter as it's typed out
// Say a line: show(textSoFar) is called as the letters come out, done() at the end.
// Gives back a function that stops it (and shows the whole line).
export function speak(text, show, done) {
  let i = 0, stopped = false, timer = 0;
  const sound = on && !document.hidden;
  if (sound) {
    try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { /* no sound */ }
  }
  // the pitch the line ends on: up for a question, down otherwise
  const ask = /\?\s*$/.test(text);
  const tick = () => {
    if (stopped) return;
    if (i >= text.length) { show(text); done?.(); return; }
    const ch = text[i];
    i++;
    show(text.slice(0, i));
    let wait = STEP;
    if (/[.!?…]/.test(ch)) wait = STEP * 6;
    else if (/[,;:]/.test(ch)) wait = STEP * 3.5;
    else if (sound && ac && /[a-z]/i.test(ch) && i % 2 === 1) {
      const near = 1 - i / text.length;
      const lift = ask && near < 0.25 ? 1.22 : !ask && near < 0.15 ? 0.9 : 1;
      const f = 155 * (VOWEL[ch.toLowerCase()] || 0.92 + Math.random() * 0.2) * lift * (ch === ch.toUpperCase() ? 1.08 : 1);
      try { blip(ac.currentTime + 0.005, f, 0.06, 0.05); } catch { /* fine */ }
    }
    timer = setTimeout(tick, wait);
  };
  tick();
  return () => { if (stopped) return; stopped = true; clearTimeout(timer); show(text); };
}
