import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// `npm run dev` runs the cloud functions in api/ too, like Vercel does
const api = () => ({
  name: 'api',
  configureServer(server) {
    Object.assign(process.env, { ...loadEnv('development', process.cwd(), ''), ...process.env });
    server.middlewares.use('/api', async (req, res) => {
      const name = req.url.split('?')[0].slice(1);
      try {
        if (!/^[a-z]+$/.test(name)) throw new Error('No such function');
        const mod = await server.ssrLoadModule(`/api/${name}.js`);
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const run = mod[req.method];
        const out = run ? await run(new Request(`http://${req.headers.host}${req.originalUrl}`, {
          method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined,
        })) : new Response('', { status: 405 });
        res.writeHead(out.status, Object.fromEntries(out.headers));
        res.end(Buffer.from(await out.arrayBuffer()));
      } catch (e) { console.error(e); res.writeHead(404).end(); }
    });
  },
});

export default defineConfig({
  plugins: [react(), api()],
  envPrefix: ['VITE_', 'NEXT_PUBLIC_CLERK_'],     // (the second is what Vercel's Clerk connection calls it)
  server: { port: 5173 },
});
