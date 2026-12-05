// Servidor local: npm run dev -> http://localhost:8080
// Sirve index.html y el proxy /api/proxy (sin límite de tiempo, ideal para ver streams en el navegador).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
process.env.ALLOW_PRIVATE ??= '1';
const proxy = createRequire(import.meta.url)('./api/proxy.js');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };
const PORT = process.env.PORT || 8080;
createServer(async (req, res) => {
  if (req.url.startsWith('/api/proxy')) return proxy(req, res);
  const p = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  try {
    const f = join(process.cwd(), p === '/' ? 'index.html' : p);
    res.writeHead(200, { 'Content-Type': T[extname(f)] || 'application/octet-stream' });
    res.end(await readFile(f));
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(PORT, () => console.log(`OsmIPTV en http://localhost:${PORT}`));
