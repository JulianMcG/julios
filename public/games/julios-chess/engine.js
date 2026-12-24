// The bots' brain and Julio's eye: Stockfish 18 (lite, one thread; GPL-3.0, unchanged,
// in ./engine with its licence), run in a worker of its own so the page never waits on it.
// One search at a time; asks queue up behind each other.
const ROOT = new URL('./engine/', import.meta.url);
const SCRIPT = new URL('stockfish-18-lite-single.js', ROOT).href;
const WASM = new URL('stockfish-18-lite-single.wasm', ROOT).href;

// (?debug on the page shows what the engines said: a list kept here)
export const engineLog = [];
const log = (t) => { engineLog.push(`${new Date().toISOString().slice(11, 19)} ${t}`); if (engineLog.length > 60) engineLog.shift(); };

export class Engine {
  constructor() {
    this.worker = null;
    this.ready = null;
    this.queue = Promise.resolve();
    this.onLine = null;
    this.options = {};
  }
  start() {
    if (this.ready) return this.ready;
    this.ready = new Promise((ok, bad) => {
      try {
        // (the address after # tells the engine where its .wasm is; ",worker" after it would mean a helper thread, which this one-thread build never starts)
        this.worker = new Worker(`${SCRIPT}#${encodeURIComponent(WASM)}`);
      } catch (e) { bad(e); return; }
      this.worker.onmessage = (e) => {
        const line = typeof e.data === 'string' ? e.data : '';
        if (!line.startsWith('info depth') || line.includes('bestmove')) log(line || JSON.stringify(e.data).slice(0, 120));
        if (line === 'uciok') { this.send('setoption name Hash value 16'); this.send('isready'); }
        else if (line === 'readyok' && !this.started) { this.started = true; ok(); }
        this.onLine?.(line);
      };
      this.worker.onerror = (e) => { log(`error: ${e.message || e.type} ${e.filename || ''}:${e.lineno || ''}`); bad(e); };
      this.send('uci');
      setTimeout(() => { if (!this.started) log('timed out starting'); bad(new Error('The engine took too long to start.')); }, 30000);
    });
    return this.ready;
  }
  send(cmd) { log(`> ${cmd}`); this.worker?.postMessage(cmd); }
  set(name, value) {
    if (this.options[name] === value) return;
    this.options[name] = value;
    this.send(`setoption name ${name} value ${value}`);
  }
  // fen: the position. go: 'depth 10', 'movetime 500'. opts: UCI options for this search.
  // Gives { best, lines: [{ move, cp, mate, pv }] } (scores from the side to move's view).
  search(fen, go, opts = {}) {
    const run = async () => {
      await this.start();
      for (const [k, v] of Object.entries({ 'Skill Level': 20, UCI_LimitStrength: 'false', MultiPV: 1, ...opts })) this.set(k, v);
      return new Promise((ok) => {
        const lines = [];
        this.onLine = (line) => {
          if (line.startsWith('info') && line.includes(' pv ') && !line.includes('upperbound') && !line.includes('lowerbound')) {
            const n = +(line.match(/ multipv (\d+)/)?.[1] || 1);
            const cp = line.match(/ score cp (-?\d+)/), mate = line.match(/ score mate (-?\d+)/);
            const pv = line.split(' pv ')[1].trim().split(' ');
            lines[n - 1] = { move: pv[0], cp: cp ? +cp[1] : null, mate: mate ? +mate[1] : null, pv };
          } else if (line.startsWith('bestmove')) {
            this.onLine = null;
            const best = line.split(' ')[1];
            ok({ best: best && best !== '(none)' ? best : null, lines: lines.filter(Boolean) });
          }
        };
        this.send(`position fen ${fen}`);
        this.send(`go ${go}`);
      });
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }
  stop() { this.send('stop'); }
  quit() { try { this.worker?.terminate(); } catch { /* gone */ } this.worker = null; this.ready = null; this.started = false; this.options = {}; }
}

// A score in centipawns for White, from a line (side to move's view) and whose move it was
export const whiteCp = (line, turn) => {
  if (!line) return 0;
  const s = line.mate != null ? (line.mate > 0 ? 10000 - line.mate * 10 : -10000 - line.mate * 10) : line.cp;
  return turn === 'w' ? s : -s;
};
// how likely the side is to win from a score, 0..100 (the usual curve for engine scores)
export const winChance = (cp) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp)))) - 1);
