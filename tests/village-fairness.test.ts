import { describe, expect, it } from "vitest";
import { fitLines, looksOf } from "../src/village/angebot.ts";
import { hagsend } from "../src/village/hagsend.ts";
import { inWindow } from "../src/village/evidence.ts";
import { startInvestigation, step } from "../src/village/investigation.ts";
import { confirmOf, contradicts, nightOf, offHour, sawOf } from "../src/village/nacht.ts";
import { generateRun, type RunCase } from "../src/village/run.ts";
import { caseAgainst, courtOf, hold, weigher } from "../src/village/trial.ts";
import { defaultBank } from "../src/village/voice/bank-files.ts";

// Fairness (Seb 2026-12-27): Ein aufmerksamer Spieler kann jeden Fall lösen, ohne dass ein einzelner Hinweis reicht.
const bank = defaultBank();
const village = hagsend();
const cases: RunCase[] = Array.from({ length: 24 }, (_, i) => [...generateRun(village, i + 900, { bank }).cases]).flat();
const leadOf = (c: RunCase) => c.cast.participants.find((p) => p.culpritRole === "direct_actor")!.id as string;
const person = (c: RunCase, id: string) => c.before.villagers.find((v) => v.id === id)!;
const culprits = (c: RunCase) => new Set(c.cast.participants.filter((p) => p.role === "culprit").map((p) => p.id as string));

describe("Tatnacht", () => {
  const broken = (c: RunCase, id: string) => {
    const n = nightOf(c.before, c.cast);
    const claim = n.stays.get(id)!.claim;
    return [...n.stays].some(([w, x]) => {
      if (w === id || x.lies) return false;
      const t = confirmOf(n, w, id);
      return t !== null && !offHour(n, t) && contradicts(claim, t) === true;
    });
  };

  it("lässt die Lüge des Täters von jemandem widerlegen, der nicht selbst lügt", () => {
    const never = cases.filter((c) => !broken(c, leadOf(c)));
    expect(never.length).toBeLessThanOrEqual(1);
  });

  it("macht ein geplatztes Alibi nicht zum sicheren Zeichen: oft bleibt auch ein Unschuldiger übrig, den keiner woanders sah", () => {
    const others = cases.filter((c) => {
      const n = nightOf(c.before, c.cast);
      const cul = culprits(c);
      return [...n.stays].some(([id, x]) => !cul.has(id) && x.lies && broken(c, id) && ![...n.stays.keys()].some((w) => w !== id && sawOf(n, w).some((y) => y.who === id && y.t.kind === "there")));
    });
    expect(others.length / cases.length).toBeGreaterThan(0.35);
  });
});

describe("Spuren", () => {
  it("nennt zu Merkmalen, die man niemandem ansieht, jemanden, der Namen dazu weiß", () => {
    for (const c of cases) {
      for (const t of startInvestigation(c.before, c.cast, bank).evidence.traces) {
        if (/^(capable|has:killed|motive|trade|touch|sect)/.test(t.feature)) expect(t.readBy.length, `${c.cast.seed} ${t.feature} ${t.place}`).toBeGreaterThan(0);
      }
    }
  });

  it("belastet selten einen Unschuldigen zur Tatzeit so stark wie den Täter", () => {
    const astray = cases.filter((c) => {
      const e = startInvestigation(c.before, c.cast, bank).evidence;
      const load = (id: string) => e.traces.filter((t) => (t.hour == null || inWindow(e.report.hour!, t.hour)) && t.pointsTo.includes(id)).reduce((a, t) => a + t.weight / Math.sqrt(t.pointsTo.length), 0);
      const cul = culprits(c);
      return e.suspects.some((id) => !cul.has(id) && load(id) >= load(leadOf(c)));
    });
    expect(astray.length / cases.length).toBeLessThan(0.05);
  });

  it("legt im Lauf eines Runs mehr falsche Fährten zur Tatzeit", () => {
    const atHour = (index: number) => {
      const some = cases.filter((c) => c.index === index).map((c) => startInvestigation(c.before, c.cast, bank).evidence);
      const side = some.flatMap((e) => e.traces.filter((t) => t.source.kind === "secret").map((t) => t.hour == null || inWindow(e.report.hour!, t.hour)));
      return side.filter(Boolean).length / side.length;
    };
    expect(atHour(5)).toBeGreaterThan(atHour(1) + 0.1);
  });

  it("lässt den Täter nie die letzte Spur einer Kette vernichten", () => {
    let gone = 0;
    for (const c of cases) {
      const s = startInvestigation(c.before, c.cast, bank);
      for (let i = 0; i < 4 && s.ended === null; i++) {
        s.heat = 2;
        s.fear = 0;
        step(s, { kind: "wait", until: i % 2 === 0 ? "evening" : "sleep" });
      }
      for (const id of s.destroyed) {
        const t = s.evidence.traces.find((x) => x.id === id)!;
        gone++;
        expect(s.evidence.traces.some((o) => o.id !== id && o.chain === t.chain && !s.destroyed.has(o.id))).toBe(true);
      }
    }
    expect(gone).toBeGreaterThan(5);
  });
});

describe("Notizbuch", () => {
  it("führt je Person die Spuren zusammen, aber nur die gedeuteten", () => {
    const c = cases.find((x) => startInvestigation(x.before, x.cast, bank).evidence.traces.some((t) => t.place === "tatort" && t.readBy.length > 0))!;
    const s = startInvestigation(c.before, c.cast, bank);
    step(s, { kind: "search", place: "tatort" });
    const t = s.evidence.traces.find((x) => s.found.has(x.id) && x.readBy.length > 0)!;
    const has = (id: string) => fitLines(s, id).some((l) => l.trace.id === t.id);
    expect(t.pointsTo.some(has)).toBe(false);
    step(s, { kind: "read", trace: t.id, reader: t.readBy[0]! });
    const names = s.readings.get(t.id)!.names;
    for (const id of s.evidence.suspects) expect(has(id)).toBe(names.includes(id));
  });

  it("zeigt, was man jemandem ansieht", () => {
    const v = village.villagers.find((x) => x.heartpieces.some((h) => h.kind === "animal"))!;
    expect(looksOf(v)).toMatch(/gekleidet · hängt an einem Tier/);
  });
});

describe("Gericht", () => {
  it("warnt vor der Anklage, wenn die Waage den Angeklagten schonen wird", () => {
    let warned = 0;
    for (const c of cases) {
      const s = startInvestigation(c.before, c.cast, bank);
      const who = person(c, leadOf(c));
      if (courtOf(who) !== "waage" || weigher(s, who.id) === undefined) continue;
      s.verhoer.confessed.add(who.id);
      const text = caseAgainst(s, who.id, false).text;
      const spared = /schont seine Schuldner/.test(text);
      expect(hold(s, who.id, false).convicted).toBe(!spared);
      if (spared) warned++;
    }
    expect(warned).toBeGreaterThan(0);
  });
});
