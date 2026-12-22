import { castCase, type Cast, type Crime } from "./casting.ts";
import { generateEvidence, type CaseEvidence } from "./evidence.ts";
import { prng, type VillageState } from "./register.ts";

// Plan of a run: which cases one seed carves from the village, without any spoken text. Shared by the
// tester (run.ts adds the reactions) and the world map (src/welt/dorf/faelle.js), so both play the
// same cases. Within a run the plan keeps the cases apart from each other: no crime twice in a row
// and none more than twice, no culprit twice, and people, traces and murder places of earlier cases
// come up less often.

export type PlannedCase = { readonly index: number; readonly cast: Cast; readonly before: VillageState; readonly after: VillageState; readonly evidence: CaseEvidence };
export type Plan = { readonly cases: readonly PlannedCase[]; readonly village: VillageState; readonly problems: readonly string[] };

const ATTEMPTS = 40;
/** At most this many cases of one crime in a run. */
const MAX_SAME_CRIME = 2;
const ALL: readonly Crime[] = ["murder", "theft", "curse", "disappearance", "heartpiece"];

export function planRun(start: VillageState, seed: number, total = 5, maxHeart = 2): Plan {
  const rng = prng(seed ^ 0x5eed);
  let village: VillageState = structuredClone(start);
  const culprits = new Set<string>();
  const heartpieces = new Set<string>();
  const seen = new Map<string, number>();
  const features: string[] = [];
  const places: string[] = [];
  const crimes: Crime[] = [];
  const cases: PlannedCase[] = [];
  const problems: string[] = [];

  for (let i = 0; i < total; i++) {
    const count = (c: Crime) => crimes.filter((x) => x === c).length;
    const allowed = ALL.filter((c) => c !== crimes.at(-1) && count(c) < (c === "heartpiece" ? Math.min(maxHeart, MAX_SAME_CRIME) : MAX_SAME_CRIME));
    let best: { cast: Cast; evidence: CaseEvidence; score: number } | null = null;
    for (let a = 0; a < ATTEMPTS && best?.score !== 0; a++) {
      const caseSeed = Math.floor(rng() * 1_000_000_000);
      const r = castCase(village, caseSeed, { excludeCulprits: culprits, excludeHeartpieces: heartpieces, crimes: allowed, seen, past: { features: [...features], places: [...places] }, caseId: `run-${seed}-${i + 1}` });
      if (!r.ok) continue;
      // A cast counts its own problems plus those of its evidence (culprit cannot be narrowed down…).
      const evidence = generateEvidence(village, r.cast);
      const score = r.cast.problems.length + evidence.problems.length;
      if (best === null || score < best.score) best = { cast: r.cast, evidence, score };
    }
    if (best === null) {
      problems.push(`Fall ${i + 1}: Das Dorf gibt keinen weiteren Fall her (zu wenige lebende Täter oder Opfer).`);
      break;
    }
    const { cast, evidence } = best;
    const before = village;
    village = afterCrime(village, cast);
    cases.push({ index: i + 1, cast, before, after: village, evidence });
    crimes.push(cast.crime);
    for (const p of cast.participants) {
      seen.set(p.id, (seen.get(p.id) ?? 0) + 1);
      if (p.role === "culprit") culprits.add(p.id);
    }
    if (cast.target !== null) heartpieces.add(`${cast.target.owner}#${cast.target.heartpiece.id}`);
    features.push(...evidence.traces.map((t) => t.feature));
    places.push(evidence.report.place);
  }
  return { cases, village, problems };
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
