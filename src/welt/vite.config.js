// Eigene Vite-Seite für die Weltkarte; Ausgabe nach dist/welt (Pages: /welt/).
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { readVillageDir } from '../village/load.ts';
import { loadBankFiles, BANK_DIR } from '../village/voice/bank-files.ts';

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

/**
 * `stimmen.json` neben der Seite: die ganze Textbank (content/stimmen) in derselben Reihenfolge wie im Fall-Tester,
 * ohne Standardwerte (tags [], weight 1). Die Welt lädt sie erst beim ersten Gespräch.
 */
function stimmenDatei() {
  const json = () => {
    const { bank, issues } = loadBankFiles(BANK_DIR);
    if (issues.length) throw new Error(`Textbank hat Fehler (npm run check:stimmen): ${issues.slice(0, 3).map((i) => `${i.file}:${i.line} ${i.text}`).join('; ')}`);
    return JSON.stringify(bank.blocks.map(({ tags, weight, ...b }) => ({ ...b, ...(tags.length ? { tags } : {}), ...(weight !== 1 ? { weight } : {}) })));
  };
  let cache = null;
  return {
    name: 'stimmen',
    configureServer(server) {
      server.middlewares.use('/stimmen.json', (_req, res) => {
        cache ??= json();
        res.setHeader('content-type', 'application/json; charset=utf-8');
        res.end(cache);
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'stimmen.json', source: json() });
    },
  };
}

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  plugins: [hagsendModul(), stimmenDatei()],
  build: { outDir: fileURLToPath(new URL('../../dist/welt', import.meta.url)), emptyOutDir: true, chunkSizeWarningLimit: 4000 },
});
