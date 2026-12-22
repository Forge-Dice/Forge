import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { hagsend, HAGSEND_DIR } from "../src/village/hagsend.ts";
import { readVillageDir } from "../src/village/load.ts";
import { checkVillage } from "../src/village/check.ts";
import { padVillage } from "../src/village/filler.ts";
import type { Cast } from "../src/village/casting.ts";
import { lieOpeners, react } from "../src/village/reaction.ts";
import { generateRun } from "../src/village/run.ts";
import { makeBank, parseBlockFile, type Block } from "../src/village/voice/blocks.ts";
import { checkBank } from "../src/village/voice/check-bank.ts";
import { loadBankFiles, defaultBank } from "../src/village/voice/bank-files.ts";
import { nameAs, renderBlock, timeAs } from "../src/village/voice/voice.ts";
import type { VillageState, VillagerId } from "../src/village/register.ts";
import { createWebHandler } from "../src/play/web.ts";

const id = (slug: string) => `villager:${slug}` as VillagerId;
const person = (v: VillageState, slug: string) => v.villagers.find((x) => x.id === id(slug))!;
const block = (b: Partial<Block> & Pick<Block, "text">): Block => ({ id: "t.001", occasion: "greeting", feeling: "*", stance: "*", tags: [], weight: 1, ...b });

function cast(over: Partial<Cast> & Pick<Cast, "participants" | "crime">): Cast {
  return { caseId: "test-1", seed: 1, mechanism: "ordinary", target: null, fakeHaunting: false, motive: { kind: "chance", reason: "-" }, forbiddenPairs: [], liarShare: 1, problems: [], ...over };
}

describe("village from content files", () => {
  it("loads Hagsend with sects, temperaments, bonds and heartpieces and breaks no rule", () => {
    const v = hagsend();
    expect(v.sects).toHaveLength(5);
    expect(v.villagers.every((x) => x.temperament !== undefined)).toBe(true);
    expect(person(v, "edith-scrope").heartpieces.map((h) => h.id)).toContain("kater");
    expect(checkVillage(v).findings.filter((f) => f.severity === "error")).toEqual([]);
    expect(readVillageDir(HAGSEND_DIR).issues).toEqual([]);
  });

  it("reports broken person files by file instead of throwing", () => {
    const dir = mkdtempSync(join(tmpdir(), "dorf-"));
    mkdirSync(join(dir, "personen"));
    writeFileSync(join(dir, "dorf.json"), JSON.stringify({ name: "X", description: "Y", pendingPeople: [], factions: [], laws: [] }));
    writeFileSync(join(dir, "personen", "kaputt.json"), "{ nicht json");
    writeFileSync(join(dir, "personen", "halb.json"), JSON.stringify({ name: "Halb Fertig", id: "villager:halb" }));
    const { issues } = readVillageDir(pathToFileURL(dir + "/"));
    expect(issues.some((i) => i.file === "personen/kaputt.json" && i.text.includes("JSON"))).toBe(true);
    expect(issues.some((i) => i.file === "personen/halb.json" && i.text.includes("id"))).toBe(true);
    expect(issues.some((i) => i.file === "personen/halb.json" && i.text.startsWith("temperament"))).toBe(true);
  });
});

describe("text bank", () => {
  it("reports broken lines with file and line number", () => {
    const r = parseBlockFile("x.jsonl", '// Kommentar\n{"id":"a.001","occasion":"greeting","feeling":"*","stance":"*","text":"Hallo, {Anrede}."}\nkaputt\n{"id":"b.001","occasion":"nope","feeling":"*","stance":"*","text":"x"}');
    expect(r.blocks).toHaveLength(1);
    expect(r.issues.map((i) => i.line)).toEqual([3, 4]);
  });

  it("flags unknown placeholders, wrong stances, duplicates and 0815 phrases", () => {
    const bank = makeBank([
      block({ id: "a.001", text: "Wo ist {Mörder}?" }),
      block({ id: "a.002", occasion: "whereabouts", stance: "rage", text: "Raus." }),
      block({ id: "a.003", text: "Ich habe nichts gesehen." }),
      block({ id: "a.004", text: "Raus, {Anrede}!" }),
      block({ id: "a.005", text: "raus {Anrede}" }),
      block({ id: "a.005", text: "Noch was." }),
    ]);
    const codes = checkBank(bank).findings.map((f) => f.code);
    expect(codes).toEqual(expect.arrayContaining(["UNKNOWN_PLACEHOLDER", "STANCE_FOR_OCCASION", "FORBIDDEN_PHRASE", "DUPLICATE_TEXT", "DUPLICATE_ID"]));
  });

  it("ships a base bank without errors that covers every cell at least once", () => {
    const loaded = loadBankFiles();
    const report = checkBank(loaded.bank, { knownVillagers: new Set(hagsend().villagers.map((v) => v.id as string)), parseIssues: loaded.issues });
    expect(report.findings.filter((f) => f.severity === "error")).toEqual([]);
    expect(report.empty).toBe(0);
  });
});

