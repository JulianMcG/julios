// GET: the games people opened from a search lately. Anyone can ask.
// POST: someone opened a game from a search, so it counts.
import { makeHandlers } from './_server.js';
const { searched, pick } = makeHandlers();
export const GET = searched;
export const POST = pick;
