// Sea Battle: each side hides a fleet on an 8 × 8 sea and they take turns firing
// at the other's. A hit fires again; a miss hands the turn over. Sink the whole
// fleet to win.
// state: { fleets: { a: ship[], b: ship[] }, shots: { a: index[], b: index[] }, turn, ready: { a, b } }
// shots.a are the shots fired AT a's sea. A ship is { n: name, cells: index[] }.

export const SIZE = 8;
export const FLEET = [['Flagship', 4], ['Cruiser', 3], ['Frigate', 2], ['Patrol boat', 2]];

export function randomFleet() {
  for (;;) {
    const taken = new Set(), ships = [];
    let ok = true;
    for (const [n, len] of FLEET) {
      let placed = false;
      for (let tries = 0; tries < 200 && !placed; tries++) {
        const down = Math.random() < 0.5;
        const r = Math.floor(Math.random() * (down ? SIZE - len + 1 : SIZE));
        const c = Math.floor(Math.random() * (down ? SIZE : SIZE - len + 1));
        const cells = Array.from({ length: len }, (_, k) => (down ? (r + k) * SIZE + c : r * SIZE + c + k));
        // (ships don't touch, even at the corners)
        const near = (i) => { const y = Math.floor(i / SIZE), x = i % SIZE; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (taken.has((y + dy) * SIZE + x + dx) && y + dy >= 0 && y + dy < SIZE && x + dx >= 0 && x + dx < SIZE) return true; return false; };
        if (cells.some(near)) continue;
        cells.forEach((i) => taken.add(i));
        ships.push({ n, cells });
        placed = true;
      }
      if (!placed) { ok = false; break; }
    }
    if (ok) return ships;
  }
}

export const start = () => ({ fleets: { a: randomFleet(), b: randomFleet() }, shots: { a: [], b: [] }, turn: 'a', ready: { a: false, b: true } });

const other = (s) => (s === 'a' ? 'b' : 'a');
export const sunk = (ship, shots) => ship.cells.every((i) => shots.includes(i));
export const shipAt = (fleet, i) => fleet.find((s) => s.cells.includes(i));

// `side` fires at the other side's sea
export function fire(state, i) {
  const target = other(state.turn);
  const shots = { ...state.shots, [target]: [...state.shots[target], i] };
  const hit = !!shipAt(state.fleets[target], i);
  return { ...state, shots, turn: hit ? state.turn : target, last: { by: state.turn, i, hit } };
}

export function winner(state) {
  for (const s of ['a', 'b']) if (state.fleets[s].every((ship) => sunk(ship, state.shots[s]))) return other(s);
  return null;
}

// The computer: once it has hit a ship that's still afloat, it works along it;
// otherwise it fires on a checkerboard, which finds every ship sooner.
export function pick(state) {
  const target = other(state.turn), shots = state.shots[target], fleet = state.fleets[target];
  const open = (i) => i >= 0 && i < SIZE * SIZE && !shots.includes(i);
  const hits = shots.filter((i) => { const s = shipAt(fleet, i); return s && !sunk(s, shots); });
  if (hits.length) {
    const tries = [];
    const line = hits.length > 1 && (Math.floor(hits[0] / SIZE) === Math.floor(hits[1] / SIZE) ? 'row' : hits[0] % SIZE === hits[1] % SIZE ? 'col' : null);
    for (const h of hits) {
      const r = Math.floor(h / SIZE), c = h % SIZE;
      const near = [[r - 1, c, 'col'], [r + 1, c, 'col'], [r, c - 1, 'row'], [r, c + 1, 'row']];
      for (const [y, x, dir] of near) if (y >= 0 && y < SIZE && x >= 0 && x < SIZE && open(y * SIZE + x) && (!line || dir === line)) tries.push(y * SIZE + x);
    }
    if (tries.length) return tries[Math.floor(Math.random() * tries.length)];
  }
  const all = Array.from({ length: SIZE * SIZE }, (_, i) => i).filter(open);
  const even = all.filter((i) => (Math.floor(i / SIZE) + (i % SIZE)) % 2 === 0);
  const from = even.length ? even : all;
  return from[Math.floor(Math.random() * from.length)];
}
