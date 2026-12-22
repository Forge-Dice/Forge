import { describe, expect, it } from "vitest";
import { HAGSEND_INPUT, hagsend } from "../src/village/hagsend.ts";
import { checkVillage } from "../src/village/check.ts";
import { castCase, type Cast } from "../src/village/casting.ts";
import { applyOutcome } from "../src/village/outcome.ts";
import { parseVillage, type VillageInput, type VillagerId } from "../src/village/register.ts";
import { createWebHandler } from "../src/play/web.ts";

const clone = (): VillageInput => structuredClone(HAGSEND_INPUT);
const codes = (input: VillageInput) => checkVillage(parseVillage(input)).findings.filter((f) => f.severity === "error").map((f) => f.code);

describe("Hagsend register", () => {
  it("parses and breaks no village rule", () => {
    const report = checkVillage(hagsend());
    expect(report.findings.filter((f) => f.severity === "error")).toEqual([]);
    expect(report.ok).toBe(true);
    // Codex schreibt das Dorf laufend weiter: nur festhalten, was nicht schrumpfen darf.
    expect(report.stats.people).toBeGreaterThanOrEqual(8);
    expect(report.stats.anchors).toBe(3);
    expect(report.stats.haveKilled).toBeGreaterThanOrEqual(3);
  });

  it("warns about what a village still lacks", () => {
    const input = clone();
    input.villagers = input.villagers.filter((v) => v.age >= 18);
    const warnings = checkVillage(parseVillage(input)).findings.map((f) => f.code);
    expect(warnings).toContain("NO_YOUNG");
    if (input.villagers.length < 200) expect(warnings).toContain("VILLAGE_SIZE");
  });

  it("starts everyone suspicious of the investigator, hostile to enemies and loyal to the protected", () => {
    for (const v of hagsend().villagers) {
      expect(v.trust.investigator).toBeLessThan(0);
      // Hate and protect the same person (a father and his son) is allowed: then loyalty wins.
      for (const f of v.feuds) if (!v.protects.some((p) => p.who === f.with)) expect(v.trust.villagers[f.with]).toBeLessThan(0);
      for (const p of v.protects) expect(v.trust.villagers[p.who]).toBeGreaterThan(0);
    }
  });
});

describe("village rules check", () => {
  it("rejects a villager without secret, enemy or protected person", () => {
    const input = clone();
    const v = input.villagers[3]!;
    v.secrets = [];
    v.feuds = [];
    v.protects = [];
    expect(codes(input)).toEqual(expect.arrayContaining(["NO_SECRET", "LIE_PROTECTS_NOTHING", "NO_FEUD", "NO_PROTECTED"]));
  });

  it("rejects a forbidden 0815 sentence, even with other punctuation", () => {
    const input = clone();
    input.villagers[0]!.voice.sampleLines.push("Ich habe NICHTS gesehen!");
    expect(codes(input)).toContain("FORBIDDEN_PHRASE");
  });

  it("rejects a quirk used twice and unknown references", () => {
    const input = clone();
    input.villagers[1]!.quirks = [...input.villagers[0]!.quirks];
    input.villagers[2]!.feuds = [{ with: "villager:niemand", cause: "Erfunden." }];
    expect(codes(input)).toEqual(expect.arrayContaining(["DUPLICATE_QUIRK", "UNKNOWN_PERSON"]));
  });

  it("never lets a child be capable of a crime", () => {
    const input = clone();
    input.villagers.find((v) => v.capableOf.length > 0)!.age = 11;
    expect(codes(input)).toContain("CHILD_CAPABLE");
  });

  it("caps a trade at five", () => {
    const input = clone();
    for (const v of input.villagers.slice(0, 6)) v.trade = "Torfstecher";
    expect(codes(input)).toContain("TRADE_TOO_COMMON");
  });
});

