# OsmTV

App web propia de streaming en español: películas y series (catálogo con sinopsis y tráiler), TV en vivo y reproductor con selector de audio y subtítulos que prioriza el español latino.

## De dónde sale el contenido

| Sección | API | Qué trae |
|---|---|---|
| Películas y series | [TMDB](https://www.themoviedb.org/) (`api/catalog.js`) | Carteles, sinopsis en español (es-MX), tráiler |
| TV en vivo | [iptv-org](https://github.com/iptv-org/api) (`api/live.js`) | Canales de Latinoamérica y España con streams https abiertos |
| Mi biblioteca (opcional) | Tu lista M3U | Para ver completos los títulos del catálogo; se enlazan por título |

## Publicar

1. Crea la clave gratis en TMDB (Ajustes → API) y copia el token o la clave.
2. Sube estos archivos a un repositorio de GitHub.
3. En Vercel: **Add New → Project**, elige el repositorio. En **Environment Variables** agrega `TMDB_API_KEY` con tu clave. Pulsa **Deploy**.

Sin `TMDB_API_KEY` la TV en vivo funciona igual, pero películas y series no cargan.

## Notas

- El selector de audio y subtítulos funciona con streams HLS (.m3u8) que traigan varias pistas. Si hay pista en español latino (`es-419`, `lat`, `latino`, `mx`), se activa sola.
- Los enlaces deben ser https; los http los bloquea el navegador.
- Para cambiar los países de la TV en vivo edita `PAISES` en `api/live.js` o usa `/api/live?paises=MX,CO`.
- Datos de películas y series de TMDB; esta app no está avalada ni certificada por TMDB.
