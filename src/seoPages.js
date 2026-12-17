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
