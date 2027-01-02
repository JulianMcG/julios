// Search engines: after `vite build`, every game gets a page of its own at
// dist/play/<slug>/index.html. It's the same app as every other page, with only
// its <head> changed (its own title, description, canonical address and share
// tags), so Google can tell the games apart before any script runs. Vercel serves
// these files before the catch-all rewrite in vercel.json, so nothing changes for
// people: the app starts exactly as it does now.
// The home page gets its own title, description and share tags too, plus who's behind
// the site (Organization and WebSite structured data: the name, address and logo
// Google can use for the site name and a knowledge panel), and Explore gets a page
// like the games'. Also writes dist/sitemap.xml and dist/robots.txt.
// (Games published from the developer panel are a commit to main, which rebuilds
// the site, so new games get their page with no extra step.)
import fs from 'node:fs/promises';
import path from 'node:path';
import { SEO_PAGES, genreDescription, genreTitle } from '../src/seoPages.js';

const SITE = 'https://julios.games';
const GENRES = {
  adventure: 'adventure', arcade: 'arcade', chance: 'luck', driving: 'driving', educational: 'educational',
  fighting: 'fighting', holiday: 'holiday', horror: 'horror', idle: 'idle', io: '.io', party: 'party',
  puzzle: 'puzzle', sports: 'sports', story: 'story', strategy: 'strategy', 'tower-defense': 'tower defense', trivia: 'trivia',
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const url = (p) => SITE + p.split('/').map(encodeURIComponent).join('/');

// at most `n` characters, cut at a word
function clip(s, n = 160) {
  s = s.replace(/\s+/g, ' ').trim();
  if (s.length <= n) return s;
  return s.slice(0, s.lastIndexOf(' ', n - 1)).replace(/[,;:.!?-]+$/, '') + '…';
}

// "<Game> unblocked: play free online, no download." then as much of the
// game's own description as fits in whole sentences (Google shows ~160 chars)
function describe(g, n = 160) {
  const lead = `${g.name} unblocked: play free online, no download.`;
  const genre = g.categories.map((c) => GENRES[c]).find(Boolean);
  const about = (g.description || '').replace(/\s+/g, ' ').trim();
  if (!about) {
    return clip(`${lead} ${genre ? `${/^[aeiou]/.test(genre) ? 'An' : 'A'} ${genre}` : 'A'} game you can play right in your browser on Julio's, with no sign-up.`, n);
  }
  let out = lead;
  for (const sentence of about.match(/[^.!?]+[.!?]+["')]*|[^.!?]+$/g) || []) {
    const next = `${out} ${sentence.trim()}`;
    if (next.length > n) break;
    out = next;
  }
  if (out === lead) out = clip(`${lead} ${about}`, n);
  else if (out.length + 18 <= n) out += ' Play on Julio\'s.';
  return out;
}

function head(g, pages) {
  const title = `${g.name} Unblocked - Play Free on Julio's`;
  const desc = describe(g);
  const link = url(`/play/${g.slug}`);
  const image = SITE + encodeURI(g.banner || g.icon);
  // where it sits on the site (Google can show this path under the result): Julio's,
  // the game's genre page, the game
  const genre = g.categories.find((c) => c !== 'trending' && pages.has(c));
  const crumbs = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Julio\'s', item: `${SITE}/` },
      ...(genre ? [{ '@type': 'ListItem', position: 2, name: pages.get(genre), item: url(`/explore/${genre}`) }] : []),
      { '@type': 'ListItem', position: genre ? 3 : 2, name: g.name, item: link },
    ],
  };
  const ld = {
    '@context': 'https://schema.org', '@type': 'VideoGame', name: g.name, url: link, image,
    description: g.description || desc, genre: g.categories.map((c) => GENRES[c]).filter(Boolean),
    gamePlatform: 'Web browser', applicationCategory: 'Game', operatingSystem: 'Any',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };
  return {
    title,
    tags: [...tags({ title, desc, link, image, card: g.banner ? 'summary_large_image' : 'summary' }), ldTag(ld), ldTag(crumbs)],
  };
}

