# Render Free: backend de OsmTV

## Configuración

1. En Render, crea un Blueprint desde este repositorio y la rama `main`.
2. Render leerá `render.yaml` y creará `osmtv-backend`.
3. Tras el primer despliegue, copia la URL HTTPS asignada por Render.
4. En Render, define `XUPER_PUBLIC_BASE_URL` con esa URL, sin barra final.
5. En Vercel, configura `XUPER_BACKEND_URL` con la URL de Render y `XUPER_BACKEND_TOKEN` con el mismo valor de `XUPER_API_TOKEN` generado por Render.
6. Redeploya Vercel.

## Comprobación

Abre `https://TU-SERVICIO.onrender.com/health`. Debe responder `{"ok":true,"service":"osmtv-backend"}`. Las demás rutas requieren el token privado; no lo incluyas en JavaScript del navegador.

## Limitaciones y pendientes

- Render Free puede suspender el servicio cuando está inactivo y la primera petición posterior puede tardar en despertar.
- FFmpeg relay está desactivado en este plan; el proxy HTTP usa el puerto público principal.
- El catálogo del proveedor externo no debe habilitarse hasta reemplazar el inicio de sesión automatizado y los secretos embebidos de `server/magis.js` por autenticación oficial documentada y credenciales legítimas propias.
