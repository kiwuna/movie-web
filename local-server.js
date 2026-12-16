// Vite development server plus the same server-side TMDB proxy used in production.
import { createServer as createViteServer } from 'vite';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const envFile = path.join(root, '.env.local');
if (fs.existsSync(envFile)) {
  fs.readFileSync(envFile, 'utf8').split(/\r?\n/).forEach(line => {
    const [key, ...value] = line.split('=');
    if (key && value.length && !key.trim().startsWith('#')) process.env[key.trim()] = value.join('=').trim();
  });
}

const allowedEndpoints = [/^trending\/movie\/(day|week)$/, /^movie\/(popular|now_playing|upcoming|top_rated)$/, /^tv\/popular$/, /^genre\/(movie|tv)\/list$/, /^discover\/(movie|tv)$/, /^search\/(movie|tv|multi)$/, /^movie\/\d+$/, /^tv\/\d+$/, /^tv\/\d+\/season\/\d+$/, /^person\/\d+$/, /^person\/\d+\/(movie_credits|tv_credits)$/];
const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost:3000');
  if (url.pathname === '/api/tmdb') {
    const endpoint = url.searchParams.get('endpoint');
    if (!endpoint || !allowedEndpoints.some(pattern => pattern.test(endpoint))) {
      response.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: 'Unsupported TMDB endpoint.' }));
      return;
    }
    if (!process.env.TMDB_READ_ACCESS_TOKEN) {
      response.writeHead(500, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: 'Add TMDB_READ_ACCESS_TOKEN to .env.local first.' }));
      return;
    }
    url.searchParams.delete('endpoint');
    if (!url.searchParams.has('language')) url.searchParams.set('language', 'en-US');
    try {
      const tmdb = await fetch(`https://api.themoviedb.org/3/${endpoint}?${url.searchParams}`, {
        headers: { Authorization: `Bearer ${process.env.TMDB_READ_ACCESS_TOKEN}`, accept: 'application/json' },
      });
      response.writeHead(tmdb.status, { 'Content-Type': 'application/json' }).end(await tmdb.text());
    } catch {
      response.writeHead(502, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: 'Could not reach TMDB.' }));
    }
    return;
  }
  vite.middlewares(request, response);
});

function listen(port) {
  server.once('error', error => {
    if (error.code === 'EADDRINUSE') return listen(port + 1);
    throw error;
  });
  server.listen(port, () => console.log(`Zanora is running at http://localhost:${port}`));
}
listen(Number(process.env.PORT) || 3000);