describe("voice filter", () => {
  const v = hagsend();
  it("drops an empty address with its comma and applies word swaps and name styles", () => {
    const thomasin = person(v, "thomasin-bettany");
    expect(renderBlock(block({ text: "Raus, {Anrede}. Gott sieht dich." }), thomasin, {}, () => 0.99, "Brack")).toBe("Raus. Er da draußen sieht dich.");
    const edith = person(v, "edith-scrope");
    expect(renderBlock(block({ text: "Raus, {Anrede}." }), edith, {}, () => 0.99, "Brack")).toBe("Raus, Brack.");
    expect(nameAs(edith, "Hosea Vantry")).toBe("Vantry");
    expect(nameAs(thomasin, "Hosea Vantry")).toBe("Hosea");
  });
  it("says times by the person's style", () => {
    // Auch nach Fahrplan auf die Viertelstunde gerundet.
    expect(timeAs(person(v, "ezekiel-rush"), 23 * 60 + 4)).toBe("23:00");
    expect(timeAs(person(v, "ezekiel-rush"), 23 * 60 + 53)).toBe("0:00");
    expect(timeAs(person(v, "edith-scrope"), 23 * 60 + 4)).toBe("gegen elf");
    expect(timeAs(person(v, "edith-scrope"), 23 * 60 + 50)).toBe("kurz vor Mitternacht");
  });
});

describe("the same person, different cases", () => {
  const v = hagsend();
  const bank = defaultBank();

  it("Edith grieves when her cat is killed and gloats when the priest is murdered", () => {
    const cat = cast({
      crime: "heartpiece",
      target: { owner: id("edith-scrope"), heartpiece: person(v, "edith-scrope").heartpieces[0]!, harm: "killed" },
      participants: [
        { id: id("hamish-crowle"), role: "culprit", culpritRole: "direct_actor", ties: [], lie: { motive: "culprit", reason: "" } },
        { id: id("edith-scrope"), role: "victim", ties: [], lie: null },
        { id: id("reuben-dunnage"), role: "involved", ties: [], lie: null },
      ],
    });
    const a = react({ village: v, cast: cat, bank, used: new Set() }, id("edith-scrope"));
    expect(["grief", "anger"]).toContain(a.feeling);
    expect(a.answers[0]!.occasion).toBe("heartpiece_lost");

    const priest = cast({
      crime: "murder",
      participants: [
        { id: id("cuthbert-marl"), role: "culprit", culpritRole: "direct_actor", ties: [], lie: { motive: "culprit", reason: "" } },
        { id: id("hosea-vantry"), role: "victim", ties: [], lie: null },
        { id: id("edith-scrope"), role: "involved", ties: [], lie: { motive: "cover", reason: "Deckt Cuthbert." } },
      ],
    });
    const b = react({ village: v, cast: priest, bank, used: new Set() }, id("edith-scrope"));
    // Hosea hat ihre Beichte verkauft: Sein Tod freut oder erleichtert sie, Angst hat sie keine.
    expect(["glee", "relief"]).toContain(b.feeling);
    // Sie deckt Cuthbert: ihr Alibi ist eine Lüge, die ihn als Zeugen nennt.
    const where = b.answers.find((x) => x.occasion === "whereabouts")!;
    expect(where.truthful).toBe(false);
    expect(where.text).toContain("Marl");
  });

  it("culprits lie about where they were and tell their standing lie", () => {
    const c = cast({
      crime: "murder",
      participants: [
        { id: id("hamish-crowle"), role: "culprit", culpritRole: "direct_actor", ties: [], lie: { motive: "culprit", reason: "" } },
        { id: id("thomasin-bettany"), role: "victim", ties: [], lie: null },
        { id: id("ezekiel-rush"), role: "involved", ties: [], lie: null },
      ],
    });
    const r = react({ village: v, cast: c, bank, used: new Set() }, id("hamish-crowle"));
    expect(r.answers.find((x) => x.occasion === "whereabouts")?.truthful).toBe(false);
    const secret = r.answers.find((x) => x.occasion === "own_secret");
    // Die Standardlüge: eine der Antworten für die erste Frage (Auftrag 12), sonst der Satz selbst.
    const lie = person(v, "hamish-crowle").standingLie;
    if (secret !== undefined) expect(lie.answers === undefined ? [lie.claim] : lieOpeners(lie.answers)).toContain(secret.text);
    expect(r.realFeeling).toBe("glee");
  });
});

