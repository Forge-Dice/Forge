import { writeFileSync } from "node:fs";
import { hagsend } from "../hagsend.ts";
import { generateRun } from "../run.ts";
import { aboutTargets, act, canReply, QUESTIONS, REPLY_DE, startInterrogation, type Action } from "../interrogation.ts";
import { formalAddress } from "./voice.ts";
import { defaultBank } from "./bank-files.ts";

// Verhör-Probe: plays every question with every person of many cases and writes each exchange as
// one JSON line, so a reviewer (GPT Work, docs/codex/06-textpruefung.md) can check whether the
// answer fits the question. Usage: npm run probe:verhoer -- [seeds, default 1-20] [out file]
//   npm run probe:verhoer -- 1-50 verhoer-probe.jsonl

const [range = "1-20", out = "verhoer-probe.jsonl"] = process.argv.slice(2);
const [from, to] = range.split("-").map(Number) as [number, number];
const bank = defaultBank();
const village = hagsend();
const name = (id: string) => village.villagers.find((v) => v.id === id)?.name ?? id;
const lines: string[] = [];
const flags: Record<string, number> = {};
const flag = (f: string) => (flags[f] = (flags[f] ?? 0) + 1);

for (let seed = from; seed <= (to ?? from); seed++) {
  for (const c of generateRun(village, seed, { bank }).cases) {
    const s = startInterrogation(c.before, c.cast, bank);
    const seen = new Map<string, string>();
    for (const who of s.reactions.keys()) {
      s.patience.set(who, 99);
      const role = c.cast.participants.find((p) => p.id === who)!;
      const asks: Action[] = [
        { kind: "ask", who, occasion: "greeting" },
        ...QUESTIONS.filter((q) => q !== "about_person").map((occasion) => ({ kind: "ask", who, occasion }) as Action),
        ...aboutTargets(s, who).map((t) => ({ kind: "ask", who, occasion: "about_person", about: t }) as Action),
      ];
      for (const a of asks) {
        for (const again of [false, true]) {
          const e = act(s, a);
          const ans = e.answer;
          const question = a.kind === "ask" ? (a.occasion === "about_person" && a.about ? `Was hältst du von ${name(a.about)}?` : a.occasion) : "";
          const issues: string[] = [];
          if (ans?.blockId === null) issues.push("NO_BLOCK");
          if (formalAddress(e.text, ans?.blockId?.startsWith("figur.") === true)) issues.push("FORMAL");
          if (a.kind === "ask" && a.about !== undefined && ans?.stance === "truth" && !e.text.includes(ans.facts?.Person ?? "")) issues.push("PERSON_MISSING");
          if (ans?.blockId && ans.blockId !== "standardluege" && seen.has(ans.blockId) && seen.get(ans.blockId) !== who) issues.push("SAME_BLOCK_OTHER_SPEAKER");
          if (ans?.blockId) seen.set(ans.blockId, who);
          issues.forEach(flag);
          lines.push(JSON.stringify({ seed, case: c.index, speaker: name(who), role: role.role, feeling: s.reactions.get(who)!.feeling, question, again, stance: ans?.stance ?? null, toward: ans?.toward ?? null, blockId: ans?.blockId ?? null, answer: e.text, closing: e.closing ?? null, notes: e.effects, issues }));
          if (canReply(s, who)) {
            const r = act(s, { kind: "reply", who, how: "ehrlich" });
            lines.push(JSON.stringify({ seed, case: c.index, speaker: name(who), role: role.role, question: REPLY_DE.ehrlich.say, again: false, stance: r.answer?.stance ?? null, blockId: r.answer?.blockId ?? null, answer: r.text, notes: r.effects, issues: [] }));
          }
          if (a.kind === "ask" && a.occasion === "greeting") break;
        }
      }
    }
  }
}
writeFileSync(out, `${lines.join("\n")}\n`);
console.log(`${lines.length} Wechsel nach ${out}`, flags);
