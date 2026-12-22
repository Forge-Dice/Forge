// Gegenprüfung: jeder Ort, den die Fälle nennen, muss es im Dorfkonzept (orte.json) geben, und wer laut Spuren
// „am Friedhof / am Moor / an der Mühle / am Bahnhof wohnt“, wohnt auf der Karte auch dort (gleiches oder
// benachbartes Gebiet). Läuft in npm run check:orte und in tests/welt-karte.test.js.
import { HOME_AREAS, PLACE_IDS } from '../../village/evidence.ts';
import { MURDER_PLACES } from '../../village/meldung.ts';
import { ELSEWHERE } from '../../village/reaction.ts';
import { MORD_ORTE, SPUR_HAEUSER } from './faelle.js';

/** Alibi-Orte aus den Verhören (reaction.ts ELSEWHERE) -> Ort, Art oder Gebiet im Konzept. null: braucht keinen Ort. */
export const ALIBI_ORTE = {
  'in der Taverne': { ort: 'taverne' },
  'am Bahnhof': { art: 'bahnhof' },
  'in der Kirche': { ort: 'kirche' },
  'auf dem Friedhof': { ort: 'friedhof' },
  'am Moorrand': { gebiet: 'moorrand' },
  'an der Mühle': { ort: 'muehle' },
  'im Bett': null,
  'auf dem Markt': { ort: 'markt', art: 'platz' },
};

/** Suchorte der Spuren, die die Karte nicht über SPUR_HAEUSER, sondern über den Fall selbst findet. */
const SPUR_AUS_FALL = ['tatort', 'leiche', 'nachlass', 'weg'];

/** Wohnt-am-Merkmale (evidence.ts HOME_AREAS) -> woran das Gebiet zu erkennen ist. */
const WOHNT_AM = {
  friedhof: { orte: ['friedhof', 'leichenhalle', 'kirche'] },
  moor: { boden: ['moor', 'wasser'] },
  muehle: { orte: ['muehle'] },
  bahnhof: { orte: ['lokschuppen'], arten: ['bahnhof'] },
};

export function gegenpruefung(k, personen) {
  const fehler = [];
  const orte = new Map((k.orte ?? []).map((o) => [o.id, o]));
  const gebiete = new Map((k.gebiete ?? []).map((g) => [g.id, g]));
  // Tatorte
  for (const p of MURDER_PLACES) {
    const m = MORD_ORTE[p];
    if (!m) fehler.push(`Fälle: Mordort „${p}“ hat keinen Ort auf der Karte (faelle.js MORD_ORTE)`);
    else if (!orte.has(m.haus ?? m.nahe)) fehler.push(`Fälle: Mordort „${p}“ braucht den Ort ${m.haus ?? m.nahe}`);
  }
  // Suchorte der Spuren
  for (const id of PLACE_IDS) {
    if (SPUR_AUS_FALL.includes(id)) continue;
    if (!SPUR_HAEUSER[id]) fehler.push(`Fälle: Spurenort „${id}“ hat keinen Ort auf der Karte (faelle.js SPUR_HAEUSER)`);
    else if (!orte.has(SPUR_HAEUSER[id])) fehler.push(`Fälle: Spurenort „${id}“ braucht den Ort ${SPUR_HAEUSER[id]}`);
  }
  // Alibis
  for (const a of ELSEWHERE) {
    if (!(a in ALIBI_ORTE)) { fehler.push(`Verhör: Alibi „${a}“ hat keinen Ort auf der Karte (gegenpruefung.js ALIBI_ORTE)`); continue; }
    const z = ALIBI_ORTE[a];
    if (!z) continue;
    const da = z.ort ? orte.get(z.ort) && (!z.art || orte.get(z.ort).art === z.art) : z.art ? [...orte.values()].some((o) => o.art === z.art) : gebiete.has(z.gebiet);
    if (!da) fehler.push(`Verhör: Alibi „${a}“ braucht ${z.ort ? `den Ort ${z.ort}${z.art ? ` (art ${z.art})` : ''}` : z.art ? `einen Ort der Art ${z.art}` : `das Gebiet ${z.gebiet}`}`);
  }
  // Wohnt-am-Merkmale: Haus im passenden oder einem benachbarten Gebiet (auch schräg)
  const nah = (a, b) => {
    const [x1, y1] = gebiete.get(a)?.lage ?? [99, 99];
    const [x2, y2] = gebiete.get(b)?.lage ?? [-99, -99];
    return Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2)) <= 1;
  };
  for (const [merkmal, re] of Object.entries(HOME_AREAS)) {
    const w = WOHNT_AM[merkmal];
    if (!w) { fehler.push(`Fälle: Merkmal „wohnt am ${merkmal}“ ist auf der Karte nicht zugeordnet (gegenpruefung.js WOHNT_AM)`); continue; }
    const ziele = [
      ...(w.orte ?? []).map((id) => orte.get(id)?.gebiet).filter(Boolean),
      ...[...orte.values()].filter((o) => (w.arten ?? []).includes(o.art)).map((o) => o.gebiet),
    ];
    for (const p of personen) {
      if (!re.test(p.home)) continue;
      const g = orte.get(k.bewohner?.[p.id]?.zuhause)?.gebiet;
      if (!g) continue; // fehlendes Zuhause meldet pruefeKonzept
      const ok = w.boden ? w.boden.includes(gebiete.get(g)?.boden) : ziele.some((z) => nah(g, z));
      if (!ok) fehler.push(`bewohner["${p.id}"]: laut Spuren wohnt die Person am ${merkmal} („${p.home}“), ihr Zuhause liegt aber im Gebiet ${g}`);
    }
  }
  return fehler;
}
