import { describe, expect, it } from "vitest";
import { accuseView, tooYoung } from "../src/village/angebot.ts";
import { companions } from "../src/village/finale.ts";
import { hagsend } from "../src/village/hagsend.ts";
import { carryOut, COURT_AGE, FRESH_CARRY, ofAge, startInvestigation, step, type InvestigationState } from "../src/village/investigation.ts";
import { confirmOf, HOME, nightOf } from "../src/village/nacht.ts";
import { generateRun, type RunCase } from "../src/village/run.ts";
import { courtOf, hold } from "../src/village/trial.ts";
import { defaultBank } from "../src/village/voice/bank-files.ts";

// Blinder Durchgang 2026-12-22: was einem Spieler über einen ganzen Run hinweg unfair oder falsch vorkam.
const bank = defaultBank();
const village = hagsend();
const cases: RunCase[] = Array.from({ length: 12 }, (_, i) => [...generateRun(village, i + 1, { bank }).cases]).flat();
const leadOf = (c: RunCase) => c.cast.participants.find((p) => p.culpritRole === "direct_actor")!.id as string;
const person = (s: InvestigationState, id: string) => s.village.villagers.find((v) => v.id === id)!;
const innocentOf = (s: InvestigationState, c: RunCase) => s.evidence.suspects.find((id) => ofAge(s, id) && !c.cast.participants.some((p) => p.id === id && p.role === "culprit"));

describe("Warten auf den Kreisrichter", () => {
  const railway = cases.filter((c) => courtOf(c.before.villagers.find((v) => v.id === leadOf(c))!) === "kreisrichter");

  it("hält den Täter fest: kein Mob, kein Rivale, keine Flucht in den zwei Tagen", () => {
    expect(railway.length).toBeGreaterThan(3);
    for (const c of railway) {
      const s = startInvestigation(c.before, c.cast, bank, { rival: "Silas Fenwick" });
      s.known.add(leadOf(c));
      s.fear = 10;
      const t = s.t;
      step(s, { kind: "accuse", who: leadOf(c), church: false });
      expect(s.ended?.kind).toBe("verdict");
      expect(s.ended!.t).toBe(t + 2 * 24 * 60);
    }
  });

  it("lässt nur den entkommen, der schon gepackt hat", () => {
    const c = railway.find((x) => x.before.villagers.find((v) => v.id === leadOf(x))!.temperament !== "hard")!;
    const s = startInvestigation(c.before, c.cast, bank);
    s.known.add(leadOf(c));
    s.deadline = s.t + 6 * 60;
    step(s, { kind: "accuse", who: leadOf(c), church: false });
    expect(s.ended?.kind).toBe("fled");
  });
});

describe("Das Dorf nimmt sich selbst jemanden", () => {
  it("nie ohne Warnung am Abend davor, auch wenn die Furcht springt", () => {
    let hanged = 0;
    for (const c of cases) {
      const s = startInvestigation(c.before, c.cast, bank);
      s.deadline = Infinity;
      for (let i = 0; i < 6; i++) step(s, { kind: "scout" });
      for (const id of [...s.known].slice(0, 6)) step(s, { kind: "ask", who: id, occasion: "suspicion" });
      s.fear = 20;
      const said: string[] = [];
      for (let day = 0; day < 4 && s.ended === null; day++) {
        const before = said.length;
        said.push(...step(s, { kind: "wait", until: "sleep" }).effects);
        const end = s.ended as InvestigationState["ended"];
        if (end?.kind !== "mob") continue;
        hanged++;
        expect(said.slice(0, before).join(" ")).toContain("bis morgen Abend");
      }
    }
    expect(hanged).toBeGreaterThan(0);
  });
});

describe("Kinder", () => {
  it("unter vierzehn stehen vor keinem Gericht", () => {
    let seen = 0;
    for (const c of cases) {
      const s = startInvestigation(c.before, c.cast, bank);
      for (const id of s.evidence.suspects.filter((x) => person(s, x).age < COURT_AGE)) {
        seen++;
        s.known.add(id);
        expect(accuseView(s, id)).toBeNull();
        expect(tooYoung(s, id)).toBe(true);
        step(s, { kind: "accuse", who: id, church: false });
        expect(s.ended).toBeNull();
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe("Folgen eines Urteils", () => {
  it("nach einem richtigen rächt sich höchstens einer, nach einem falschen höchstens drei", () => {
    for (const c of cases) {
      const s = startInvestigation(c.before, c.cast, bank);
      expect(hold(s, leadOf(c), true).avengers.length).toBeLessThanOrEqual(1);
      const other = innocentOf(s, c);
      if (other !== undefined) expect(hold(s, other, true).avengers.length).toBeLessThanOrEqual(3);
    }
  });

  it("ein richtiges Urteil macht verlorenen Ruf ein Stück gut, aber nie besser als sauber", () => {
    let mended = 0;
    for (const c of cases.slice(0, 20)) {
      for (const standing of [0, -2]) {
        const s = startInvestigation(c.before, c.cast, bank, { carry: { ...FRESH_CARRY, standing } });
        s.known.add(leadOf(c));
        s.verhoer.confessed.add(leadOf(c));
        const own = courtOf(person(s, leadOf(c)));
        if (own !== "kirche") continue;
        step(s, { kind: "accuse", who: leadOf(c), church: false });
        if (s.ended?.verdict?.convicted !== true) continue;
        const out = carryOut(s);
        expect(out.standing).toBe(standing === 0 ? 0 : -1);
        expect(out.mended).toBe(standing !== 0);
        mended++;
      }
    }
    expect(mended).toBeGreaterThan(0);
  });

  it("wer sich gerächt hat, zieht in der Neumondnacht nicht mit", () => {
    const c = cases[4]!;
    const s = startInvestigation(c.before, c.cast, bank, { plot: { sect: "sect:waage", caseIndex: 5, cases: 5 } });
    const id = s.evidence.suspects.find((x) => ofAge(s, x) && x !== leadOf(c))!;
    const out = { ...carryOut(s), met: [{ id, name: person(s, id).name, ended: "gut" as const, times: 1, case: 1 }] } as unknown as ReturnType<typeof carryOut>;
    expect(companions(s, out).map((v) => v.id)).toContain(id);
    expect(companions(s, { ...out, foes: [id] }).map((v) => v.id)).not.toContain(id);
  });
});

describe("Unter einem Dach", () => {
  it("wer daheim war, weiß, ob der Mitbewohner auch da war", () => {
    let pairs = 0;
    for (const c of cases) {
      const n = nightOf(c.before, c.cast);
      for (const [who, mates] of n.housemates) {
        for (const about of mates) {
          expect(n.housemates.get(about)).toContain(who);
          const a = n.stays.get(who)!, b = n.stays.get(about)!;
          if (a.lies || a.real !== HOME || a.claim !== b.claim) continue;
          const covers = (n.shields.get(who) ?? []).includes(about);
          pairs++;
          expect(confirmOf(n, who, about)?.kind).toBe(b.real === HOME || covers ? "there" : "absent");
        }
      }
    }
    expect(pairs).toBeGreaterThan(0);
  });
});