describe("run", () => {
  const village = padVillage(hagsend(), 200, 7);
  const bank = defaultBank();

  it("carves five cases with different culprits and victims that stay dead", () => {
    for (const seed of [1, 2, 3, 42, 777]) {
      const run = generateRun(village, seed, { bank });
      expect(run.cases).toHaveLength(5);
      const culprits = run.cases.flatMap((c) => c.cast.participants.filter((p) => p.role === "culprit").map((p) => p.id));
      expect(new Set(culprits).size).toBe(culprits.length);
      expect(run.cases.filter((c) => c.cast.crime === "heartpiece").length).toBeLessThanOrEqual(2);
      const gone = new Set<string>();
      for (const c of run.cases) {
        for (const p of c.cast.participants) expect(gone.has(p.id)).toBe(false);
        if (c.cast.crime === "murder" || c.cast.crime === "disappearance") for (const p of c.cast.participants) if (p.role === "victim") gone.add(p.id);
      }
      for (const c of run.cases) for (const r of c.reactions) for (const a of r.answers) expect(a.blockId).not.toBeNull();
    }
  });

  it("is the same for the same seed and different for another", () => {
    const a = generateRun(village, 5, { bank });
    const b = generateRun(village, 5, { bank });
    const c = generateRun(village, 6, { bank });
    const sig = (r: typeof a) => r.cases.map((x) => x.cast.participants.map((p) => p.id).join(",")).join("|");
    expect(sig(a)).toBe(sig(b));
    expect(a.cases.flatMap((x) => x.reactions.flatMap((r) => r.answers.map((y) => y.text)))).toEqual(b.cases.flatMap((x) => x.reactions.flatMap((r) => r.answers.map((y) => y.text))));
    expect(sig(c)).not.toBe(sig(a));
  });

  it("shows the run in the tester", async () => {
    const handler = createWebHandler();
    const page = await handler("GET", "/dorf/run?seed=3&fuellen=1", async () => null);
    expect(page.status).toBe(200);
    expect(page.body).toContain("Fall 5");
    expect((await handler("GET", "/dorf/run?seed=abc", async () => null)).status).toBe(400);
    const small = await handler("GET", "/dorf/run?seed=3", async () => null);
    expect(small.status).toBe(200);
    expect(small.body).toContain("Fall 1");
  });
});

describe("block filters for grammar and secrets", () => {
  const v = hagsend();
  const edith = person(v, "edith-scrope");
  const bankOf = (...bs: Block[]) => makeBank(bs);
  it("picks pronoun blocks only for the matching victim form", async () => {
    const { pickBlock } = await import("../src/village/voice/voice.ts");
    const bank = bankOf(block({ id: "f.001", occasion: "about_victim", stance: "truth", text: "Sie war zäh.", victimForm: ["f"] }), block({ id: "m.001", occasion: "about_victim", stance: "truth", text: "Er war zäh.", victimForm: ["m"] }));
    const q = { occasion: "about_victim" as const, feeling: "grief" as const, stance: "truth", victimKind: "human" as const };
    expect(pickBlock(bank, { ...q, victimForm: "m" }, edith, {}, new Set(), () => 0.1)?.id).toBe("m.001");
    expect(pickBlock(bank, { ...q, victimForm: "f" }, edith, {}, new Set(), () => 0.1)?.id).toBe("f.001");
    expect(pickBlock(bank, { ...q, victimForm: null }, edith, {}, new Set(), () => 0.1)).toBeNull();
  });
  it("keeps secret lines to their secret and checks that the secret exists", async () => {
    const { pickBlock } = await import("../src/village/voice/voice.ts");
    const line = block({ id: "figur.edith-scrope.900", occasion: "secret_exposed", text: "Ja. Unterm Apfelbaum.", villager: "villager:edith-scrope", secret: "apfelbaum" });
    const q = { occasion: "secret_exposed" as const, feeling: "fear" as const, stance: "*", victimKind: "human" as const, victimForm: null };
    expect(pickBlock(bankOf(line), { ...q, secret: "apfelbaum" }, edith, {}, new Set(), () => 0.1)?.id).toBe(line.id);
    expect(pickBlock(bankOf(line), { ...q, secret: "totengespraeche" }, edith, {}, new Set(), () => 0.1)).toBeNull();
    const secretsOf = new Map([["villager:edith-scrope", new Set(["apfelbaum"])]]);
    const bad = block({ ...line, id: "figur.edith-scrope.901", text: "Anders.", secret: "gibtsnicht" });
    expect(checkBank(bankOf(line, bad), { secretsOf }).findings.map((f) => f.code)).toEqual(["UNKNOWN_SECRET"]);
  });
  it("knows the grammatical form of every heartpiece in Hagsend", async () => {
    const { genusOf } = await import("../src/village/register.ts");
    for (const p of v.villagers) for (const h of p.heartpieces) expect(genusOf(h)).not.toBeNull();
    expect(genusOf(person(v, "reuben-dunnage").heartpieces[0]!)).toBe("pl");
  });
});
