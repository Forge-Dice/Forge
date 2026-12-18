import { describe, expect, it } from "vitest";
import { hagsend } from "../src/village/hagsend.ts";
import { generateRun } from "../src/village/run.ts";
import { defaultBank } from "../src/village/voice/bank-files.ts";
import { featuresOf, generateEvidence } from "../src/village/evidence.ts";
import { TRADE_GROUPS } from "../src/village/spurarten.ts";

const village = hagsend();
const alive = village.villagers.filter((v) => v.status === "alive");

describe("Spurarten (Seb 2026-12-18: nicht immer Mehl, Schloss und Fußabdruck)", () => {
  it("jedes Merkmal hat jeden Ort höchstens einmal (Schlüssel für spuren.json)", () => {
    for (const f of featuresOf(village, village.villagers.slice(0, 1))) {
      const places = f.variants.map((v) => v.place);
      expect(new Set(places).size, f.id).toBe(places.length);
    }
  });

  it("jede Berufsgruppe hat genug Leute, und für jede Spur gibt es jemanden, der sie deuten kann", () => {
    for (const [id, re] of Object.entries(TRADE_GROUPS)) expect(alive.filter((v) => re.test(v.trade)).length, id).toBeGreaterThanOrEqual(8);
    for (const f of featuresOf(village, village.villagers.slice(0, 1)))
      for (const v of f.variants) if (v.readers instanceof RegExp) expect(alive.some((x) => (v.readers as RegExp).test(x.trade)), `${f.id}@${v.place}`).toBe(true);
  });

  it("über 20 Runs: kein Merkmal trägt mehr als ein Achtel der Täterspuren, Gerede höchstens ein Fünftel", () => {
    const bank = defaultBank();
    const byFeature = new Map<string, number>();
    let crime = 0;
    let all = 0;
    let gossip = 0;
    for (let seed = 1; seed <= 20; seed++)
      for (const c of generateRun(village, seed, { bank }).cases) {
        const e = generateEvidence(c.before, c.cast);
        expect(e.problems, `Seed ${seed} Fall ${c.index}`).toEqual([]);
        for (const t of e.traces) {
          all++;
          if (t.kind === "statement") gossip++;
          if (t.source.kind !== "crime" || t.place === "totennacht") continue;
          crime++;
          byFeature.set(t.feature, (byFeature.get(t.feature) ?? 0) + 1);
        }
      }
    for (const [f, n] of byFeature) expect(n / crime, f).toBeLessThan(1 / 8);
    expect(gossip / all).toBeLessThan(0.2);
    expect(byFeature.size).toBeGreaterThanOrEqual(25);
  }, 30_000);
});
