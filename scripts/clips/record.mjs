// Records short muted gameplay loops for the Featured cards, with no hand work.
//
// For each game: open its page in a real (virtual-screen) Chrome, let Claude look at
// the screen and get past loading, ads and menus into real play, keep playing for about
// a minute while the browser records, then keep the liveliest stretch that was really
// gameplay (frame-to-frame motion + Claude's own check of a few frames), and save it
// as a small muted MP4 with a poster frame in public/clips/.
//
//   node scripts/clips/record.mjs                 today's Featured games (at most 5)
//   node scripts/clips/record.mjs --days 7        the next week's
//   node scripts/clips/record.mjs --slugs a,b     just these
//   --limit N   at most N games      --redo   record again even if a clip exists
//
// Needs ANTHROPIC_API_KEY. Without it, it still records but only clicks and presses keys
// blindly, and keeps a stretch on motion alone (marked "ai": false in the manifest).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { args, readJson, writeJson, upcomingPicks, GAMES_JSON, CLIPS_DIR, MANIFEST, SITE } from './common.mjs';
import { hasKey, nextStep, judge, spent, usage } from './ai.mjs';

const opt = args();
const W = 1280, H = 720;
const CLIP_SECONDS = 7;
const MAX_SECONDS = Number(opt.seconds || 80);   // recording time per game
const DEBUG_DIR = opt.debug || path.join(os.tmpdir(), 'julios-clips');
const AI = hasKey() && !opt['no-ai'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// ---- which games --------------------------------------------------------------
const data = readJson(GAMES_JSON);
const manifest = readJson(MANIFEST, { clips: {}, failed: {} });
manifest.clips ||= {}; manifest.failed ||= {};
let targets = opt.slugs
  ? String(opt.slugs).split(',').map((s) => data.games.find((g) => g.slug === s.trim())).filter(Boolean)
  : upcomingPicks(data, Number(opt.days || 1));
if (!opt.redo) targets = targets.filter((g) => !manifest.clips[g.slug]);
targets = targets.slice(0, Number(opt.limit || 5));
fs.mkdirSync(CLIPS_DIR, { recursive: true });
fs.mkdirSync(DEBUG_DIR, { recursive: true });
log(`${targets.length} game(s) to record${AI ? '' : ' (no API key: blind input, motion check only)'}: ${targets.map((g) => g.slug).join(', ') || '-'}`);

// ---- playing ------------------------------------------------------------------
async function doAction(page, a) {
  if (a.type === 'click') {
    const x = clamp(a.x, 1, W - 1), y = clamp(a.y, 1, H - 1);
    await page.mouse.move(x, y, { steps: 4 });
    await page.mouse.down(); await sleep(clamp(a.ms || 60, 30, 600)); await page.mouse.up();
  } else if (a.type === 'key' && a.key) {
    try { await page.keyboard.down(a.key); await sleep(clamp(a.ms || 120, 40, 1500)); await page.keyboard.up(a.key); } catch { /* not a key name */ }
  } else {
    await sleep(clamp(a.ms || 800, 200, 5000));
  }
  await sleep(250);
}

// a few seconds of plausible play with the inputs the game uses
async function playFor(page, play, ms) {
  const keys = (play?.keys || []).filter(Boolean);
  const mouse = play?.mouse || 'none';
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const r = Math.random();
    if (keys.length && (mouse === 'none' || r < 0.6)) {
      await doAction(page, { type: 'key', key: pick(keys), ms: 120 + Math.random() * 480 });
    } else if (mouse !== 'none') {
      const x = W * (0.25 + Math.random() * 0.5), y = H * (0.3 + Math.random() * 0.45);
      if (mouse === 'move') await page.mouse.move(x, y, { steps: 8 });
      else if (mouse === 'drag') { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + (Math.random() - 0.5) * 300, y + (Math.random() - 0.5) * 200, { steps: 10 }); await page.mouse.up(); }
      else await doAction(page, { type: 'click', x, y, ms: 60 });
    } else {
      await sleep(400);
    }
  }
}

