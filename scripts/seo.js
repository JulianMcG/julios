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
import { SEO_PAGES } from '../src/seoPages.js';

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

function head(g) {
  const title = `${g.name} Unblocked - Play Free on Julio's`;
  const desc = describe(g);
  const link = url(`/play/${g.slug}`);
  const image = SITE + encodeURI(g.banner || g.icon);
  const ld = {
    '@context': 'https://schema.org', '@type': 'VideoGame', name: g.name, url: link, image,
    description: g.description || desc, genre: g.categories.map((c) => GENRES[c]).filter(Boolean),
    gamePlatform: 'Web browser', applicationCategory: 'Game', operatingSystem: 'Any',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };
  return {
    title,
    tags: [...tags({ title, desc, link, image, card: g.banner ? 'summary_large_image' : 'summary' }), ldTag(ld)],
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
const withHead = (shell, { title, tags: t }) => shell
  .replace(SHELL_TAGS, '')
  .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>\n    ${t.join('\n    ')}`);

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
      for (const g of games) await write(path.join('play', g.slug), withHead(shell, head(g)));
      await write('explore', withHead(shell, exploreHead()));
      // (last: index.html is also what every other address gets)
      await fs.writeFile(path.join(out, 'index.html'), withHead(shell, homeHead()));
      const today = new Date().toISOString().slice(0, 10);
      const pages = ['/', '/explore', ...games.map((g) => `/play/${g.slug}`)];
      await fs.writeFile(path.join(out, 'sitemap.xml'), [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...pages.map((p) => `  <url><loc>${esc(url(p))}</loc><lastmod>${today}</lastmod></url>`),
        '</urlset>', '',
      ].join('\n'));
      await fs.writeFile(path.join(out, 'robots.txt'), [
        'User-agent: *',
        'Allow: /',
        'Disallow: /dev',
        'Disallow: /api/',
        '',
        `Sitemap: ${SITE}/sitemap.xml`, '',
      ].join('\n'));
      console.log(`seo: home page, Explore, ${games.length} game pages, sitemap.xml, robots.txt`);
    },
  };
}
