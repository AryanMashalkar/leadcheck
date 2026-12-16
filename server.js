// Local server. On Vercel, the files in api/ and public/ are served directly.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import start from './api/start.js';
import analyze from './api/analyze.js';
import exportRun from './api/export.js';

try {
  process.loadEnvFile(fileURLToPath(new URL('.env.local', import.meta.url)));
} catch {
  // No local env file: the app still runs, without the model.
}

const routes = { '/api/start': start, '/api/analyze': analyze, '/api/export': exportRun };
const root = fileURLToPath(new URL('public', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };

export const server = http.createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  if (Object.hasOwn(routes, path)) return routes[path](req, res);
  const file = join(root, normalize(path === '/' ? '/index.html' : path));
  try {
    if (!file.startsWith(root + sep)) throw new Error('outside public');
    const body = await readFile(file);
    res.setHeader('content-type', `${types[extname(file)] ?? 'application/octet-stream'}; charset=utf-8`);
    res.end(body);
  } catch {
    res.statusCode = 404;
    res.end('Not found');
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  server.listen(port, () => console.log(`LeadCheck on http://localhost:${port}`));
}
