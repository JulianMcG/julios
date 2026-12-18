// What each button does in well-known games, so the controls menu can say "Jump"
// rather than "A". Keyed by console, then by the game's name with punctuation,
// regions and "the" taken out. A game that isn't listed keeps the plain names.
const N = (s) => s.toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/&/g, ' and ').replace(/\bthe\b/g, ' ').replace(/[^a-z0-9]+/g, '');

const MOVE = { 'D-pad': 'Move' };
const marioNes = { ...MOVE, A: 'Jump', B: 'Run / fireball', Start: 'Pause' };
const pokemonGb = { ...MOVE, A: 'Confirm / talk', B: 'Cancel', Start: 'Menu', Select: 'Registered item' };
const pokemonGba = { ...MOVE, A: 'Confirm / talk', B: 'Cancel / run', Start: 'Menu', Select: 'Registered item' };
const oot = { Stick: 'Move', A: 'Action', B: 'Sword', Z: 'Target', R: 'Shield', 'C buttons': 'Items', Start: 'Pause menu' };
const sonic = { ...MOVE, A: 'Jump', B: 'Jump', C: 'Jump', Start: 'Pause' };
const tetris = { ...MOVE, A: 'Rotate right', B: 'Rotate left', Start: 'Pause' };

const TABLE = {
  nes: {
    'Super Mario Bros': marioNes,
    'Super Mario Bros 3': marioNes,
    'Super Mario Bros 2': { ...MOVE, A: 'Jump', B: 'Pick up / throw', Start: 'Pause' },
    'Legend of Zelda': { ...MOVE, A: 'Sword', B: 'Use item', Start: 'Inventory', Select: 'Pause' },
    'Zelda II Adventure of Link': { ...MOVE, A: 'Jump', B: 'Attack', Start: 'Spells' },
    Metroid: { ...MOVE, A: 'Jump', B: 'Shoot', Start: 'Pause', Select: 'Missiles' },
    'Mega Man': { ...MOVE, A: 'Jump', B: 'Shoot', Start: 'Weapons' },
    'Mega Man 2': { ...MOVE, A: 'Jump', B: 'Shoot', Start: 'Weapons' },
    'Mega Man 3': { ...MOVE, A: 'Jump', B: 'Shoot', Start: 'Weapons' },
    Castlevania: { ...MOVE, A: 'Jump', B: 'Whip', Start: 'Pause' },
    Contra: { ...MOVE, A: 'Jump', B: 'Shoot', Start: 'Pause' },
    'Mike Tysons Punch Out': { ...MOVE, A: 'Right punch', B: 'Left punch', Start: 'Star punch', Select: 'Catch breath' },
    'Punch Out': { ...MOVE, A: 'Right punch', B: 'Left punch', Start: 'Star punch', Select: 'Catch breath' },
    Tetris: tetris,
    'Dr Mario': tetris,
    'Kirbys Adventure': { ...MOVE, A: 'Jump / fly', B: 'Inhale / attack', Select: 'Drop ability', Start: 'Pause' },
    Excitebike: { ...MOVE, A: 'Accelerate', B: 'Turbo', Start: 'Pause' },
    'Donkey Kong': { ...MOVE, A: 'Jump', Start: 'Pause' },
    'Ninja Gaiden': { ...MOVE, A: 'Jump', B: 'Attack', Start: 'Pause' },
  },
  snes: {
    'Super Mario World': { ...MOVE, B: 'Jump', A: 'Spin jump', Y: 'Run / grab', X: 'Run / grab', Select: 'Reserve item', Start: 'Pause', L: 'Look left', R: 'Look right' },
    'Legend of Zelda A Link to Past': { ...MOVE, B: 'Sword', A: 'Action / dash', Y: 'Use item', X: 'Map', Start: 'Inventory', Select: 'Save menu' },
    'Super Metroid': { ...MOVE, X: 'Shoot', A: 'Jump', B: 'Run', Y: 'Cancel item', Select: 'Pick weapon', L: 'Aim down', R: 'Aim up', Start: 'Pause' },
    'Donkey Kong Country': { ...MOVE, B: 'Jump', Y: 'Roll / run', A: 'Switch Kong', Start: 'Pause' },
    'Donkey Kong Country 2 Diddys Kong Quest': { ...MOVE, B: 'Jump', Y: 'Roll / run', A: 'Team up', Start: 'Pause' },
    'Super Mario Kart': { ...MOVE, B: 'Accelerate', Y: 'Brake', A: 'Use item', L: 'Use item', R: 'Hop / drift', X: 'Look back', Start: 'Pause' },
    'Street Fighter II Turbo': { ...MOVE, Y: 'Light punch', X: 'Medium punch', L: 'Heavy punch', B: 'Light kick', A: 'Medium kick', R: 'Heavy kick', Start: 'Pause' },
    'Super Street Fighter II': { ...MOVE, Y: 'Light punch', X: 'Medium punch', L: 'Heavy punch', B: 'Light kick', A: 'Medium kick', R: 'Heavy kick', Start: 'Pause' },
    'Street Fighter II': { ...MOVE, Y: 'Light punch', X: 'Medium punch', L: 'Heavy punch', B: 'Light kick', A: 'Medium kick', R: 'Heavy kick', Start: 'Pause' },
    'Chrono Trigger': { ...MOVE, A: 'Confirm / talk', B: 'Cancel / run', X: 'Menu', Start: 'Pause' },
    'Final Fantasy III': { ...MOVE, A: 'Confirm / talk', B: 'Cancel / run', X: 'Menu' },
    'Final Fantasy VI': { ...MOVE, A: 'Confirm / talk', B: 'Cancel / run', X: 'Menu' },
    EarthBound: { ...MOVE, A: 'Confirm / talk', B: 'Cancel', X: 'Map', Start: 'Pause' },
    'Super Mario World 2 Yoshis Island': { ...MOVE, B: 'Jump', Y: 'Swallow', A: 'Throw egg', X: 'Throw egg', Start: 'Pause' },
    'Kirby Super Star': { ...MOVE, B: 'Jump', Y: 'Inhale / ability', A: 'Make a helper', X: 'Drop ability', Start: 'Pause' },
    'Mega Man X': { ...MOVE, B: 'Jump', Y: 'Shoot', A: 'Dash', L: 'Weapon left', R: 'Weapon right', Start: 'Weapons' },
  },
  n64: {
    'Super Mario 64': { Stick: 'Move', A: 'Jump', B: 'Punch / kick', Z: 'Crouch', R: 'Camera mode', 'C buttons': 'Camera', Start: 'Pause' },
    'Legend of Zelda Ocarina of Time': oot,
    'Legend of Zelda Majoras Mask': oot,
    'Mario Kart 64': { Stick: 'Steer', A: 'Accelerate', B: 'Brake', Z: 'Use item', R: 'Hop / drift', Start: 'Pause' },
    GoldenEye007: { Stick: 'Move / turn', Z: 'Fire', A: 'Next weapon', B: 'Action / reload', R: 'Aim', 'C buttons': 'Look / strafe', Start: 'Pause' },
    'Super Smash Bros': { Stick: 'Move', A: 'Attack', B: 'Special', Z: 'Shield', R: 'Grab', 'C buttons': 'Jump', Start: 'Pause' },
    'Banjo Kazooie': { Stick: 'Move', A: 'Jump', B: 'Attack', Z: 'Crouch', R: 'Camera', 'C buttons': 'Camera / moves', Start: 'Pause' },
    'Star Fox 64': { Stick: 'Fly', A: 'Shoot', B: 'Bomb', Z: 'Tilt left', R: 'Tilt right', Start: 'Pause' },
  },
  gb: {
    Tetris: tetris,
    'Pokemon Red Version': pokemonGb, 'Pokemon Blue Version': pokemonGb, 'Pokemon Yellow Version Special Pikachu Edition': pokemonGb,
    'Pokemon Gold Version': pokemonGb, 'Pokemon Silver Version': pokemonGb, 'Pokemon Crystal Version': pokemonGb,
    'Super Mario Land': { ...MOVE, A: 'Jump', B: 'Run / throw', Start: 'Pause' },
    'Super Mario Land 2 6 Golden Coins': { ...MOVE, A: 'Jump', B: 'Run / throw', Start: 'Pause' },
    'Legend of Zelda Links Awakening': { ...MOVE, A: 'Item A', B: 'Item B', Start: 'Inventory', Select: 'Map' },
    'Legend of Zelda Links Awakening DX': { ...MOVE, A: 'Item A', B: 'Item B', Start: 'Inventory', Select: 'Map' },
    'Kirbys Dream Land': { ...MOVE, A: 'Jump / fly', B: 'Inhale', Start: 'Pause' },
  },
  gba: {
    'Pokemon Ruby Version': pokemonGba, 'Pokemon Sapphire Version': pokemonGba, 'Pokemon Emerald Version': pokemonGba,
    'Pokemon FireRed Version': pokemonGba, 'Pokemon LeafGreen Version': pokemonGba,
    'Mario Kart Super Circuit': { ...MOVE, A: 'Accelerate', B: 'Brake', L: 'Use item', R: 'Hop / drift', Start: 'Pause' },
    'Legend of Zelda Minish Cap': { ...MOVE, A: 'Item A', B: 'Item B', R: 'Action / roll', L: 'Kinstones', Start: 'Menu', Select: 'Ask Ezlo' },
    'Metroid Fusion': { ...MOVE, A: 'Jump', B: 'Shoot', R: 'Missiles', L: 'Aim diagonally', Start: 'Pause' },
    'Metroid Zero Mission': { ...MOVE, A: 'Jump', B: 'Shoot', R: 'Missiles', L: 'Aim diagonally', Start: 'Pause' },
    'Super Mario Advance': { ...MOVE, A: 'Jump', B: 'Pick up / throw', Start: 'Pause' },
    'Super Mario Advance 2 Super Mario World': { ...MOVE, A: 'Jump', B: 'Run / grab', R: 'Spin jump', Start: 'Pause', Select: 'Reserve item' },
  },
  segaMD: {
    'Sonic Hedgehog': sonic, 'Sonic Hedgehog 2': sonic, 'Sonic Hedgehog 3': sonic, 'Sonic and Knuckles': sonic,
    'Streets of Rage 2': { ...MOVE, A: 'Special', B: 'Attack', C: 'Jump', Start: 'Pause' },
  },
  psx: {
    'Crash Bandicoot': { ...MOVE, Cross: 'Jump', Square: 'Spin', Circle: 'Spin', R1: 'Crouch', Start: 'Pause' },
    'Crash Bandicoot 2 Cortex Strikes Back': { ...MOVE, Cross: 'Jump', Square: 'Spin', Circle: 'Crouch / slide', Start: 'Pause' },
    'Crash Bandicoot Warped': { ...MOVE, Cross: 'Jump', Square: 'Spin', Circle: 'Crouch / slide', Start: 'Pause' },
    'Spyro Dragon': { ...MOVE, Cross: 'Jump / glide', Circle: 'Flame', Square: 'Charge', L1: 'Camera left', R1: 'Camera right', Start: 'Pause' },
    'Final Fantasy VII': { ...MOVE, Circle: 'Confirm', Cross: 'Cancel', Triangle: 'Menu', Start: 'Pause' },
  },
};
TABLE.sega32x = TABLE.segaMD;
const INDEX = {};
Object.keys(TABLE).forEach((core) => {
  INDEX[core] = {};
  Object.keys(TABLE[core]).forEach((name) => { INDEX[core][N(name)] = TABLE[core][name]; });
});

// what each button does in this game, by the button's label ("A", "Start", "D-pad"), or null
export function gameActions(core, ...names) {
  const list = INDEX[core];
  if (!list) return null;
  for (const n of names) {
    if (!n) continue;
    const k = N(n.replace(/\.[a-z0-9]{2,4}$/i, ''));
    if (list[k]) return list[k];
  }
  // "Pokemon Emerald" for "Pokemon Emerald Version": a name that starts the other
  for (const n of names) {
    const k = n && N(n.replace(/\.[a-z0-9]{2,4}$/i, ''));
    if (!k || k.length < 8) continue;
    const hit = Object.keys(list).filter((key) => key.startsWith(k) || k.startsWith(key)).sort((x, y) => Math.abs(x.length - k.length) - Math.abs(y.length - k.length))[0];
    if (hit) return list[hit];
  }
  return null;
}
