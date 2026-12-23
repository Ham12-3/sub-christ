import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { port: 5173 },
  build: { target: 'es2023', chunkSizeWarningLimit: 1500 },
});
