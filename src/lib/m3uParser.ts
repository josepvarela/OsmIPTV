import type { LiveChannel } from '../types/channel';

const MAX_PLAYLIST_CHARS = 4 * 1024 * 1024;
const MAX_CHANNELS = 5000;

const GROUP_LABELS: Record<string, string> = {
  general: 'General', news: 'Noticias', music: 'Música', religious: 'Religioso', entertainment: 'Entretenimiento',
  movies: 'Cine', series: 'Series', sports: 'Deportes', kids: 'Infantil', animation: 'Animación',
  legislative: 'Legislativo', education: 'Educación', culture: 'Cultura', documentary: 'Documentales',
  lifestyle: 'Estilo de vida', outdoor: 'Aire libre', comedy: 'Comedia', travel: 'Viajes', family: 'Familia',
  classic: 'Clásicos', business: 'Negocios', science: 'Ciencia', cooking: 'Cocina', auto: 'Motor',
  weather: 'Clima', shop: 'Compras', relax: 'Relax', public: 'Pública'
};

function adultLabel(value: string): boolean {
  const label = String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  return /(^| )(adult|adulto|adultos|adulta|adultas|xxx|porn|porno|pornografia|erotic|erotico|erotica|eroticos|eroticas|hentai|only adults|18 plus|r18|18)( |$)/.test(label);
}

/** Parse standard extended M3U playlists into direct HTTP(S) channel URLs. */
export function parseM3u(text: string, idPrefix = 'iptv'): LiveChannel[] {
  if (typeof text !== 'string' || text.length > MAX_PLAYLIST_CHARS) throw new Error('La lista supera el tamaño máximo de 4 MB.');
  const source = text.replace(/^\uFEFF/, '');
  if (!/^\s*#EXTM3U\b/i.test(source)) throw new Error('El archivo no parece una lista M3U válida (#EXTM3U).');
  const lines = source.split(/\r?\n/);
  const out: LiveChannel[] = [];
  const seen: Record<string, boolean> = {};
  const attrRe = /([\w-]+)="([^"]*)"/g;
  let info: { name: string; logo: string; group: string; tvgId: string } | null = null;
  for (let i = 0; i < lines.length && out.length < MAX_CHANNELS; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (line.indexOf('#EXTINF') === 0) {
      const attrs: Record<string, string> = {};
      attrRe.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = attrRe.exec(line))) attrs[m[1].toLowerCase()] = m[2];
      let name = '';
      let quoted = false;
      for (let j = 0; j < line.length; j++) {
        const ch = line.charAt(j);
        if (ch === '"') quoted = !quoted;
        else if (ch === ',' && !quoted) { name = line.slice(j + 1).trim(); break; }
      }
      info = { name: name || attrs['tvg-name'] || '', logo: attrs['tvg-logo'] || '', group: attrs['group-title'] || '', tvgId: attrs['tvg-id'] || '' };
      continue;
    }
    if (line.charAt(0) === '#') continue;
    const url = line;
    const meta = info;
    info = null;
    if (!/^https?:\/\//i.test(url) || seen[url]) continue;
    if (meta && (adultLabel(meta.group) || adultLabel(meta.name))) continue;
    seen[url] = true;
    const rawName = (meta && meta.name) || 'Canal';
    const geo = /\[geo-blocked\]/i.test(rawName);
    const name = rawName.replace(/\s*\(\d{3,4}[pi]\)/gi, '').replace(/\s*\[[^\]]*\]/g, '').trim() || 'Canal';
    const groups = ((meta && meta.group) || '').split(';').map(g => GROUP_LABELS[g.trim().toLowerCase()] || g.trim()).filter(Boolean);
    const id = `${idPrefix}:${(meta && meta.tvgId) || url}`;
    out.push({
      id, code: id, name, url, logo: (meta && meta.logo) || '',
      now: [groups.join(' · ') || 'Lista personal', geo ? 'Puede estar bloqueado en tu región' : ''].filter(Boolean).join(' · '),
      next: 'Programación en directo', time: 'EN VIVO'
    });
  }
  if (!out.length) throw new Error('No se encontraron canales con enlaces HTTP/HTTPS en la lista.');
  return out;
}
