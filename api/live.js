// TV en vivo desde la API pública de iptv-org (canales y streams abiertos).
const BASE = 'https://iptv-org.github.io/api/';
const PAISES = 'MX,CO,AR,CL,PE,VE,EC,UY,PY,BO,CR,PA,DO,GT,SV,HN,NI,CU,PR,ES';
module.exports = async (req, res) => {
  const set = new Set(String(req.query.paises || PAISES).toUpperCase().split(','));
  try {
    const [ch, st, lg, bl] = await Promise.all(['channels', 'streams', 'logos', 'blocklist']
      .map(n => fetch(BASE + n + '.json').then(r => r.json())));
    const blocked = new Set(bl.map(b => b.channel));
    const logo = {}; lg.forEach(l => { if (!logo[l.channel] || (l.format === 'PNG' && !l.feed)) logo[l.channel] = l.url; });
    const url = {};
    st.forEach(s => { if (s.channel && /^https:\/\/.+\.m3u8/i.test(s.url) && !s.referrer && !s.user_agent && !url[s.channel]) url[s.channel] = s.url; });
    const out = ch.filter(c => set.has(c.country) && !c.is_nsfw && !c.closed && !blocked.has(c.id) && url[c.id])
      .map(c => ({ id: 'tv' + c.id, name: c.name, logo: logo[c.id] || '', url: url[c.id], kind: 'vivo',
        group: (c.categories && c.categories[0]) || 'General', country: c.country }))
      .sort((a, b) => a.name.localeCompare(b.name)).slice(0, 1500);
    res.setHeader('Cache-Control', 's-maxage=3600');
    res.status(200).json(out);
  } catch (e) { res.status(502).send('No se pudo cargar la TV en vivo'); }
};
