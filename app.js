'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return false; } return true; }
};
const TABS = { inicio: 'Inicio', peliculas: 'Películas', series: 'Series', vivo: 'TV en vivo', buscar: 'Buscar', ajustes: 'Ajustes' };
const LAT = /es-?419|lat(ino|am)?|m[eé]x|es-?mx|es-?ar|es-?co|es-?cl|es-?pe/i;
const ES = /(^|[^a-z])(es|spa|esp|espa[nñ]ol|spanish)([^a-z]|$)/i;
const st = { items: [], tab: 'inicio', q: '', group: {}, lim: 120,
  favs: store.get('favs', []), hist: store.get('hist', []),
  lists: store.get('lists', []), prefLat: store.get('prefLat', true) };
let cur = null, hls = null, auto = false;

/* ---------- Listas M3U ---------- */
function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return 'i' + (h >>> 0).toString(36); }
function kindOf(m) {
  const x = m.group + ' ' + m.url;
  if (/series?\b|\/series\//i.test(x)) return 'series';
  if (/pel[ií]cula|movie|vod|cine|\/movie\/|\.(mp4|mkv|avi)(\?|$)/i.test(x)) return 'peliculas';
  return 'vivo';
}
function parseM3U(t) {
  const out = []; let m = null;
  for (const raw of t.split(/\r?\n/)) {
    const l = raw.trim();
    if (l.startsWith('#EXTINF')) {
      const a = k => (l.match(new RegExp(k + '="([^"]*)"')) || [])[1] || '';
      m = { name: l.slice(l.lastIndexOf(',') + 1).trim() || a('tvg-name') || 'Sin nombre',
            logo: a('tvg-logo'), group: a('group-title') || 'Sin grupo' };
    } else if (l && !l.startsWith('#') && m) {
      m.url = l; m.id = hash(l); m.kind = kindOf(m); out.push(m); m = null;
    }
  }
  return out;
}
async function fetchText(url) {
  try { const r = await fetch(url); if (r.ok) return await r.text(); } catch (e) {}
  const r = await fetch('/api/playlist?url=' + encodeURIComponent(url));
  if (!r.ok) throw new Error(await r.text());
  return r.text();
}
const api = async u => { const r = await fetch(u); if (!r.ok) throw new Error(await r.text()); return r.json(); };
const tmdbItem = (r, t, g) => ({ id: t[0] + r.id, tmdb: r.id, type: t, name: r.title || r.name || 'Sin título',
  logo: r.poster_path ? 'https://image.tmdb.org/t/p/w342' + r.poster_path : '', group: g,
  kind: t === 'tv' ? 'series' : 'peliculas', year: (r.release_date || r.first_air_date || '').slice(0, 4) });
async function loadAll() {
  $('#status').textContent = 'Cargando…';
  const seen = new Set(), all = [], notes = [];
  const jobs = [api('/api/live').then(d => all.push(...d)).catch(() => notes.push('TV en vivo'))];
  [['trending/movie/week', 'movie', 'Tendencias'], ['movie/popular', 'movie', 'Populares'],
   ['trending/tv/week', 'tv', 'Tendencias'], ['tv/popular', 'tv', 'Populares']].forEach(([p, t, g]) =>
    [1, 2, 3].forEach(pg => jobs.push(api(`/api/catalog?path=${p}&page=${pg}`)
      .then(d => all.push(...d.results.map(r => tmdbItem(r, t, g)))).catch(() => notes.includes('catálogo') || notes.push('catálogo')))));
  for (const l of st.lists) jobs.push((async () => { try { all.push(...parseM3U(l.text || await fetchText(l.url))); } catch (e) { notes.push('lista ' + l.name); } })());
  await Promise.all(jobs);
  const rank = i => i.url && i.kind !== 'vivo' ? 0 : 1;
  st.items = all.filter(i => !seen.has(i.id) && seen.add(i.id));
  $('#status').textContent = st.items.length + ' títulos' + (notes.length ? ' · sin datos de: ' + notes.join(', ') : '');
  render();
}

/* ---------- Vistas ---------- */
function setTab(t) { st.tab = t; st.lim = 120; render(); window.scrollTo(0, 0); }
function renderNav() {
  $('#nav').innerHTML = Object.entries(TABS).map(([k, v]) =>
    `<button data-t="${k}" ${st.tab === k ? 'aria-current="true"' : ''}>${v}</button>`).join('');
  $('#nav').querySelectorAll('button').forEach(b => b.onclick = () => setTab(b.dataset.t));
}
function render() {
  renderNav();
  const v = $('#view'); v.innerHTML = '';
  if (st.tab === 'ajustes') return settings(v);
  if (!st.items.length) {
    v.innerHTML = '<div class="empty"><p>Todavía no hay contenido. Agrega una lista M3U para empezar.</p><button class="btn">Ir a Ajustes</button></div>';
    v.querySelector('button').onclick = () => setTab('ajustes'); return;
  }
  if (st.tab === 'inicio') return home(v);
  if (st.tab === 'buscar') return search(v);
  catalog(v, st.tab);
}
function card(it) {
  const b = document.createElement('button');
  b.className = 'card ' + (it.kind === 'vivo' ? 'wide' : 'tall');
  b.innerHTML = `<span class="img"><i>${esc(it.name.slice(0, 1).toUpperCase())}</i>${it.logo ? `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(it.logo)}" alt="">` : ''}</span><span class="t">${esc(it.name)}</span>`;
  const im = b.querySelector('img'); if (im) im.onerror = () => im.remove();
  b.onclick = () => play(it); return b;
}
function row(v, title, items) {
  if (!items.length) return;
  const h = document.createElement('h2'); h.textContent = title;
  const r = document.createElement('div'); r.className = 'row';
  items.forEach(i => r.appendChild(card(i))); v.append(h, r);
}
const byId = ids => ids.map(id => st.items.find(i => i.id === id)).filter(Boolean);
function home(v) {
  row(v, 'Continuar viendo', byId(st.hist));
  row(v, 'Mis favoritos', byId(st.favs));
  [['peliculas', 'Películas'], ['series', 'Series'], ['vivo', 'TV en vivo']].forEach(([k, t]) =>
    row(v, t, st.items.filter(i => i.kind === k).slice(0, 20)));
}
function grid(v, items) {
  const g = document.createElement('div');
  g.className = 'grid' + (items.length && items[0].kind === 'vivo' ? ' w' : '');
  items.slice(0, st.lim).forEach(i => g.appendChild(card(i))); v.appendChild(g);
  if (items.length > st.lim) {
    const b = document.createElement('button'); b.className = 'btn g'; b.style.margin = '18px 0';
    b.textContent = 'Mostrar más (' + (items.length - st.lim) + ')';
    b.onclick = () => { st.lim += 120; render(); }; v.appendChild(b);
  }
  if (!items.length) v.insertAdjacentHTML('beforeend', '<div class="empty">No hay resultados.</div>');
}
function catalog(v, kind) {
  const all = st.items.filter(i => i.kind === kind);
  const groups = [...new Set(all.map(i => i.group))].sort();
  const g = st.group[kind] || '';
  const chips = document.createElement('div'); chips.className = 'chips';
  ['', ...groups.slice(0, 60)].forEach(name => {
    const b = document.createElement('button'); b.textContent = name || 'Todo';
    b.setAttribute('aria-pressed', String(g === name));
    b.onclick = () => { st.group[kind] = name; st.lim = 120; render(); }; chips.appendChild(b);
  });
  v.appendChild(chips); grid(v, g ? all.filter(i => i.group === g) : all);
}
function search(v) {
  v.innerHTML = '<input type="search" id="q" placeholder="Buscar películas, series o canales" autocomplete="off"><div id="res"></div>';
  const q = $('#q'); q.value = st.q; let tm;
  const go = () => { st.q = q.value; const n = norm(st.q.trim()), r = $('#res'); r.innerHTML = ''; clearTimeout(tm);
    if (!n) return; grid(r, st.items.filter(i => norm(i.name).includes(n))); tm = setTimeout(remote, 450); };
  const remote = async () => { const t = st.q.trim(); if (t.length < 2) return;
    try { const d = await api('/api/catalog?path=search/multi&q=' + encodeURIComponent(t));
      if (st.tab !== 'buscar' || st.q.trim() !== t) return;
      const have = new Set(st.items.map(i => i.id));
      const extra = d.results.filter(r => r.media_type !== 'person').map(r => tmdbItem(r, r.media_type === 'tv' ? 'tv' : 'movie', 'Búsqueda')).filter(i => !have.has(i.id));
      if (extra.length) { const h = document.createElement('h2'); h.textContent = 'Más resultados'; $('#res').append(h); grid($('#res'), extra); }
    } catch (e) {} };
  q.oninput = go; go();
}
function settings(v) {
  v.innerHTML = `
  <div class="box"><h2 style="margin-top:0">Mi biblioteca (opcional)</h2>
    <p>Las películas y series del catálogo traen sinopsis y tráiler. Para verlas completas, agrega una lista M3U que tengas derecho a usar; se enlaza por título. También puedes cargar un archivo .m3u.</p>
    <input type="url" id="u" placeholder="https://ejemplo.com/lista.m3u">
    <button class="btn" id="addU">Agregar lista</button>
    <p style="margin-top:14px">O elige un archivo:</p><input type="file" id="f" accept=".m3u,.m3u8,.txt"></div>
  <div class="box"><h2 style="margin-top:0">Mis listas</h2><div id="ls"></div></div>
  <div class="box"><h2 style="margin-top:0">Audio y subtítulos</h2>
    <label><input type="checkbox" id="pl" ${st.prefLat ? 'checked' : ''}> Elegir audio en español latino cuando exista</label>
    <p>Si el video no trae audio latino pero sí subtítulos en español, se activan solos.</p></div>
  <div class="box"><p>Datos de películas y series de TMDB. Canales de TV en vivo del proyecto iptv-org. Esta app no está avalada ni certificada por TMDB.</p><button class="btn g" id="clr">Borrar historial y favoritos</button></div>`;
  const ls = $('#ls');
  ls.innerHTML = st.lists.length ? '' : '<p>No hay listas todavía.</p>';
  st.lists.forEach((l, i) => { const d = document.createElement('div'); d.className = 'li';
    d.innerHTML = `<span>${esc(l.name)}</span><button class="btn g">Quitar</button>`;
    d.querySelector('button').onclick = () => { st.lists.splice(i, 1); store.set('lists', st.lists); loadAll(); };
    ls.appendChild(d); });
  $('#addU').onclick = () => { const u = $('#u').value.trim(); if (!/^https?:\/\//i.test(u)) return alert('Escribe un enlace que empiece con http:// o https://');
    st.lists.push({ name: u, url: u }); store.set('lists', st.lists); loadAll(); };
  $('#f').onchange = async e => { const f = e.target.files[0]; if (!f) return;
    const text = await f.text();
    if (!store.set('lists', [...st.lists, { name: f.name, text }])) return alert('El archivo es demasiado grande para guardarlo en este dispositivo. Súbelo a un enlace y agrégalo por URL.');
    st.lists.push({ name: f.name, text }); loadAll(); };
  $('#pl').onchange = e => { st.prefLat = e.target.checked; store.set('prefLat', st.prefLat); };
  $('#clr').onclick = () => { st.hist = []; st.favs = []; store.set('hist', []); store.set('favs', []); alert('Listo, se borraron el historial y los favoritos.'); };
}

/* ---------- Reproductor ---------- */
const tname = t => ((t.name || t.label || '') + ' ' + (t.lang || t.language || '')).trim();
function msg(t) { const m = $('#pmsg'); m.hidden = !t; m.textContent = t || ''; }
function updFav() { $('#pFav').textContent = st.favs.includes(cur.id) ? 'Quitar de favoritos' : 'Agregar a favoritos'; }
function touch(it) { st.hist = [it.id, ...st.hist.filter(x => x !== it.id)].slice(0, 20); store.set('hist', st.hist); }
function showMode(trailer) {
  $('#vid').hidden = trailer; $('#yt').hidden = !trailer;
  $('#selA').parentNode.hidden = $('#selS').parentNode.hidden = trailer;
  if (!trailer) $('#yt').src = '';
}
function play(it) {
  cur = it; touch(it);
  if (!it.url) return detail(it);
  auto = false; msg(''); showMode(false);
  $('#player').hidden = false; $('#pTitle').textContent = it.name; updFav();
  const v = $('#vid'); cleanup();
  $('#selA').innerHTML = '<option>Único</option>'; $('#selS').innerHTML = '<option value="-1">Sin subtítulos</option>';
  const isM3u8 = /\.m3u8(\?|$)/i.test(it.url);
  if (isM3u8 && window.Hls && Hls.isSupported()) {
    hls = new Hls();
    hls.loadSource(it.url); hls.attachMedia(v);
    [Hls.Events.MANIFEST_PARSED, Hls.Events.AUDIO_TRACKS_UPDATED, Hls.Events.SUBTITLE_TRACKS_UPDATED].forEach(e => hls.on(e, fill));
    hls.on(Hls.Events.ERROR, (e, d) => { if (d.fatal) msg('No se pudo reproducir. Revisa que el enlace use https y siga activo.'); });
  } else {
    v.src = it.url;
    v.onerror = () => msg('No se pudo reproducir este formato o enlace.');
    v.addEventListener('loadedmetadata', fill, { once: true });
  }
  v.play().catch(() => {});
}

async function detail(it) {
  const d = $('#detail'); d.hidden = false;
  d.innerHTML = `<div class="dbox"><button class="btn g" id="dx">Cerrar</button><h2>${esc(it.name)}</h2><p id="dp">Cargando…</p></div>`;
  $('#dx').onclick = () => d.hidden = true;
  let x = {};
  try { x = await api(`/api/catalog?path=${it.type}/${it.tmdb}`); } catch (e) {}
  const n = norm(it.name);
  const mine = st.items.find(i => i.url && i.kind === it.kind && norm(i.name).includes(n));
  const vids = (x.videos && x.videos.results || []).filter(v => v.site === 'YouTube' && /Trailer|Teaser/.test(v.type));
  const tr = vids.find(v => v.iso_639_1 === 'es') || vids[0];
  const gen = (x.genres || []).map(g => g.name).join(', ');
  d.innerHTML = `<div class="dbox">
    <button class="btn g" id="dx">Cerrar</button>
    <div class="dh">${it.logo ? `<img src="${esc(it.logo)}" alt="">` : ''}<div><h2>${esc(it.name)}</h2>
    <p>${esc([it.year, gen].filter(Boolean).join(' · '))}</p></div></div>
    <p>${esc(x.overview || 'Sin sinopsis en español.')}</p>
    <div class="acts">${mine ? '<button class="btn" id="dw">Ver ahora</button>' : ''}
    ${tr ? '<button class="btn g" id="dt">Ver tráiler</button>' : ''}
    <button class="btn g" id="df">${st.favs.includes(it.id) ? 'Quitar de favoritos' : 'Agregar a favoritos'}</button></div>
    ${mine ? '' : '<p>Para ver el título completo, agrega tu biblioteca en Ajustes.</p>'}</div>`;
  $('#dx').onclick = () => d.hidden = true;
  if (mine) $('#dw').onclick = () => { d.hidden = true; play(mine); };
  if (tr) $('#dt').onclick = () => { cur = it; showMode(true); $('#yt').src = `https://www.youtube.com/embed/${tr.key}?autoplay=1&hl=es`; $('#pTitle').textContent = it.name + ' (tráiler)'; updFav(); $('#player').hidden = false; };
  $('#df').onclick = () => { st.favs = st.favs.includes(it.id) ? st.favs.filter(i => i !== it.id) : [it.id, ...st.favs]; store.set('favs', st.favs); detail(it); };
}
function tracks() {
  const v = $('#vid');
  return hls ? { A: hls.audioTracks || [], S: hls.subtitleTracks || [] }
             : { A: [...(v.audioTracks || [])], S: [...v.textTracks].filter(t => /subtitles|captions/.test(t.kind)) };
}
function setA(i) { const { A } = tracks(); if (hls) hls.audioTrack = i; else A.forEach((t, j) => t.enabled = j === i); }
function setS(i) { const { S } = tracks(); if (hls) hls.subtitleTrack = i; else S.forEach((t, j) => t.mode = j === i ? 'showing' : 'disabled'); }
function fill() {
  const { A, S } = tracks(), sa = $('#selA'), ss = $('#selS');
  sa.innerHTML = A.length ? A.map((t, i) => `<option value="${i}">${esc(tname(t) || 'Pista ' + (i + 1))}</option>`).join('') : '<option>Único</option>';
  ss.innerHTML = '<option value="-1">Sin subtítulos</option>' + S.map((t, i) => `<option value="${i}">${esc(tname(t) || 'Subtítulo ' + (i + 1))}</option>`).join('');
  if (auto || !(A.length > 1 || S.length)) return;
  auto = true;
  let ai = A.length > 1 && st.prefLat ? A.findIndex(t => LAT.test(tname(t))) : -1;
  if (ai < 0 && A.length > 1 && st.prefLat) ai = A.findIndex(t => ES.test(tname(t)));
  if (ai >= 0) { sa.value = ai; setA(ai); }
  if (ai < 0 || !LAT.test(tname(A[ai]))) {          // sin audio latino: probar subtítulos en español
    let si = S.findIndex(t => LAT.test(tname(t))); if (si < 0) si = S.findIndex(t => ES.test(tname(t)));
    if (si >= 0) { ss.value = si; setS(si); }
  }
}
function cleanup() { if (hls) { hls.destroy(); hls = null; } const v = $('#vid'); v.onerror = null; v.removeAttribute('src'); v.load(); }
function closePlayer() { $('#yt').src = ''; $('#vid').pause(); cleanup(); $('#player').hidden = true; if (st.tab === 'inicio') render(); }

$('#selA').onchange = e => setA(+e.target.value);
$('#selS').onchange = e => setS(+e.target.value);
$('#pClose').onclick = closePlayer;
$('#pFav').onclick = () => { st.favs = st.favs.includes(cur.id) ? st.favs.filter(x => x !== cur.id) : [cur.id, ...st.favs]; store.set('favs', st.favs); updFav(); };
document.addEventListener('keydown', e => { if (!$('#detail').hidden && (e.key === 'Escape' || e.keyCode === 10009)) $('#detail').hidden = true; else if (!$('#player').hidden && (e.key === 'Escape' || e.keyCode === 10009)) closePlayer(); });

render(); loadAll();
