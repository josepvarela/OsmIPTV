# OsmIPTV

Reproductor de listas IPTV (M3U / M3U8) para Samsung Tizen, Android TV y navegadores, con la misma interfaz y navegación por control remoto que OsmTwich.

## Características

- Barra lateral navegable con el mando: **Buscar, Home, TV en vivo, Películas, Series, Ajustes, Cargar lista y Donar**
- **Home**: Seguir viendo, Top películas, Últimas películas añadidas y Últimas series añadidas
- **TV en vivo, Películas y Series** organizadas en carpetas y subcarpetas (según `group-title`, separadas por `|`, `>`, `/` o ` - `)
- Carga de listas `.m3u` / `.m3u8` por **URL, texto pegado, archivo o QR** (lee con la cámara un QR que contenga la URL de la lista)
- Clasificación automática en TV en vivo, Películas y Series (por `group-title` o por la ruta `/movie/`, `/series/`); las series se agrupan por temporada y episodio (`S01E02`)
- **Cargar por QR desde el móvil:** *Cargar lista → Mostrar QR*; escanéalo con el móvil, pega la URL (o el contenido, o un archivo) y se carga en la TV. Va cifrado de extremo a extremo (AES-GCM) por el relé público ntfy.sh; la clave viaja solo en el QR
- Varias listas guardadas (IndexedDB), con opción de actualizar o eliminar
- Reproductor nativo **AVPlay** en Samsung (TS, HLS, MKV, HEVC); si falla, usa el reproductor web: HLS (hls.js) y MPEG-TS (mpegts.js): cambio de canal con ↑/↓, salto de ±10 s con ←/→ en películas y series
- Favoritos y "Continuar viendo"
- Ajustes: idioma (es/en), tema, tamaño, color y fuente del texto
- Donar: códigos QR de PayPal y Nequi

## Instalar en una TV Samsung

1. Descarga el `.wgt` más reciente de [Releases](https://github.com/josepvarela/OsmIPTV/releases)
2. Apps2Samsung → **Custom WGT** (firma al instalar)

## Android / Android TV

Descarga el APK de [Releases](https://github.com/josepvarela/OsmIPTV/releases). El APK permite streams `http://` y descarga las listas sin problemas de CORS.

## Desarrollo

Toda la app está en `index.html` (HTML + CSS + JS, sin frameworks).

```bash
npm run dev   # http://localhost:8080 (con proxy incluido)
```

Los releases se generan solos al hacer push a `main` (`.github/workflows`): `.wgt` y APK con la versión compartida 1.0.0 → 1.0.9 → 1.1.0 …

## Cargar lista desde el móvil (QR)

La TV genera un tema aleatorio y una clave, y los muestra en un QR que abre `docs/enviar.html` (tu página de GitHub Pages). Esa página cifra la lista con la clave y la deja en el relé ntfy.sh; la TV la recibe y la descifra. Para que funcione:

1. Activa **GitHub Pages** en el repo (Settings → Pages → GitHub Actions); el workflow ya publica `docs/`.
2. Si tu usuario o repo no es `josepvarela/OsmIPTV`, cambia `PAIR_PAGE` al inicio del script de `index.html`.
3. Necesita HTTPS o `localhost` (en la TV y el APK funciona sin más).

## Usar en el navegador (proxy)

Los servidores IPTV casi nunca permiten CORS, así que el navegador no puede descargar la lista ni leer los streams directamente. OsmIPTV incluye un proxy (`api/proxy.js`) y lo usa solo cuando la descarga directa falla:

- **Local (recomendado):** `npm run dev` y abre `http://localhost:8080`. Sin límite de tiempo, ideal para ver streams en vivo.
- **Vercel:** importa el repo en Vercel; `/api/proxy` se activa solo. Sirve sobre todo para descargar listas. Una función de Vercel corta a los 60 s, así que un directo largo se interrumpe.
- **GitHub Pages:** no tiene backend. En Ajustes → *Servidor proxy* pon la URL de tu proxy, por ejemplo `https://tu-app.vercel.app/api/proxy?url=`.
- **Ajustes → Proxy de reproducción:** *Auto* (por defecto) lo usa si la página es `https` y el stream `http`, o si falla la reproducción directa; *Siempre* y *Nunca* lo fuerzan.

Variables opcionales del proxy: `ALLOWED_ORIGIN` (limita qué página puede usarlo; por defecto cualquiera) y `ALLOW_PRIVATE=1` (permite IPs de red local; `npm run dev` ya lo activa). En el APK y el `.wgt` no hace falta proxy.

## Aviso

OsmIPTV es solo un reproductor: no incluye canales ni contenido. Usa únicamente listas a las que tengas derecho de acceso.

## Licencia

[MIT](LICENSE)
