import { kvGet, kvSet } from '../lib/kvStore';
import { isAdultLabel } from '../lib/catalogOrganizer';
import { LiveChannel } from '../types/channel';

/** Built-in free lists plus user-managed M3U/M3U8 playlists. */
export interface IptvList {
  id: string;
  name: string;
  url: string;
  defaultOn?: boolean;
  custom?: boolean;
}

const BASE = 'https://iptv-org.github.io/iptv/';
export const IPTV_LISTS: IptvList[] = [
  { id: 'co', name: 'Colombia', url: `${BASE}countries/co.m3u`, defaultOn: true },
  { id: 'mx', name: 'México', url: `${BASE}countries/mx.m3u`, defaultOn: true },
  { id: 'es', name: 'España', url: `${BASE}countries/es.m3u`, defaultOn: true },
  { id: 'ar', name: 'Argentina', url: `${BASE}countries/ar.m3u` },
  { id: 'cl', name: 'Chile', url: `${BASE}countries/cl.m3u` },
  { id: 'pe', name: 'Perú', url: `${BASE}countries/pe.m3u` },
  { id: 've', name: 'Venezuela', url: `${BASE}countries/ve.m3u` },
  { id: 'ec', name: 'Ecuador', url: `${BASE}countries/ec.m3u` },
  { id: 'spa', name: 'Todo en español', url: `${BASE}languages/spa.m3u` }
];

export const IPTV_CATEGORY_PREFIX = 'iptv:';
export const IPTV_CATEGORY_LABEL = 'TV abierta · ';
const SETTINGS_KEY = 'xuper_iptv_lists_v1';
const CUSTOM_KEY = 'xuper_iptv_custom_lists_v1';
const CACHE_PREFIX = 'xuper_iptv_list_v1_';
const FRESH_MS = 12 * 60 * 60 * 1000;
const DOWNLOAD_TIMEOUT_MS = 20000;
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

interface SavedList { at: number; channels: LiveChannel[]; }

/** Parse standard extended M3U. Adult-labelled entries and non-HTTP(S) links are excluded. */
export function parseM3u(text: string): LiveChannel[] {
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
    if (meta && (isAdultLabel(meta.group) || isAdultLabel(meta.name))) continue;
    seen[url] = true;
    const rawName = (meta && meta.name) || 'Canal';
    const geo = /\[geo-blocked\]/i.test(rawName);
    const name = rawName.replace(/\s*\(\d{3,4}[pi]\)/gi, '').replace(/\s*\[[^\]]*\]/g, '').trim() || 'Canal';
    const groups = ((meta && meta.group) || '').split(';').map(g => GROUP_LABELS[g.trim().toLowerCase()] || g.trim()).filter(Boolean);
    const id = `${IPTV_CATEGORY_PREFIX}${(meta && meta.tvgId) || url}`;
    out.push({
      id, code: id, name, url, logo: (meta && meta.logo) || '',
      now: [groups.join(' · ') || 'Lista personal', geo ? 'Puede estar bloqueado en tu región' : ''].filter(Boolean).join(' · '),
      next: 'Programación en directo', time: 'EN VIVO'
    });
  }
  if (!out.length) throw new Error('No se encontraron canales con enlaces HTTP/HTTPS en la lista.');
  return out;
}

function download(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.timeout = DOWNLOAD_TIMEOUT_MS;
    xhr.onload = () => xhr.status >= 200 && xhr.status < 300
      ? resolve(xhr.responseText)
      : reject(new Error(`HTTP ${xhr.status}`));
    xhr.onerror = () => reject(new Error('No se pudo descargar la lista. El servidor puede bloquear solicitudes externas (CORS).'));
    xhr.ontimeout = () => reject(new Error('Tiempo de espera agotado al descargar la lista.'));
    xhr.send();
  });
}

class IptvService {
  private memory: Record<string, LiveChannel[]> = {};
  private inFlight: Record<string, Promise<LiveChannel[]>> = {};
  private listeners: Array<() => void> = [];

  public customLists(): IptvList[] {
    try {
      const saved = JSON.parse(localStorage.getItem(CUSTOM_KEY) || '[]');
      return Array.isArray(saved) ? saved.filter((x: any) =>
        x && typeof x.id === 'string' && typeof x.name === 'string' && typeof x.url === 'string' && x.custom === true
      ) : [];
    } catch { return []; }
  }

  public lists(): IptvList[] { return [...IPTV_LISTS, ...this.customLists()]; }

