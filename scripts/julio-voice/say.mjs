// Julio's voice, made offline: Kokoro-82M (Apache-2.0) through onnxruntime-node.
// usage: node say.mjs <lines.json> <outdir> [voice=am_puck] [speed=1]
// lines.json: { "<id>": "<text to say>", ... }  -> <outdir>/<id>.wav (24 kHz mono float -> 16-bit)
import ort from 'onnxruntime-node';
import { phonemize as espeak } from 'phonemizer';
import fs from 'node:fs';
import path from 'node:path';

const VOCAB = { ';': 1, ':': 2, ',': 3, '.': 4, '!': 5, '?': 6, '—': 9, '…': 10, '"': 11, '(': 12, ')': 13, '“': 14, '”': 15, ' ': 16, '̃': 17, 'ʣ': 18, 'ʥ': 19, 'ʦ': 20, 'ʨ': 21, 'ᵝ': 22, 'ꭧ': 23, A: 24, I: 25, O: 31, Q: 33, S: 35, T: 36, W: 39, Y: 41, 'ᵊ': 42, a: 43, b: 44, c: 45, d: 46, e: 47, f: 48, h: 50, i: 51, j: 52, k: 53, l: 54, m: 55, n: 56, o: 57, p: 58, q: 59, r: 60, s: 61, t: 62, u: 63, v: 64, w: 65, x: 66, y: 67, z: 68, 'ɑ': 69, 'ɐ': 70, 'ɒ': 71, 'æ': 72, 'β': 75, 'ɔ': 76, 'ɕ': 77, 'ç': 78, 'ɖ': 80, 'ð': 81, 'ʤ': 82, 'ə': 83, 'ɚ': 85, 'ɛ': 86, 'ɜ': 87, 'ɟ': 90, 'ɡ': 92, 'ɥ': 99, 'ɨ': 101, 'ɪ': 102, 'ʝ': 103, 'ɯ': 110, 'ɰ': 111, 'ŋ': 112, 'ɳ': 113, 'ɲ': 114, 'ɴ': 115, 'ø': 116, 'ɸ': 118, 'θ': 119, 'œ': 120, 'ɹ': 123, 'ɾ': 125, 'ɻ': 126, 'ʁ': 128, 'ɽ': 129, 'ʂ': 130, 'ʃ': 131, 'ʈ': 132, 'ʧ': 133, 'ʊ': 135, 'ʋ': 136, 'ʌ': 138, 'ɣ': 139, 'ɤ': 140, 'χ': 142, 'ʎ': 143, 'ʒ': 147, 'ʔ': 148, 'ˈ': 156, 'ˌ': 157, 'ː': 158, 'ʰ': 162, 'ʲ': 164, '↓': 169, '→': 171, '↗': 172, '↘': 173, 'ᵻ': 177 };

const PUNCT = ';:,.!?¡¿—…"«»“”(){}[]';
const PUNCT_RE = new RegExp(`(\\s*[${PUNCT.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}]+\\s*)+`, 'g');

function norm(t) {
  return t.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\S \n]/g, ' ').replace(/  +/g, ' ')
    .replace(/\b(y)eah?\b/gi, "$1e'a").trim();
}
async function phonemes(text) {
  text = norm(text);
  const parts = []; let at = 0;
  for (const m of text.matchAll(PUNCT_RE)) {
    if (at < m.index) parts.push({ p: false, t: text.slice(at, m.index) });
    if (m[0].length) parts.push({ p: true, t: m[0] });
    at = m.index + m[0].length;
  }
  if (at < text.length) parts.push({ p: false, t: text.slice(at) });
  const out = (await Promise.all(parts.map(async ({ p, t }) => p ? t : (await espeak(t, 'en-us')).join(' ')))).join('');
  return out.replace(/ʲ/g, 'j').replace(/r/g, 'ɹ').replace(/x/g, 'k').replace(/ɬ/g, 'l')
    .replace(/(?<=[a-zɹː])(?=hˈʌndɹɪd)/g, ' ').replace(/ z(?=[;:,.!?¡¿—…"«»“” ]|$)/g, 'z')
    .replace(/(?<=nˈaɪn)ti(?!ː)/g, 'di').trim();
}

function wav(samples, rate) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(samples[i] * 32767))), 44 + i * 2);
  return b;
}

const [, , linesFile, outDir, voiceSpec = 'am_puck', speedArg = '1'] = process.argv;
const here = path.dirname(new URL(import.meta.url).pathname);
const lines = JSON.parse(fs.readFileSync(linesFile, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });
// voice: "am_puck" or a blend like "am_puck:0.7,am_fenrir:0.3"
const voice = new Float32Array(510 * 256);
for (const part of voiceSpec.split(',')) {
  const [name, w = '1'] = part.split(':');
  const v = new Float32Array(fs.readFileSync(path.join(here, 'voices', name + '.bin')).buffer.slice(0));
  for (let i = 0; i < voice.length; i++) voice[i] += v[i] * +w;
}
const session = await ort.InferenceSession.create(path.join(here, 'kokoro-q8.onnx'));
const speed = +speedArg;
let n = 0;
for (const [id, text] of Object.entries(lines)) {
  const out = path.join(outDir, id + '.wav');
  if (fs.existsSync(out)) continue;
  const ph = await phonemes(text);
  const ids = Array.from(ph).map((c) => VOCAB[c]).filter((x) => x !== undefined).slice(0, 510);
  const tokens = [0, ...ids, 0];
  const row = Math.min(Math.max(tokens.length - 2, 0), 509) * 256;
  const res = await session.run({
    input_ids: new ort.Tensor('int64', BigInt64Array.from(tokens.map(BigInt)), [1, tokens.length]),
    style: new ort.Tensor('float32', voice.slice(row, row + 256), [1, 256]),
    speed: new ort.Tensor('float32', Float32Array.from([speed]), [1]),
  });
  fs.writeFileSync(out, wav(res.waveform.data, 24000));
  n++;
  if (n % 20 === 0) console.log(n, id);
}
console.log('done', n);
