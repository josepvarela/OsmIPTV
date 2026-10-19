// Descarga una lista M3U desde el servidor para evitar bloqueos CORS del navegador.
module.exports = async (req, res) => {
  const u = String(req.query.url || '');
  let host = '';
  try { host = new URL(u).hostname; } catch (e) {}
  if (!/^https?:\/\//i.test(u) || !host ||
      /^(localhost|127\.|10\.|0\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1)/i.test(host)) {
    return res.status(400).send('URL no válida');
  }
  try {
    const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0' } });
    if (!r.ok) return res.status(502).send('El servidor de la lista respondió ' + r.status);
    const t = await r.text();
    if (t.length > 25e6) return res.status(413).send('La lista es demasiado grande');
    res.setHeader('Cache-Control', 's-maxage=300');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.status(200).send(t);
  } catch (e) {
    res.status(502).send('No se pudo descargar la lista');
  }
};