// A genre's page: its title and description (src/seoPages.js, which the tab uses too), and
// the list of its games for Google (ItemList), most of them by name in the description.
function genreHead(c, games) {
  const title = genreTitle(c);
  const named = [];
  for (const g of games) {
    if (named.length >= 3) break;
    if (genreDescription(c, games.length, [...named, g.name]).length <= 160) named.push(g.name);
  }
  const desc = genreDescription(c, games.length, named);
  const link = url(`/explore/${c}`);
  const banner = games.find((g) => g.banner);
  const ld = {
    '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, url: link, description: desc,
    isPartOf: { '@id': `${SITE}/#website` },
    mainEntity: {
      '@type': 'ItemList', numberOfItems: games.length,
      itemListElement: games.slice(0, 50).map((g, i) => ({ '@type': 'ListItem', position: i + 1, url: url(`/play/${g.slug}`), name: g.name })),
    },
  };
  return {
    title, body: listAbout(title.replace(/ - Julio's$/, ''), desc, games),
    tags: [...tags({ title, desc, link, image: banner ? SITE + encodeURI(banner.banner) : LOGO, card: banner ? 'summary_large_image' : 'summary' }), ldTag(ld)],
  };
}

// the head tags every page has: description, canonical address and share tags
function tags({ title, desc, link, image, card = 'summary_large_image' }) {
  return [
    `<meta name="description" content="${esc(desc)}" />`,
    `<link rel="canonical" href="${esc(link)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Julio's" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(desc)}" />`,
    `<meta property="og:url" content="${esc(link)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    `<meta name="twitter:card" content="${card}" />`,
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(desc)}" />`,
    `<meta name="twitter:image" content="${esc(image)}" />`,
  ];
}
const ldTag = (ld) => `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;

// A page's own words and links, in the page itself: the game's name, what it's about, its
// genres and the games like it (a genre's page lists its games). The app draws over the
// whole window, so on screen these are only in the app (a game's "…" menu has its
// description); here they're read out by screen readers and read by search engines, which
// otherwise see every game page as the home page with a different title. The app takes
// the block away once you go to another page (src/router.js).
const SR = 'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0';
const a = (href, text) => `<a href="${esc(url(href))}">${esc(text)}</a>`;
const list = (items) => `<ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const about = (inner) => `<div id="page-about" style="${SR}">${inner}</div>`;
function gameAbout(g, pages, games) {
  const genres = g.categories.filter((c) => pages.has(c));
  // its most particular genre (the one with the fewest games), and the games that come after
  // it there (going round), so each page links to a different handful
  const count = (c) => games.filter((x) => x.categories.includes(c)).length;
  const main = genres.filter((c) => c !== 'trending').sort((x, y) => count(x) - count(y))[0];
  const same = main ? games.filter((x) => x.categories.includes(main)) : [];
  const at = same.findIndex((x) => x.slug === g.slug);
  const like = [...same.slice(at + 1), ...same.slice(0, Math.max(at, 0))].slice(0, 12);
  return about([
    `<h1>${esc(g.name)} Unblocked</h1>`,
    `<p>${esc(g.description ? g.description.replace(/\s+/g, ' ').trim() : describe(g, 400))}</p>`,
    g.description ? `<p>Play ${esc(g.name)} free on Julio's, right in your browser: no downloads, no sign-up.</p>` : '',
    genres.length ? `<p>Genres: ${genres.map((c) => a(`/explore/${c}`, pages.get(c))).join(', ')}</p>` : '',
    like.length ? `<h2>More ${esc(pages.get(main))}</h2>${list(like.map((x) => a(`/play/${x.slug}`, x.name)))}` : '',
    `<p>${a('/explore/all', 'All games on Julio\'s')}</p>`,
  ].join(''));
}
function listAbout(title, desc, games, pages) {
  return about([
    `<h1>${esc(title)}</h1>`, `<p>${esc(desc)}</p>`,
    list(games.map((x) => a(`/play/${x.slug}`, x.name))),
    pages ? `<h2>Genres</h2>${list([...pages].map(([c, name]) => a(`/explore/${c}`, name)))}` : '',
  ].join(''));
}

// The square logo (at least 112px, readable on white) is the one Google can show
// beside the name.
const LOGO = `${SITE}/favicon.png`;
function homeHead() {
  const { title, description: desc } = SEO_PAGES.home;
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite', '@id': `${SITE}/#website`, name: 'Julio\'s', alternateName: ['Julios', 'julios.games'],
        url: `${SITE}/`, publisher: { '@id': `${SITE}/#organization` },
      },
      {
        '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'Julio\'s', alternateName: 'Julios', url: `${SITE}/`,
        logo: { '@type': 'ImageObject', url: LOGO, width: 256, height: 256 },
        description: desc,
        // Julio's own accounts elsewhere, which tell Google they're all the same Julio's
        sameAs: [
          'https://www.instagram.com/julios.games',
          'https://www.tiktok.com/@julios.games',
          'https://www.wikidata.org/wiki/Q142711678',
        ],
      },
    ],
  };
  // the tab says just "Julio's" from the first moment (no switch on load); the longer title stays on the share tags
  return { title: 'Julio\'s', tags: [...tags({ title, desc, link: `${SITE}/`, image: LOGO, card: 'summary' }), ldTag(ld)] };
}
function exploreHead() {
  const { title, description: desc } = SEO_PAGES.explore;
  return { title, tags: tags({ title, desc, link: `${SITE}/explore`, image: LOGO, card: 'summary' }) };
}

