# OsmIPTV

Reproductor de listas IPTV (M3U / M3U8) para Samsung Tizen, Android TV y navegadores, con la misma interfaz y navegación por control remoto que OsmTwich.

## Características

- Barra lateral navegable con el mando: **Buscar, Home, TV en vivo, Películas, Series, Ajustes, Cargar lista y Donar**
- **Home**: Seguir viendo, Top películas, Últimas películas añadidas y Últimas series añadidas
- **TV en vivo, Películas y Series** organizadas en carpetas y subcarpetas (según `group-title`, separadas por `|`, `>`, `/` o ` - `)
- Carga de listas `.m3u` / `.m3u8` por **URL, texto pegado, archivo o QR** (lee con la cámara un QR que contenga la URL de la lista)
- Clasificación automática en TV en vivo, Películas y Series (por `group-title` o por la ruta `/movie/`, `/series/`); las series se agrupan por temporada y episodio (`S01E02`)
- Varias listas guardadas (IndexedDB), con opción de actualizar o eliminar
- Reproductor HLS (hls.js) y MPEG-TS (mpegts.js): cambio de canal con ↑/↓, salto de ±10 s con ←/→ en películas y series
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
npm run dev   # http://localhost:8080
```

Los releases se generan solos al hacer push a `main` (`.github/workflows`): `.wgt` y APK con la versión compartida 1.0.0 → 1.0.9 → 1.1.0 …

> En el navegador, algunos servidores de listas bloquean la descarga por CORS. Si pasa, pega el contenido de la lista o abre el archivo. En el APK y el `.wgt` no ocurre.

## Aviso

OsmIPTV es solo un reproductor: no incluye canales ni contenido. Usa únicamente listas a las que tengas derecho de acceso.

## Licencia

[MIT](LICENSE)
