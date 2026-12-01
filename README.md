# OsmIPTV

Reproductor IPTV web para GitHub Pages, compatible con listas M3U/M3U8 y listas Xtream Codes (M3U Plus).

## Publicación

Cada push a `main` ejecuta GitHub Actions, compila la aplicación con Vite y publica `dist/` en GitHub Pages. También se puede ejecutar manualmente desde Actions.

En GitHub, abre **Settings → Pages** y selecciona **GitHub Actions** como fuente de publicación.

## Funciones

- Cargar listas M3U/M3U8 desde URL o archivo local.
- Conectar Xtream Codes mediante servidor, usuario y contraseña, solicitando una lista `m3u_plus` en formato HLS.
- Categorías, búsqueda y favoritos locales.
- Reproducción HLS con Hls.js cuando el navegador lo admite y reproducción nativa como alternativa.
- Interfaz adaptable a móvil, escritorio y pantallas de TV.

## Compatibilidad y privacidad

La aplicación es estática y no requiere Vercel, funciones serverless, claves privadas ni backend propio. Las solicitudes a listas remotas y servidores Xtream se hacen directamente desde el navegador; por ello, el proveedor debe permitir CORS desde el dominio de GitHub Pages. Algunos proveedores bloquean conexiones desde páginas web o exigen un proxy propio, en cuyo caso la conexión directa no funcionará.

Las listas y favoritos se guardan localmente en el navegador. Las credenciales Xtream no se guardan en almacenamiento local. Usa únicamente listas y servicios para los que tengas autorización.

## Desarrollo

```sh
npm ci
npm run build
npm test
```
