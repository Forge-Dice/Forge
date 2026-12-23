import { replayDesk, type Desk } from "./akte.ts";
import type { Cast } from "./casting.ts";
import { runCalendar } from "./clock.ts";
import { carryOut, encodeInvestigation, FRESH_CARRY, startInvestigation, type Action, type Carry, type InvestigationState } from "./investigation.ts";
import { runMetaQuery, NO_META, type RunMeta } from "./paths.ts";
import { RUN_CASES, runPlanner, type PlannedCase } from "./plan.ts";
import { plotSectOf } from "./plot.ts";
import type { VillageState } from "./register.ts";
import type { Bank } from "./voice/blocks.ts";

// Gespielter Lauf: ein Fall eines Runs mit allem, was die früheren Fälle hinterlassen haben. Der
// Spielstand ist nur die Liste der Handlungen je Fall; hier wird sie nachgespielt. Fall-Tester
// (web.ts) und Weltkarte (src/welt) benutzen dasselbe, darum geht ein Stand in beiden weiter.

const CRIME = { murder: "Mord", theft: "Diebstahl", curse: "Fluch", disappearance: "Verschwinden", heartpiece: "Herzstück" } as const;
const HARM = { killed: "getötet", stolen: "gestohlen", desecrated: "geschändet" } as const;

/** One line on what happened in a case: „Mord an …“ or „Schemel gestohlen (Nora Nettleby)“: with „von“ the owner would read as the thief. */
export function caseTitle(village: VillageState, cast: Cast): string {
  const name = (id: string) => village.villagers.find((v) => v.id === id)?.name ?? id;
  const victims = cast.participants.filter((p) => p.role === "victim").map((p) => name(p.id));
  return cast.target === null ? `${CRIME[cast.crime]} ${{ murder: "an", theft: "bei", curse: "über", disappearance: "von", heartpiece: "von" }[cast.crime]} ${victims.join(" und ")}` : `${cast.target.heartpiece.name.charAt(0).toUpperCase()}${cast.target.heartpiece.name.slice(1)} ${HARM[cast.target.harm]} (bei ${name(cast.target.owner)})`;
}

export type PlayedCase = {
  readonly case: PlannedCase;
  readonly cases: number;
  readonly desk: Desk;
  /** The case before this one (its file may be taken up again). */
  readonly previous: PlannedCase | null;
};

/**
 * Plays case `index` (1-based) of a run. `logs[i]` are the actions of case i + 1. Every case is cast
 * only once it is known whom the earlier ones took out of the village. Null: the run has no such case.
 */
export function playCase(village: VillageState, bank: Bank, seed: number, index: number, logs: readonly (readonly Action[] | undefined)[], meta: RunMeta = NO_META): PlayedCase | null {
  const cases = RUN_CASES;
  if (index < 1 || index > cases) return null;
  const planner = runPlanner(village, seed);
  const cal = runCalendar(seed, cases);
  let carry: Carry = FRESH_CARRY;
  let before: InvestigationState | null = null;
  let previous: PlannedCase | null = null;
  for (let i = 1; ; i++) {
    const c = planner.next(carry);
    if (c === null) return null;
    const start = startInvestigation(c.before, c.cast, bank, { runDay: cal.startDays[i - 1] ?? 0, moonAge: cal.moonAge, carry, ...meta, plot: { sect: plotSectOf(seed), caseIndex: i, cases } });
    const desk = replayDesk(start, before, logs[i - 1] ?? []);
    if (i === index) return { case: c, cases, desk, previous };
    carry = carryOut(desk.current);
    before = desk.current;
    previous = c;
  }
}

/** The state of a run as a query (seed, case, action lists, meta), the same for tester and map. */
export function runQuery(seed: number, index: number, logs: readonly (readonly Action[] | undefined)[], meta: RunMeta = NO_META, padded = false): string {
  const q = new URLSearchParams({ seed: String(seed), fall: String(index) });
  if (padded) q.set("fuellen", "1");
  for (let i = 0; i < index; i++) {
    const a = logs[i];
    if (a !== undefined && a.length > 0) q.set(`l${i + 1}`, encodeInvestigation(a));
  }
  return `${q.toString()}${runMetaQuery(meta)}`;
}
