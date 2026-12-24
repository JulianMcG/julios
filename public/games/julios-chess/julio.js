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

const W = 197, CAN_H = 374;
const TOP = 120;                    // room above the can for him to rise and stretch into
const PIVOT = 150;                  // the head layer's row at the can's rim: he bends from here
const JAW = { x: 77, y: 121, w: 58, h: 30, drop: 12 };
const JAW_FEATHER = 7;
const EYES = [{ x: 85, y: 87.5, rx: 12, ry: 8.5 }, { x: 138, y: 92, rx: 11, ry: 8 }];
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
    this.canLean = new Spring(0, 70, 8);     // the can bending with him (a beat behind)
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
    if (kind === 'dance' || kind === 'happy' || kind === 'shock') this.canLean.kick((Math.random() < 0.5 ? -1 : 1) * 120);
    if (kind === 'happy') { lift.kick(950); squash.kick(5); this.later(420, () => { squash.kick(-6); can.kick(-2.5); lean.kick(160); }); }
    else if (kind === 'dance') {
      for (let i = 0; i < 5; i++) this.later(i * 560, () => { lift.kick(650); squash.kick(4); lean.kick(i % 2 ? -260 : 260); this.later(300, () => { squash.kick(-4); can.kick(-1.6); }); });
    } else if (kind === 'shock') { lift.kick(1100); squash.kick(8); for (let i = 0; i < 6; i++) this.later(140 + i * 60, () => lean.kick(i % 2 ? -140 : 140)); }
    else if (kind === 'poke') { const dir = Math.random() < 0.5 ? -1 : 1; squash.kick(-7); can.kick(-2); lean.kick(dir * 300); this.canLean.kick(dir * 160); }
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
    this.canLean.t = this.lean.v * 0.5;
    // the jaw: open on the loud bits; a little bounce of his head as each sound starts
    const jt = this.speaking ? this.jawTarget : this.holdMouth ? 1 : 0;
    if (jt - this.jaw.t > 0.35 && !still) { this.squash.kick(0.9); this.lift.kick(40); }
    this.jaw.t = jt;
    for (const s of [this.lift, this.lean, this.squash, this.can, this.canLean, this.jaw]) s.step(dt);
    // blinking
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) { this.blink = 1; this.nextBlink = 2 + Math.random() * 3.5; if (Math.random() < 0.18) this.later(190, () => { this.blink = 1; }); }
    this.blink = Math.max(0, this.blink - dt * 7);
    this.draw();
  }
  // the jaw, cut from his face once, with soft left, right and top edges so it blends as it moves
  jawPiece() {
    if (this._jaw) return this._jaw;
    const { x: jx, y: jy, w: jw, h: jh } = JAW, f = JAW_FEATHER;
    const cv = document.createElement('canvas'); cv.width = jw + f * 2; cv.height = jh;
    const x = cv.getContext('2d');
    x.drawImage(this.art.head, jx - f, jy, jw + f * 2, jh, 0, 0, jw + f * 2, jh);
    x.globalCompositeOperation = 'destination-in';
    const gx = x.createLinearGradient(0, 0, jw + f * 2, 0);
    gx.addColorStop(0, 'rgba(0,0,0,0)'); gx.addColorStop(f * 1.6 / (jw + f * 2), '#000');
    gx.addColorStop(1 - f * 1.6 / (jw + f * 2), '#000'); gx.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gx; x.fillRect(0, 0, jw + f * 2, jh);
    const gy = x.createLinearGradient(0, 0, 0, jh);
    gy.addColorStop(0, 'rgba(0,0,0,.55)'); gy.addColorStop(2.5 / jh, '#000'); gy.addColorStop(1, '#000');
    x.fillStyle = gy; x.fillRect(0, 0, jw + f * 2, jh);
    return (this._jaw = cv);
  }
  drawHead() {
    const x = this.hx, { head } = this.art;
    x.clearRect(0, 0, W, 270);
    x.drawImage(head, 0, 0);
    // the jaw: a square cut out of his face that drops down, its edges feathered into his face
    const open = Math.max(0, Math.min(1.15, this.jaw.v)), d = Math.round(open * JAW.drop * 10) / 10;
    if (d > 0.4) {
      const { x: jx, y: jy, w: jw, h: jh } = JAW;
      const jaw = this.jawPiece();
      x.drawImage(head, jx - 4, jy - 2, jw + 8, 1, jx - 4, jy - 1, jw + 8, d + 2);   // his face carries on above the dropped jaw
      x.drawImage(jaw, jx - JAW_FEATHER, jy + d);
      // the opening: lips meeting at the corners, a curved top lip, a rounder bottom one;
      // a little narrower the wider he opens, like an "oh"
      const cx = jx + jw / 2, mw = jw * (0.66 - 0.14 * Math.min(1, open)), l = cx - mw / 2, r = cx + mw / 2;
      const top = jy + 2.4, bot = jy + d + 2.6;
      const mouth = new Path2D();
      mouth.moveTo(l, top + 0.6);
      mouth.bezierCurveTo(l + mw * 0.3, top - 1.6, r - mw * 0.3, top - 1.6, r, top + 0.6);
      mouth.bezierCurveTo(r - mw * 0.06, bot - d * 0.2, cx + mw * 0.3, bot + 0.8, cx, bot + 0.8);
      mouth.bezierCurveTo(cx - mw * 0.3, bot + 0.8, l + mw * 0.06, bot - d * 0.2, l, top + 0.6);
      x.save();
      // soft shadow round the opening, so it sits in his face
      x.shadowColor = 'rgba(70, 30, 0, .55)'; x.shadowBlur = 2.5;
      const g = x.createLinearGradient(0, top, 0, bot);
      g.addColorStop(0, '#240705'); g.addColorStop(1, '#4d150d');
      x.fillStyle = g; x.fill(mouth);
      x.shadowBlur = 0;
      x.clip(mouth);
      if (d > 3.5) { x.fillStyle = 'rgba(250, 244, 228, .9)'; x.beginPath(); x.ellipse(cx, top - 0.4, mw * 0.36, 1.9, 0, 0, Math.PI); x.fill(); }   // teeth
      if (d > 5) { x.fillStyle = '#a5402f'; x.beginPath(); x.ellipse(cx, bot + 1.2, mw * 0.3, Math.min(4.2, d * 0.32), 0, Math.PI, 0); x.fill(); }   // tongue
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
    const base = c.getTransform();
    const STEP = 1;   // (one row at a time keeps his edges smooth as he bends)
    // the can leans too, pivoting on its bottom (a shear: its bottom stays put, its rim swings over)
    const cl = this.canLean.v, CB = TOP + CAN_H, RIM = TOP + 133, shear = cl / (CB - RIM);
    const canAt = (yb) => [shear * (CB - yb), Math.atan(shear)];
    const drawCan = (img) => { c.setTransform(base); c.transform(1, 0, -shear, 1, shear * CB, 0); c.drawImage(img, 0, TOP); };
    drawCan(back);
    // his head and body, bent from the rim in thin strips, riding on the can's rim
    const rimY = TOP + PIVOT;                   // where the rim is, in his box
    const [rimOff, rimAng] = canAt(RIM);
    const sy = 1 + Math.max(-0.35, Math.min(0.5, this.squash.v)), sx = 1 / Math.sqrt(sy);
    const lift = this.lift.v, lean = this.lean.v;
    for (let y = 0; y < 270; y += STEP) {
      // how far up from the rim this row is, 0 (rim) to 1 (top of his hair), once he's lifted
      const up = PIVOT - y + Math.max(0, lift);
      const k = Math.max(0, Math.min(1.25, up / PIVOT));
      const bend = lean * Math.pow(k, 1.7) + rimOff + Math.sin(rimAng) * Math.max(0, up);
      const angle = (lean / PIVOT) * 1.7 * Math.pow(k, 0.7) * 0.55 + rimAng;
      const yy = rimY - (PIVOT - y) * (y < PIVOT ? sy : 1) - lift;
      c.setTransform(base);
      c.translate(W / 2 + bend, yy);
      c.rotate(angle);
      c.scale(y < PIVOT ? sx : 1, 1);
      c.drawImage(this.hc, 0, y, W, STEP, -W / 2, 0, W, STEP * (y < PIVOT ? sy : 1) + 0.6);
    }
    drawCan(front);
    c.setTransform(base);
  }

}
