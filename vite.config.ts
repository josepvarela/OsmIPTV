import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';
import { tvCompatPlugin } from './vite-tv-compat';

// Vercel API routes provide the production proxies. Use `vercel dev` locally
// when testing /api/*; Vite's dev server must not expose a generic URL proxy.
const appVersion = process.env.XUPER_APP_VERSION ||
  (fs.readFileSync(path.resolve(__dirname, 'public/config.xml'), 'utf8').match(/<widget[^>]*\\sversion="([^"]+)"/) || [])[1] || 'dev';

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __UPDATE_API__: JSON.stringify(process.env.XUPER_UPDATE_API || '')
  },
  plugins: [react(), tvCompatPlugin(appVersion)],
  base: './',
  server: {
    port: 5174,
    strictPort: true,
    host: true
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome56',
    cssTarget: 'chrome56',
    cssCodeSplit: false,
    rollupOptions: {
      output: { format: 'iife' }
    },
    assetsDir: 'assets',
    sourcemap: false
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  }
});
