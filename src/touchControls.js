// On-screen controls for games that need a keyboard, on phones and tablets.
//
// Only games that run on Julio's own pages can take them: the buttons press keys
// inside the game's page (see press() in /bridge.js). A game shown from another
// website can't be reached, so it can only be played by touching the game itself.
//
// Each game: what goes under the left thumb, what goes under the right, and
// anything small in between. Keys are named as KeyboardEvent.code names them.
//   pad      a d-pad: { up, down, left, right } keys; `eight` lets it press two
//            at once (diagonals)
//   steer    two big buttons side by side, for games that only turn
//   buttons  round buttons, the first one biggest and nearest the thumb
//   middle   small pills between the two sides
//   aspect   the game's shape, so a phone held upright gives it just the room it
//            needs and the controls the rest
const ARROWS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const WASD = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' };

export const TOUCH = {
  // a ball rolling down a slope: it only turns
  slope: {
    left: { steer: { key: 'ArrowLeft', label: 'Left', dir: 'left' } },
    right: { steer: { key: 'ArrowRight', label: 'Right', dir: 'right' } },
    aspect: 16 / 9,
  },
  'the-little-giant': {
    left: { pad: ARROWS },
    right: { buttons: [{ key: 'ArrowUp', label: 'Jump' }, { key: 'ShiftLeft', label: 'Dash' }] },
    aspect: 4 / 3,
  },
  // Google's Snake turns on the arrows; any arrow starts it
  'google-snake': {
    left: { pad: ARROWS },
    right: { buttons: [{ key: 'Space', label: 'Start' }] },
    aspect: 1,
  },
  // move with one pad, shoot in four directions with the other
  'the-binding-of-isaac-wrath-of-the-lamb': {
    left: { pad: WASD, eight: true, label: 'Move' },
    right: { pad: ARROWS, label: 'Shoot' },
    middle: [{ key: 'KeyE', label: 'Bomb' }, { key: 'Space', label: 'Item' }, { key: 'KeyQ', label: 'Pill' }],
    aspect: 4 / 3,
  },
};

// Julio's Emulator: every console's controller, from the buttons the emulator page
// lists for it (BUTTONS in public/games/julios-emulator/index.html). Each button is
// one of the emulator's own inputs, by number.
//   D-pad, stick and joystick go under the left thumb; face buttons under the right,
//   in the console's own order (B bottom-left of A, like the real pads); shoulder
//   buttons along the top; Start and Select in the middle.
const SHOULDER = /^(L|R|L1|R1|L2|R2|Z|Option 1|Option 2)$/;
const MIDDLE = /^(Start|Select|Mode|Run|Pause|Reset|Option|1 \/ Start|\*|#|Microphone)$/;
// the order face buttons sit in, nearest the thumb first
const FACE_ORDER = {
  snes: ['B', 'A', 'Y', 'X'], nds: ['B', 'A', 'Y', 'X'],
  psx: ['Cross', 'Circle', 'Square', 'Triangle'],
  segaMD: ['A', 'B', 'C', 'X', 'Y', 'Z'], sega32x: ['A', 'B', 'C', 'X', 'Y', 'Z'],
};
const SHORT = { Cross: '✕', Circle: '○', Square: '□', Triangle: '△', 'Button 1': '1', 'Button 2': '2', 'Left fire': 'L', 'Right fire': 'R', '1 / Start': '1' };
// a screen's shape, by console (width / height)
const SCREEN = { gb: 10 / 9, gbc: 10 / 9, gba: 3 / 2, nds: 2 / 3, segaGG: 10 / 9, ngp: 20 / 19, ws: 14 / 9, lynx: 160 / 102, vb: 12 / 7 };

export function emulatorLayout(core, list) {
  if (!list?.length) return null;
  const group = (name) => list.filter((b) => b.group === name);
  const pads = [...new Set(list.filter((b) => b.group !== 'buttons').map((b) => b.group))];
  // a pad's four inputs come up, down, left, right (see pad() on the emulator page)
  const asPad = (name) => { const p = group(name); return p.length === 4 ? { up: p[0].id, down: p[1].id, left: p[2].id, right: p[3].id } : null; };
  const leftPad = pads[0] && asPad(pads[0]);
  const plain = group('buttons');
  const shoulders = plain.filter((b) => SHOULDER.test(b.label) && core !== 'segaMD' && core !== 'sega32x' && core !== 'lynx');
  const middle = plain.filter((b) => MIDDLE.test(b.label) && !shoulders.includes(b));
  let face = plain.filter((b) => !shoulders.includes(b) && !middle.includes(b));
  const order = FACE_ORDER[core];
  if (order) face = order.map((l) => face.find((b) => b.label === l)).filter(Boolean).concat(face.filter((b) => !order.includes(b.label)));
  else face = [...face].reverse();      // (the page lists A before B; B sits nearer the thumb)
  // Coleco's keypad is too much for a phone: the two fire buttons only
  if (core === 'coleco') face = face.filter((b) => /fire/.test(b.label));
  const label = (b) => SHORT[b.label] || b.label;
  // a second pad (N64's C buttons, Virtual Boy's right pad, WonderSwan's Y pad) sits small above the face buttons
  const second = pads[1] && pads[1] !== 'D-pad' ? asPad(pads[1]) : null;
  return {
    emulator: true,
    left: leftPad ? { pad: leftPad, eight: true, analog: pads[0] === 'Stick' } : null,
    right: { buttons: face.map((b) => ({ key: b.id, label: label(b) })), pad: second, padLabel: second ? pads[1] : null },
    middle: middle.map((b) => ({ key: b.id, label: label(b) })),
    shoulders: shoulders.map((b) => ({ key: b.id, label: label(b) })),
    aspect: SCREEN[core] || 4 / 3,
  };
}

export const emulatorAspect = (core) => SCREEN[core] || 4 / 3;