  private enabledIds(): string[] {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
      if (saved && Array.isArray(saved.enabled)) return saved.enabled;
    } catch (e) {}
    return IPTV_LISTS.filter(l => l.defaultOn).map(l => l.id);
  }

  public isEnabled(id: string): boolean { return this.enabledIds().indexOf(id) !== -1; }
  public enabledLists(): IptvList[] {
    const ids = this.enabledIds();
    return this.lists().filter(l => ids.indexOf(l.id) !== -1);
  }

  public setEnabled(id: string, on: boolean): void {
    if (!this.lists().some(l => l.id === id)) return;
    const ids = this.enabledIds().filter(x => x !== id);
    if (on) ids.push(id);
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ enabled: ids })); } catch (e) {}
    this.emit();
  }

  private emit(): void { this.listeners.forEach(cb => { try { cb(); } catch (e) {} }); }
  public subscribe(cb: () => void): () => void {
    this.listeners.push(cb);
    return () => { this.listeners = this.listeners.filter(l => l !== cb); };
  }

  public peek(id: string): LiveChannel[] | undefined { return this.memory[id]; }

  public async getSaved(id: string): Promise<LiveChannel[] | null> {
    if (this.memory[id]) return this.memory[id];
    const saved = await kvGet<SavedList>(CACHE_PREFIX + id);
    if (saved && Array.isArray(saved.channels) && saved.channels.length) {
      this.memory[id] = saved.channels;
      return saved.channels;
    }
    return null;
  }

  public async getChannels(id: string): Promise<LiveChannel[]> {
    if (this.memory[id]) return this.memory[id];
    const saved = await kvGet<SavedList>(CACHE_PREFIX + id);
    if (saved && Array.isArray(saved.channels) && saved.channels.length) {
      this.memory[id] = saved.channels;
      const list = this.lists().find(l => l.id === id);
      if (list && list.url && Date.now() - saved.at > FRESH_MS) this.fetchList(id).catch(() => {});
      return saved.channels;
    }
    return this.fetchList(id);
  }

  /** Save an imported playlist locally; it is enabled automatically in Live TV. */
  public async importText(name: string, text: string): Promise<IptvList> {
    const cleanName = String(name || '').trim().slice(0, 48);
    if (!cleanName) throw new Error('Escribe un nombre para la lista.');
    const channels = parseM3u(text);
    const id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const list: IptvList = { id, name: cleanName, url: '', custom: true };
    try { localStorage.setItem(CUSTOM_KEY, JSON.stringify([...this.customLists(), list])); }
    catch { throw new Error('No hay espacio disponible para guardar otra lista.'); }
    this.memory[id] = channels;
    await kvSet(CACHE_PREFIX + id, { at: Date.now(), channels } as SavedList);
    this.setEnabled(id, true);
    return list;
  }

  /** Fetches a remote playlist URL (requires the host to permit cross-origin requests). */
  public async addFromUrl(name: string, url: string): Promise<IptvList> {
    let parsed: URL;
    try { parsed = new URL(String(url || '').trim()); } catch { throw new Error('Introduce una URL válida.'); }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw new Error('Solo se permiten URLs HTTP o HTTPS.');
    const fallbackName = (parsed.pathname.split('/').pop() || 'Lista M3U').replace(/\.m3u8?$/i, '') || 'Lista M3U';
    const listName = String(name || '').trim() || fallbackName;
    const text = await download(parsed.href);
    try {
      const list = await this.importText(listName, text);
      const custom = this.customLists().map(x => x.id === list.id ? { ...x, url: parsed.href } : x);
      try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(custom)); } catch (e) {}
      return { ...list, url: parsed.href };
    } catch (error) {
      // A single HLS .m3u8 media manifest is also a valid one-channel source.
      if (!/\.m3u8?(?:$|[?#])/i.test(parsed.href) || !/#EXT-X-/i.test(text)) throw error;
      const cleanName = listName.slice(0, 48) || 'Canal HLS';
      const id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      const list: IptvList = { id, name: cleanName, url: parsed.href, custom: true };
      const channel: LiveChannel = {
        id: `${IPTV_CATEGORY_PREFIX}${id}`, code: `${IPTV_CATEGORY_PREFIX}${id}`,
        name: cleanName, url: parsed.href, now: 'Lista personal', next: 'Programación en directo', time: 'EN VIVO'
      };
      try { localStorage.setItem(CUSTOM_KEY, JSON.stringify([...this.customLists(), list])); }
      catch { throw new Error('No hay espacio disponible para guardar otra lista.'); }
      this.memory[id] = [channel];
      await kvSet(CACHE_PREFIX + id, { at: Date.now(), channels: [channel] } as SavedList);
      this.setEnabled(id, true);
      return list;
    }
  }

  public removeCustomList(id: string): void {
    if (!this.customLists().some(l => l.id === id)) return;
    try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(this.customLists().filter(l => l.id !== id))); } catch (e) {}
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ enabled: this.enabledIds().filter(x => x !== id) })); } catch (e) {}
    delete this.memory[id];
    delete this.inFlight[id];
    this.emit();
  }

  private fetchList(id: string): Promise<LiveChannel[]> {
    if (this.inFlight[id]) return this.inFlight[id];
    const list = this.lists().find(l => l.id === id);
    if (!list || !list.url) return Promise.reject(new Error(`No se encontró la lista ${id}.`));
    const t0 = Date.now();
    const p = download(list.url).then(text => {
      const channels = parseM3u(text);
      console.log(`[iptv] ${id}: ${channels.length} channels in ${Date.now() - t0} ms`);
      this.memory[id] = channels;
      kvSet(CACHE_PREFIX + id, { at: Date.now(), channels } as SavedList);
      return channels;
    });
    this.inFlight[id] = p;
    p.then(() => { delete this.inFlight[id]; }, () => { delete this.inFlight[id]; });
    return p;
  }
}

export const iptvService = new IptvService();
