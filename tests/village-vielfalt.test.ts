import { describe, expect, it } from "vitest";
import { motivesOf } from "../src/village/casting.ts";
import { hagsend } from "../src/village/hagsend.ts";
import { MURDER_PLACES } from "../src/village/meldung.ts";
import { planRun } from "../src/village/plan.ts";
import { generateRun } from "../src/village/run.ts";
import { defaultBank } from "../src/village/voice/bank-files.ts";

// Seb 2026-12-18: Fall 1 und der erste Kontakt waren über die Seeds viel zu gleich (Hosea in 7 von 10 Runs).
const village = hagsend();
const plans = Array.from({ length: 60 }, (_, i) => planRun(village, i + 1));
const all = plans.flatMap((p) => p.cases);
const first = plans.map((p) => p.cases[0]!);

const topShare = (rows: typeof all, of: (c: (typeof all)[number]) => readonly string[]) => {
  const count = new Map<string, number>();
  for (const c of rows) for (const x of new Set(of(c))) count.set(x, (count.get(x) ?? 0) + 1);
  return Math.max(...count.values()) / rows.length;
};

describe("Abwechslung über Runs und Fälle", () => {
  it("no person, crime, reason or chain dominates the first case", () => {
    expect(topShare(first, (c) => c.cast.participants.map((p) => p.id))).toBeLessThan(0.25);
    expect(topShare(first, (c) => c.evidence.report.known)).toBeLessThan(0.12);
    expect(topShare(first, (c) => [c.cast.crime])).toBeLessThan(0.45);
    expect(topShare(all, (c) => [c.cast.motive.kind])).toBeLessThan(0.3);
    expect(topShare(all, (c) => c.evidence.chains.map((x) => x.feature))).toBeLessThan(0.25);
  });

  it("no crime comes twice in a row or three times in a run, and no murder place twice", () => {
    for (const p of plans) {
      const crimes = p.cases.map((c) => c.cast.crime);
      crimes.forEach((c, i) => expect(c).not.toBe(crimes[i - 1]));
      for (const c of crimes) expect(crimes.filter((x) => x === c).length).toBeLessThanOrEqual(2);
      const places = p.cases.map((c) => c.evidence.report.place).filter((x) => MURDER_PLACES.includes(x));
      expect(new Set(places).size).toBe(places.length);
    }
  });

  it("has at most one anchor figure per case", () => {
    const anchors = new Set<string>(village.villagers.filter((v) => v.tier === "anchor").map((v) => v.id));
    for (const c of all) expect(c.cast.participants.filter((p) => anchors.has(p.id)).length).toBeLessThanOrEqual(1);
  });

  it("gives every culprit a reason that the register backs, or none at all", () => {
    for (const c of all) {
      const who = (role: string) => c.before.villagers.find((v) => v.id === c.cast.participants.find((p) => p.role === role && p.culpritRole !== "planner" && p.culpritRole !== "facilitator")!.id)!;
      if (c.cast.motive.kind === "chance") continue;
      expect(motivesOf(c.before, who("culprit"), who("victim"))).toContainEqual(c.cast.motive);
    }
  });

  it("opens cases in many ways and never with a gap in the sentence", () => {
    const names = [...village.villagers].map((v) => v.name).sort((a, b) => b.length - a.length);
    const forms = new Set(all.map((c) => names.reduce((t, n) => t.replaceAll(n, "X"), c.evidence.report.text.split(" Passiert sein")[0]!)));
    expect(forms.size).toBeGreaterThan(100);
    for (const c of all) expect(c.evidence.report.text).not.toMatch(/undefined|null|\s\s|\.\./);
  });

  it("plans the same cases the run plays", () => {
    const run = generateRun(village, 4, { bank: defaultBank() });
    expect(run.cases.map((c) => c.cast)).toEqual(plans[3]!.cases.map((c) => c.cast));
  });
});