// without Claude: wait for it to load, poke the middle, then mash the usual keys
async function blindStep(page, n) {
  if (n === 0) { await sleep(8000); return { state: 'other', seen: 'waited for load' }; }
  if (n < 4) {
    await doAction(page, { type: 'click', x: W / 2, y: H * (0.45 + 0.08 * n), ms: 60 });
    await doAction(page, { type: 'key', key: pick(['Space', 'Enter']), ms: 120 });
    return { state: 'other', seen: 'clicked middle' };
  }
  await playFor(page, { keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space', 'KeyA', 'KeyD', 'KeyW'], mouse: 'click' }, 5000);
  return { state: 'other', seen: 'mashed keys' };
}

async function session(game, dir) {
  const browser = await chromium.launch({
    headless: false,   // (run under xvfb: WebGL games behave better in a real window)
    args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--window-size=${W},${H}`],
  });
  const context = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir, size: { width: W, height: H } } });
  const page = await context.newPage();
  const t0 = Date.now();
  const steps = [];        // { t, state, seen }
  const history = [];
  let play = null;
  try {
    await page.goto(`${SITE}/games/${game.slug}/`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  } catch (e) { log(`  page didn't load: ${e.message}`); }
  for (let n = 0; (Date.now() - t0) / 1000 < MAX_SECONDS; n++) {
    const t = (Date.now() - t0) / 1000;
    let step;
    if (AI) {
      let shot;
      try { shot = await page.screenshot({ type: 'jpeg', quality: 60, timeout: 10000 }); } catch { await sleep(1000); continue; }
      try { step = await nextStep({ shot, game, history }); } catch (e) { log(`  Claude: ${e.message}`); await sleep(1500); continue; }
      steps.push({ t, state: step.state, seen: step.seen });
      history.push(`${Math.round(t)}s ${step.state} (${step.seen}) -> ${step.actions.map((a) => a.type === 'click' ? `click ${a.x},${a.y}` : a.type === 'key' ? `key ${a.key}` : `wait ${a.ms}ms`).join(', ') || 'nothing'}`);
      log(`  ${Math.round(t)}s ${step.state}: ${step.seen}`);
      if (step.play && (step.play.keys?.length || step.play.mouse !== 'none')) play = step.play;
      for (const a of step.actions.slice(0, 3)) await doAction(page, a);
      if (step.state === 'gameplay') await playFor(page, play, 4500);
      else if (step.state === 'loading' || step.state === 'ad') await sleep(2000);
    } else {
      step = await blindStep(page, n);
      steps.push({ t, state: step.state, seen: step.seen });
    }
  }
  const video = page.video();
  await context.close();
  await browser.close();
  return { video: video ? await video.path() : null, steps };
}

// ---- choosing the stretch ---------------------------------------------------------
function duration(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file], { encoding: 'utf8' });
  return parseFloat(r.stdout) || 0;
}

// how much the picture changes, 4 times a second, on a tiny greyscale copy
function motion(file) {
  const FPS = 4, w = 64, h = 36;
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', `fps=${FPS},scale=${w}:${h},format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 28 });
  const n = Math.floor(raw.length / (w * h)), diffs = [0];
  let light = 0;
  for (let p = 0; p < raw.length; p += 7) light += raw[p];
  light /= Math.ceil(raw.length / 7);
  for (let i = 1; i < n; i++) {
    let s = 0;
    for (let p = 0; p < w * h; p++) s += Math.abs(raw[i * w * h + p] - raw[(i - 1) * w * h + p]);
    diffs.push(s / (w * h));
  }
  return { FPS, diffs, light };
}

// the state the game was in at time t: what the last screenshot before it showed
const stateAt = (steps, t) => { let s = null; for (const x of steps) { if (x.t <= t) s = x.state; else break; } return s; };

function windows(file, steps) {
  const { FPS, diffs, light } = motion(file);
  const dur = diffs.length / FPS;
  const still = diffs.filter((d) => d < 0.35).length / diffs.length;
  log(`  picture: brightness ${light.toFixed(0)}/255, ${(100 * still).toFixed(0)}% of it still, average change ${(diffs.reduce((a, b) => a + b, 0) / diffs.length).toFixed(1)}`);
  const out = [];
  for (let s = 3; s + CLIP_SECONDS <= dur - 0.5; s += 0.5) {
    if (AI) {
      let ok = true;
      for (let t = s; t <= s + CLIP_SECONDS; t += 0.5) if (stateAt(steps, t) !== 'gameplay') { ok = false; break; }
      if (!ok) continue;
    }
    const seg = diffs.slice(Math.round(s * FPS) + 1, Math.round((s + CLIP_SECONDS) * FPS));
    if (!seg.length) continue;
    const mean = seg.reduce((a, b) => a + b, 0) / seg.length;
    // no frozen second in it, and no huge jumps (scene cuts, flashes, page changes)
    // (still for more than a tenth of it counts as frozen: a pause, a menu, a loading screen)
    const frozen = seg.filter((d) => d < 0.35).length > seg.length * 0.1;
    const jumps = seg.filter((d) => d > 60).length;
    if (frozen || mean < 0.8) continue;
    out.push({ start: s, mean, score: Math.min(mean, 25) - jumps * 4 });
  }
  out.sort((a, b) => b.score - a.score);
  // the best, then the best that doesn't overlap it
  const best = [];
  for (const w of out) if (best.every((b) => Math.abs(b.start - w.start) >= CLIP_SECONDS)) { best.push(w); if (best.length === 3) break; }
  return { best, dur };
}

function frameAt(file, t, width = 640) {
  return execFileSync('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', file, '-frames:v', '1', '-vf', `scale=${width}:-2`, '-q:v', '4', '-f', 'image2', '-c:v', 'mjpeg', '-'], { maxBuffer: 1 << 26 });
}

// ---- saving -----------------------------------------------------------------------
function save(game, file, start) {
  const tmp = path.join(DEBUG_DIR, `${game.slug}.mp4`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(start), '-t', String(CLIP_SECONDS), '-i', file, '-an',
    '-vf', 'scale=720:-2:flags=lanczos,fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-profile:v', 'high', '-movflags', '+faststart', tmp]);
  const hash = crypto.createHash('sha1').update(fs.readFileSync(tmp)).digest('hex').slice(0, 6);
  const base = `${game.slug}-${hash}`;
  // replace this game's old clip, if any
  for (const f of fs.readdirSync(CLIPS_DIR)) if (f.startsWith(`${game.slug}-`) && /\.(mp4|jpg)$/.test(f) && f.slice(game.slug.length + 1).match(/^[0-9a-f]{6}\./)) fs.rmSync(path.join(CLIPS_DIR, f));
  fs.copyFileSync(tmp, path.join(CLIPS_DIR, `${base}.mp4`));
  fs.writeFileSync(path.join(CLIPS_DIR, `${base}.jpg`), frameAt(file, start, 720));
  return { clip: `/clips/${base}.mp4`, poster: `/clips/${base}.jpg`, bytes: fs.statSync(tmp).size };
}

