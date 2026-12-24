// Julio, alive: drawn on a canvas from three cut-outs of the logo (the back of his can, his
// head with a body under it, the front of the can; scripts/julio-voice/julio-layers.py makes
// them). He bends from the rim of the can, squashes and stretches, rises out of it to talk,
// sinks when things go badly, blinks, and his jaw is a square cut out of his face that drops
// as he speaks (driven by how loud his voice is at that moment).
//
//   const j = new Julio(canvas)       canvas sized by CSS; he fills it, standing at the bottom
//   j.mouth(0..1)                     how open his jaw is right now (call every frame you have it)
//   j.talking(true|false)             rises a little while he speaks
//   j.react('happy' | 'sad' | 'shock' | 'think' | 'poke' | 'dance' | 'nod' | 'wince')
//   j.lookAt(-1..1)                   leans toward something (a bot you picked, the board)

const W = 188, CAN_H = 374;
const TOP = 120;                    // room above the can for him to rise and stretch into
const PIVOT = 150;                  // the head layer's row at the can's rim: he bends from here
const JAW = { x: 66, y: 121, w: 62, h: 27, drop: 12 };
const EYES = [{ x: 76, y: 87.5, rx: 12, ry: 8.5 }, { x: 129, y: 92, rx: 11, ry: 8 }];
const calm = () => document.body.classList.contains('calm');

const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
let art = null;
const artReady = () => (art ||= Promise.all(['julio-can-back', 'julio-head', 'julio-can-front'].map((n) => load(new URL(`./${n}.webp`, import.meta.url).href)))
  .then(([back, head, front]) => ({ back, head, front })));

// a value that moves toward its target like it's on a spring
class Spring {
  constructor(v = 0, k = 170, d = 14) { this.v = v; this.t = v; this.vel = 0; this.k = k; this.d = d; }
  step(dt) {
    // small steps, so a slow frame can't make it fly off
    for (let n = Math.ceil(dt / 0.004), h = dt / n; n > 0; n--) { const a = this.k * (this.t - this.v) - this.d * this.vel; this.vel += a * h; this.v += this.vel * h; }
    if (!Number.isFinite(this.v)) { this.v = this.t; this.vel = 0; }
    return this.v;
  }
  kick(v) { this.vel += v; }
}