// the shell with its <title> and head tags swapped for a page's own
const SHELL_TAGS = /\s*<(meta (name="description"|property="og:[^"]+"|name="twitter:[^"]+") [^>]*|link rel="canonical" [^>]*)>|\s*<script type="application\/ld\+json">.*?<\/script>/g;
const withHead = (shell, { title, tags: t, body = '' }) => shell
  .replace(SHELL_TAGS, '')
  .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>\n    ${t.join('\n    ')}`)
  .replace('<div id="root"></div>', `<div id="root"></div>${body ? `\n    ${body}` : ''}`);

export default function seo() {
  let out = 'dist';
  return {
    name: 'seo',
    apply: 'build',
    configResolved(c) { out = path.resolve(c.root, c.build.outDir); },
    async closeBundle() {
      const shell = await fs.readFile(path.join(out, 'index.html'), 'utf8');
      const { games } = JSON.parse(await fs.readFile(path.join(out, 'games.json'), 'utf8'));
      if (!/<title>[^<]*<\/title>/.test(shell)) throw new Error('seo: index.html has no <title> to replace');
      const write = async (dir, html) => {
        await fs.mkdir(path.join(out, dir), { recursive: true });
        await fs.writeFile(path.join(out, dir, 'index.html'), html);
      };
      // genre pages: every genre with games, plus All Games and New (the app's own "See all" pages)
      const cats = [...new Set(games.flatMap((g) => g.categories))].sort();
      const genrePages = new Map(cats.map((c) => [c, genreTitle(c).replace(/ - Julio's$/, '')]));
      // (trending games first: those are the ones people know)
      const known = (list) => [...list.filter((g) => g.categories.includes('trending')), ...list.filter((g) => !g.categories.includes('trending'))];
      const byKnown = known(games);
      for (const g of games) await write(path.join('play', g.slug), withHead(shell, { ...head(g, genrePages), body: gameAbout(g, genrePages, byKnown) }));
      const trendingGames = games.filter((g) => g.categories.includes('trending'));
      await write('explore', withHead(shell, { ...exploreHead(), body: listAbout('Explore Unblocked Games', SEO_PAGES.explore.description, trendingGames, genrePages) }));
      for (const c of cats) await write(path.join('explore', c), withHead(shell, genreHead(c, known(games.filter((g) => g.categories.includes(c))))));
      await write(path.join('explore', 'all'), withHead(shell, genreHead('all', known(games))));
      const recent = games.filter((g) => g.added).sort((a, b) => Date.parse(b.added) - Date.parse(a.added));
      await write(path.join('explore', 'new'), withHead(shell, genreHead('new', recent)));
      // the site's own other pages: their own address and a line about them (their title
      // stays "Julio's", as the tab is); search results aren't worth indexing
      const plain = (link, desc, more = []) => ({ title: 'Julio\'s', tags: [...tags({ title: 'Julio\'s', desc, link: url(link), image: LOGO, card: 'summary' }), ...more] });
      await write('terms', withHead(shell, plain('/terms', 'The Terms of Service for Julio\'s, the site for free unblocked games you play right in your browser.')));
      await write('privacy', withHead(shell, plain('/privacy', 'How Julio\'s handles your information: what\'s kept, what isn\'t, and what you can change.')));
      await write('contact', withHead(shell, plain('/contact', 'Send a message to the people behind Julio\'s: an idea, a bug, a game you\'d like to see, or anything else.')));
      await write('search', withHead(shell, plain('/search', SEO_PAGES.home.description, ['<meta name="robots" content="noindex, follow" />'])));
      // Anything else isn't a page: the app shows its own "not here" page, and the
      // address answers 404 so search engines don't count it as a copy of the home page
      // (vercel.json only sends the app's own addresses to the app).
      await fs.writeFile(path.join(out, '404.html'), withHead(shell, { title: 'Julio\'s', tags: ['<meta name="robots" content="noindex" />'] }));
      // (last: index.html is also what every other address gets)
      await fs.writeFile(path.join(out, 'index.html'), withHead(shell, { ...homeHead(), body: listAbout('Julio\'s: Free Unblocked Games', SEO_PAGES.home.description, trendingGames, genrePages) }));
      // (a game's date is when it was last added or changed, where that's known: a date that
      // moved on every build for every page would teach Google to ignore them all)
      const today = new Date().toISOString().slice(0, 10);
      const day = (iso) => (iso && !Number.isNaN(Date.parse(iso)) ? new Date(iso).toISOString().slice(0, 10) : null);
      const pages = [
        ['/', today], ['/explore', today], ['/explore/all', today],
        ...(recent.length ? [['/explore/new', day(recent[0].added)]] : []),
        ...cats.map((c) => [`/explore/${c}`, null]),
        ...games.map((g) => [`/play/${g.slug}`, day(g.updated) && day(g.added) ? (day(g.updated) > day(g.added) ? day(g.updated) : day(g.added)) : day(g.updated) || day(g.added)]),
      ];
      await fs.writeFile(path.join(out, 'sitemap.xml'), [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...pages.map(([p, d]) => `  <url><loc>${esc(url(p))}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`),
        '</urlset>', '',
      ].join('\n'));
      await fs.writeFile(path.join(out, 'robots.txt'), [
        'User-agent: *',
        'Allow: /',
        'Disallow: /dev',
        'Disallow: /api/',
        'Disallow: /header',
        'Disallow: /toasts',
        'Disallow: /like-lab',
        'Disallow: /like-math',
        '',
        `Sitemap: ${SITE}/sitemap.xml`, '',
      ].join('\n'));
      console.log(`seo: home page, Explore, ${cats.length + 2} genre pages, ${games.length} game pages, 404.html, sitemap.xml, robots.txt`);
    },
  };
}
