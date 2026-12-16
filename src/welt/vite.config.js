// Eigene Vite-Seite für die Weltkarte; Ausgabe nach dist/welt (Pages: /welt/).
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { ladeBewohner } from './dorf/bewohner.js';

const personen = fileURLToPath(new URL('../../content/dorf/hagsend/personen', import.meta.url));

/** `virtual:bewohner`: schlanke Liste aller Bewohner (Name, Wohnort, Beruf, Alter, Lager) aus dem Register. */
function bewohnerModul() {
  return {
    name: 'bewohner',
    resolveId: (id) => (id === 'virtual:bewohner' ? '\0virtual:bewohner' : null),
    load(id) {
      if (id !== '\0virtual:bewohner') return null;
      this.addWatchFile(personen);
      return `export default ${JSON.stringify(ladeBewohner(personen))};`;
    },
  };
}

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  plugins: [bewohnerModul()],
  build: { outDir: fileURLToPath(new URL('../../dist/welt', import.meta.url)), emptyOutDir: true, chunkSizeWarningLimit: 2000 },
});