// ---- run ----------------------------------------------------------------------------
for (const game of targets) {
  log(`${game.name} (${game.slug})`);
  const dir = path.join(DEBUG_DIR, game.slug);
  fs.mkdirSync(dir, { recursive: true });
  let result = null, reason = '';
  try {
    const { video, steps } = await session(game, dir);
    fs.writeFileSync(path.join(dir, 'steps.json'), JSON.stringify(steps, null, 1));
    if (!video || !fs.existsSync(video)) throw new Error('no video was recorded');
    const { best, dur } = windows(video, steps);
    log(`  recorded ${dur.toFixed(0)}s, ${best.length} usable stretch(es)`);
    if (!best.length) reason = steps.some((s) => s.state === 'gameplay') ? 'gameplay never moved enough' : 'never got into gameplay';
    for (const w of best) {
      let verdict = { gameplay: true, score: null, why: 'motion only' };
      if (AI) {
        const frames = [1, 3.5, 6].map((d) => frameAt(video, w.start + d));
        verdict = await judge({ frames, game });
        log(`  ${w.start}s: ${verdict.gameplay ? 'gameplay' : 'not gameplay'}, ${verdict.score}/10 (${verdict.why})`);
        if (!verdict.gameplay || verdict.score < 6) { reason = `frames didn't pass: ${verdict.why}`; continue; }
      }
      const saved = save(game, video, w.start);
      result = { ...saved, start: w.start, score: verdict.score, ai: AI, recorded: new Date().toISOString() };
      break;
    }
  } catch (e) { reason = e.message; }
  if (result) {
    const { bytes, ...entry } = result;
    manifest.clips[game.slug] = entry;
    delete manifest.failed[game.slug];
    log(`  saved ${entry.clip} (${(bytes / 1024).toFixed(0)} KB)`);
  } else {
    manifest.failed[game.slug] = { reason, at: new Date().toISOString() };
    log(`  no clip: ${reason}`);
  }
  writeJson(MANIFEST, manifest);
}
log(`done. ${usage.calls} Claude calls, ${usage.input} in / ${usage.output} out tokens, about $${spent().toFixed(3)}`);
