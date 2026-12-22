import { describe, expect, it } from "vitest";
import { hagsend } from "../src/village/hagsend.ts";
import { generateRun } from "../src/village/run.ts";
import { defaultBank } from "../src/village/voice/bank-files.ts";
import { generateEvidence, inWindow } from "../src/village/evidence.ts";
import { playBot } from "../src/village/balance.ts";
import { CULPRIT_GRACE, RIVAL_EVENING, schwereOf } from "../src/village/schwere.ts";
import { encodeInvestigation, decodeInvestigation, startInvestigation, step } from "../src/village/investigation.ts";

const bank = defaultBank();
const village = hagsend();
const cases = [1, 2, 3, 4, 5, 6].flatMap((seed) => [...generateRun(village, seed, { bank }).cases]);

describe("Tatzeit und Fallschwere", () => {
  it("names the crime's hour in the report; crime traces fall into it, most side traces do not", () => {
    let side = 0;
    let sideOut = 0;
    for (const c of cases) {
      const e = generateEvidence(c.before, c.cast);
      expect(e.report.text).toMatch(/Passiert sein muss es in der Nacht, zwischen/);
      const from = e.report.hour!;
      for (const t of e.traces) {
        if (t.hour === null || t.hour === undefined) continue;
        if (t.source.kind === "crime") expect(inWindow(from, t.hour)).toBe(true);
        else (side++, inWindow(from, t.hour) || sideOut++);
        expect(t.reading).toMatch(/Uhr|Mitternacht/);
      }
    }
    expect(sideOut / side).toBeGreaterThan(0.6);
  });

  it("grades every case and gives the rival and the culprit more time for a harder one", () => {
    const grades = new Set<string>();
    for (const c of cases.slice(0, 15)) {
      const s = startInvestigation(c.before, c.cast, bank, { rival: "Silas Fenwick" });
      const g = schwereOf(s.evidence).grade;
      grades.add(g);
      expect(s.schwere).toBe(g);
      expect(s.rivalEvening).toBe(RIVAL_EVENING[g]);
    }
    expect(grades.size).toBeGreaterThan(1);
    expect(RIVAL_EVENING.leicht).toBeLessThan(RIVAL_EVENING.schwer);
    expect(CULPRIT_GRACE.leicht).toBeLessThan(CULPRIT_GRACE.schwer);
  });

  it("stays awake until the night of the dead and encodes it", () => {
    const c = cases.find((x) => generateEvidence(x.before, x.cast).places.some((p) => p.id === "totennacht"))!;
    const s = startInvestigation(c.before, c.cast, bank);
    step(s, { kind: "wait", until: "night" });
    expect(s.t % 1440).toBe(22 * 60);
    expect(decodeInvestigation(encodeInvestigation([{ kind: "wait", until: "night" }]))).toEqual([{ kind: "wait", until: "night" }]);
  });

  it("the play bot solves most cases with only what the page shows", () => {
    const results = cases.slice(0, 20).map((c) => playBot(c.before, c.cast, bank, { questions: 2 }));
    const right = results.filter((r) => r.right).length;
    expect(right).toBeGreaterThanOrEqual(9);
  });
});
