import { readVillageDir } from "./load.ts";
import { parseVillage, type VillageInput, type VillageState } from "./register.ts";

// Hagsend, Moordorf am Ende einer stillgelegten Bahnlinie. The people live in
// content/dorf/hagsend/personen/*.json, the village frame in content/dorf/hagsend/dorf.json.
// `npm run check:dorf` checks both.

export const HAGSEND_DIR = new URL("../../content/dorf/hagsend/", import.meta.url);

function load(): VillageInput {
  const { input, issues } = readVillageDir(HAGSEND_DIR);
  if (input === null || issues.length > 0) throw new Error(`Hagsend lässt sich nicht laden:\n${issues.map((i) => `${i.file}: ${i.text}`).join("\n")}`);
  return input;
}

export const HAGSEND_INPUT: VillageInput = load();

/** The village as it stands before the first case. */
export function hagsend(): VillageState {
  return parseVillage(HAGSEND_INPUT);
}
