// Dorfkonzept: welche Gebiete und Orte Hagsend hat, wer wo wohnt und arbeitet und wie sein Tag aussieht.
// Inhalt liegt in content/dorf/hagsend/orte.json (von Codex geschrieben, Format in docs/codex/ortsformat.md),
// die Weltkarte wird daraus gebaut (karte.js). Ohne orte.json gibt es ein Konzept aus Regeln (konzeptAusRegeln).
import { WAHRZEICHEN, GEBIETE, gebaeudeFuerWohnort, arbeitFuerBeruf, hashText } from './plan.js';

/** Arten von Orten. `flaeche`: draußen, ohne Tür (Platz, Friedhof ...). `einrichtung`: wie es drinnen aussieht. */
export const ARTEN = {
  wohnhaus: { einrichtung: 'wohnen' },
  huette: { einrichtung: 'wohnen' },
  hof: { einrichtung: 'hof' },
  laden: { einrichtung: 'laden' },
  werkstatt: { einrichtung: 'werkstatt' },
  gasthaus: { einrichtung: 'taverne' },
  kirche: { einrichtung: 'kirche' },
  amt: { einrichtung: 'amt' },
  wache: { einrichtung: 'wache' },
  schule: { einrichtung: 'schule' },
  praxis: { einrichtung: 'praxis' },
  armenhaus: { einrichtung: 'wohnen' },
  muehle: { einrichtung: 'muehle' },
  backstube: { einrichtung: 'backstube' },
  bahnhof: { einrichtung: 'halle' },
  lager: { einrichtung: 'lager' },
  stall: { einrichtung: 'stall' },
  leichenhalle: { einrichtung: 'leichenhalle' },
  ruine: { einrichtung: 'ruine' },
  wrack: { einrichtung: 'wrack' },
  platz: { flaeche: true },
  friedhof: { flaeche: true },
  anleger: { flaeche: true },
  feld: { flaeche: true },
  torfstich: { flaeche: true },
};
export const BODEN = { pflaster: '.', gras: 'g', stein: 's', moor: 'g', wasser: '~' };
export const ABSCHNITTE = ['morgen', 'tag', 'abend', 'nacht'];
/** Gebietsraster: bis zu 4 Spalten und 3 Zeilen. */
export const MAX_SPALTEN = 4;
export const MAX_ZEILEN = 3;
/** Pflicht-Orte eines lebendigen Dorfs (Art -> Mindestanzahl). */
export const PFLICHT = { kirche: 1, gasthaus: 1, platz: 1, wache: 1, friedhof: 1, leichenhalle: 1, muehle: 1, bahnhof: 1, schule: 1, praxis: 1, laden: 4, werkstatt: 6 };

/**
 * Orte, auf die die Fälle zeigen (Tatorte und feste Spurenorte in src/village/evidence.ts): Id muss genau so heißen,
 * Art wie angegeben (null = irgendein Gebäude).
 */
export const FESTE_ORTE = {
  wachstube: 'wache', kirche: 'kirche', taverne: 'gasthaus', muehle: 'muehle', leichenhalle: 'leichenhalle',
  friedhof: 'friedhof', schulhaus: 'schule', lokschuppen: null, schleusenhaus: null, torfstich: 'torfstich',
};

const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;
const ZIEL = /^(zuhause|arbeit|draussen:[a-z0-9-]+|[a-z0-9][a-z0-9-]{0,63})$/;

/** Ziel eines Tagesabschnitts auflösen: 'zuhause' | 'arbeit' | 'draussen:<gebiet>' | Orts-Id. */
export function zielAufloesen(eintrag, ziel) {
  if (ziel === 'zuhause') return { ort: eintrag.zuhause };
  if (ziel === 'arbeit') return eintrag.arbeit ? { ort: eintrag.arbeit } : { ort: eintrag.zuhause };
  if (ziel.startsWith('draussen:')) return { draussen: ziel.slice(9) };
  return { ort: ziel };
}

/**
 * Prüft ein Konzept gegen die Personen. Gibt { fehler, hinweise } zurück (Texte mit Fundstelle).
 * personen: [{ id, name, age, trade }]
 */
