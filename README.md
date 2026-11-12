# OsmTV

Aplicación React/TypeScript para Samsung Tizen TV.

## Desarrollo

- Node.js 22
- `npm ci`
- `npm run build`
- `npm test`

Para probar las funciones serverless de Vercel localmente, usa `vercel dev`. `vite dev` sirve únicamente la interfaz y no emula las funciones de `/api`.

## Configuración de producción

### Proxy de streams

Configura `STREAM_PROXY_ALLOWED_HOSTS` como una lista separada por comas de nombres de host exactos que tengas autorización para utilizar. No admite comodines. HTTPS es obligatorio por defecto. Para fuentes HTTP heredadas, `STREAM_PROXY_ALLOW_HTTP=1` habilita HTTP explícitamente; evita hacerlo en producción.

El proxy valida cada redirección, rechaza destinos privados/loopback/link-local, limita el tamaño de las listas HLS y solo reenvía credenciales de contenido a hosts incluidos en la allowlist. No es un proxy abierto.

### API de catálogo/portal

La función `/api/portalCore/*` solo reenvía a `PORTAL_API_ORIGIN`, que debe ser un origen HTTPS autorizado y configurado por el operador. Opcionalmente admite `PORTAL_API_TOKEN` como Bearer token. No simula un dispositivo Android ni añade cabeceras de otra aplicación.

No configures un servicio de terceros sin autorización o sin documentación de integración. El cliente heredado del portal incluido en `public/js/magis-client.js` requiere una integración legítima del proveedor para sustituir su protocolo actual; las funciones serverless no hacen que las constantes incluidas en JavaScript sean secretas.

## Notas

- El proxy de streams funciona en Vercel mediante `/api/stream-proxy`.
- Para el desarrollo local con funciones, utiliza `vercel dev`.
- Los hosts autorizados y tokens se configuran como variables de entorno de Vercel, nunca en el código fuente.
