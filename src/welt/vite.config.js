// Eigene Vite-Seite für die Weltkarte; Ausgabe nach dist/welt (Pages: /welt/).
import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readVillageDir } from '../village/load.ts';
import { gemalteBilder } from './bilder/werk.js';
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

/**
 * `node:fs` im Browser: src/village/ermittler.ts liest die Zeilen des Ermittlers aus content/stimmen/ermittler/zeilen.json.
 * Der Text steckt im Bündel; jede andere Datei wäre ein Fehler und meldet sich.
 */
function dateien() {
  const zeilen = new URL('../../content/stimmen/ermittler/zeilen.json', import.meta.url);
  return {
    name: 'dateien',
    enforce: 'pre',
    resolveId: (id) => (id === 'node:fs' ? '\0virtual:fs' : null),
    load(id) {
      if (id !== '\0virtual:fs') return null;
      this.addWatchFile(fileURLToPath(zeilen));
      return `const zeilen = ${JSON.stringify(readFileSync(zeilen, 'utf8'))};
export function readFileSync(datei) {
  if (/zeilen[^/]*\\.json$/.test(String(datei))) return zeilen;
  throw new Error('Nicht im Bündel der Weltkarte: ' + datei);
}
export function readdirSync(ordner) { throw new Error('Nicht im Bündel der Weltkarte: ' + ordner); }`;
    },
  };
}

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  plugins: [dateien(), hagsendModul(), stimmenDatei(), gemalteBilder()],
  build: { outDir: fileURLToPath(new URL('../../dist/welt', import.meta.url)), emptyOutDir: true, chunkSizeWarningLimit: 4000 },
});
