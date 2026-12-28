import { defineConfig } from 'vite';
export default defineConfig({
  root: 'client', publicDir: '../public', base: './',
  server: { host: true, port: 5173, proxy: { '/ws': { target: 'ws://localhost:8787', ws: true } } },
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 2500, assetsInlineLimit: 0 },
});
