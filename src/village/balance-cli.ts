import { hagsend } from "./hagsend.ts";
import { generateRun } from "./run.ts";
import { defaultBank } from "./voice/bank-files.ts";
import { generateEvidence } from "./evidence.ts";
import { oracleHours, playBot } from "./balance.ts";
import { startInvestigation } from "./investigation.ts";

// npm run probe:schwere -- [Seeds=20] [rival] [ab=erster Seed] [q=Fragen je Person] [nacht=auch nach der Nacht fragen]: plays every case of N runs with the bot and prints how hard they are.
const n = Number(process.argv[2] ?? 20);
const from = Number(process.argv.find((a) => a.startsWith("ab="))?.slice(3) ?? 1);
const withRival = process.argv.includes("rival");
const questions = Number(process.argv.find((a) => a.startsWith("q="))?.slice(2) ?? 0);
const night = process.argv.includes("nacht");
const bank = defaultBank();
const village = hagsend();
const rows: { seed: number; i: number; sus: number; chains: number; oracle: number; end: string; right: boolean; hours: number; deadline: number; rivalH: number; temp: string }[] = [];
for (let seed = from; seed < from + n; seed++) {
  const run = generateRun(village, seed, { bank });
  for (const c of run.cases) {
    const e = generateEvidence(c.before, c.cast);
    const culprits = c.cast.participants.filter((p) => p.role === "culprit").map((p) => p.id as string);
    const s0 = startInvestigation(c.before, c.cast, bank, { rival: withRival ? "Rivale" : null });
    const r = playBot(c.before, c.cast, bank, { rival: withRival ? "Rivale" : null, questions, night });
    const lead = c.before.villagers.find((v) => v.id === (c.cast.participants.find((p) => p.role === "culprit" && p.culpritRole === "direct_actor")?.id ?? culprits[0]))!;
    rows.push({ seed, i: c.index, sus: e.suspects.length, chains: e.chains.length, oracle: oracleHours(e, culprits), end: r.end, right: r.right, hours: r.hours, deadline: Math.round((s0.deadline - 420) / 6) / 10, rivalH: Math.round(((s0 as any).rivalAt ?? 2640) - 420) / 60, temp: lead.temperament });
  }
}
const pct = (k: number) => `${Math.round((100 * k) / rows.length)}%`;
const by = (f: (r: (typeof rows)[number]) => string) => {
  const m = new Map<string, number>();
  for (const r of rows) m.set(f(r), (m.get(f(r)) ?? 0) + 1);
  return [...m].sort().map(([k, v]) => `${k}:${v}`).join("  ");
};
if (process.argv.includes("v")) for (const r of rows) console.log(JSON.stringify(r));
console.log(`${rows.length} Fälle, Rivale ${withRival ? "an" : "aus"}`);
console.log(`Ende: ${by((r) => (r.end === "verdict" ? (r.right ? "richtig" : "falsch") : r.end))}`);
console.log(`gelöst (richtig): ${pct(rows.filter((r) => r.end === "verdict" && r.right).length)}`);
console.log(`Orakel-Stunden: ${by((r) => (r.oracle === Infinity ? "nie" : r.oracle < 4 ? "<4" : r.oracle < 12 ? "4-12" : r.oracle < 30 ? "12-30" : "30+"))}`);
console.log(`Bot-Stunden: ${by((r) => (r.hours < 12 ? "<12" : r.hours < 36 ? "12-36" : r.hours < 60 ? "36-60" : "60+"))}`);
console.log(`Verdächtige: ${by((r) => String(r.sus).padStart(2, "0"))}`);
console.log(`Täterfrist (h): ${by((r) => `${r.temp}=${r.deadline}`)}`);
