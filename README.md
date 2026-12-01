# OsmIPTV

Reproductor IPTV web independiente para GitHub Pages. No contiene integraciones ni dependencias de Magis TV, XuperTV o servicios de terceros.

## Publicación

Cada push a `main` ejecuta GitHub Actions, compila la aplicación con Vite y publica `dist/` en GitHub Pages.

## Funciones

- Cargar listas M3U/M3U8 desde URL o archivo local.
- Conectar Xtream Codes mediante servidor, usuario y contraseña.
- Categorías, búsqueda y favoritos locales.
- Reproducción HLS con Hls.js y alternativa nativa del navegador.
- Interfaz adaptable a móvil, escritorio y pantallas de TV.

## Compatibilidad y privacidad

La aplicación es estática y no requiere Vercel, Magis TV, XuperTV, Tizen, funciones serverless, claves privadas ni backend propio. Las solicitudes a listas remotas y servidores Xtream se hacen directamente desde el navegador; por ello, el proveedor debe permitir CORS desde el dominio de GitHub Pages. Algunos proveedores bloquean conexiones desde páginas web o exigen un proxy propio.

Las listas y favoritos se guardan localmente en el navegador. Las credenciales Xtream no se guardan en almacenamiento local. Usa únicamente listas y servicios para los que tengas autorización.

## Desarrollo

```sh
npm ci
npm run build
npm test
```
