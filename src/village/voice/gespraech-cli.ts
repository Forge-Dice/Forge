import { mkdirSync, writeFileSync } from "node:fs";
import { hagsend } from "../hagsend.ts";
import { generateRun } from "../run.ts";
import { RUN_CASES, runPlanner } from "../plan.ts";
import { FRESH_CARRY, type Carry } from "../investigation.ts";
import { defaultBank } from "./bank-files.ts";
import { talkMarkdown, transcribe } from "./gespraech.ts";

// Gesprächs-Mitschrift: spielt Fälle wie ein Mensch, der redet, und schreibt jeden Fall als lesbaren
// Dialog (eine Markdown-Datei pro Fall). Usage:
//   npm run probe:gespraech -- [seeds, default 1-5] [Ordner, default gespraeche] [Fall 1-5, default 1]
//   npm run probe:gespraech -- 1-20 gespraeche 1
// A fourth argument "alles" keeps every note (patience, notebook, leverage); default is the reading version.
// Fall "lauf" plays every case of the run in order (what one case leaves behind reaches the next) into one file per seed.

const [range = "1-5", dir = "gespraeche", which = "1", notes = "lesen"] = process.argv.slice(2);
const [from, to] = range.split("-").map(Number) as [number, number];
const bank = defaultBank();
const village = hagsend();
mkdirSync(dir, { recursive: true });
let files = 0;
for (let seed = from; seed <= (to ?? from); seed++) {
  if (which === "lauf") {
    let carry: Carry = FRESH_CARRY;
    const parts = [`# Seed ${seed}, ganzer Lauf (${RUN_CASES} Fälle)`, "", `Nachspielen: \`npm run probe:gespraech -- ${seed}-${seed} <Ordner> lauf\``, ""];
    // Besetzt wie im Spiel: Fall für Fall, ohne die, die frühere Urteile gekostet haben.
    const planner = runPlanner(village, seed);
    for (let c = planner.next(); c !== null; c = c.index < RUN_CASES ? planner.next(carry) : null) {
      const victim = c.cast.participants.find((p) => p.role === "victim")?.id;
      const t = transcribe(c.before, c.cast, bank, seed * 10 + c.index, { carry, accuse: true });
      // Der Ruf bleibt stehen: die Mitschrift spielt nur Gespräche, und ein angeschlagener Ruf beendete spätere Fälle nach zwei Fragen.
      carry = { ...t.carry, standing: 0 };
      parts.push(`## Fall ${c.index}: ${village.villagers.find((v) => v.id === victim)?.name ?? "?"}`, "", ...t.carried.map((x) => `> _${x}_`), ...(t.carried.length > 0 ? [""] : []), ...t.talks.map((x) => talkMarkdown(x, notes === "alles")), ...(t.verdict !== undefined ? [`> _Anklage: ${t.verdict}_`, ""] : []));
    }
    writeFileSync(`${dir}/seed-${seed}-lauf.md`, parts.join("\n"));
    files++;
    continue;
  }
  const run = generateRun(village, seed, { bank });
  const c = run.cases.find((x) => x.index === Number(which)) ?? run.cases[0]!;
  const victim = c.cast.participants.find((p) => p.role === "victim")?.id;
  const vname = village.villagers.find((v) => v.id === victim)?.name ?? "?";
  const t = transcribe(c.before, c.cast, bank, seed);
  const head = [`# Seed ${seed}, Fall ${c.index}: ${vname}`, "", `${t.talks.length} Gespräche, ${t.talks.reduce((n, x) => n + x.lines.filter((l) => l.kind !== "notiz").length, 0)} Zeilen. Züge: ${Object.entries(t.moves).map(([k, n]) => `${k} ${n}`).join(", ")}.`, "", `Nachspielen: \`npm run probe:gespraech -- ${seed}-${seed} <Ordner> ${c.index}\``, ""];
  writeFileSync(`${dir}/seed-${seed}-fall-${c.index}.md`, [...head, ...t.talks.map((x) => talkMarkdown(x, notes === "alles"))].join("\n"));
  files++;
}
console.log(`${files} Mitschriften nach ${dir}/`);
