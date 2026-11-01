const dns = require("node:dns").promises;

function isPublicAddress(ip) {
  if (ip.includes(":")) {
    const v = ip.toLowerCase();
    return !(v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80:"));
  }
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a,b] = p;
  return !(a === 10 || a === 127 || a === 0 || a === 169 && b === 254 ||
    a === 172 && b >= 16 && b <= 31 || a === 192 && b === 168 ||
    a >= 224 || a === 100 && b >= 64 && b <= 127);
}

async function validatePublicHttps(raw) {
  const u = new URL(raw);
  if (u.protocol !== "https:" || u.username || u.password) throw new Error("Solo se admiten URLs HTTPS públicas");
  if (u.hostname === "localhost" || u.hostname.endsWith(".local")) throw new Error("Host no permitido");
  const records = await dns.lookup(u.hostname, { all: true, verbatim: true });
  if (!records.length || records.some(x => !isPublicAddress(x.address))) throw new Error("El host no es público");
  return u;
}

async function fetchPlaylist(raw) {
  let target = raw;
  for (let hop = 0; hop < 4; hop++) {
    const u = await validatePublicHttps(target);
    const response = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(12000), headers: { "user-agent": "OsmTV-Web/1.0", accept: "audio/x-mpegurl,application/vnd.apple.mpegurl,text/plain,*/*" } });
    if ([301,302,303,307,308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location) throw new Error("Redirección sin destino");
      target = new URL(location, u).toString();
      continue;
    }
    if (!response.ok) throw new Error("La lista respondió HTTP " + response.status);
    const length = Number(response.headers.get("content-length") || 0);
    if (length > 3 * 1024 * 1024) throw new Error("La lista supera el límite de 3 MB");
    const body = await response.text();
    if (body.length > 3 * 1024 * 1024) throw new Error("La lista supera el límite de 3 MB");
    return body;
  }
  throw new Error("Demasiadas redirecciones");
}

function parseM3U(text) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const channels = [];
  let meta = "";
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#EXTINF")) { meta = line; continue; }
    if (line.startsWith("#")) continue;
    if (!/^https?:\/\//i.test(line)) { meta = ""; continue; }
    const name = (meta.match(/,(.*)$/) || [,"Canal " + (channels.length + 1)])[1].trim();
    const attr = (key) => {
      const m = meta.match(new RegExp(key + '="([^"]*)"', "i"));
      return m ? m[1] : "";
    };
    channels.push({
      id: "m3u-" + channels.length,
      index: channels.length + 1,
      name: name || "Canal " + (channels.length + 1),
      logo: attr("tvg-logo"),
      group: attr("group-title"),
      streamUrl: line
    });
    meta = "";
    if (channels.length >= 2500) break;
  }
  return channels;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ returnValue: false, errorText: "Método no permitido" });
  const action = String(req.query.method || req.query.action || "");
  const backendActions = new Set(["home", "search", "detail", "resolve", "resolveSmooth", "mediaInfo", "liveChannels", "liveCategories", "prewarm", "ping", "keepAlive", "heartbeat", "abortMedia"]);
  if (backendActions.has(action) || (action === "resolveLive" && req.query.channelCode)) {
    const base = String(process.env.XUPER_BACKEND_URL || "").replace(/\\/$/, "");
    const token = String(process.env.XUPER_BACKEND_TOKEN || "");
    if (!base || !token) return res.status(503).json({ returnValue: false, errorText: "Backend OsmTV no configurado en Vercel" });
    try {
      const target = new URL("/" + encodeURIComponent(action), base);
      for (const [key, value] of Object.entries(req.query || {})) {
        if (key !== "method" && key !== "action" && value != null) target.searchParams.set(key, String(value));
      }
      const upstream = await fetch(target, {
        method: "GET",
        headers: { "X-Xuper-Token": token, "Accept": "application/json" },
        signal: AbortSignal.timeout(25000),
        redirect: "manual"
      });
      const payload = await upstream.text();
      res.setHeader("Content-Type", upstream.headers.get("content-type") || "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      return res.status(upstream.status).send(payload);
    } catch (error) {
      return res.status(502).json({ returnValue: false, errorText: "No se pudo conectar con el backend OsmTV", detail: error.message });
    }
  }
  if (action === "resolveLive") {
    const streamUrl = String(req.query.streamUrl || "");
    if (!/^https?:\/\//i.test(streamUrl)) return res.status(400).json({ returnValue: false, errorText: "URL de reproducción no válida" });
    return res.status(200).json({ returnValue: true, url: streamUrl, proxyPath: streamUrl, isHls: /\.m3u8(?:$|[?#])/i.test(streamUrl) });
  }
  if (action === "abortMedia") return res.status(200).json({ returnValue: true });
  if (action === "liveCategories") return res.status(200).json({ returnValue: true, categories: [{ id: 76182, name: "Todos" }, { id: "addons", name: "➕ Addons M3U", isAddon: true }] });
  if (action === "liveChannels") return res.status(200).json({ returnValue: true, channels: [], pageNum: 1, hasMore: false });
  if (action !== "fetchM3u") return res.status(404).json({ returnValue: false, errorText: "Acción no disponible en el modo navegador" });
  try {
    const url = String(req.query.url || "");
    if (!url) return res.status(400).json({ returnValue: false, errorText: "Falta la URL de la lista" });
    const source = await fetchPlaylist(url);
    if (!/^\s*#EXTM3U/m.test(source)) throw new Error("El recurso no parece una lista M3U válida");
    const channels = parseM3U(source);
    return res.status(200).json({ returnValue: true, channels, count: channels.length });
  } catch (error) {
    return res.status(400).json({ returnValue: false, errorText: error.message || "No se pudo cargar la lista" });
  }
};
