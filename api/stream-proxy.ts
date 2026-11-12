import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { Readable } from 'node:stream';

const MAX_REDIRECTS = 4;
const MAX_PLAYLIST_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 20_000;

function isPublicAddress(address: string): boolean {
  if (isIP(address) === 4) {
    const p = address.split('.').map(Number);
    const [a, b] = p;
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 0 || b === 168)) ||
      (a === 198 && (b === 18 || b === 19 || b === 51)) ||
      (a === 203 && b === 0) ||
      (a === 192 && b === 88));
  }
  if (isIP(address) === 6) {
    const ip = address.toLowerCase();
    // Only global-unicast IPv6 (2000::/3); this excludes loopback, link-local,
    // unique-local, multicast, unspecified and IPv4-mapped addresses.
    return /^[23][0-9a-f]{0,3}:/i.test(ip) && !ip.startsWith('2001:db8:');
  }
  return false;
}

function allowedHosts(): Set<string> {
  return new Set((process.env.STREAM_PROXY_ALLOWED_HOSTS || '')
    .split(',').map(v => v.trim().toLowerCase()).filter(Boolean));
}

async function validateTarget(value: string): Promise<URL> {
  const target = new URL(value);
  const allowHttp = process.env.STREAM_PROXY_ALLOW_HTTP === '1';
  if (target.protocol !== 'https:' && !(allowHttp && target.protocol === 'http:')) {
    throw new Error('Only HTTPS stream URLs are allowed');
  }
  const expectedPort = target.protocol === 'https:' ? '443' : '80';
  if (target.port && target.port !== expectedPort) throw new Error('Non-standard stream ports are not allowed');
  if (target.username || target.password || !allowedHosts().has(target.hostname.toLowerCase())) {
    throw new Error('Stream host is not in STREAM_PROXY_ALLOWED_HOSTS');
  }
  const records = await lookup(target.hostname, { all: true, verbatim: true });
  if (!records.length || records.some(record => !isPublicAddress(record.address))) {
    throw new Error('Stream host resolves to a non-public address');
  }
  return target;
}

function sendError(res: any, status: number, message: string) {
  if (res.headersSent) return res.destroy();
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.end(message);
}

export default async function handler(req: any, res: any) {
  const origin = req.headers.origin;
  if (origin) {
    try {
      if (new URL(origin).host !== req.headers.host) {
        return sendError(res, 403, 'Cross-origin requests are not allowed');
      }
    } catch {
      return sendError(res, 403, 'Invalid origin');
    }
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }

  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type');
    return res.status(204).end();
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendError(res, 405, 'Method not allowed');
  }

  const requestUrl = new URL(req.url || '/', 'https://' + (req.headers.host || 'localhost'));
  const rawTarget = requestUrl.searchParams.get('url');
  if (!rawTarget) return sendError(res, 400, 'Missing url parameter');

  const auth = requestUrl.searchParams.get('auth') || '';
  const license = requestUrl.searchParams.get('license') || '';
  if (auth.length > 4096 || license.length > 4096) return sendError(res, 400, 'Invalid stream credentials');

  const controller = new AbortController();
  const abortOnDisconnect = () => {
    if (!res.writableEnded) controller.abort();
  };
  req.on('aborted', abortOnDisconnect);
  res.on('close', abortOnDisconnect);

  try {
    let target = await validateTarget(rawTarget);
    const credentialHost = target.hostname.toLowerCase();
    let upstream: Response | undefined;

    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
      const headers: Record<string, string> = {};
      if (req.headers.range) headers.Range = String(req.headers.range);
      // These content credentials are forwarded only to an explicitly allowlisted host.
      if (target.hostname.toLowerCase() === credentialHost) {
        if (auth) headers['Content-Auth'] = auth;
        if (license) headers['Content-License'] = license;
      }

      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        upstream = await fetch(target, {
          method: req.method,
          headers,
          redirect: 'manual',
          signal: controller.signal
        });
      } finally {
        clearTimeout(timer);
      }

      if (![301, 302, 303, 307, 308].includes(upstream.status)) break;
      await upstream.body?.cancel();
      const location = upstream.headers.get('location');
      if (!location || redirects === MAX_REDIRECTS) {
        return sendError(res, 502, 'Too many or invalid redirects');
      }
      target = await validateTarget(new URL(location, target).toString());
    }

    if (!upstream) return sendError(res, 502, 'Upstream did not respond');
    const contentType = upstream.headers.get('content-type') || '';
    const isPlaylist = /mpegurl/i.test(contentType) || /\.m3u8(?:$|[?#])/i.test(target.href);

    res.statusCode = upstream.status;
    for (const name of ['content-type', 'content-range', 'accept-ranges', 'cache-control']) {
      const value = upstream.headers.get(name);
      if (value) res.setHeader(name, value);
    }

    if (isPlaylist && req.method !== 'HEAD' && upstream.ok) {
      const declaredLength = Number(upstream.headers.get('content-length') || 0);
      if (declaredLength > MAX_PLAYLIST_BYTES) return sendError(res, 502, 'Playlist is too large');
      const bytes = await upstream.arrayBuffer();
      if (bytes.byteLength > MAX_PLAYLIST_BYTES) return sendError(res, 502, 'Playlist is too large');
      const rewritten = new TextDecoder().decode(bytes).split(/\r?\n/).map(line => {
        const proxy = (uri: string) => {
          const next = new URL(uri, target).toString();
          const q = new URLSearchParams();
          if (new URL(next).hostname.toLowerCase() === credentialHost) {
            if (auth) q.set('auth', auth);
            if (license) q.set('license', license);
          }
          q.set('url', next);
          return '/api/stream-proxy?' + q.toString();
        };
        if (!line.trim()) return line;
        if (line.trim().startsWith('#')) {
          return line.replace(/URI="([^"]+)"/g, (_match, uri) => 'URI="' + proxy(uri) + '"');
        }
        return proxy(line.trim());
      }).join('\n');
      res.setHeader('Content-Length', Buffer.byteLength(rewritten));
      return res.end(rewritten);
    }

    if (req.method === 'HEAD' || !upstream.body) return res.end();
    Readable.fromWeb(upstream.body as any).pipe(res);
  } catch (error: any) {
    const status = controller.signal.aborted ? 504 : 502;
    sendError(res, status, error?.message || 'Stream proxy failed');
  } finally {
    req.off('aborted', abortOnDisconnect);
    res.off('close', abortOnDisconnect);
  }
}