describe("casting", () => {
  const village = hagsend();
  const casts: Cast[] = [];
  for (let seed = 1; seed <= 300; seed++) {
    const r = castCase(village, seed);
    if (r.ok) casts.push(r.cast);
  }

  it("casts a case for every seed", () => expect(casts).toHaveLength(300));

  it("is deterministic per seed", () => expect(castCase(village, 42)).toEqual(castCase(village, 42)));

  it("never makes an anchor culprit or victim, and culprits are capable", () => {
    for (const c of casts) {
      for (const p of c.participants) {
        const v = village.villagers.find((x) => x.id === p.id)!;
        // Anker sind nie Täter und nie Opfer, nur ihr Herzstück darf getroffen werden.
        if (p.role === "culprit" || (p.role === "victim" && c.crime !== "heartpiece")) expect(v.tier).not.toBe("anchor");
        if (p.role === "culprit") expect(v.capableOf.length).toBeGreaterThan(0);
      }
    }
  });

  it("uses a supernatural-touched culprit for every non-ordinary case, in a mixed one also a sect member", () => {
    for (const c of casts.filter((x) => x.mechanism !== "ordinary")) {
      const lead = village.villagers.find((v) => v.id === c.participants.find((p) => p.culpritRole === "direct_actor")!.id)!;
      expect(lead.supernatural !== "none" || lead.capableOf.includes("curse") || (c.mechanism === "mixed" && lead.sect !== null)).toBe(true);
    }
  });

  it("has each person at most once and keeps the rule of two-thirds liars", () => {
    for (const c of casts) {
      const ids = c.participants.map((p) => p.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(c.problems).toEqual([]);
      expect(c.liarShare).toBeGreaterThanOrEqual(2 / 3);
    }
  });

  it("covers all three mechanisms and several crimes", () => {
    expect(new Set(casts.map((c) => c.mechanism)).size).toBe(3);
    expect(new Set(casts.map((c) => c.crime)).size).toBeGreaterThanOrEqual(3);
    expect(casts.some((c) => c.participants.filter((p) => p.role === "culprit").length === 2)).toBe(true);
  });
});

describe("write-back", () => {
  const village = hagsend();
  const murder = (() => {
    for (let seed = 1; ; seed++) {
      const r = castCase(village, seed);
      if (r.ok && r.cast.crime === "murder" && r.cast.participants.filter((p) => p.role === "culprit").length === 1) return r.cast;
    }
  })();
  const culprit = murder.participants.find((p) => p.role === "culprit")!.id;
  const victim = murder.participants.find((p) => p.role === "victim")!.id;
  const innocent = murder.participants.find((p) => p.role === "involved")!.id;
  const status = (v: ReturnType<typeof hagsend>, id: VillagerId) => v.villagers.find((x) => x.id === id)!.status;

  it("hangs the culprit on a correct accusation and kills the victim", () => {
    const out = applyOutcome(village, murder, [culprit]);
    expect(out.correct).toBe(true);
    expect(status(out.village, culprit)).toBe("dead");
    expect(status(out.village, victim)).toBe("dead");
    expect(out.changes.length).toBeGreaterThanOrEqual(3);
    expect(out.village.history).toHaveLength(1);
  });

  it("hangs an innocent on a wrong accusation; the culprit stays and remembers", () => {
    const out = applyOutcome(village, murder, [innocent]);
    expect(out.correct).toBe(false);
    expect(status(out.village, innocent)).toBe("dead");
    expect(status(out.village, culprit)).toBe("alive");
    expect(out.village.villagers.find((v) => v.id === culprit)!.memories[0]!.caseId).toBe(murder.caseId);
  });

  it("keeps the lie a participant told in memory and leaves the old state untouched", () => {
    const out = applyOutcome(village, murder, [culprit]);
    const liar = murder.participants.find((p) => p.role === "involved" && p.lie !== null)!;
    const v = out.village.villagers.find((x) => x.id === liar.id)!;
    expect(v.memories[0]!.told[0]).toEqual({ claim: v.standingLie.claim, true: false });
    expect(village.history).toEqual([]);
    expect(village.villagers.every((x) => x.memories.length === 0 && x.status === "alive")).toBe(true);
  });

  it("refuses to close the same case twice", () => {
    const out = applyOutcome(village, murder, [culprit]);
    expect(() => applyOutcome(out.village, murder, [culprit])).toThrow();
  });
});

describe("Dorf page", () => {
  const app = createWebHandler();
  const get = (url: string) => app("GET", url, async () => null);

  it("shows register, check and a cast", async () => {
    const res = await get("/dorf?seed=7");
    expect(res.status).toBe(200);
    expect(res.body).toContain("Hagsend");
    expect(res.body).toContain("Fallbesetzung");
    expect(res.body).toContain("Regelprüfung");
    expect(res.body).toContain("Edith Scrope");
    expect(res.body).toContain('href="/dorf?seed=');
  });

  it("rejects a bad seed and is linked from the case list", async () => {
    expect((await get("/dorf?seed=abc")).status).toBe(400);
    expect((await get("/")).body).toContain('href="/dorf"');
  });

  it("starts runs from the start page: a random seed, or the typed one", async () => {
    const home = (await get("/")).body;
    expect(home).toContain('action="/dorf/neu"');
    expect(home).toContain('href="/akte"');
    expect(home).toContain('href="/faelle"');
    expect((await get("/dorf/neu")).headers.location).toMatch(/^\/dorf\/ermittlung\?seed=\d+&fall=1$/);
    expect((await app("POST", "/dorf/neu", async () => "seed=4711&offen=maske.kessel.laterne&rang=2&rivale=1")).headers.location).toBe("/dorf/ermittlung?seed=4711&fall=1&offen=maske.kessel&rang=2&rivale=1");
    expect((await app("POST", "/dorf/neu", async () => "seed=evil&offen=evil&rang=9")).headers.location).toMatch(/^\/dorf\/ermittlung\?seed=\d+&fall=1$/);
  });
});
