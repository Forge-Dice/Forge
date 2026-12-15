import { castCase, type Cast, type Crime } from "./casting.ts";
import { prng, type VillageState } from "./register.ts";
import { react, type Reaction } from "./reaction.ts";
import { generateEvidence } from "./evidence.ts";
import type { Bank } from "./voice/blocks.ts";

// Run: one seed carves five cases out of the same village. The people and their personalities
// stay fixed; who dies, who did it and who is dragged in changes with every seed. Within a run
// the cases build on each other: the dead stay dead, a culprit does not strike twice, a heartpiece
// is hit only once, and grief from an earlier case colours the later ones.

export type RunCase = {
  readonly index: number;
  readonly cast: Cast;
  /** The village as it was when this case happened (before its crime). */
  readonly before: VillageState;
  readonly reactions: readonly Reaction[];
  /** Problems of this case's cast (for example too few liars). */
  readonly problems: readonly string[];
};

export type Run = {
  readonly seed: number;
  readonly cases: readonly RunCase[];
  /** The village after the crimes of the run (not after the player's accusations). */
  readonly village: VillageState;
  readonly problems: readonly string[];
};

export type RunOptions = {
  readonly cases?: number;
  readonly bank: Bank;
  readonly investigatorSurname?: string | undefined;
  /** At most this many heartpiece cases per run. */
  readonly maxHeartpieceCases?: number;
};

const ATTEMPTS = 40;

export function generateRun(start: VillageState, seed: number, opts: RunOptions): Run {
  const total = opts.cases ?? 5;
  const maxHeart = opts.maxHeartpieceCases ?? 2;
  const rng = prng(seed ^ 0x5eed);
  let village: VillageState = structuredClone(start);
  const culprits = new Set<string>();
  const heartpieces = new Set<string>();
  const losses: string[] = [];
  const used = new Set<string>();
  const cases: RunCase[] = [];
  const problems: string[] = [];
  let heartCases = 0;

  for (let i = 0; i < total; i++) {
    const crimes: Crime[] = heartCases >= maxHeart ? ["murder", "theft", "curse", "disappearance"] : ["murder", "theft", "curse", "disappearance", "heartpiece"];
    let best: Cast | null = null;
    let bestScore = Infinity;
    for (let a = 0; a < ATTEMPTS; a++) {
      const caseSeed = Math.floor(rng() * 1_000_000_000);
      const r = castCase(village, caseSeed, { excludeCulprits: culprits, excludeHeartpieces: heartpieces, crimes, caseId: `run-${seed}-${i + 1}` });
      if (!r.ok) continue;
      // A cast counts its own problems plus those of its evidence (culprit cannot be narrowed down…).
      const score = r.cast.problems.length + generateEvidence(village, r.cast).problems.length;
      if (best === null || score < bestScore) {
        best = r.cast;
        bestScore = score;
      }
      if (bestScore === 0) break;
    }
    if (best === null) {
      problems.push(`Fall ${i + 1}: Das Dorf gibt keinen weiteren Fall her (zu wenige lebende Täter oder Opfer).`);
      break;
    }
    const cast = best;
    const reactions = cast.participants.map((p) => react({ village, cast, bank: opts.bank, used, losses, investigatorSurname: opts.investigatorSurname }, p.id));
    cases.push({ index: i + 1, cast, before: village, reactions, problems: cast.problems });
    if (cast.crime === "heartpiece") heartCases++;
    village = afterCrime(village, cast);
    for (const p of cast.participants) if (p.role === "culprit") culprits.add(p.id);
    if (cast.target !== null) heartpieces.add(`${cast.target.owner}#${cast.target.heartpiece.id}`);
    if (cast.crime === "murder" || cast.crime === "disappearance") for (const p of cast.participants) if (p.role === "victim") losses.push(p.id);
  }
  return { seed, cases, village, problems };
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
