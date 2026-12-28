import { castCase, type Cast, type Crime } from "./casting.ts";
import { generateEvidence, type CaseEvidence } from "./evidence.ts";
import { prng, type Villager, type VillageState } from "./register.ts";

// Plan of a run: which cases one seed carves from the village, without any spoken text. Shared by the
// tester (run.ts adds the reactions) and the world map (src/welt/dorf/faelle.js), so both play the
// same cases. Within a run the plan keeps the cases apart from each other: no crime twice in a row
// and none more than twice, no culprit twice, and people, traces and murder places of earlier cases
// come up less often. What the player does to people (hanged, banished, fled) is not known in advance:
// who plays a run asks the planner for one case after the other and hands over the toll of the last.

export type PlannedCase = { readonly index: number; readonly cast: Cast; readonly before: VillageState; readonly after: VillageState; readonly evidence: CaseEvidence };
export type Plan = { readonly cases: readonly PlannedCase[]; readonly village: VillageState; readonly problems: readonly string[] };

/** Cases of a run. */
export const RUN_CASES = 5;
const ATTEMPTS = 40;
/** At most this many cases of one crime in a run. */
const MAX_SAME_CRIME = 2;
const ALL: readonly Crime[] = ["murder", "theft", "curse", "disappearance", "heartpiece"];

/** People earlier cases took out of the village besides the victims, by verdict, rival, mob or flight. */
export type Toll = { readonly dead: readonly string[]; readonly gone?: readonly { readonly id: string; readonly status: "banished" | "jailed" | "missing" }[] | undefined };
export type Planner = {
  /** The next case, cast without the people in the toll; null when the village has none left. The same tolls give the same cases. */
  readonly next: (toll?: Toll) => PlannedCase | null;
  /** The village after the crimes so far. */
  readonly village: () => VillageState;
};

/** All cases of a run as if nobody were ever convicted: for the overview, the map and the probes. */
export function planRun(start: VillageState, seed: number, total = RUN_CASES, maxHeart = 2): Plan {
  const planner = runPlanner(start, seed, maxHeart);
  const cases: PlannedCase[] = [];
  const problems: string[] = [];
  while (cases.length < total) {
    const c = planner.next();
    if (c === null) {
      problems.push(`Fall ${cases.length + 1}: Das Dorf gibt keinen weiteren Fall her (zu wenige lebende Täter oder Opfer).`);
      break;
    }
    cases.push(c);
  }
  return { cases, village: planner.village(), problems };
}

export function runPlanner(start: VillageState, seed: number, maxHeart = 2): Planner {
  const rng = prng(seed ^ 0x5eed);
  let village: VillageState = structuredClone(start);
  const culprits = new Set<string>();
  const heartpieces = new Set<string>();
  const seen = new Map<string, number>();
  const features: string[] = [];
  const places: string[] = [];
  const crimes: Crime[] = [];

  const next = (toll?: Toll): PlannedCase | null => {
    if (toll !== undefined) village = withToll(village, toll);
    const index = crimes.length + 1;
    const count = (c: Crime) => crimes.filter((x) => x === c).length;
    const allowed = ALL.filter((c) => c !== crimes.at(-1) && count(c) < (c === "heartpiece" ? Math.min(maxHeart, MAX_SAME_CRIME) : MAX_SAME_CRIME));
    let best: { cast: Cast; evidence: CaseEvidence; score: number } | null = null;
    for (let a = 0; a < ATTEMPTS && best?.score !== 0; a++) {
      const caseSeed = Math.floor(rng() * 1_000_000_000);
      const r = castCase(village, caseSeed, { excludeCulprits: culprits, excludeHeartpieces: heartpieces, crimes: allowed, seen, past: { features: [...features], places: [...places], cases: index - 1 }, caseId: `run-${seed}-${index}` });
      if (!r.ok) continue;
      // A cast counts its own problems plus those of its evidence (culprit cannot be narrowed down…).
      const evidence = generateEvidence(village, r.cast);
      const score = r.cast.problems.length + evidence.problems.length;
      if (best === null || score < best.score) best = { cast: r.cast, evidence, score };
    }
    if (best === null) return null;
    const { cast, evidence } = best;
    const before = village;
    village = afterCrime(village, cast);
    crimes.push(cast.crime);
    for (const p of cast.participants) {
      seen.set(p.id, (seen.get(p.id) ?? 0) + 1);
      if (p.role === "culprit") culprits.add(p.id);
    }
    if (cast.target !== null) heartpieces.add(`${cast.target.owner}#${cast.target.heartpiece.id}`);
    features.push(...evidence.traces.map((t) => t.feature));
    places.push(evidence.report.place);
    return { index, cast, before, after: village, evidence };
  };
  return { next, village: () => village };
}

function withToll(village: VillageState, toll: Toll): VillageState {
  const status = new Map<string, Villager["status"]>([...(toll.gone ?? []).map((g) => [g.id, g.status] as const), ...toll.dead.map((id) => [id, "dead"] as const)]);
  if (status.size === 0) return village;
  return { ...village, villagers: village.villagers.map((v) => (status.has(v.id) ? { ...v, status: status.get(v.id)! } : v)) };
}

/** What the crime itself leaves behind, before anyone is accused. */
export function afterCrime(village: VillageState, cast: Cast): VillageState {
  const next = structuredClone(village);
  for (const p of cast.participants.filter((x) => x.role === "victim")) {
    const v = next.villagers.find((x) => x.id === p.id)!;
    if (cast.target !== null) {
      const hp = v.heartpieces.find((h) => h.id === cast.target!.heartpiece.id);
      if (hp !== undefined) hp.status = cast.target.harm === "killed" ? "dead" : cast.target.harm === "stolen" ? "stolen" : "desecrated";
    } else if (cast.crime === "murder") v.status = "dead";
    else if (cast.crime === "disappearance") v.status = "missing";
    else if (cast.crime === "curse") v.status = "cursed";
  }
  return next;
}
