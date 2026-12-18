import { readdirSync, readFileSync } from "node:fs";
import { VillagerSchema, VillageStateSchema, type VillageInput } from "./register.ts";

// Loads a village from content files: dorf.json (name, factions, sects, laws, people not yet
// written) and personen/<slug>.json, one file per villager. The slug of the file is the id
// (personen/edith-scrope.json is villager:edith-scrope). These files are written in bulk (by
// Codex, see docs/codex/), so every problem is reported with its file instead of throwing.

export type LoadIssue = { readonly file: string; readonly text: string };
type PersonInput = VillageInput["villagers"][number];

/** Start trust: suspicious towards the investigator, hate for feuds, loyalty for the protected. */
const INVESTIGATOR_START = -30;
const FEUD_TRUST = -80;
const PROTECT_TRUST = 70;

/** Fields a person file must not carry: the game derives or fills them. */
const DERIVED = ["id", "trust", "memories", "rumoursHeard", "status"] as const;

export function personFromFile(slug: string, file: Record<string, unknown>): PersonInput {
  const feuds = Array.isArray(file["feuds"]) ? (file["feuds"] as { with?: unknown }[]) : [];
  const protects = Array.isArray(file["protects"]) ? (file["protects"] as { who?: unknown }[]) : [];
  const villagers: Record<string, number> = {};
  for (const f of feuds) if (typeof f.with === "string") villagers[f.with] = FEUD_TRUST;
  for (const p of protects) if (typeof p.who === "string") villagers[p.who] = PROTECT_TRUST;
  return { ...(file as object), id: `villager:${slug}`, status: "alive", trust: { investigator: INVESTIGATOR_START, villagers }, memories: [], rumoursHeard: [] } as unknown as PersonInput;
}

export function readVillageDir(dir: URL): { input: VillageInput | null; issues: LoadIssue[] } {
  const issues: LoadIssue[] = [];
  let dorf: Record<string, unknown>;
  try {
    dorf = JSON.parse(readFileSync(new URL("dorf.json", dir), "utf8")) as Record<string, unknown>;
  } catch (e) {
    return { input: null, issues: [{ file: "dorf.json", text: `nicht lesbar: ${(e as Error).message}` }] };
  }
  const villagers: PersonInput[] = [];
  const files = (readdirSync(new URL("personen/", dir)) as string[]).filter((f) => f.endsWith(".json")).sort();
  for (const name of files) {
    const file = `personen/${name}`;
    const slug = name.slice(0, -5);
    if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(slug)) {
      issues.push({ file, text: "Dateiname muss ein slug sein: Kleinbuchstaben, Ziffern, - und _ (zum Beispiel edith-scrope.json)." });
      continue;
    }
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(new URL(file, dir), "utf8"));
    } catch (e) {
      issues.push({ file, text: `kein gültiges JSON: ${(e as Error).message}` });
      continue;
    }
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      issues.push({ file, text: "Die Datei muss ein JSON-Objekt sein." });
      continue;
    }
    const extra = DERIVED.filter((k) => k in raw);
    if (extra.length > 0) issues.push({ file, text: `Diese Felder setzt das Spiel selbst und gehören nicht in die Datei: ${extra.join(", ")}.` });
    const person = personFromFile(slug, raw as Record<string, unknown>);
    const parsed = VillagerSchema.safeParse(person);
    if (!parsed.success) {
      for (const x of parsed.error.issues) issues.push({ file, text: `${x.path.join(".") || "Person"}: ${x.message}` });
      continue;
    }
    villagers.push(person);
  }
  // Bausteine für Spurtexte (freiwillig): spuren.json, ein Objekt (siehe TracePartsSchema).
  let traceParts: unknown = undefined;
  let spuren: string | null = null;
  try {
    spuren = readFileSync(new URL("spuren.json", dir), "utf8");
  } catch {
    spuren = null;
  }
  if (spuren !== null) {
    try {
      const raw = JSON.parse(spuren) as unknown;
      if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) traceParts = raw;
      else issues.push({ file: "spuren.json", text: "Die Datei muss ein Objekt sein (spuren, stellen, zustaende, rahmen)." });
    } catch (e) {
      issues.push({ file: "spuren.json", text: `kein gültiges JSON: ${(e as Error).message}` });
    }
  }
  const input = { ...dorf, villagers, history: [], ...(traceParts !== undefined ? { traceParts } : {}) } as unknown as VillageInput;
  const whole = VillageStateSchema.safeParse(input);
  if (!whole.success) {
    for (const x of whole.error.issues.filter((i) => i.path[0] !== "villagers")) issues.push({ file: x.path[0] === "traceParts" ? "spuren.json" : "dorf.json", text: `${x.path.join(".")}: ${x.message}` });
  }
  return { input, issues };
}
