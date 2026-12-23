import { describe, expect, it } from "vitest";
import { hagsend } from "../src/village/hagsend.ts";
import { generateRun } from "../src/village/run.ts";
import { defaultBank } from "../src/village/voice/bank-files.ts";
import { decodeInvestigation, encodeInvestigation, startInvestigation, step, type Action } from "../src/village/investigation.ts";
import { nightBoard, witnessTargets } from "../src/village/interrogation.ts";
import { nightRows, talkOffers } from "../src/village/angebot.ts";
import { AT_CRIME, confirmOf, contradicts, HOME, nightOf, sawOf, SPOTS } from "../src/village/nacht.ts";

const bank = defaultBank();
const cases = [7001, 7002, 7003, 7004, 7005, 7006, 7007, 7008].flatMap((seed) => generateRun(hagsend(), seed, { bank }).cases);
const nights = cases.map((c) => ({ c, n: nightOf(c.before, c.cast) }));

describe("Tatnacht", () => {
  it("ist je Fall fest", () => {
    const again = generateRun(hagsend(), 7001, { bank }).cases[0]!;
    expect([...nightOf(again.before, again.cast).stays]).toEqual([...nights[0]!.n.stays]);
  });

  it("Ehrliche sagen, wo sie waren, und sind nicht alle zu Hause", () => {
    const honest = nights.flatMap(({ n }) => [...n.stays.values()].filter((s) => !s.lies));
    expect(honest.every((s) => s.claim === s.real)).toBe(true);
    const home = honest.filter((s) => s.real === HOME).length / honest.length;
    expect(home).toBeGreaterThan(0.2);
    expect(home).toBeLessThan(0.6);
  });

  it("der Täter war bei der Tat, und niemand Ehrlicher will ihn an einem Ort gesehen haben", () => {
    for (const { c, n } of nights)
      for (const p of c.cast.participants.filter((x) => x.role === "culprit")) {
        expect(n.stays.get(p.id)!.real).toBe(AT_CRIME);
        for (const [who, s] of n.stays) if (!s.lies) expect(sawOf(n, who).some((x) => x.who === p.id && x.t.kind === "there")).toBe(false);
      }
  });

  it("wer mit jemandem am selben Ort war, will ihm nicht auch noch draußen begegnet sein", () => {
    for (const { n } of nights) for (const who of n.stays.keys()) {
      const seen = sawOf(n, who).filter((x) => (SPOTS as readonly string[]).includes(x.t.kind === "there" ? x.t.place : "")).map((x) => x.who);
      expect(sawOf(n, who).some((x) => x.t.kind === "outside" && seen.includes(x.who))).toBe(false);
    }
  });

  it("draußen gesehen werden Täter und Unschuldige", () => {
    const met = nights.flatMap(({ c, n }) => [...n.met.values()].flat().map((m) => c.cast.participants.find((p) => p.id === m.who)!.role));
    expect(met.filter((r) => r === "culprit").length).toBeGreaterThan(5);
    expect(met.filter((r) => r !== "culprit").length).toBeGreaterThan(met.filter((r) => r === "culprit").length);
  });

  it("Widerspruch: anderer Ort, Fehlen am genannten Ort, draußen statt daheim; Licht bestätigt nur", () => {
    expect(contradicts(HOME, { kind: "there", place: "in der Taverne" })).toBe(true);
    expect(contradicts("in der Taverne", { kind: "absent", place: "in der Taverne" })).toBe(true);
    expect(contradicts("in der Taverne", { kind: "absent", place: "in der Kirche" })).toBeNull();
    expect(contradicts(HOME, { kind: "outside", hour: 2 })).toBe(true);
    expect(contradicts("in der Taverne", { kind: "outside", hour: 2 })).toBeNull();
    expect(contradicts(HOME, { kind: "light" })).toBe(false);
  });
});

