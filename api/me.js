// GET: everything saved for you. PUT: save what changed.
import { makeHandlers } from './_server.js';
const { load, save } = makeHandlers();
export const GET = load;
export const PUT = save;
