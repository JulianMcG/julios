// GET: what people with accounts are playing most. Anyone can ask.
import { makeHandlers } from './_server.js';
export const GET = makeHandlers().trending;
