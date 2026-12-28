// Vite-Baustein für die gemalten Bilder: `npm run build:welt` malt alle in mehreren Arbeitern nach bilder/ neben die
// Seite, `npm run welt` malt jedes Bild, wenn der Browser es zum ersten Mal haben will.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { fassung, maler } from './malen.js';

/** Malt alle genannten Bilder. Gibt { name: Bytes } und den Katalog der Häuser zurück. */
export async function alleBilder(namen, arbeiter = availableParallelism()) {
  const offen = [...namen];
  const fertig = {};
  const katalog = {};
  await Promise.all(Array.from({ length: Math.min(arbeiter, offen.length) }, () => new Promise((gut, schlecht) => {
    const w = new Worker(new URL('./arbeiter.js', import.meta.url));
    const weiter = () => { if (offen.length) w.postMessage(offen.shift()); else { w.postMessage(null); gut(); } };
    w.on('error', schlecht);
    w.on('message', ({ bilder, fehler }) => {
      if (fehler) { w.terminate(); schlecht(new Error(fehler)); return; }
      const { katalog: k, ...rest } = bilder;
      Object.assign(katalog, k);
      Object.assign(fertig, rest);
      weiter();
    });
    weiter();
  })));
  return { fertig, katalog };
}

/** Alle Dateien für bilder/. Der fertige Satz liegt je Fassung in node_modules/.cache, damit nur Neues neu gemalt wird. */
async function fertigerSatz() {
  const lager = fileURLToPath(new URL('../../../node_modules/.cache/welt-bilder/', import.meta.url));
  const ordner = `${lager}${fassung()}`;
  if (existsSync(ordner)) return Object.fromEntries(readdirSync(ordner).map((f) => [f, readFileSync(`${ordner}/${f}`)]));
  const m = maler();
  const { fertig, katalog } = await alleBilder(m.namen);
  fertig['uebersicht.webp'] = await m.uebersicht((n) => fertig[n]);
  fertig['katalog.json'] = JSON.stringify(katalog);
  rmSync(lager, { recursive: true, force: true });
  mkdirSync(`${ordner}.neu`, { recursive: true });
  for (const [f, inhalt] of Object.entries(fertig)) writeFileSync(`${ordner}.neu/${f}`, inhalt);
  renameSync(`${ordner}.neu`, ordner);
  return fertig;
}

export function gemalteBilder() {
  let m = null; // nur im Entwicklungsserver
  const speicher = new Map();
  const hole = (name) => {
    m ??= maler();
    const quelle = name.replace(/^licht-/, 'haus-');
    if (!speicher.has(quelle)) speicher.set(quelle, m.male(quelle).catch(() => null));
    return speicher.get(quelle);
  };
  return {
    name: 'gemalte-bilder',
    /** Die Fassung hängt an jeder Bildadresse, damit nach einer Änderung kein altes Bild aus dem Zwischenspeicher kommt. */
    config: () => ({ define: { __BILDER_FASSUNG__: JSON.stringify(fassung()) } }),
    configureServer(server) {
      server.middlewares.use('/bilder/', async (req, res, next) => {
        const name = decodeURIComponent(req.url.split('?')[0].slice(1));
        if (name === 'katalog.json') {
          m ??= maler();
          speicher.set(name, speicher.get(name) ?? alleBilder(m.namen.filter((n) => n.startsWith('haus-'))));
          const { katalog } = await speicher.get(name);
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify(katalog));
          return;
        }
        if (!name.endsWith('.webp')) { next(); return; }
        const bild = name === 'uebersicht.webp' ? await (m ??= maler()).uebersicht(async (n) => (await hole(n))[n]) : (await hole(name))?.[name];
        res.statusCode = bild ? 200 : 404;
        res.setHeader('content-type', 'image/webp');
        res.end(bild);
      });
    },
    async generateBundle() {
      for (const [name, source] of Object.entries(await fertigerSatz())) this.emitFile({ type: 'asset', fileName: `bilder/${name}`, source });
    },
  };
}