export class Julio {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.hc = document.createElement('canvas');   // his head, with the jaw and eyelids, before bending
    this.hc.width = W; this.hc.height = 270;
    this.hx = this.hc.getContext('2d');
    this.lift = new Spring(0, 120, 13);      // up out of the can (px)
    this.lean = new Spring(0, 90, 9);        // how far the top of his head leans (px)
    this.squash = new Spring(0, 260, 11);    // >0 taller and thinner, <0 shorter and wider
    this.can = new Spring(0, 300, 12);       // the can squashing on a landing
    this.jaw = new Spring(0, 900, 38);
    this.jawTarget = 0;
    this.blink = 0; this.nextBlink = 1.5;
    this.speaking = false;
    this.mood = null; this.moodUntil = 0;
    this.look = 0;
    this.t = 0; this.last = 0;
    this.timers = [];
    this.alive = true;
    artReady().then((a) => { this.art = a; this.loop(); }).catch(() => {});
    this.ro = new ResizeObserver(() => this.size());
    this.ro.observe(canvas);
    this.size();
  }
  size() {
    const r = this.cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    if (!r.width) return;
    this.cv.width = Math.round(r.width * dpr); this.cv.height = Math.round(r.height * dpr);
    // he stands at the bottom, as big as fits
    this.scale = Math.min(this.cv.width / (W + 60), this.cv.height / (CAN_H + TOP));
  }
  state() { return { lift: +this.lift.v.toFixed(1), lean: +this.lean.v.toFixed(1), squash: +this.squash.v.toFixed(2), jaw: +this.jaw.v.toFixed(2), scale: +(this.scale || 0).toFixed(3), w: this.cv.width, h: this.cv.height }; }
  destroy() { this.alive = false; this.ro.disconnect(); this.timers.forEach(clearTimeout); }
  mouth(x) { this.jawTarget = Math.max(0, Math.min(1, x)); }
  talking(on) { this.speaking = on; if (!on) this.jawTarget = 0; }
  lookAt(x) { this.look = Math.max(-1, Math.min(1, x)); }
  later(ms, fn) { this.timers.push(setTimeout(fn, ms)); }
  react(kind) {
    if (calm()) return;
    this.mood = kind; this.moodUntil = this.t + ({ sad: 2.8, think: 2.4, dance: 3.2 }[kind] || 1.2);
    const { lift, lean, squash, can } = this;
    if (kind === 'happy') { lift.kick(950); squash.kick(5); this.later(420, () => { squash.kick(-6); can.kick(-2.5); lean.kick(160); }); }
    else if (kind === 'dance') {
      for (let i = 0; i < 5; i++) this.later(i * 560, () => { lift.kick(650); squash.kick(4); lean.kick(i % 2 ? -260 : 260); this.later(300, () => { squash.kick(-4); can.kick(-1.6); }); });
    } else if (kind === 'shock') { lift.kick(1100); squash.kick(8); for (let i = 0; i < 6; i++) this.later(140 + i * 60, () => lean.kick(i % 2 ? -140 : 140)); }
    else if (kind === 'poke') { squash.kick(-7); can.kick(-2); lean.kick((Math.random() < 0.5 ? -1 : 1) * 300); }
    else if (kind === 'nod') { squash.kick(-3); this.later(180, () => squash.kick(-2.5)); }
    else if (kind === 'wince') { squash.kick(-5); lean.kick(-180); }
    else if (kind === 'sad') { squash.kick(-2); }
    else if (kind === 'think') { lean.kick(120); }
  }
  loop(now = performance.now()) {
    if (!this.alive) return;
    requestAnimationFrame((t) => this.loop(t));
    if (!this.cv.isConnected) return;
    const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0.016);
    this.last = now; this.t += dt;
    const t = this.t, still = calm();
    const mood = t < this.moodUntil ? this.mood : null;
    // where he wants to be
    let lift = 0, lean = this.look * 26, squash = 0;
    if (!still) {
      lift += Math.sin(t * 1.9) * 2.2;                       // breathing
      lean += Math.sin(t * 0.7) * 6 + Math.sin(t * 1.7) * 2.5;  // swaying
      squash += Math.sin(t * 1.9 + 1) * 0.012;
    }
    if (this.speaking) { lift += 14; lean += Math.sin(t * 3.1) * 5; }
    if (mood === 'sad') { lift = -34; lean = -8; }
    if (mood === 'think') { lift += 6; lean = 30 + Math.sin(t * 2) * 3; }
    if (mood === 'happy' || mood === 'dance') lift += 18;
    this.lift.t = lift; this.lean.t = lean; this.squash.t = squash; this.can.t = 0;
    // the jaw: open on the loud bits; a little bounce of his head as each sound starts
    const jt = this.speaking ? this.jawTarget : 0;
    if (jt - this.jaw.t > 0.35 && !still) { this.squash.kick(0.9); this.lift.kick(40); }
    this.jaw.t = jt;
    for (const s of [this.lift, this.lean, this.squash, this.can, this.jaw]) s.step(dt);
    // blinking
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) { this.blink = 1; this.nextBlink = 2 + Math.random() * 3.5; if (Math.random() < 0.18) this.later(190, () => { this.blink = 1; }); }
    this.blink = Math.max(0, this.blink - dt * 7);
    this.draw();
  }
  drawHead() {
    const x = this.hx, { head } = this.art;
    x.clearRect(0, 0, W, 270);
    x.drawImage(head, 0, 0);
    // the jaw: a square cut out of his face that drops down
    const open = Math.max(0, Math.min(1.15, this.jaw.v)), d = Math.round(open * JAW.drop * 10) / 10;
    if (d > 0.4) {
      const { x: jx, y: jy, w: jw, h: jh } = JAW;
      x.save();
      x.fillStyle = '#2a0b07'; x.fillRect(jx, jy, jw, d + 1);
      if (d > 5) { x.fillStyle = '#7a1f1a'; x.beginPath(); x.ellipse(jx + jw / 2, jy + d, jw * 0.28, Math.min(4, d * 0.35), 0, Math.PI, 0); x.fill(); }
      x.drawImage(head, jx, jy, jw, jh, jx, jy + d, jw, jh);
      // the cut, in thin dark lines
      x.strokeStyle = 'rgba(60, 30, 4, .85)'; x.lineWidth = 1;
      x.strokeRect(jx + 0.5, jy + d + 0.5, jw - 1, jh - 1);
      x.restore();
    }
    // eyelids
    const b = this.blink > 0.5 ? 1 : this.blink * 2;
    if (b > 0.05) {
      for (const e of EYES) {
        x.save();
        x.beginPath(); x.ellipse(e.x, e.y, e.rx + 1, e.ry + 1.5, 0, 0, Math.PI * 2); x.clip();
        x.fillStyle = '#b8861a';
        x.fillRect(e.x - e.rx - 2, e.y - e.ry - 2, e.rx * 2 + 4, (e.ry * 2 + 4) * b);
        x.fillStyle = 'rgba(70, 40, 5, .7)';
        x.fillRect(e.x - e.rx - 2, e.y - e.ry - 2 + (e.ry * 2 + 4) * b - 1, e.rx * 2 + 4, 1.2);
        x.restore();
      }
    }
  }
  draw() {
    const c = this.ctx, s = this.scale;
    if (!s) return;
    const cw = this.cv.width, ch = this.cv.height;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cw, ch);
    this.drawHead();
    const ox = (cw - W * s) / 2, oy = ch - (CAN_H + TOP) * s - 2;   // his box, standing on the bottom
    const canSq = Math.max(-0.08, Math.min(0.08, this.can.v * 0.02));
    // the whole can squashes from its bottom on a landing
    c.translate(ox + (W / 2) * s, oy + (CAN_H + TOP) * s);
    c.scale(s * (1 - canSq * 0.6), s * (1 + canSq));
    c.translate(-W / 2, -(CAN_H + TOP));
    c.imageSmoothingQuality = 'high';
    const { back, front } = this.art;
    c.drawImage(back, 0, TOP);
    // his head and body, bent from the rim in thin strips
    const base = c.getTransform();
    const rimY = TOP + PIVOT;                   // where the rim is, in his box
    const sy = 1 + Math.max(-0.35, Math.min(0.5, this.squash.v)), sx = 1 / Math.sqrt(sy);
    const lift = this.lift.v, lean = this.lean.v;
    const STEP = 2;
    for (let y = 0; y < 270; y += STEP) {
      // how far up from the rim this row is, 0 (rim) to 1 (top of his hair), once he's lifted
      const up = PIVOT - y + Math.max(0, lift);
      const k = Math.max(0, Math.min(1.25, up / PIVOT));
      const bend = lean * Math.pow(k, 1.7);
      const angle = (lean / PIVOT) * 1.7 * Math.pow(k, 0.7) * 0.55;
      const yy = rimY - (PIVOT - y) * (y < PIVOT ? sy : 1) - lift;
      c.setTransform(base);
      c.translate(W / 2 + bend, yy);
      c.rotate(angle);
      c.scale(y < PIVOT ? sx : 1, 1);
      c.drawImage(this.hc, 0, y, W, STEP, -W / 2, 0, W, STEP * (y < PIVOT ? sy : 1) + 0.7);
    }
    c.setTransform(base);
    c.drawImage(front, 0, TOP);
  }
}
