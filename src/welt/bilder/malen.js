// Alle Bilder der Weltkarte unter ihrem Namen: maler() baut das Dorf und malt auf Zuruf ein Bild als webp.
// Läuft in Node: beim Bauen in mehreren Arbeitern (arbeiter.js), im Entwicklungsserver einzeln auf Anfrage.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { ladeBewohner } from '../dorf/bewohner.js';
import { baueDorf } from '../dorf/karte.js';
import { innenraum } from '../dorf/plan.js';
import { grundarten, maleBoden } from './boden.js';
import { maleDinge } from './dinge.js';
import { aussehen, maleFigur, SONDER } from './figur.js';
import { maleHaus } from './haus.js';
import { maleInnen } from './innen.js';
import { baumSorte, DING_FUSS, DING_PLATZ, FEIN, FEIN_UEBERSICHT, hausFeld, STUECK, STUECK_E } from './masse.js';
import { hash2 } from '../engine/kacheln.js';

const INHALT = new URL('../../../content/dorf/hagsend/', import.meta.url);
const GUETE = 82;

/** Kennung aller Bilder: ändert sich, sobald ein Malprogramm, die Karte oder eine Person sich ändert. */
export function fassung() {
  const h = createHash('sha256');
  const dateien = (url, endung) => readdirSync(url).filter((f) => f.endsWith(endung)).sort().map((f) => new URL(f, url));
  for (const u of [...dateien(new URL('./', import.meta.url), '.js'), ...['../dorf/karte.js', '../dorf/konzept.js', '../dorf/plan.js', '../engine/kacheln.js'].map((f) => new URL(f, import.meta.url)), new URL('orte.json', INHALT), ...dateien(new URL('personen/', INHALT), '.json')]) h.update(readFileSync(u));
  return h.digest('hex').slice(0, 10);
}

export function maler() {
  const bewohner = ladeBewohner(fileURLToPath(new URL('personen', INHALT)));
  const dorf = baueDorf(bewohner, JSON.parse(readFileSync(new URL('orte.json', INHALT), 'utf8')));
  const welt = grundarten(dorf);
  const [W, H] = [dorf.rows[0].length, dorf.rows.length];
  const haus = (id) => dorf.gebaeude.find((h) => h.id === id);
  const webp = (c, guete = GUETE) => c.encode('webp', guete);

  /** Die ganze Karte klein, aus den fertigen Bildern zusammengesetzt. hole: Name -> Bytes. */
  async function uebersicht(hole) {
    const c = createCanvas(Math.round(W * 16 * FEIN_UEBERSICHT), Math.round(H * 16 * FEIN_UEBERSICHT));
    const g = c.getContext('2d');
    g.scale(FEIN_UEBERSICHT, FEIN_UEBERSICHT);
    g.imageSmoothingQuality = 'high';
    const bild = async (name) => loadImage(await hole(name));
    for (const n of namen) {
      const [, x, y] = /^boden-(\d+)-(\d+)/.exec(n) ?? [];
      if (x) g.drawImage(await bild(n), x * STUECK_E, y * STUECK_E, STUECK_E, STUECK_E);
    }
    const dinge = await bild('dinge.webp');
    const stehen = await Promise.all(dorf.gebaeude.map(async (h) => { const [f, b] = [hausFeld(h), await bild(`haus-${h.id}.webp`)]; return { y: (h.y + 4) * 16, tu: () => g.drawImage(b, f.x, f.y, f.w, f.h) }; }));
    dorf.rows.forEach((z, ty) => [...z].forEach((ch, tx) => {
      if (ch !== 'Y' && ch !== 'L') return;
      const p = DING_PLATZ[ch === 'L' ? 'lampe' : baumSorte(hash2(tx, ty, 61), dorf.gebietAn(tx, ty)?.bodenArt === 'moor')];
      stehen.push({ y: ty * 16 + 15, tu: () => g.drawImage(dinge, p.x * FEIN, p.y * FEIN, p.w * FEIN, p.h * FEIN, tx * 16 + 8 - p.w / 2, ty * 16 + 15 + DING_FUSS - p.h, p.w, p.h) });
    }));
    for (const s of stehen.sort((a, b) => a.y - b.y)) s.tu();
    return webp(c);
  }

  const namen = ['dinge.webp', ...[...Object.keys(SONDER), ...bewohner.map((b) => b.id.replace('villager:', ''))].map((n) => `figur-${n}.webp`)];
  for (let y = 0; y * STUECK < H; y++) for (let x = 0; x * STUECK < W; x++) namen.push(`boden-${x}-${y}.webp`);
  for (const h of dorf.gebaeude) namen.push(`haus-${h.id}.webp`, `innen-${h.id}.webp`);

  return {
    dorf, namen, uebersicht,
    /** Malt ein Bild. Ein Haus bringt sein Nachtbild (licht-…) und die Stelle für den Rauch gleich mit. */
    async male(name) {
      const [, art, rest] = /^([a-z]+)(?:-(.+))?\.webp$/.exec(name) ?? [];
      if (art === 'dinge') return { [name]: await webp(maleDinge(), 88) };
      if (art === 'figur') return { [name]: await webp(maleFigur(SONDER[rest] ?? aussehen(bewohner.find((b) => b.id === `villager:${rest}`)))) };
      if (art === 'boden') {
        const [x, y] = rest.split('-').map(Number);
        return { [name]: await webp(maleBoden(dorf, welt, [x * STUECK_E, y * STUECK_E, STUECK_E, STUECK_E], FEIN)) };
      }
      if (art === 'innen') return { [name]: await webp(maleInnen(haus(rest), innenraum(haus(rest)))) };
      if (art === 'haus') {
        const { bild, licht, rauch, hatLicht } = maleHaus(haus(rest));
        return { [name]: await webp(bild), ...(hatLicht ? { [`licht-${rest}.webp`]: await webp(licht) } : {}), katalog: { [rest]: { licht: hatLicht, rauch: rauch?.map(Math.round) ?? null } } };
      }
      return null;
    },
  };
}
