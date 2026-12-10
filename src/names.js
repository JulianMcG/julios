// The rules for usernames.
export const NAME_RULE = '3 to 20 characters: letters, numbers, dots, dashes or underscores.';
export const MAX_NAME = 20;

// names nobody can have, so no one can pass as Julio's itself
const KEPT = ['julio', 'julios', 'juliosgames', 'admin', 'administrator', 'mod', 'moderator', 'staff', 'owner', 'support', 'help', 'official', 'system', 'guest', 'user', 'you', 'me', 'null', 'undefined'];
const bare = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

// Is someone else already using it? Accounts only live on this device for now, so
// there is no list of everyone's names to look in: this is where to ask once there is.
// (The database must refuse duplicates itself too, ignoring capitals.)
// eslint-disable-next-line no-unused-vars
async function taken(name) { return false; }

// what's wrong with a name, or '' if it's fine
export async function nameProblem(raw) {
  const name = raw.trim();
  if (!name) return 'Type a name first.';
  if (!/^[A-Za-z0-9._-]+$/.test(name)) return 'Only letters, numbers, and . _ -';
  if (name.length < 3) return 'Use at least 3 characters.';
  if (name.length > MAX_NAME) return `Use ${MAX_NAME} characters or fewer.`;
  if (!/[A-Za-z0-9]/.test(name)) return 'Use at least one letter or number.';
  if (KEPT.includes(bare(name)) || await taken(name)) return 'That name is taken.';
  return '';
}
