import { hagsend } from "./hagsend.ts";
import { planRun, type PlannedCase } from "./plan.ts";

// npm run probe:vielfalt -- [Runs=100] [erster Seed=1]: plans N runs and prints how often the same
// people, crimes, motives, places and traces come up, in the first case and in all of them. The share
// says in how many of these cases something appears.
const n = Number(process.argv[2] ?? 100);
const from = Number(process.argv[3] ?? 1);
const village = hagsend();
const cases: PlannedCase[] = [];
for (let seed = from; seed < from + n; seed++) cases.push(...planRun(village, seed).cases);

const ids = (c: PlannedCase, role?: string) => c.cast.participants.filter((p) => role === undefined || p.role === role).map((p) => p.id.replace("villager:", ""));
const LINES: readonly (readonly [string, (c: PlannedCase) => readonly string[]])[] = [
  ["Personen", (c) => ids(c)],
  ["Täter", (c) => ids(c, "culprit")],
  ["Opfer", (c) => ids(c, "victim")],
  ["zuerst bekannt", (c) => c.evidence.report.known.map((id) => id.replace("villager:", ""))],
  ["Tat", (c) => [c.cast.crime]],
  ["Grund", (c) => [c.cast.motive.kind]],
  ["Mechanismus", (c) => [c.cast.mechanism]],
  ["Tatort", (c) => [c.evidence.report.place]],
  ["Ketten", (c) => c.evidence.chains.map((x) => x.feature)],
  ["alle Spuren", (c) => c.evidence.traces.map((t) => t.feature)],
  ["Suchorte", (c) => c.evidence.traces.map((t) => t.place)],
];
function print(title: string, rows: readonly PlannedCase[]): void {
  console.log(`\n${title} (${rows.length})`);
  for (const [name, of] of LINES) {
    const count = new Map<string, number>();
    for (const c of rows) for (const x of new Set(of(c))) count.set(x, (count.get(x) ?? 0) + 1);
    const top = [...count].sort((a, b) => b[1] - a[1]).slice(0, 8);
    console.log(`  ${name}, ${count.size} verschiedene: ${top.map(([x, k]) => `${x} ${Math.round((100 * k) / rows.length)}%`).join(", ")}`);
  }
}
print("Fall 1", cases.filter((c) => c.index === 1));
print("Alle Fälle", cases);
