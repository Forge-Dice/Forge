import { inWindow, type CaseEvidence } from "./evidence.ts";

// Fallschwere (Seb 2026-12-18: „die Dauer immer auf die Schwere des Falls anpassen“). A case is
// harder the more people are in it, the more of its traces need someone to read them, the more side
// traces fall into the crime's hour (they cannot be sorted out by the clock) and when a third chain
// is needed. The player sees the grade in the report; the rival and the culprit take longer for a
// harder case. Measured with the play bot (balance.ts, npm run probe:schwere).

export type Schwere = "leicht" | "mittel" | "schwer";
export const SCHWERE_DE: Readonly<Record<Schwere, string>> = { leicht: "überschaubar", mittel: "verzwickt", schwer: "sehr verzwickt" };

export type SchwereWhy = { readonly label: string; readonly points: number };

export function schwereOf(e: CaseEvidence): { grade: Schwere; points: number; why: SchwereWhy[] } {
  const why: SchwereWhy[] = [];
  const n = e.suspects.length;
  if (n >= 8) why.push({ label: `${n} Beteiligte`, points: n >= 10 ? 2 : 1 });
  const crime = e.traces.filter((t) => t.source.kind === "crime" && t.place !== "totennacht");
  const readers = crime.filter((t) => t.readBy.length > 0).length;
  if (readers >= 2) why.push({ label: `${readers} Täterspuren brauchen einen Deuter`, points: readers >= 3 ? 2 : 1 });
  const from = e.report.hour;
  const blurred = e.traces.filter((t) => t.source.kind === "secret" && (from === undefined || t.hour === undefined || t.hour === null || inWindow(from, t.hour))).length;
  if (blurred >= 2) why.push({ label: `${blurred} falsche Fährten zur Tatzeit`, points: 1 });
  if (e.chains.length >= 3) why.push({ label: "drei Spurketten", points: 1 });
  const points = why.reduce((a, w) => a + w.points, 0);
  return { grade: points <= 1 ? "leicht" : points <= 3 ? "mittel" : "schwer", points, why };
}

/** Evening (0 = the first) on which the rival names someone, by grade. */
export const RIVAL_EVENING: Readonly<Record<Schwere, number>> = { leicht: 1, mittel: 2, schwer: 3 };
/** Hours the culprit stays longer, by grade. */
export const CULPRIT_GRACE: Readonly<Record<Schwere, number>> = { leicht: 0, mittel: 12, schwer: 24 };
