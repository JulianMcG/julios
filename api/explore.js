// GET: how each game did across everyone over the past week, for Explore's rows.
// Only games and totals, never who played them. Anyone can ask.
import { makeHandlers } from './_server.js';
const { explore } = makeHandlers();
export const GET = explore;
