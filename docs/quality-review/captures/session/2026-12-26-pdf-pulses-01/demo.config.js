import { defineConfig } from 'vite';
export default defineConfig({
  base: './', publicDir: false,
  build: { outDir: 'preview', rollupOptions: { input: 'review.html' }, chunkSizeWarningLimit: 5000 },
});
