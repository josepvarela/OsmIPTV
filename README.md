# OsmTV

<p align="center">
  <img src="https://raw.githubusercontent.com/josepvarela/OsmTV/main/public/icon.png" alt="OsmTV" width="160">
</p>

**Reproductor IPTV para Samsung Tizen TV y navegador.** Importa tus listas M3U/M3U8 y reproduce sus enlaces directamente, sin depender de un portal de canales.

## Funciones

- Importar listas `.m3u` y `.m3u8` desde archivo local o URL.
- Guardar listas y canales en el dispositivo.
- Activar, desactivar y eliminar listas.
- Reproducir enlaces HTTP, HTTPS y HLS mediante el reproductor integrado.
- Compatible con navegación por control remoto Samsung.

## Probar en local

```bash
npm ci
npm run dev
```

Abre la URL local que muestra Vite. La importación desde archivo funciona sin servidor API. Las URL remotas deben permitir CORS.

Para probar el proxy HLS de Vercel en local:

```bash
npx vercel dev
```

Configura `STREAM_PROXY_ALLOWED_HOSTS` con los dominios exactos de los servidores de streaming que tengas autorización para utilizar. El proxy es opcional para Tizen con enlaces directos, pero puede ser necesario en navegadores cuando el proveedor no habilita CORS.

## Revisar sin tocar producción

Cada rama de Git puede generar una URL **Preview** independiente en Vercel. Usa esa URL para probar cambios; no es necesario promoverlos a Production.

## Compilar

```bash
npm test
npm run build
```

El paquete Tizen se construye con la configuración de compatibilidad de Chromium 56.

## Identidad

OsmTV utiliza el icono incluido en `public/icon.png`. El nombre del paquete Tizen es `OsmTVapp.OsmTV`.
