// POST: Report a problem, or a message from Contact us. Each one is an email to Julian (reports go to Daniel too).
import { makeHandlers } from './_server.js';
const { message } = makeHandlers();
export const POST = message;