describe("Besuch in der Tatnacht", () => {
  const visits = nights.flatMap(({ c, n }) => [...n.stays].filter(([, x]) => x.claim.startsWith("with:")).map(([guest, x]) => {
    const host = x.claim.slice(5);
    return { n, guest, host, guilty: c.cast.participants.some((p) => p.id === host && p.role === "culprit"), denied: confirmOf(n, host, guest)?.kind !== "there" };
  }));

  it("„Ich war bei X“ verrät den Täter nicht, weder bestätigt noch bestritten", () => {
    for (const denied of [true, false]) {
      const some = visits.filter((v) => v.denied === denied);
      expect(some.some((v) => v.guilty)).toBe(true);
      expect(some.filter((v) => !v.guilty).length / some.length).toBeGreaterThan(0.25);
    }
  });

  // Bestritten ist auch: „Bei mir? Der ist mir draußen begegnet.“
  it("wer Besuch hatte, nennt ihn von sich aus, und wer ihn bestreitet, nicht", () => {
    for (const v of visits) expect(sawOf(v.n, v.host).some((x) => x.who === v.guest && x.t.kind === "there")).toBe(!v.denied);
  });

  it("ehrlicher Besuch wird immer bestätigt", () => {
    const honest = visits.filter((v) => !v.n.stays.get(v.guest)!.lies);
    expect(honest.length).toBeGreaterThan(3);
    for (const v of honest) expect(v.denied).toBe(false);
  });

  it("wer Besuch hatte, sagt nicht, er sei allein gewesen", () => {
    for (const { c, n } of nights) for (const host of new Set([...n.stays.values()].flatMap((x) => (x.claim.startsWith("with:") ? [x.claim.slice(5)] : [])))) {
      const s = startInvestigation(c.before, c.cast, bank, {});
      s.known.add(host);
      expect(step(s, { kind: "ask", who: host, occasion: "whereabouts" }).text).not.toContain("Allein, falls");
    }
  });
});

