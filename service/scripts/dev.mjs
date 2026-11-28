// Local preview server. Run `npm run build` first, then `npm run dev`.
// Serves the API routes plus read-only files from the repo root (for example /assets/hero.svg).
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { extname, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import activity from '../api/activity.js';
import stack from '../api/stack.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const ROUTES = { '/api/activity': activity, '/api/stack': stack };
const TYPES = { '.svg': 'image/svg+xml', '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.png': 'image/png' };
const PORT = Number(process.env.PORT ?? 3000);

http
  .createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (ROUTES[pathname]) return ROUTES[pathname](req, res);
    const file = resolve(ROOT, normalize(decodeURIComponent(pathname)).replace(/^[/\\]+/, ''));
    if (!file.startsWith(ROOT.replace(/[/\\]$/, '') + sep)) return res.writeHead(403).end();
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(404).end('Not found');
    }
  })
  .listen(PORT, () => console.log(`http://localhost:${PORT}/api/activity`));
