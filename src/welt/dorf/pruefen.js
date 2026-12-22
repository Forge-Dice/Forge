// npm run check:orte — prüft content/dorf/hagsend/orte.json (Dorfkonzept) und baut daraus die Weltkarte:
// Format und Bewohner (pruefeKonzept), dann ob alles auf die Karte passt, jede Tür, jeder Innenraum und jedes Ziel im
// Tagesplan erreichbar ist und die Fälle von 20 Runs ihre Tatorte und Spuren finden. Dazu die Gegenprüfung
// (gegenpruefung.js): jeder Ort, den Fälle, Spuren und Alibis nennen, existiert, und Wohnorte passen zu den Spuren.
// Endet mit Exit-Code 1, solange es FEHLER gibt. `--start` schreibt ein Start-Konzept aus den Regeln, falls orte.json fehlt.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ladeBewohner } from './bewohner.js';
import { pruefeKonzept, konzeptAusRegeln } from './konzept.js';
import { baueDorf } from './karte.js';
import { innenraum } from './plan.js';
import { tagesplan, ABSCHNITTE } from './tagesplan.js';
import { pruefeKarte, tileIndexFor } from '../engine/tiles.js';
import { SOLID_KEYS, TILE_INDEX } from '../engine/platzhalter.js';

const dir = new URL('../../../content/dorf/hagsend/', import.meta.url);
const datei = fileURLToPath(new URL('orte.json', dir));
const personen = ladeBewohner(fileURLToPath(new URL('personen', dir)));

if (process.argv.includes('--start') && !existsSync(datei)) {
  writeFileSync(datei, `${JSON.stringify(konzeptAusRegeln(personen), null, 2)}\n`);
  console.log(`Start-Konzept geschrieben: ${datei}`);
}

let konzept;
try {
  konzept = JSON.parse(readFileSync(datei, 'utf8'));
} catch (e) {
  console.log(`FEHLER orte.json lässt sich nicht lesen: ${e.message}`);
  process.exit(1);
}

const { fehler, hinweise } = pruefeKonzept(konzept, personen);
// Gegenprüfung: Orte, die Fälle, Spuren und Verhöre nennen (braucht TypeScript-Import)
const { gegenpruefung } = await import('./gegenpruefung.js');
fehler.push(...gegenpruefung(konzept, personen));
const solid = new Set(SOLID_KEYS.map((k) => TILE_INDEX[k]));

/** Alle Kacheln, die man von `start` aus erreicht (Ziele dürfen selbst fest sein, man steht davor). */
export function erreichbar(rows, start) {
  const w = rows[0].length;
  const fest = (x, y) => rows[y][x] === 'L' || solid.has(tileIndexFor(rows, x, y));
  const seen = new Set([`${start[0]},${start[1]}`]);
  const q = [start];
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const k = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= w || ny >= rows.length || seen.has(k) || fest(nx, ny)) continue;
      seen.add(k);
      q.push([nx, ny]);
    }
  }
  return seen;
}

let dorf = null;
if (!fehler.length) {
  try {
    dorf = baueDorf(personen, konzept);
  } catch (e) {
    fehler.push(`Karte: ${e.message} (weniger oder kleinere Orte in diesem Gebiet, oder Orte auf ein anderes Gebiet verteilen)`);
  }
}
if (dorf) {
  for (const f of pruefeKarte({ rows: dorf.rows, spawns: { start: dorf.start } })) fehler.push(`Karte: ${f}`);
  const ok = erreichbar(dorf.rows, dorf.start);
  for (const g of dorf.gebaeude) {
    if (!ok.has(g.vor.join(','))) fehler.push(`Karte: Tür von ${g.id} ist vom Kutschenhalt aus nicht erreichbar`);
    const r = innenraum(g);
    const drin = erreichbar(r.rows, r.eingang);
    if (!r.plaetze.length || r.plaetze.some((p) => !drin.has(p.join(',')))) fehler.push(`Innenraum ${g.id}: Plätze nicht erreichbar`);
  }
  for (const b of dorf.bewohner) {
    const plan = tagesplan(dorf, b);
    for (const ab of ABSCHNITTE) {
      const e = plan[ab];
      if (e.haus ? !dorf.gebaeude.some((g) => g.id === e.haus) : !e.draussen || !ok.has(e.draussen.join(','))) fehler.push(`Tagesplan ${b.id} ${ab}: Ziel nicht erreichbar`);
    }
  }
  // Fälle (braucht TypeScript-Import: läuft mit --experimental-transform-types)
  const { hagsend } = await import('../../village/hagsend.ts');
  const { faelleDesRuns, fallAufKarte } = await import('./faelle.js');
  const village = hagsend();
  const haeuser = new Set(dorf.gebaeude.map((g) => g.id));
  for (let seed = 1; seed <= 20; seed++) {
    for (const f of faelleDesRuns(village, seed)) {
      const k = fallAufKarte(dorf, f);
      for (const [was, ort] of [['Tatort', k.tatort], ...k.suchorte.map((s) => [s.id, s.ort])]) {
        if (ort.haus ? !haeuser.has(ort.haus) : !ok.has(ort.kachel.join(','))) fehler.push(`Fall seed ${seed}/${f.index}: ${was} liegt an keinem erreichbaren Ort`);
      }
    }
  }
}

for (const h of hinweise) console.log(`Hinweis ${h}`);
for (const f of fehler) console.log(`FEHLER ${f}`);
const zahl = (art) => konzept.orte?.filter((o) => o.art === art).length ?? 0;
console.log(`\n${konzept.gebiete?.length ?? 0} Gebiete, ${konzept.orte?.length ?? 0} Orte (${zahl('laden')} Läden, ${zahl('werkstatt')} Werkstätten, ${zahl('wohnhaus') + zahl('huette')} Wohnhäuser), ${Object.keys(konzept.bewohner ?? {}).length} Bewohner${dorf ? `, Karte ${dorf.rows[0].length}x${dorf.rows.length}` : ''}`);
console.log(fehler.length ? `${fehler.length} FEHLER, ${hinweise.length} Hinweise` : `Alles grün (${hinweise.length} Hinweise)`);
process.exit(fehler.length ? 1 : 0);
