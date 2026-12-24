// Julio's Chess: your games against friends and the bots. GET: your games, or one. POST: play.
import { makeHandlers } from './_server.js';
const { chess } = makeHandlers();
export const GET = chess;
export const POST = chess;
