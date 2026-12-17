// Fälle in der Welt: derselbe Run wie im Fall-Tester (gleicher Seed -> gleiche Fälle), dazu wo Tatort und Spuren
// auf der Karte liegen. Die Fall-Logik selbst kommt unverändert aus src/village (Casting, Spuren).
import { castCase } from '../../village/casting.ts';
import { generateEvidence, KIND_DE } from '../../village/evidence.ts';
import { afterCrime } from '../../village/run.ts';
import { prng } from '../../village/register.ts';
import { hashText } from './plan.js';

/**
 * Die Fälle eines Runs, genau wie generateRun in src/village/run.ts sie schnitzt (gleiche Zufallsfolge), nur ohne
 * die Reaktionstexte (die brauchen die Textbank). tests/welt-karte.test.js prüft, dass beide dieselben Fälle liefern.
 */
export function faelleDesRuns(start, seed, total = 5, maxHeart = 2) {
  const rng = prng(seed ^ 0x5eed);
  let village = structuredClone(start);
  const culprits = new Set();
  const heartpieces = new Set();
  const cases = [];
  let heartCases = 0;
  for (let i = 0; i < total; i++) {
    const crimes = heartCases >= maxHeart ? ['murder', 'theft', 'curse', 'disappearance'] : ['murder', 'theft', 'curse', 'disappearance', 'heartpiece'];
    let best = null;
    let bestScore = Infinity;
    let bestEv = null;
    for (let a = 0; a < 40; a++) {
      const caseSeed = Math.floor(rng() * 1_000_000_000);
      const r = castCase(village, caseSeed, { excludeCulprits: culprits, excludeHeartpieces: heartpieces, crimes, caseId: `run-${seed}-${i + 1}` });
      if (!r.ok) continue;
      const ev = generateEvidence(village, r.cast);
      const score = r.cast.problems.length + ev.problems.length;
      if (best === null || score < bestScore) { best = r.cast; bestScore = score; bestEv = ev; }
      if (bestScore === 0) break;
    }
    if (best === null) break;
    const before = village;
    village = afterCrime(village, best);
    cases.push({ index: i + 1, cast: best, before, after: village, evidence: bestEv });
    if (best.crime === 'heartpiece') heartCases++;
    for (const p of best.participants) if (p.role === 'culprit') culprits.add(p.id);
    if (best.target !== null) heartpieces.add(`${best.target.owner}#${best.target.heartpiece.id}`);
  }
  return cases;
}

/**
 * Fundorte der Mordberichte (evidence.ts MURDER_PLACES) auf der Karte: draußen nahe einem Ort (Gebäude: vor der Tür,
 * Fläche: darauf) oder drinnen. Die Ids sind feste Orte (konzept.js FESTE_ORTE), die jedes orte.json haben muss.
 */
export const MORD_ORTE = {
  'am Bohlenweg hinter der Mühle': { nahe: 'muehle', name: 'Bohlenweg hinter der Mühle' },
  'auf dem Friedhof, zwischen den schiefen Steinen': { nahe: 'friedhof', name: 'Friedhof' },
  'im alten Lokschuppen': { haus: 'lokschuppen', name: 'Alter Lokschuppen' },
  'am Torfstich': { nahe: 'torfstich', name: 'Torfstich' },
  'im Hof hinter der Taverne': { nahe: 'taverne', name: 'Hof hinter der Taverne' },
  'an der Schleuse des Mühlgrabens': { nahe: 'schleusenhaus', name: 'Schleuse am Mühlgraben' },
};

/** Feste Orte der Spuren (evidence.ts PlaceId) -> Gebäude. */
export const SPUR_HAEUSER = { taverne: 'taverne', schuldbuch: 'muehle', kirchenbuch: 'kirche', totennacht: 'leichenhalle' };

const BEGEHBAR = '.,pgsP';

/** Nächste begehbare Kachel zu (x, y), die keine Haustür blockiert. */
function freieKachelNahe(dorf, [x, y], seed) {
  const tueren = new Set(dorf.gebaeude.map((h) => h.vor.join(',')));
  for (let r = 1; r < 12; r++) {
    const kand = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const c = dorf.rows[y + dy]?.[x + dx];
      if (c && BEGEHBAR.includes(c) && !tueren.has(`${x + dx},${y + dy}`)) kand.push([x + dx, y + dy]);
    }
    if (kand.length) return kand[Math.floor(hashText(`${x},${y}`, seed) * kand.length)];
  }
  return [x, y];
}

/**
 * Legt einen Fall auf die Karte: Tatort (draußen oder in einem Gebäude) und jede Spur an einem Ort.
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
  const spuren = evidence.traces.map((t, i) => {
    let ort;
    if (t.place === 'tatort' || t.place === 'leiche') ort = tatort.haus ? { haus: tatort.haus } : { kachel: freieKachelNahe(dorf, tatort.kachel, 10 + i) };
    else if (t.place === 'weg') ort = { kachel: freieKachelNahe(dorf, [wegStart[0] + 5, wegStart[1] + 2], 20 + i) };
    else if (t.place === 'nachlass' && victims[0]) ort = { haus: hausVon(victims[0]) };
    else if (SPUR_HAEUSER[t.place]) ort = { haus: SPUR_HAEUSER[t.place] };
    else if (t.place.startsWith('home:') && byId.has(t.place.slice(5))) ort = { haus: hausVon(byId.get(t.place.slice(5))) };
    else ort = tatort.haus ? { haus: tatort.haus } : { kachel: freieKachelNahe(dorf, tatort.kachel, 30 + i) };
    const ortName = ort.haus ? dorf.gebaeude.find((g) => g.id === ort.haus)?.name : tatort.kachel && t.place !== 'weg' ? tatort.name : 'Weg zum Tatort';
    return {
      id: t.id, art: KIND_DE[t.kind] ?? t.kind, text: t.text, ort, ortName,
      deuten: t.readBy.map((id) => byId.get(id)?.name).filter(Boolean), gewicht: t.weight, verfall: t.decayText,
    };
  });
  const leiche = cast.crime === 'murder' ? victims.map((v) => ({ id: v.id, name: v.name, ort: tatort })) : [];
  const verbrechen = { murder: 'Mord', theft: 'Diebstahl', curse: 'Fluch', disappearance: 'Verschwinden', heartpiece: 'Herzstück' }[cast.crime] ?? cast.crime;
  return { index: fall.index, verbrechen, bericht: rep.text, tatort, spuren, leiche, bekannt: rep.known.map((id) => byId.get(id)?.name).filter(Boolean) };
}

/** Wer nach den Taten bis einschließlich dieses Falls nicht mehr herumläuft (tot oder verschwunden). */
export function nichtMehrDa(fall) {
  return new Set(fall.after.villagers.filter((v) => v.status === 'dead' || v.status === 'missing').map((v) => v.id));
}