describe("Fragen nach der Nacht", () => {
  const play = (i: number) => {
    const c = cases[i]!;
    const s = startInvestigation(c.before, c.cast, bank, {});
    const actions: Action[] = [];
    const doo = (a: Action) => (actions.push(a), step(s, a));
    return { c, s, actions, doo };
  };

  it("nachprüfen kann man erst, was jemand gesagt hat, und die Antwort passt zur Nacht", () => {
    let checked = 0;
    for (let i = 0; i < cases.length; i += 5) {
      const { c, s, doo } = play(i);
      const [first] = [...s.known];
      expect(witnessTargets(s.verhoer, first!)).toEqual([]);
      doo({ kind: "ask", who: first!, occasion: "whereabouts" });
      doo({ kind: "witness", who: first! });
      for (const who of [...s.known].filter((id) => id !== first && s.verhoer.reactions.has(id)).slice(0, 3)) {
        if (!witnessTargets(s.verhoer, who).includes(first!)) continue;
        doo({ kind: "witness", who, about: first! });
        doo({ kind: "witness", who, about: first! });
        const t = confirmOf(nightOf(c.before, c.cast), who, first!);
        const told = s.verhoer.testimonies.find((x) => x.from === who && x.about === first);
        if (t !== null && !s.verhoer.closed.has(who)) (expect(told?.t).toEqual(t), checked++);
        if (t === null) expect(told).toBeUndefined();
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("ein Widerspruch wird zum Druckmittel, und der Vorhalt nennt den Zeugen", () => {
    let pressed = 0;
    for (let i = 0; i < cases.length && pressed < 5; i++) {
      const { c, s, doo } = play(i);
      for (let round = 0; round < 3; round++)
        for (const who of [...s.known].filter((id) => s.verhoer.reactions.has(id) && !s.verhoer.asked.has(`${id}|gesehen`))) {
          doo({ kind: "ask", who, occasion: "whereabouts" });
          doo({ kind: "witness", who });
        }
      const lev = s.verhoer.leverage.find((l) => l.night !== undefined && !s.verhoer.closed.has(l.against));
      if (lev === undefined || s.ended !== null) continue;
      const e = doo({ kind: "press", who: lev.against, leverage: lev.id });
      expect(e.said).toContain(c.before.villagers.find((v) => v.id === lev.from)!.name.split(" ")[0]);
      expect(`${e.said} ${e.text}`).not.toMatch(/[{}]/);
      pressed++;
    }
    expect(pressed).toBe(5);
  });

  it("Fragen und Antworten sind ausgefüllt, und wer schon etwas über jemanden gesagt hat, wird nicht noch einmal gefragt", () => {
    let asked = 0;
    for (let i = 0; i < 12; i++) {
      const { s, doo } = play(i);
      for (const id of s.verhoer.reactions.keys()) (s.known.add(id), s.verhoer.patience.set(id, 99), doo({ kind: "ask", who: id, occasion: "whereabouts" }));
      for (const who of s.verhoer.reactions.keys()) {
        const e = doo({ kind: "witness", who });
        expect(`${e.said} ${e.text}`).not.toMatch(/[{}]/);
        const told = s.verhoer.testimonies.filter((x) => x.from === who).map((x) => x.about);
        for (const about of witnessTargets(s.verhoer, who)) {
          expect(told).not.toContain(about);
          const c = doo({ kind: "witness", who, about });
          expect(`${c.said} ${c.text}`).not.toMatch(/[{}]/);
          asked++;
        }
      }
    }
    expect(asked).toBeGreaterThan(100);
  });

  it("wer jemanden deckt, sagt nicht, er habe bei ihm keinen gesehen", () => {
    let n = 0;
    for (const { n: night } of nights) for (const [who, s] of night.stays) {
      const id = s.claim.startsWith("with:") ? s.claim.slice(5) : undefined;
      if (id === undefined || !(night.shields.get(who) ?? []).includes(id)) continue;
      expect(sawOf(night, who).some((x) => x.who === id && x.t.kind === "there")).toBe(true);
      n++;
    }
    expect(n).toBeGreaterThan(0);
  });

  it("Knöpfe, Übersicht und Link", () => {
    const { s, actions, doo } = play(0);
    const [first] = [...s.known];
    expect(talkOffers(s, first!).questions.some((o) => o.action.kind === "witness")).toBe(true);
    expect(nightRows(s)).toEqual([]);
    doo({ kind: "ask", who: first!, occasion: "whereabouts" });
    doo({ kind: "witness", who: first! });
    const other = [...s.known].find((id) => id !== first && s.verhoer.reactions.has(id));
    if (s.verhoer.placed.has(first!)) {
      expect(nightRows(s).map((r) => r.id)).toContain(first);
      expect(nightBoard(s.verhoer).find((x) => x.who === first)!.claim).not.toBe("");
      if (other !== undefined) (expect(talkOffers(s, other).confirm.length).toBeGreaterThan(0), doo({ kind: "witness", who: other, about: first! }));
    }
    expect(decodeInvestigation(encodeInvestigation(actions))).toEqual(actions);
  });
});

describe("Was aus einer widerlegten Bestätigung folgt", () => {
  const all = Array.from({ length: 30 }, (_, i) => generateRun(hagsend(), 7100 + i, { bank }).cases).flat();

  it("unter einem Dach heißt es „zu Hause“, nicht „bei ihr“", () => {
    for (const c of all) {
      const n = nightOf(c.before, c.cast);
      for (const [id, x] of n.stays) if (x.claim.startsWith("with:")) expect(n.housemates.get(id) ?? []).not.toContain(x.claim.slice(5));
    }
  });

  it("wer einen Besuch bestätigt, den jemand woanders gesehen hat, dessen Geschichte ist geplatzt, und nur Lügner trifft es", () => {
    let hit = 0;
    for (const c of all) {
      const s = startInvestigation(c.before, c.cast, bank, {});
      for (const id of s.verhoer.reactions.keys()) {
        s.known.add(id);
        s.verhoer.patience.set(id, 99);
        for (const a of [{ kind: "ask", who: id, occasion: "whereabouts" }, { kind: "witness", who: id }, { kind: "witness", who: id }] as const) step(s, a);
      }
      for (const l of s.verhoer.leverage.filter((x) => x.kind === "alibi" && / sagt, .* war (bei|zu Hause)/.test(x.text))) {
        expect(l.true).toBe(true);
        const guest = nightRows(s).find((r) => r.id === l.against)!;
        expect(guest.claim).not.toBe("");
        hit++;
      }
    }
    expect(hit).toBeGreaterThan(0);
  });
});

describe("Wer bei jemandem war", () => {
  it("nennt ihn auf die Frage nach der Nacht und war nicht „allein“ (Lauf 731904, Agatha)", () => {
    let asked = 0;
    for (const { c, n } of nights) for (const [id, stay] of n.stays) {
      if (!stay.claim.startsWith("with:")) continue;
      const s = startInvestigation(c.before, c.cast, bank);
      s.known.add(id);
      step(s, { kind: "ask", who: id, occasion: "greeting" } as never);
      const e = step(s, { kind: "witness", who: id });
      const text = s.log.at(-1)!.text;
      void e;
      expect(text).not.toMatch(/Allein|außer mir keiner|sonst hab ich da niemanden/);
      asked++;
    }
    expect(asked).toBeGreaterThan(10);
  });
});
