// Ein Run auf der Karte: derselbe Spielstand wie im Fall-Tester (je Fall eine Liste von Handlungen, lauf.ts).
// Jede Handlung geht durch deskStep (akte.ts), also durch dieselbe Fall-Logik mit derselben Uhr. Darum lässt sich ein
// Stand mit seinem Link in beiden weiterspielen. Keine Darstellung hier, nur Zustand und Auskunft.
import { activeCase, deskStep, reopenable } from '../../village/akte.ts';
import { finaleOpen, finaleView } from '../../village/finale.ts';
import { carryOut, decodeInvestigation } from '../../village/investigation.ts';
import { caseTitle, playCase, runQuery } from '../../village/lauf.ts';
import { caseRecord } from '../../village/meta.ts';
import { parseRunMeta } from '../../village/paths.ts';
import { RUN_CASES } from '../../village/plan.ts';

/** Liest einen Spielstand aus einem Link (?seed=&fall=&l1=…), wie ihn auch der Fall-Tester schreibt. Ohne Seed: null. */
export function standAusLink(q) {
  if (!/^[0-9]{1,9}$/.test(q.get('seed') ?? '')) return null;
  const fall = Math.min(RUN_CASES, Math.max(1, Number(q.get('fall') ?? 1) || 1));
  const logs = Array.from({ length: fall }, (_, i) => decodeInvestigation(q.get(`l${i + 1}`) ?? ''));
  return { seed: Number(q.get('seed')), fall, logs, meta: parseRunMeta(q) };
}

/** Öffnet den Fall eines Spielstands. Null, wenn das Dorf keinen solchen Fall mehr hergibt. */
export function sitzung(village, bank, stand) {
  const { seed, fall, meta } = stand;
  const logs = Array.from({ length: fall }, (_, i) => [...(stand.logs[i] ?? [])]);
  const gespielt = playCase(village, bank, seed, fall, logs, meta);
  if (!gespielt) return null;
  const { desk, previous, cases } = gespielt;
  const titel = caseTitle(gespielt.case.before, gespielt.case.cast);
  const link = (n) => runQuery(seed, n, logs.slice(0, n), meta);

  return {
    seed,
    fallNr: fall,
    faelle: cases,
    titel,
    desk,
    /** Der Fall, an dem gerade gearbeitet wird: der laufende oder die alte Akte. */
    get s() { return activeCase(desk); },
    get alt() { return activeCase(desk) !== desk.current; },
    /** Welcher geplante Fall gerade auf der Karte liegt. */
    get geplant() { return activeCase(desk) !== desk.current ? previous : gespielt.case; },
    altTitel: previous ? caseTitle(previous.before, previous.cast) : null,
    altNr: previous?.index ?? null,
    /** Ob die Akte des vorigen Falls noch aufgeschlagen werden kann. */
    get altOffen() { return desk.old !== null && (reopenable(desk.old) || (desk.old.reopened !== null && desk.old.ended === null)); },
    /** Führt eine Handlung aus und schreibt sie in den Spielstand. */
    tu(action) {
      const e = deskStep(desk, action);
      logs[fall - 1].push(action);
      return e;
    },
    link,
    stand: () => link(fall),
    /** Der nächste Fall mit allen Folgen, oder null, wenn es keinen mehr gibt. */
    weiter: () => (desk.current.ended && desk.current.ended.kind !== 'murdered' && fall < cases ? sitzung(village, bank, { seed, fall: fall + 1, logs, meta }) : null),
    get vorbei() { return desk.current.ended !== null && (desk.current.ended.kind === 'murdered' || (fall >= cases && !finaleOpen(desk.current))); },
    /** Die Neumondnacht nach dem letzten Fall (finale.ts), oder null, solange er läuft. */
    get nacht() { return finaleView(desk.current, carryOut(desk.current)); },
    /** Wer nicht mehr durchs Dorf läuft: Tote und Verschwundene, Verbannte, Eingesperrte, Geflohene. */
    fort() {
      const out = new Set(gespielt.case.after.villagers.filter((v) => v.status !== 'alive' && v.status !== 'cursed').map((v) => v.id));
      for (const id of desk.current.dead) out.add(id);
      if (desk.old) for (const id of desk.old.dead) out.add(id);
      if (desk.current.ended) {
        const c = carryOut(desk.current);
        for (const id of c.dead) out.add(id);
        for (const g of c.gone ?? []) out.add(g.id);
      }
      return out;
    },
    /** Fallberichte für Chronik und Rang (meta.ts), sobald ein Fall zu Ende ist. */
    berichte() {
      const tester = (n) => (n <= cases ? `/dorf/ermittlung?${link(n)}` : null);
      const out = [];
      if (desk.current.ended) out.push(caseRecord(desk.current, { seed, caseIndex: fall, cases, title: titel, next: tester(finaleOpen(desk.current) ? fall : fall + 1) }));
      if (desk.old?.reopened && desk.old.ended) out.push(caseRecord(desk.old, { seed, caseIndex: previous.index, cases, title: caseTitle(previous.before, previous.cast), next: tester(fall) }));
      return out;
    },
  };
}
