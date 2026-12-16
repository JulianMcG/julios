// The rules for usernames.
export const NAME_RULE = '3 to 20 characters: letters, numbers, dots, dashes or underscores.';
export const MAX_NAME = 20;
// how often a username can change: this many times in any this many days
export const RENAMES = 2;
export const RENAME_DAYS = 30;

export const MIN_PASSWORD = 8;
// what's wrong with a password, or ''
export function passwordProblem(password, name = '') {
  if (typeof password !== 'string' || !password) return 'Type a password first.';
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters for your password.`;
  if (password.length > 128) return 'That password is too long.';
  if (password.toLowerCase() === name.trim().toLowerCase()) return 'Your password can’t be your username.';
  return '';
}

// who gets a blue check
export const VERIFIED = ['julian', 'julio', 'daniel'];

// who can use the developer panel. The first one lets the others in.
export const DEVS = ['julian', 'daniel'];

// names nobody can have, so no one can pass as Julio's itself
const KEPT = ['julio', 'julios', 'juliosgames', 'admin', 'administrator', 'mod', 'moderator', 'staff', 'owner', 'support', 'help', 'official', 'system', 'guest', 'user', 'you', 'me', 'null', 'undefined'];
const bare = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

// What's wrong with a name, or '' if it's fine. The site and the cloud both check
// this; whether someone else has it is up to the database (ignoring capitals).
export function nameProblem(raw) {
  const name = raw.trim();
  if (!name) return 'Type a name first.';
  if (!/^[A-Za-z0-9._-]+$/.test(name)) return 'Only letters, numbers, and . _ -';
  if (name.length < 3) return 'Use at least 3 characters.';
  if (name.length > MAX_NAME) return `Use ${MAX_NAME} characters or fewer.`;
  if (!/[A-Za-z0-9]/.test(name)) return 'Use at least one letter or number.';
  // ('julio' itself is left for Julio; lookalikes like j.u.l.i.o aren't)
  if (KEPT.includes(bare(name)) && name.toLowerCase() !== 'julio') return 'That name is reserved. Try another.';
  return '';
}
