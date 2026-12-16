// Tagesablauf der Bewohner: wo jede Person in welchem Tagesabschnitt ist.
// Kommt aus dem Dorfkonzept (orte.json, bewohner[id].tag): Morgen, Tag, Abend, Nacht. Ein Ziel ist ein Haus (drinnen),
// eine Fläche (Platz, Friedhof ...) oder ein Gebiet (draußen). Deterministisch: dieselbe Person lebt jeden Tag gleich.
import { hashText } from './plan.js';
import { zielAufloesen, ABSCHNITTE } from './konzept.js';

export { ABSCHNITTE };

/** Tagesabschnitt aus der Uhrzeit (Stunde 0-23). */
export function abschnitt(stunde) {
  if (stunde >= 6 && stunde < 10) return 'morgen';
  if (stunde >= 10 && stunde < 17) return 'tag';
  if (stunde >= 17 && stunde < 22) return 'abend';
  return 'nacht';
}

const BEGEHBAR = '.pgsP,';

/** Freie Stellen draußen in einem Rechteck: begehbare Kacheln, die nicht direkt vor einer Tür liegen. */
function stellenIn(dorf, key, [x0, y0, x1, y1], dicht) {
  const cache = (dorf._stellen ??= {});
  if (cache[key]) return cache[key];
  const tueren = new Set(dorf.gebaeude.map((h) => h.vor.join(',')));
  const out = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const c = dorf.rows[y][x];
    if (BEGEHBAR.includes(c) && !tueren.has(`${x},${y}`) && (dicht || (x + y) % 3 === 0)) out.push([x, y]);
  }
  cache[key] = out;
  return out;
}

/**
 * Plan einer Person: { morgen, tag, abend, nacht }, jeder Eintrag { haus } oder { draussen: [x, y], gebiet }.
 */
export function tagesplan(dorf, b) {
  const r = (k) => hashText(`${b.id}:${k}`);
  const plan = {};
  for (const ab of ABSCHNITTE) {
    const z = zielAufloesen(b.plan, b.plan.tag[ab]);
    if (z.draussen) {
      const g = dorf.gebiete[z.draussen];
      const st = stellenIn(dorf, `g:${z.draussen}`, g.rect, false);
      plan[ab] = { draussen: st[Math.floor(r(ab) * st.length)], gebiet: z.draussen };
      continue;
    }
    const f = dorf.flaechen.find((x) => x.id === z.ort);
    if (f) {
      const [x, y, w, h] = f.rect;
      const st = stellenIn(dorf, `f:${f.id}`, [x, y, x + w, y + h], true);
      plan[ab] = { draussen: st[Math.floor(r(ab) * st.length)], gebiet: f.gebiet };
    } else plan[ab] = { haus: z.ort };
  }
  // Start-Area: der Wachtmeister wartet morgens und tagsüber am Kutschenhalt vor der Wachstube mit dem ersten Fall
  if (b.trade === 'Wachtmeister') {
    const halt = { draussen: [dorf.start[0] + 2, dorf.start[1]], gebiet: 'kern' };
    plan.morgen = halt;
    plan.tag = halt;
  }
  return plan;
}

/** Wo ist die Person jetzt? ort: 'aussen' oder Gebäude-Id. */
export function aufenthalt(plan, ab) {
  const e = plan[ab];
  return e.haus ? { ort: e.haus } : { ort: 'aussen', kachel: e.draussen };
}
