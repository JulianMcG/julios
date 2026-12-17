// Search engines: after `vite build`, every game gets a page of its own at
// dist/play/<slug>/index.html. It's the same app as every other page, with only
// its <head> changed (its own title, description, canonical address and share
// tags), so Google can tell the games apart before any script runs. Vercel serves
// these files before the catch-all rewrite in vercel.json, so nothing changes for
// people: the app starts exactly as it does now.
// Also writes dist/sitemap.xml and dist/robots.txt.
// (Games published from the developer panel are a commit to main, which rebuilds
// the site, so new games get their page with no extra step.)
import fs from 'node:fs/promises';
import path from 'node:path';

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
    tags: [
      `<meta name="description" content="${esc(desc)}" />`,
      `<link rel="canonical" href="${esc(link)}" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:site_name" content="Julio's" />`,
      `<meta property="og:title" content="${esc(title)}" />`,
      `<meta property="og:description" content="${esc(desc)}" />`,
      `<meta property="og:url" content="${esc(link)}" />`,
      `<meta property="og:image" content="${esc(image)}" />`,
      `<meta name="twitter:card" content="${g.banner ? 'summary_large_image' : 'summary'}" />`,
      `<meta name="twitter:title" content="${esc(title)}" />`,
      `<meta name="twitter:description" content="${esc(desc)}" />`,
      `<meta name="twitter:image" content="${esc(image)}" />`,
      `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`,
    ],
  };
}

export default function seo() {
  let out = 'dist';
  return {
    name: 'seo',
    apply: 'build',
    configResolved(c) { out = path.resolve(c.root, c.build.outDir); },
    async closeBundle() {
      const shell = await fs.readFile(path.join(out, 'index.html'), 'utf8');
      const { games } = JSON.parse(await fs.readFile(path.join(out, 'games.json'), 'utf8'));
      if (!shell.includes('<title>Julio\'s</title>')) throw new Error('seo: index.html has no <title>Julio\'s</title> to replace');
      for (const g of games) {
        const { title, tags } = head(g);
        // (the page's own description and share tags make way for the game's)
        const html = shell
          .replace(/\s*<meta (name="description"|property="og:[^"]+"|name="twitter:[^"]+") [^>]*>/g, '')
          .replace('<title>Julio\'s</title>', `<title>${esc(title)}</title>\n    ${tags.join('\n    ')}`);
        const dir = path.join(out, 'play', g.slug);
        await fs.mkdir(dir, { recursive: true });
        await fs.writeFile(path.join(dir, 'index.html'), html);
      }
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
      console.log(`seo: ${games.length} game pages, sitemap.xml, robots.txt`);
    },
  };
}
