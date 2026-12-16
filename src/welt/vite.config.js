// Eigene Vite-Seite für die Weltkarte; Ausgabe nach dist/welt (Pages: /welt/).
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  build: { outDir: fileURLToPath(new URL('../../dist/welt', import.meta.url)), emptyOutDir: true, chunkSizeWarningLimit: 2000 },
});
