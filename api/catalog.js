// Catálogo de películas y series (TMDB). La clave va en la variable TMDB_API_KEY de Vercel.
module.exports = async (req, res) => {
  const key = process.env.TMDB_API_KEY;
  if (!key) return res.status(501).send('Falta la variable TMDB_API_KEY');
  const path = String(req.query.path || '');
  if (!/^(trending\/(movie|tv)\/(day|week)|(movie|tv)\/(popular|top_rated|\d+)|search\/multi)$/.test(path)) {
    return res.status(400).send('Ruta no permitida');
  }
  const p = new URLSearchParams({ language: 'es-MX', include_adult: 'false' });
  if (req.query.page) p.set('page', String(parseInt(req.query.page, 10) || 1));
  if (req.query.q) p.set('query', String(req.query.q).slice(0, 100));
  if (/^(movie|tv)\/\d+$/.test(path)) { p.set('append_to_response', 'videos'); p.set('include_video_language', 'es,en,null'); }
  const headers = key.length > 40 ? { Authorization: 'Bearer ' + key } : {};
  if (!headers.Authorization) p.set('api_key', key);
  try {
    const r = await fetch('https://api.themoviedb.org/3/' + path + '?' + p, { headers });
    const t = await r.text();
    res.setHeader('Cache-Control', 's-maxage=1800');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(r.status).send(t);
  } catch (e) { res.status(502).send('No se pudo consultar el catálogo'); }
};