export function pruefeKonzept(k, personen) {
  const fehler = [];
  const hinweise = [];
  if (!k || typeof k !== 'object') return { fehler: ['orte.json ist kein Objekt'], hinweise };
  const gebiete = new Map();
  const lagen = new Set();
  for (const [i, g] of (k.gebiete ?? []).entries()) {
    const wo = `gebiete[${i}]`;
    if (!SLUG.test(g.id ?? '')) fehler.push(`${wo}: id muss ein slug sein`);
    if (gebiete.has(g.id)) fehler.push(`${wo}: id ${g.id} doppelt`);
    gebiete.set(g.id, g);
    if (!g.name) fehler.push(`${wo} (${g.id}): name fehlt`);
    if (!BODEN[g.boden]) fehler.push(`${wo} (${g.id}): boden muss eins von ${Object.keys(BODEN).join(', ')} sein`);
    const [s, z] = g.lage ?? [];
    if (!Number.isInteger(s) || !Number.isInteger(z) || s < 0 || s >= MAX_SPALTEN || z < 0 || z >= MAX_ZEILEN) fehler.push(`${wo} (${g.id}): lage muss [spalte 0-${MAX_SPALTEN - 1}, zeile 0-${MAX_ZEILEN - 1}] sein`);
    else if (lagen.has(`${s},${z}`)) fehler.push(`${wo} (${g.id}): lage ${s},${z} ist schon belegt`);
    else lagen.add(`${s},${z}`);
    if (!g.beschreibung || g.beschreibung.length < 30) hinweise.push(`${wo} (${g.id}): beschreibung fehlt oder ist sehr kurz`);
  }
  if (!gebiete.has('kern')) fehler.push('gebiete: es muss ein Gebiet "kern" geben (dort ist die Start-Area)');
  const orte = new Map();
  const artZahl = {};
  for (const [i, o] of (k.orte ?? []).entries()) {
    const wo = `orte[${i}]`;
    if (!SLUG.test(o.id ?? '')) fehler.push(`${wo}: id muss ein slug sein`);
    if (orte.has(o.id)) fehler.push(`${wo}: id ${o.id} doppelt`);
    orte.set(o.id, o);
    if (!o.name) fehler.push(`${wo} (${o.id}): name fehlt`);
    if (!gebiete.has(o.gebiet)) fehler.push(`${wo} (${o.id}): gebiet ${o.gebiet} gibt es nicht`);
    if (!ARTEN[o.art]) fehler.push(`${wo} (${o.id}): art ${o.art} gibt es nicht (${Object.keys(ARTEN).join(', ')})`);
    if (![1, 2, 3].includes(o.groesse)) fehler.push(`${wo} (${o.id}): groesse muss 1, 2 oder 3 sein`);
    if (!o.beschreibung || o.beschreibung.length < 40) hinweise.push(`${wo} (${o.id}): beschreibung fehlt oder ist sehr kurz`);
    if (!Array.isArray(o.details) || o.details.length < 2) hinweise.push(`${wo} (${o.id}): weniger als 2 details`);
    for (const ab of o.offen ?? []) if (!ABSCHNITTE.includes(ab)) fehler.push(`${wo} (${o.id}): offen enthält ${ab}`);
    artZahl[o.art] = (artZahl[o.art] ?? 0) + 1;
  }
  for (const [art, n] of Object.entries(PFLICHT)) if ((artZahl[art] ?? 0) < n) fehler.push(`orte: mindestens ${n} Ort(e) der Art ${art} nötig, es sind ${artZahl[art] ?? 0}`);
  if (![...orte.values()].some((o) => o.id === 'wachstube' && o.gebiet === 'kern')) fehler.push('orte: es muss die Wachstube mit id "wachstube" im Gebiet kern geben (Start-Area)');
  for (const [id, art] of Object.entries(FESTE_ORTE)) {
    const o = orte.get(id);
    if (!o) fehler.push(`orte: fester Ort "${id}" fehlt (die Fälle brauchen ihn)`);
    else if (art ? o.art !== art : ARTEN[o.art]?.flaeche) fehler.push(`orte (${id}): muss ${art ? `art ${art}` : 'ein Gebäude'} sein`);
  }
  // Bewohner
  const bew = k.bewohner ?? {};
  const imHaus = {};
  for (const p of personen) {
    const e = bew[p.id];
    const wo = `bewohner["${p.id}"]`;
    if (!e) { fehler.push(`${wo}: fehlt (jede Person braucht ein Zuhause)`); continue; }
    const zh = orte.get(e.zuhause);
    if (!zh) fehler.push(`${wo}: zuhause ${e.zuhause} gibt es nicht`);
    else if (ARTEN[zh.art]?.flaeche) fehler.push(`${wo}: zuhause ${e.zuhause} ist eine Fläche (${zh.art}), kein Haus`);
    else imHaus[e.zuhause] = (imHaus[e.zuhause] ?? 0) + 1;
    if (e.arbeit !== null && e.arbeit !== undefined && !orte.has(e.arbeit)) fehler.push(`${wo}: arbeit ${e.arbeit} gibt es nicht`);
    for (const ab of ABSCHNITTE) {
      const z = e.tag?.[ab];
      if (typeof z !== 'string' || !ZIEL.test(z)) { fehler.push(`${wo}: tag.${ab} fehlt oder ist ungültig`); continue; }
      const r = zielAufloesen(e, z);
      if (r.draussen && !gebiete.has(r.draussen)) fehler.push(`${wo}: tag.${ab} draussen:${r.draussen} gibt es nicht`);
      if (r.ort && !orte.has(r.ort)) fehler.push(`${wo}: tag.${ab} Ort ${r.ort} gibt es nicht`);
    }
    if (p.age < 14 && e.tag?.nacht !== 'zuhause') hinweise.push(`${wo}: Kind (${p.age}) schläft nicht zu Hause`);
  }
  const nachts = personen.filter((p) => bew[p.id]?.tag && bew[p.id].tag.nacht !== 'zuhause').length;
  if (nachts > 15) hinweise.push(`bewohner: ${nachts} Personen sind nachts außer Haus (höchstens etwa 15)`);
  if ((artZahl.werkstatt ?? 0) < 10 || (artZahl.laden ?? 0) < 6) hinweise.push(`orte: ein echtes Dorf hat mindestens 10 Werkstätten und 6 Läden (jetzt ${artZahl.werkstatt ?? 0} und ${artZahl.laden ?? 0})`);
  for (const id of Object.keys(bew)) if (!personen.some((p) => p.id === id)) fehler.push(`bewohner["${id}"]: diese Person gibt es nicht`);
  for (const [id, n] of Object.entries(imHaus)) {
    const o = orte.get(id);
    const max = o.groesse * 4 + (['hof', 'armenhaus', 'gasthaus'].includes(o.art) ? 6 : 0);
    if (n > max) fehler.push(`orte (${id}): ${n} Bewohner, bei groesse ${o.groesse} passen höchstens ${max}`);
  }
  const leer = [...orte.values()].filter((o) => ['wohnhaus', 'huette'].includes(o.art) && !imHaus[o.id]);
  for (const o of leer) hinweise.push(`orte (${o.id}): Wohnhaus ohne Bewohner (leer stehend ist erlaubt, dann in beschreibung sagen warum)`);
  return { fehler, hinweise };
}

