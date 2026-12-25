// What Google reads for the home page and Explore: the title and the description under it.
// The home page's own <title> is just "Julio's" (its title here goes on the share tags);
// Explore's page title is this one until the app runs and the tab switches to "Julio's".
// scripts/seo.js writes Explore's into dist/explore/index.html; the home page's are in index.html.
export const SEO_PAGES = {
  home: {
    title: 'Unblocked Games - Play Free Games Online | Julio\'s',
    description: 'Play 400+ free unblocked games on Julio\'s, right in your browser. No downloads, no sign-up. Racing, sports, puzzle, .io games and more.',
  },
  explore: {
    title: 'Explore Unblocked Games - Free Online Games | Julio\'s',
    description: 'Browse every free unblocked game on Julio\'s: what\'s trending, what\'s new, and every category from racing and sports to puzzle and .io games.',
  },
};

// Each genre's own page (/explore/<genre>, the "See all" for its row): what Google reads,
// and the tab's title too, the same from the first moment (no switch once the app runs),
// like a game's "Game - Julio's".
const GENRE_WORDS = { io: '.io', 'tower-defense': 'Tower Defense' };
const words = (c) => GENRE_WORDS[c] || c.replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
export function genreTitle(c) {
  if (c === 'all') return 'All Unblocked Games - Julio\'s';
  if (c === 'new') return 'New Unblocked Games - Julio\'s';
  if (c === 'trending') return 'Trending Unblocked Games - Julio\'s';
  if (c === 'julios-originals') return 'Julio\'s Originals - Free Unblocked Games';
  return `Unblocked ${words(c)} Games - Julio's`;
}
export function genreDescription(c, count, names = []) {
  const like = names.length ? `, like ${names.slice(0, -1).join(', ')}${names.length > 1 ? ' and ' : ''}${names.at(-1)}` : '';
  if (c === 'all') return `Every free unblocked game on Julio's, ${count} of them${like}. Play right in your browser: no downloads, no sign-up.`;
  if (c === 'new') return 'The newest free unblocked games on Julio\'s, added in the last few days. Play right in your browser: no downloads, no sign-up.';
  if (c === 'trending') return `What everyone's playing on Julio's right now${like}. Free unblocked games, right in your browser: no downloads, no sign-up.`;
  if (c === 'julios-originals') return `Games made for Julio's${like}. Free and unblocked, right in your browser: no downloads, no sign-up.`;
  return `Play ${count} free unblocked ${words(c).toLowerCase() === '.io' ? '.io' : words(c).toLowerCase()} games on Julio's${like}. Right in your browser: no downloads, no sign-up.`;
}
