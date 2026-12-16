// Eigene Vite-Seite für die Weltkarte; Ausgabe nach dist/welt (Pages: /welt/).
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { readVillageDir } from '../village/load.ts';

const dorfDir = new URL('../../content/dorf/hagsend/', import.meta.url);

/** `virtual:hagsend`: das Dorfregister (dorf.json + alle Personen) als VillageInput, wie src/village/hagsend.ts es lädt. */
function hagsendModul() {
  return {
    name: 'hagsend',
    resolveId: (id) => (id === 'virtual:hagsend' ? '\0virtual:hagsend' : null),
    load(id) {
      if (id !== '\0virtual:hagsend') return null;
      this.addWatchFile(fileURLToPath(new URL('personen', dorfDir)));
      const { input, issues } = readVillageDir(dorfDir);
      if (!input || issues.length) throw new Error(`Hagsend lässt sich nicht laden: ${issues.map((i) => `${i.file}: ${i.text}`).join('; ')}`);
      return `export default ${JSON.stringify(input)};`;
    },
  };
}

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  plugins: [hagsendModul()],
  build: { outDir: fileURLToPath(new URL('../../dist/welt', import.meta.url)), emptyOutDir: true, chunkSizeWarningLimit: 4000 },
});
