// Proxy CORS para OsmIPTV en el navegador (listas M3U y streams).
// Vercel: /api/proxy?url=<URL codificada>. Local: "npm run dev" lo sirve en la misma ruta.
// Variables opcionales: ALLOWED_ORIGIN (restringe quién puede usarlo), ALLOW_PRIVATE=1 (permite IPs de red local).
const { Readable } = require('node:stream');

const PRIVATE = /^(localhost|0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?$|\[?f[cd])/i;

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN || '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Content-Type');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }

  const target = new URL(req.url, 'http://x').searchParams.get('url') || '';
  let t;
  try { t = new URL(target); } catch { res.statusCode = 400; return res.end('URL invalida'); }
  if (!/^https?:$/.test(t.protocol)) { res.statusCode = 400; return res.end('Solo http/https'); }
  if (!process.env.ALLOW_PRIVATE && PRIVATE.test(t.hostname)) { res.statusCode = 403; return res.end('Host no permitido'); }

  const ac = new AbortController();
  res.on('close', () => ac.abort());
  try {
    const h = { 'User-Agent': 'VLC/3.0.18 LibVLC/3.0.18', Accept: '*/*' };
    if (req.headers.range) h.Range = req.headers.range;
    const r = await fetch(t, { headers: h, redirect: 'follow', signal: ac.signal });
    const ct = r.headers.get('content-type') || '';
    res.statusCode = r.status;
    if (ct) res.setHeader('Content-Type', ct);

    if (/mpegurl|m3u/i.test(ct) || /\.m3u8?(\?|$)/i.test(t.href)) {
      let text = await r.text();
      // Solo se reescriben playlists HLS (manifiestos); las listas de canales pasan tal cual.
      if (/#EXT-X-(TARGETDURATION|STREAM-INF|MEDIA-SEQUENCE)/.test(text)) {
        const px = (u) => '/api/proxy?url=' + encodeURIComponent(new URL(u, r.url).href);
        text = text.split(/\r?\n/).map((l) => {
          if (!l.trim()) return l;
          if (l[0] === '#') return l.replace(/URI="([^"]+)"/g, (_, u) => 'URI="' + px(u) + '"');
          return px(l.trim());
        }).join('\n');
      }
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
      return res.end(text);
    }
    for (const k of ['content-length', 'content-range', 'accept-ranges']) {
      const v = r.headers.get(k); if (v) res.setHeader(k, v);
    }
    if (!r.body) return res.end();
    Readable.fromWeb(r.body).on('error', () => res.end()).pipe(res);
  } catch (e) {
    if (!res.headersSent) { res.statusCode = 502; res.end('No se pudo conectar con el servidor de origen'); } else res.end();
  }
};
