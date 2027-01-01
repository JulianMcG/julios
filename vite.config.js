import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import seo from './scripts/seo.js';

// With no database to use, `npm run dev` keeps one of its own in .localdb, so signing
// up works like it does live. None of this is ever part of the live site.
let local;
const localCloud = (server) => (local ||= (async () => {
  const { PGlite } = await import('@electric-sql/pglite');
  const pg = new PGlite('.localdb');
  await pg.waitReady;
  const q = async (s, ...v) => (await pg.sql(s, ...v)).rows;
  const { makeHandlers } = await server.ssrLoadModule('/api/_server.js');
  const h = makeHandlers({ getSql: () => q, publish: toDisk });
  // (games added on localhost go straight into public/)
  async function toDisk(plan) {
    const fs = await import('node:fs/promises'), path = await import('node:path');
    const { list, files } = plan(JSON.parse(await fs.readFile('public/games.json', 'utf8')));
    for (const [f, data] of Object.entries({ ...files, 'public/games.json': JSON.stringify(list) })) {
      if (data === null) await fs.rm(f, { force: true });
      else { await fs.mkdir(path.dirname(f), { recursive: true }); await fs.writeFile(f, data); }
    }
  }
  return { me: { GET: h.load, PUT: h.save }, account: { POST: h.account }, google: { GET: h.google }, trending: { GET: h.trending, POST: h.played }, friends: { POST: h.friends }, picture: { GET: h.picture }, dev: { POST: h.dev }, message: { POST: h.message } };
})());

// `npm run dev` runs the cloud functions in api/ too, like Vercel does
const api = () => ({
  name: 'api',
  configureServer(server) {
    Object.assign(process.env, { ...loadEnv('development', process.cwd(), ''), ...process.env });
    server.middlewares.use('/api', async (req, res) => {
      const name = req.url.split('?')[0].slice(1);
      try {
        if (!/^[a-z]+$/.test(name)) throw new Error('No such function');
        const mod = process.env.DATABASE_URL ? await server.ssrLoadModule(`/api/${name}.js`) : (await localCloud(server))[name] || {};
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const run = mod[req.method];
        const out = run ? await run(new Request(`http://${req.headers.host}${req.originalUrl}`, {
          method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined,
        })) : new Response('', { status: 405 });
        res.writeHead(out.status, { ...Object.fromEntries(out.headers), ...(out.headers.getSetCookie().length ? { 'set-cookie': out.headers.getSetCookie() } : {}) });
        res.end(Buffer.from(await out.arrayBuffer()));
      } catch (e) { console.error(e); res.writeHead(404).end(); }
    });
  },
});

export default defineConfig({
  envPrefix: ['VITE_', 'NEXT_PUBLIC_CLERK_'],     // (the second is what Vercel's Clerk connection calls it)
  plugins: [react(), api(), seo()],
  // the ... menu's design switcher (src/player/MenuDesigns.jsx): preview builds and
  // `npm run dev` only, never the live site
  define: { __MENU_LAB__: JSON.stringify(process.env.VERCEL_ENV !== 'production') },
  build: { rolldownOptions: { input: ['index.html', 'google.html'] } },
  server: { port: 5173, watch: { ignored: ['**/.localdb/**'] } },
});
