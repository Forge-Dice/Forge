import { playBot } from "./balance.ts";
import { runCalendar } from "./clock.ts";
import { finaleView, NEED, type FinaleView } from "./finale.ts";
import { hagsend } from "./hagsend.ts";
import { carryOut, FRESH_CARRY, step, type Carry, type InvestigationState } from "./investigation.ts";
import { runPlanner, RUN_CASES } from "./plan.ts";
import { plotSectOf } from "./plot.ts";
import { defaultBank } from "./voice/bank-files.ts";

// npm run probe:finale -- [Seeds=20] [ab=erster Seed] [rival] [melden] [v]: plays whole runs with the bot, each
// case cast after the verdicts of the last, up to the final report. `melden` reports the right sect
// from two fragments on (a player who reads them), `v` prints every night in full.
const n = Number(process.argv[2] ?? 20);
const from = Number(process.argv.find((a) => a.startsWith("ab="))?.slice(3) ?? 1);
const rival = process.argv.includes("rival") ? "Silas Fenwick" : null;
const reports = process.argv.includes("melden");
const verbose = process.argv.includes("v");
const bank = defaultBank();
const tally = new Map<string, number>();
const count = (k: string) => tally.set(k, (tally.get(k) ?? 0) + 1);

const view = (s: InvestigationState): FinaleView => finaleView(s, carryOut(s))!;
const choose = (s: InvestigationState, choice: string) => void step(s, { kind: "night", choice });

for (let seed = from; seed < from + n; seed++) {
  const planner = runPlanner(hagsend(), seed);
  const cal = runCalendar(seed, RUN_CASES);
  let carry: Carry = FRESH_CARRY;
  let last: InvestigationState | null = null;
  for (let i = 1; i <= RUN_CASES; i++) {
    const c = planner.next(carry);
    if (c === null) break;
    if (reports && carry.named == null && (carry.plotFound?.length ?? 0) >= 2) carry = { ...carry, named: plotSectOf(seed) };
    last = playBot(c.before, c.cast, bank, { rival, questions: 3, start: { runDay: cal.startDays[i - 1] ?? 0, moonAge: cal.moonAge, carry, plot: { sect: plotSectOf(seed), caseIndex: i, cases: RUN_CASES } } }).state;
    carry = carryOut(last);
    if (last.ended?.kind === "murdered") break;
  }
  if (last === null || last.night === null || last.finale !== null) {
    count("Run vor dem Finale vorbei");
    continue;
  }
  const s = last;
  // Ohne Bruchstücke rät der Bot, sonst liest er sie richtig.
  choose(s, `ort-${(s.plotFound.length > 0 ? plotSectOf(seed) : "sect:waage").slice(5)}`);
  const mates = view(s).options;
  choose(s, mates[seed % mates.length]!.choice);
  const v = view(s);
  const open = v.options.filter((o) => o.blocked === null).map((o) => o.choice);
  count(`Stärke ${v.strength!.total >= NEED ? "reicht" : v.strength!.total >= NEED - 2 ? "knapp" : "zu wenig"}`);
  count(`Bruchstücke ${s.plotFound.length}`);
  for (const o of open) count(`möglich: ${o}`);
  // Reicht es nicht, versucht er es anders.
  choose(s, v.strength!.total >= NEED - 2 ? "halt" : open.includes("wandel") ? "wandel" : seed % 2 === 0 && open.includes("dabei") ? "dabei" : "halt");
  count(`Ende: ${s.finale}${s.night!.lost !== null ? ", Begleiter tot" : ""}${s.night!.dead ? ", Ermittler tot" : ""}`);
  if (verbose) {
    const end = view(s);
    console.log(`\n=== Run ${seed} (${plotSectOf(seed)}) ===\n${end.lines.join("\n")}\n[${v.strength!.total}/${v.strength!.need}] ${v.strength!.factors.map((f) => `${f.value} ${f.label}`).join(" | ")}\n${v.options.map((o) => `${o.choice}: ${o.blocked ?? "möglich"}`).join(" | ")}\n--- Bericht\n${end.report!.cases.join("\n")}\n${end.report!.finale}\n${end.report!.verdict}\n${end.report!.left ?? ""}`);
  }
}
console.log(`\n${n} Runs`);
for (const [k, x] of [...tally].sort()) console.log(`${k}: ${x}`);
