// Julio's Emulator saves, kept with your account (the games themselves stay on your computer).
// GET: a game's saves, or one of them. POST: keep or delete one.
import { makeHandlers } from './_server.js';
const { emuSaves } = makeHandlers();
export const GET = emuSaves;
export const POST = emuSaves;
