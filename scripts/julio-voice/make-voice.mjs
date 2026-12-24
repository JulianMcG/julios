// Makes Julio's voice clips (public/games/julios-chess/voice/<id>.mp3) from the lines in
// public/games/julios-chess/lines.js. Only clips that are missing get made, so after
// changing a line, delete its clip (or the whole voice folder) and run this again.
//
// Needs, in this folder: node_modules with onnxruntime-node and phonemizer
// (npm install onnxruntime-node phonemizer), kokoro-q8.onnx (Kokoro-82M v1.0, quantized,
// Apache-2.0: model_quantized.onnx from onnx-community/Kokoro-82M-v1.0-ONNX) and
// voices/am_puck.bin (from the kokoro-js package's voices folder), plus ffmpeg.
//   node scripts/julio-voice/make-voice.mjs
import { allLines, SOUNDS } from '../../public/games/julios-chess/lines.js';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const here = path.dirname(new URL(import.meta.url).pathname);
const dest = path.resolve(here, '../../public/games/julios-chess/voice');
const VOICE = 'am_puck', SPEED = '1.02';
fs.mkdirSync(dest, { recursive: true });
const todo = {};
for (const [id, text] of allLines()) {
  if (fs.existsSync(path.join(dest, id + '.mp3'))) continue;
  let say = text;
  for (const [re, to] of SOUNDS) say = say.replace(re, to);
  todo[id] = say;
}
const n = Object.keys(todo).length;
console.log(`${n} clips to make`);
if (n) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'julio-'));
  fs.writeFileSync(path.join(tmp, 'lines.json'), JSON.stringify(todo));
  execFileSync('node', [path.join(here, 'say.mjs'), path.join(tmp, 'lines.json'), path.join(tmp, 'wav'), VOICE, SPEED], { stdio: 'inherit' });
  for (const id of Object.keys(todo)) {
    // a touch higher (he's a small guy in a can), cleaned up and evened out
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(tmp, 'wav', id + '.wav'),
      '-af', 'asetrate=24000*1.05,aresample=24000,atempo=0.97,highpass=f=90,acompressor=threshold=-20dB:ratio=3:attack=5:release=80,alimiter=limit=0.95,silenceremove=start_periods=1:start_threshold=-50dB',
      '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', path.join(dest, id + '.mp3')]);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
}
// the clips no line uses any more
const ids = new Set(allLines().map(([id]) => id));
for (const f of fs.readdirSync(dest)) if (f.endsWith('.mp3') && !ids.has(f.slice(0, -4))) { fs.rmSync(path.join(dest, f)); console.log('removed', f); }
console.log('done');
