// Was im Browser bleibt: der laufende Run der Karte (als Link) und die Meta-Progression, die sich Karte und
// Fall-Tester teilen (gleicher Schlüssel, gleiche Auswertung aus src/village/meta.ts).
import { META_CLIENT, META_DATA, META_KEY } from '../../village/meta.ts';

const RUN_KEY = 'hagsend.welt.v1';
const MARKEN_KEY = 'hagsend.marks.v1'; // dieselben Markierungen wie im Fall-Tester

const lies = (k) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
const schreib = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privater Modus: dann eben ohne */ } };

export const letzterRun = () => lies(RUN_KEY);
export const merkeRun = (link, titel, vorbei) => schreib(RUN_KEY, { link, titel, vorbei });

export function merkeBerichte(berichte) {
  if (!berichte.length) return;
  const st = lies(META_KEY) ?? { records: {} };
  for (const r of berichte) {
    const id = `${r.seed}:${r.case}`;
    st.records[id] = { ...r, at: st.records[id]?.at ?? Date.now() };
  }
  schreib(META_KEY, st);
}

/** Ein neuer Run bekommt mit, was frühere Runs freigeschaltet haben: Formeln, Rang, Rivale (wie die Startseite). */
export function neuerRun() {
  const q = new URLSearchParams({ seed: String(1 + Math.floor(Math.random() * 999_999)), fall: '1' });
  try {
    const m = new Function(`${META_CLIENT}; return loadMeta;`)()(META_DATA);
    const offen = m.unlocked.filter((id) => !META_DATA.start.includes(id));
    if (offen.length) q.set('offen', offen.join('.'));
    if (m.rank > 0) q.set('rang', String(Math.min(3, m.rank)));
    if (m.rivalIndex !== null) q.set('rivale', String(m.rivalIndex));
  } catch { /* ohne Speicher: erster Run */ }
  return q.toString();
}

export const marken = (key) => lies(MARKEN_KEY)?.[key] ?? {};
export function setzeMarke(key, id, wert) {
  const alle = lies(MARKEN_KEY) ?? {};
  const mein = { ...alle[key] };
  if (mein[id] === wert) delete mein[id]; else mein[id] = wert;
  schreib(MARKEN_KEY, { ...alle, [key]: mein });
}
