const MAX_BODY_BYTES = 2 * 1024 * 1024;
export const config = { api: { bodyParser: false } };

async function readBody(req: any): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const part = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += part.length;
    if (size > MAX_BODY_BYTES) throw new Error('Request body too large');
    chunks.push(part);
  }
  return Buffer.concat(chunks);
}

export default async function handler(req: any, res: any) {
  const originHeader = req.headers.origin;
  if (originHeader) {
    try {
      if (new URL(originHeader).host !== req.headers.host) {
        return res.status(403).send('Cross-origin requests are not allowed');
      }
    } catch {
      return res.status(403).send('Invalid origin');
    }
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).send('Method not allowed');
  }

  const configuredOrigin = process.env.PORTAL_API_ORIGIN;
  if (!configuredOrigin) {
    return res.status(503).json({ error: 'Portal API is not configured. Set PORTAL_API_ORIGIN to an API you are authorized to use.' });
  }

  let origin: URL;
  try {
    origin = new URL(configuredOrigin);
    if (origin.protocol !== 'https:' || origin.username || origin.password ||
        origin.pathname !== '/' || origin.search || origin.hash) throw new Error('Invalid origin');
  } catch {
    return res.status(500).send('PORTAL_API_ORIGIN must be an HTTPS origin');
  }

  const path = String(req.url || '').split('?')[0].replace(/^\/api\/portalCore\/?/, '');
  if (!path || path.length > 300 || path.split('/').some(part =>
    !part || part === '.' || part === '..' || !/^[a-zA-Z0-9_-]+$/.test(part))) {
    return res.status(400).send('Invalid API path');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const body = await readBody(req);
    const headers: Record<string, string> = {
      'Content-Type': String(req.headers['content-type'] || 'application/octet-stream'),
      'Accept': 'application/json'
    };
    if (process.env.PORTAL_API_TOKEN) headers.Authorization = 'Bearer ' + process.env.PORTAL_API_TOKEN;

    const upstream = await fetch(new URL('/api/portalCore/' + path, origin), {
      method: 'POST',
      headers,
      body,
      redirect: 'manual',
      signal: controller.signal
    });

    // Never forward redirects to an arbitrary destination.
    if (upstream.status >= 300 && upstream.status < 400) {
      return res.status(502).send('Portal API redirects are not supported');
    }
    res.status(upstream.status);
    const type = upstream.headers.get('content-type');
    if (type) res.setHeader('Content-Type', type);
    const declaredLength = Number(upstream.headers.get('content-length') || 0);
    if (declaredLength > 8 * 1024 * 1024) return res.status(502).send('Portal response too large');
    const reader = upstream.body?.getReader();
    if (!reader) return res.end();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      total += part.value.byteLength;
      if (total > 8 * 1024 * 1024) {
        await reader.cancel();
        return res.status(502).send('Portal response too large');
      }
      chunks.push(part.value);
    }
    return res.send(Buffer.concat(chunks.map(chunk => Buffer.from(chunk))));
  } catch (error: any) {
    return res.status(controller.signal.aborted ? 504 : 502)
      .json({ error: error?.message || 'Portal API request failed' });
  } finally {
    clearTimeout(timer);
  }
}
