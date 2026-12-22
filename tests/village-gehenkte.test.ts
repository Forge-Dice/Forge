import { describe, expect, it } from "vitest";
import { hagsend } from "../src/village/hagsend.ts";
import { carryOut, ofAge, startInvestigation, step, type Carry } from "../src/village/investigation.ts";
import { planRun, RUN_CASES, runPlanner } from "../src/village/plan.ts";
import { defaultBank } from "../src/village/voice/bank-files.ts";

// Gesprächs-Mitschriften 2026-12-22: Gehenkte kamen in späteren Fällen als Opfer, Zeugen und Verdächtige wieder.
const bank = defaultBank();
const village = hagsend();

describe("Gehenkte bleiben tot", () => {
  it("whoever a verdict takes out of the village is in no later case", () => {
    let taken = 0;
    let changed = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const planner = runPlanner(village, seed);
      const plain = planRun(village, seed);
      let carry: Carry | undefined;
      const out = new Set<string>();
      for (let i = 0; i < RUN_CASES; i++) {
        const c = planner.next(carry)!;
        for (const p of c.cast.participants) expect(out.has(p.id)).toBe(false);
        for (const t of c.evidence.traces) for (const r of t.readBy) expect(out.has(r)).toBe(false);
        for (const id of out) expect(c.before.villagers.find((v) => v.id === id)!.status).not.toBe("alive");
        if (JSON.stringify(c.cast.participants) !== JSON.stringify(plain.cases[i]!.cast.participants)) changed++;
        const s = startInvestigation(c.before, c.cast, bank, carry !== undefined ? { carry } : {});
        for (let k = 0; k < 8; k++) step(s, { kind: "scout" });
        // Abwechselnd den Täter und einen Unschuldigen anklagen.
        const lead = c.cast.participants.find((p) => p.culpritRole === "direct_actor")!.id;
        const other = s.evidence.suspects.find((x) => s.known.has(x) && x !== lead && ofAge(s, x))!;
        step(s, { kind: "accuse", who: i % 2 === 0 && s.known.has(lead) ? lead : other, church: false });
        carry = { ...carryOut(s), over: null };
        for (const id of [...carry.dead, ...(carry.gone ?? []).map((g) => g.id)]) out.add(id);
      }
      taken += out.size;
    }
    expect(taken).toBeGreaterThan(5);
    expect(changed).toBeGreaterThan(0);
  }, 20_000);

  it("without any toll the planner gives the cases of planRun", () => {
    const planner = runPlanner(village, 3);
    expect(planRun(village, 3).cases.map((c) => c.cast)).toEqual(Array.from({ length: RUN_CASES }, () => planner.next({ dead: [] })!.cast));
  });
});
