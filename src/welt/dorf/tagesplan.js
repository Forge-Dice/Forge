// Tagesablauf der Bewohner: wo jede Person in welchem Tagesabschnitt ist.
// Konzept Zeit: Morgen, Tag, Abend, Nacht. Ein Ort ist entweder ein Gebäude (drinnen) oder eine Stelle draußen.
// Deterministisch aus Person und Plan, damit dieselbe Person jeden Tag gleich lebt (wer abweicht, fällt auf: kommt mit den Fällen).
import { hashText } from './plan.js';

export const ABSCHNITTE = ['morgen', 'tag', 'abend', 'nacht'];

/** Tagesabschnitt aus der Uhrzeit (Stunde 0-23). */
export function abschnitt(stunde) {
  if (stunde >= 6 && stunde < 10) return 'morgen';
  if (stunde >= 10 && stunde < 17) return 'tag';
  if (stunde >= 17 && stunde < 22) return 'abend';
  return 'nacht';
}

/** Freie Stellen draußen in einem Gebiet: Straßenkacheln, die nicht direkt vor einer Tür liegen. */
function stellenIm(dorf, gebiet) {
  const cache = (dorf._stellen ??= {});
  if (cache[gebiet]) return cache[gebiet];
  const [x0, y0, x1, y1] = dorf.gebiete[gebiet].rect;
  const tueren = new Set(dorf.gebaeude.map((h) => h.vor.join(',')));
  const out = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const c = dorf.rows[y][x];
    if ('.pgsP,'.includes(c) && !tueren.has(`${x},${y}`) && (x + y) % 3 === 0) out.push([x, y]);
  }
  cache[gebiet] = out;
  return out;
}

/**
 * Plan einer Person: { morgen, tag, abend, nacht }, jeder Eintrag { haus } oder { draussen: [x, y], gebiet }.
 */
export function tagesplan(dorf, b) {
  const haus = dorf.gebaeude.find((h) => h.id === b.haus);
  const r = (k) => hashText(`${b.id}:${k}`);
  const draussen = (gebiet, k) => { const st = stellenIm(dorf, gebiet); return { draussen: st[Math.floor(r(k) * st.length)], gebiet }; };
  const vorHaus = { draussen: haus.vor, gebiet: haus.gebiet };
  const kind = b.age < 14;
  let arbeit = b.arbeit?.haus ? { haus: b.arbeit.haus } : b.arbeit?.draussen ? draussen(b.arbeit.draussen, 'arbeit') : { haus: b.haus };
  if (kind) arbeit = r('schule') < 0.7 ? { haus: 'schulhaus' } : draussen(haus.gebiet, 'spiel');
  if (b.age >= 75 && !b.arbeit) arbeit = r('alt') < 0.5 ? { haus: b.haus } : vorHaus;
  // Abends: Kirchspiel in die Kirche, viele Erwachsene in die Taverne, der Rest vor dem Haus oder daheim
  let abend;
  const a = r('abend');
  if (kind) abend = a < 0.5 ? vorHaus : { haus: b.haus };
  else if (b.faction === 'faction:kirchspiel' && a < 0.4) abend = { haus: 'kirche' };
  else if (a < 0.45) abend = { haus: 'taverne' };
  else if (a < 0.7) abend = vorHaus;
  else abend = { haus: b.haus };
  // Nachts schlafen alle daheim, außer wer nachts arbeitet
  const nacht = /Nachtwächter|Laternenanzünder/i.test(b.trade) ? draussen('kern', 'nacht') : /Wirtin|Schank/i.test(b.trade) ? { haus: 'taverne' } : { haus: b.haus };
  const morgen = kind ? vorHaus : r('morgen') < 0.5 ? arbeit : vorHaus;
  // Start-Area: der Wachtmeister wartet morgens und tagsüber am Kutschenhalt vor der Wachstube mit dem ersten Fall
  if (b.trade === 'Wachtmeister') {
    const halt = { draussen: [dorf.start[0] + 2, dorf.start[1]], gebiet: 'kern' };
    return { morgen: halt, tag: halt, abend, nacht };
  }
  return { morgen, tag: arbeit, abend, nacht };
}

/** Wo ist die Person jetzt? ort: 'aussen' oder Gebäude-Id. */
export function aufenthalt(plan, ab) {
  const e = plan[ab];
  return e.haus ? { ort: e.haus } : { ort: 'aussen', kachel: e.draussen };
}
