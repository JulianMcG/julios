// Report a problem and Contact us: both go to /api/message, which emails Julian.
import { EMULATOR } from './emulations.js';

const SYSTEM = {
  nes: 'NES', snes: 'SNES', n64: 'N64', gb: 'Game Boy', gbc: 'Game Boy Color', gba: 'Game Boy Advance', nds: 'DS', vb: 'Virtual Boy',
  segaMD: 'Genesis', segaMS: 'Master System', segaGG: 'Game Gear', sega32x: '32X', psx: 'PlayStation', atari2600: 'Atari 2600',
  atari7800: 'Atari 7800', lynx: 'Lynx', pce: 'TurboGrafx-16', ngp: 'Neo Geo Pocket', ws: 'WonderSwan', coleco: 'ColecoVision', dos: 'MS-DOS', mac: 'Classic Mac',
};

const post = (body) => fetch('/api/message', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  keepalive: true,    // (a report still goes if they close the game right after)
});

// a game from the ... menu. One of your own games in Julio's Emulator is reported as the
// emulator and its system, never the name of your file.
// `note`: what went wrong, if they wrote it (optional)
export function reportGame(game, note = '') {
  const own = !!game.emulation;
  post({
    kind: 'report',
    slug: own ? EMULATOR : game.slug,
    name: own ? 'Julio’s Emulator' : game.name,
    emu: own ? SYSTEM[game.core] || game.core : undefined,
    page: own ? `/play/${EMULATOR}` : window.location.pathname,
    ...(note.trim() ? { note: note.trim().slice(0, 1000) } : {}),
  }).catch(() => { /* they've been thanked; a report that can't go isn't worth a second word */ });
}

// Contact us. Gives back what went wrong, or nothing.
export async function sendMessage({ topic, text, reach, hp, ms }) {
  try {
    const res = await post({ kind: 'contact', topic, text, reach, hp, ms });
    if (res.ok) return null;
    return (await res.json().catch(() => null))?.error || 'That didn’t send. Try again.';
  } catch {
    return 'That didn’t send. Check your internet and try again.';
  }
}
