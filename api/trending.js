// GET: what people are playing most. Anyone can ask.
// POST: what someone who isn't signed in played today, so it counts too.
import { makeHandlers } from './_server.js';
const { trending, played } = makeHandlers();
export const GET = trending;
export const POST = played;
