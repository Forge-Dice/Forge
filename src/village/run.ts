import type { Cast } from "./casting.ts";
import { planRun } from "./plan.ts";
import type { VillageState } from "./register.ts";
import { react, type Reaction } from "./reaction.ts";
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

export function generateRun(start: VillageState, seed: number, opts: RunOptions): Run {
  const plan = planRun(start, seed, opts.cases, opts.maxHeartpieceCases);
  const losses: string[] = [];
  const used = new Set<string>();
  const cases: RunCase[] = [];
  for (const { index, cast, before } of plan.cases) {
    const reactions = cast.participants.map((p) => react({ village: before, cast, bank: opts.bank, used, losses, investigatorSurname: opts.investigatorSurname }, p.id));
    cases.push({ index, cast, before, reactions, problems: cast.problems });
    if (cast.crime === "murder" || cast.crime === "disappearance") for (const p of cast.participants) if (p.role === "victim") losses.push(p.id);
  }
  return { seed, cases, village: plan.village, problems: plan.problems };
}
