// Fälle in der Welt: wo Tatort, Leiche und Suchorte eines Falls auf der Karte liegen. Die Fall-Logik selbst kommt
// unverändert aus src/village; gespielt wird ein Run über sitzung.js.
import { erreichbar } from './wege.js';
import { planRun } from '../../village/plan.ts';
import { hashText } from './plan.js';

/** Die Fälle eines Runs, als wäre nie jemand verurteilt worden: nur für Prüfungen (check:orte, Tests), nicht zum Spielen. */
export const faelleDesRuns = (start, seed, total = 5, maxHeart = 2) => planRun(start, seed, total, maxHeart).cases;

/**
 * Fundorte der Mordberichte (meldung.ts MURDER_PLACES) auf der Karte: draußen nahe einem Ort (Gebäude: vor der Tür,
 * Fläche: darauf) oder drinnen. Die Ids sind feste Orte (konzept.js FESTE_ORTE), die jedes orte.json haben muss.
 */
export const MORD_ORTE = {
  'am Bohlenweg hinter der Mühle': { nahe: 'muehle', name: 'Bohlenweg hinter der Mühle' },
  'auf dem Friedhof, zwischen den schiefen Steinen': { nahe: 'friedhof', name: 'Friedhof' },
  'im alten Lokschuppen': { haus: 'lokschuppen', name: 'Alter Lokschuppen' },
  'am Torfstich': { nahe: 'torfstich', name: 'Torfstich' },
  'im Hof hinter der Taverne': { nahe: 'taverne', name: 'Hof hinter der Taverne' },
  'an der Schleuse des Mühlgrabens': { nahe: 'schleusenhaus', name: 'Schleuse am Mühlgraben' },
  'hinter dem Schulhaus': { nahe: 'schulhaus', name: 'Hinter dem Schulhaus' },
  'im leeren Schulzimmer': { haus: 'schulhaus', name: 'Schulzimmer' },
  'neben der Kirchentür': { nahe: 'kirche', name: 'Kirchentür' },
  'in der letzten Kirchenbank': { haus: 'kirche', name: 'Letzte Kirchenbank' },
  'vor der Leichenhalle': { nahe: 'leichenhalle', name: 'Vor der Leichenhalle' },
  'keine zwanzig Schritt von der Wachstube': { nahe: 'wachstube', name: 'Nahe der Wachstube' },
};

/** Suchorte (evidence.ts PlaceId) mit festem Gebäude. Die Leiche kommt gleich in die Leichenhalle. */
export const SPUR_HAEUSER = { leiche: 'leichenhalle', taverne: 'taverne', schuldbuch: 'muehle', kirchenbuch: 'kirche', totennacht: 'leichenhalle' };

const BEGEHBAR = '.,pgsP';
const hinkommen = new WeakMap();

/** Nächste begehbare Kachel zu (x, y), die man zu Fuß erreicht und die keine Haustür blockiert. */
function freieKachelNahe(dorf, [x, y], seed) {
  if (!hinkommen.has(dorf)) hinkommen.set(dorf, erreichbar(dorf.rows, dorf.start));
  const da = hinkommen.get(dorf);
  const tueren = new Set(dorf.gebaeude.map((h) => h.vor.join(',')));
  for (let r = 1; r < 12; r++) {
    const kand = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const c = dorf.rows[y + dy]?.[x + dx];
      if (c && BEGEHBAR.includes(c) && da.has(`${x + dx},${y + dy}`) && !tueren.has(`${x + dx},${y + dy}`)) kand.push([x + dx, y + dy]);
    }
    if (kand.length) return kand[Math.floor(hashText(`${x},${y}`, seed) * kand.length)];
  }
  return [x, y];
}

/**
 * Legt einen Fall auf die Karte: Tatort (draußen oder in einem Gebäude), jeden Suchort und die Leiche.
 * Ort: { haus } (drinnen, Platz wird in der Szene gewählt) oder { kachel } (draußen).
 */
export function fallAufKarte(dorf, fall) {
  const { cast, evidence, before } = fall;
  const byId = new Map(before.villagers.map((v) => [v.id, v]));
  const victims = cast.participants.filter((p) => p.role === 'victim').map((p) => byId.get(p.id));
  const zuhause = new Map(dorf.bewohner.map((b) => [b.id, b.haus]));
  const hausVon = (v) => zuhause.get(v.id);
  const rep = evidence.report;
  let tatort;
  const mord = MORD_ORTE[rep.place];
  if (mord?.haus) tatort = { haus: mord.haus, name: mord.name };
  else if (mord) {
    const h = dorf.gebaeude.find((g) => g.id === mord.nahe);
    const f = dorf.flaechen.find((g) => g.id === mord.nahe);
    const mitte = f ? [f.rect[0] + Math.floor(f.rect[2] / 2) + 1, f.rect[1] + Math.floor(f.rect[3] / 2)] : [h.vor[0] + 3, h.vor[1] + 1];
    tatort = { kachel: freieKachelNahe(dorf, mitte, 1), name: mord.name, gebiet: (h ?? f).gebiet };
  } else {
    // Sonst ist der Tatort das Zuhause der Person, deren Wohnort im Bericht steht
    const v = before.villagers.find((x) => x.home === rep.place);
    const id = (v && hausVon(v)) ?? 'wachstube';
    tatort = { haus: id, name: dorf.gebaeude.find((x) => x.id === id)?.name ?? rep.place };
  }
  // Der Weg zum Tatort: draußen ein paar Schritte weiter, bei einem Haus vor dessen Tür
  const wegStart = tatort.kachel ?? dorf.gebaeude.find((g) => g.id === tatort.haus).vor;
  const ortVon = (id) => {
    if (id === 'weg') return { kachel: freieKachelNahe(dorf, [wegStart[0] + 5, wegStart[1] + 2], 20) };
    if (id === 'nachlass' && victims[0]) return { haus: hausVon(victims[0]) };
    if (SPUR_HAEUSER[id]) return { haus: SPUR_HAEUSER[id] };
    return tatort.haus ? { haus: tatort.haus } : { kachel: tatort.kachel };
  };
  const suchorte = evidence.places.map((p) => {
    const ort = ortVon(p.id);
    return { id: p.id, name: p.name, ort, ortName: ort.haus ? dorf.gebaeude.find((g) => g.id === ort.haus)?.name : 'draußen' };
  });
  const leiche = cast.crime === 'murder' ? victims.map((v) => ({ id: v.id, name: v.name, ort: { haus: SPUR_HAEUSER.leiche } })) : [];
  return { index: fall.index, tatort, suchorte, leiche };
}

/** Wo morgens der Markt steht. */
export function marktOrt(dorf) {
  const f = dorf.flaechen.find((x) => x.id === 'markt') ?? dorf.flaechen.find((x) => x.art === 'platz');
  return { kachel: freieKachelNahe(dorf, [f.rect[0] + Math.floor(f.rect[2] / 2), f.rect[1] + Math.floor(f.rect[3] / 2)], 3), name: f.name };
}