/** Breite eines Hauses auf der Karte nach groesse; Flächen sind größer. */
export const HAUS_BREITE = { 1: 6, 2: 9, 3: 13 };
export const FLAECHE = { 1: [10, 5], 2: [16, 7], 3: [22, 9] };

const ART_AUS_ALT = { wohnen: 'wohnhaus', taverne: 'gasthaus', kirche: 'kirche', wache: 'wache', praxis: 'praxis', laden: 'laden', amt: 'amt', schule: 'schule', halle: 'bahnhof', werkstatt: 'werkstatt', lager: 'lager', stall: 'stall', muehle: 'muehle', backstube: 'backstube', leichenhalle: 'leichenhalle', ruine: 'ruine', hof: 'hof', wrack: 'wrack' };
const BODEN_AUS_ALT = { '.': 'pflaster', g: 'gras', s: 'stein', '~': 'wasser' };

/**
 * Konzept aus den eingebauten Regeln (Wohnort-Text und Beruf): Ausgangspunkt für Codex und Rückfall ohne orte.json.
 */
export function konzeptAusRegeln(personen) {
  const gebiete = Object.entries(GEBIETE).map(([id, g]) => ({ id, name: g.name, lage: g.zelle, boden: id === 'moorrand' ? 'moor' : BODEN_AUS_ALT[g.boden], weg: g.weg, beschreibung: '' }));
  const orte = new Map();
  const groesse = (b) => (b >= 12 ? 3 : b >= 8 ? 2 : 1);
  for (const w of WAHRZEICHEN) orte.set(w.id, { id: w.id, name: w.name, gebiet: w.gebiet, art: ART_AUS_ALT[w.art], groesse: groesse(w.b), beschreibung: '', details: [], offen: [] });
  orte.set('markt', { id: 'markt', name: 'Markt', gebiet: 'kern', art: 'platz', groesse: 2, beschreibung: '', details: [], offen: ['morgen', 'tag'] });
  orte.set('friedhof', { id: 'friedhof', name: 'Friedhof', gebiet: 'kirchhof', art: 'friedhof', groesse: 3, beschreibung: '', details: [], offen: ['morgen', 'tag', 'abend'] });
  // Platzhalter, damit das Start-Konzept die Pflicht-Orte hat; Codex baut sie aus
  orte.set('schusterei', { id: 'schusterei', name: 'Schusterei', gebiet: 'kern', art: 'werkstatt', groesse: 1, beschreibung: '', details: [], offen: ['morgen', 'tag'] });
  orte.set('kramladen', { id: 'kramladen', name: 'Kramladen', gebiet: 'kern', art: 'laden', groesse: 1, beschreibung: '', details: [], offen: ['morgen', 'tag'] });
  orte.set('torfstich', { id: 'torfstich', name: 'Torfstich', gebiet: 'moorrand', art: 'torfstich', groesse: 2, beschreibung: '', details: [], offen: ['morgen', 'tag'] });
  const bewohner = {};
  for (const p of [...personen].sort((a, b) => a.id.localeCompare(b.id))) {
    const g = gebaeudeFuerWohnort(p.home);
    if (!orte.has(g.id)) orte.set(g.id, { id: g.id.replace(/^haus-/, ''), name: g.name, gebiet: g.gebiet, art: /Hütte|Kate|Verschlag|Bude|Zelt|Kahn|Wrack|Karren|Wagen/.test(g.name) ? 'huette' : 'wohnhaus', groesse: 1, beschreibung: '', details: [], offen: [] });
    const o = orte.get(g.id);
    o._n = (o._n ?? 0) + 1;
    const a = arbeitFuerBeruf(p.trade);
    const r = (k) => hashText(`${p.id}:${k}`);
    const kind = p.age < 14;
    const arbeit = kind ? 'schulhaus' : a?.haus ?? null;
    const arbeitZiel = kind ? 'schulhaus' : a?.haus ? 'arbeit' : a?.draussen ? `draussen:${a.draussen}` : 'zuhause';
    const ab = r('abend');
    const abend = kind ? 'zuhause' : p.faction === 'faction:kirchspiel' && ab < 0.4 ? 'kirche' : ab < 0.45 ? 'taverne' : ab < 0.65 ? 'markt' : 'zuhause';
    const nacht = /Nachtwächter|Laternenanzünder/i.test(p.trade) ? 'draussen:kern' : /Wirtin|Schank/i.test(p.trade) ? 'taverne' : 'zuhause';
    const morgen = kind ? 'zuhause' : r('morgen') < 0.5 ? arbeitZiel : 'markt';
    bewohner[p.id] = { zuhause: o.id, arbeit, tag: { morgen, tag: arbeitZiel, abend, nacht } };
  }
  const liste = [...orte.values()].map(({ _n, ...o }) => ({ ...o, groesse: ARTEN[o.art].flaeche ? o.groesse : Math.min(3, Math.max(o.groesse, Math.ceil((_n ?? 1) / 4))) }));
  return { gebiete, orte: liste, bewohner };
}
