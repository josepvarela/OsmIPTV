// Servidor estático mínimo para probar index.html en local: npm run dev -> http://localhost:8080
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };
createServer(async (req, res) => {
  const p = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  try {
    const f = join(process.cwd(), p === '/' ? 'index.html' : p);
    res.writeHead(200, { 'Content-Type': T[extname(f)] || 'application/octet-stream' });
    res.end(await readFile(f));
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(8080, () => console.log('OsmIPTV en http://localhost:8080'));
