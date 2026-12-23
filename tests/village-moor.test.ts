import { describe, expect, it } from "vitest";
import { hagsend } from "../src/village/hagsend.ts";
import { generateRun } from "../src/village/run.ts";
import { defaultBank } from "../src/village/voice/bank-files.ts";
import { carryOut, decodeInvestigation, encodeInvestigation, reopenCase, replayInvestigation, startInvestigation, step, type Action, type InvestigationState } from "../src/village/investigation.ts";
import { moorOffers, talkOffers, waterOffers } from "../src/village/angebot.ts";
import { HOUR_PRICE, INNKEEPER, leviPays, MOOR_WATER, smellsMoor, TAVERN } from "../src/village/moor.ts";
import { nightOf } from "../src/village/nacht.ts";
import { hold } from "../src/village/trial.ts";
import { playCase } from "../src/village/lauf.ts";

const bank = defaultBank();
const village = hagsend();
const cases = Array.from({ length: 14 }, (_, i) => 900 + i).flatMap((seed) => generateRun(village, seed, { bank }).cases);
type Case = (typeof cases)[number];
const start = (c: Case) => {
  const s = startInvestigation(c.before, c.cast, bank, {});
  for (const p of c.cast.participants) if (s.verhoer.reactions.has(p.id)) s.known.add(p.id);
  return s;
};
const person = (s: InvestigationState, id: string) => s.village.villagers.find((v) => v.id === id)!;
const role = (c: Case, id: string) => c.cast.participants.find((p) => p.id === id)!.role;
const deaths = cases.filter((c) => c.cast.target === null && (c.cast.crime === "murder" || c.cast.crime === "disappearance"));
const dusk: Action = { kind: "wait", until: "evening" };
const sleep: Action = { kind: "wait", until: "sleep" };

describe("Moorwasser: die verlorene Stunde", () => {
  const gaps = cases.flatMap((c) => [...nightOf(c.before, c.cast).lost].map((id) => ({ c, id, stay: nightOf(c.before, c.cast).stays.get(id)! })));

  it("fehlt nur, wer in der Taverne war oder es sagt, und verrät weder Schuld noch Unschuld", () => {
    expect(gaps.length).toBeGreaterThan(15);
    for (const g of gaps) expect(g.stay.claim).toBe(TAVERN);
    expect(gaps.some((g) => g.stay.lies)).toBe(true);
    expect(gaps.some((g) => !g.stay.lies)).toBe(true);
  });

  it("gibt es nicht, wenn die Wirtin selbst im Fall steckt oder tot ist", () => {
    for (const g of gaps.slice(0, 5)) {
      const dead = { ...g.c.before, villagers: g.c.before.villagers.map((v) => (v.id === INNKEEPER ? { ...v, status: "dead" as const } : v)) };
      expect(nightOf(dead, { ...g.c.cast }).lost.size).toBe(0);
    }
    for (const c of cases) if (c.cast.participants.some((p) => p.id === INNKEEPER)) expect(nightOf(c.before, c.cast).lost.size).toBe(0);
  });

  it("die Wirtin verkauft, was in der Stunde war: sie bestätigt echte Gäste und widerspricht den anderen", () => {
    for (const { c, id, stay } of gaps) {
      const s = start(c);
      expect(waterOffers(s, id)).toEqual([]);
      step(s, { kind: "witness", who: id });
      expect(s.verhoer.testimonies.filter((x) => x.from === id)).toEqual([]);
      const before = s.purse;
      const offer = waterOffers(s, id)[0]!;
      expect(offer.action.kind).toBe("hour");
      step(s, offer.action);
      expect(s.purse).toBe(before - HOUR_PRICE);
      const about = s.verhoer.testimonies.find((x) => x.from === INNKEEPER && x.about === id)!;
      expect(about.t.kind).toBe(stay.lies ? "absent" : "there");
      expect(s.verhoer.leverage.some((l) => l.against === id && l.from === INNKEEPER)).toBe(stay.lies);
      const n = s.verhoer.night;
      if (!stay.lies) for (const [o, x] of n.stays) if (o !== id && x.real === TAVERN) expect(s.verhoer.testimonies.some((t) => t.about === o && t.t.kind === "there")).toBe(true);
      expect(waterOffers(s, id)).toEqual([]);
    }
  });
});

describe("Moorwasser: ein Glas", () => {
  const talk = (want: (s: InvestigationState, id: string) => boolean) => {
    for (const c of cases) {
      const s = start(c);
      const id = [...s.known].find((x) => role(c, x) === "involved" && person(s, x).age >= 16 && want(s, x));
      if (id !== undefined) return { c, s, id };
    }
    throw new Error("niemand passt");
  };

  it("kostet die letzte Stunde: Geduld und Misstrauen kommen zurück, das Gesagte zählt nicht mehr", () => {
    const { s, id } = talk((x, who) => {
      if (smellsMoor(person(x, who))) return false;
      step(x, { kind: "ask", who, occasion: "suspicion" });
      return x.verhoer.leverage.some((l) => l.from === who && l.kind === "accusation" && person(x, l.against).age >= 14 && x.evidence.suspects.includes(l.against));
    });
    const left = s.verhoer.patience.get(id)!;
    const lev = s.verhoer.leverage.find((l) => l.from === id && l.kind === "accusation")!;
    const weight = () => hold(s, lev.against, false).exhibits.find((e) => e.what.startsWith(lev.text));
    step(s, { kind: "draw" });
    expect(s.bag.get(MOOR_WATER)).toBe(1);
    step(s, { kind: "ask", who: id, occasion: "whereabouts" });
    step(s, { kind: "pay", who: id, with: MOOR_WATER });
    expect(s.verhoer.patience.get(id)!).toBeGreaterThanOrEqual(left);
    // Die Beschuldigung lag länger als eine Stunde zurück: die weiß die Person noch.
    expect(s.verhoer.forgotten.has(lev.id)).toBe(false);
    step(s, { kind: "draw" });
    step(s, { kind: "pay", who: id, with: MOOR_WATER });
    expect(s.verhoer.forgotten.has(lev.id)).toBe(true);
    expect(weight()?.counted).toBe(false);
    expect(s.verhoer.patience.get(id)).toBeGreaterThanOrEqual(s.verhoer.maxPatience.get(id)!);
    expect(carryOut(s).met!.some((m) => m.id === id)).toBe(false);
    step(s, { kind: "draw" });
    expect(step(s, { kind: "pay", who: id, with: MOOR_WATER }).text).toMatch(/^\(/);
    expect(s.bag.get(MOOR_WATER)).toBe(1);
  });

  it("macht auch eine zugeschlagene Tür wieder auf", () => {
    const { s, id } = talk((x, who) => !smellsMoor(person(x, who)));
    step(s, { kind: "draw" });
    step(s, { kind: "ask", who: id, occasion: "greeting" });
    s.verhoer.patience.set(id, 1);
    step(s, { kind: "ask", who: id, occasion: "own_secret" });
    expect(s.verhoer.closed.has(id)).toBe(true);
    step(s, waterOffers(s, id)[0]!.action);
    expect(s.verhoer.closed.has(id)).toBe(false);
    expect(talkOffers(s, id).questions.length).toBeGreaterThan(0);
  });

  it("wer das Moor kennt, trinkt nicht", () => {
    const { s, id } = talk((x, who) => smellsMoor(person(x, who)));
    step(s, { kind: "draw" });
    step(s, { kind: "ask", who: id, occasion: "greeting" });
    const left = s.verhoer.patience.get(id)!;
    step(s, { kind: "pay", who: id, with: MOOR_WATER });
    expect(s.verhoer.patience.get(id)).toBe(Math.max(0, left - 3));
    expect(s.glasses.get(id)).toBeUndefined();
  });
});

describe("Einen Namen ins Moor rufen", () => {
  it("geht nur bei Toten und Verschwundenen, abends oder nachts, einmal", () => {
    for (const c of cases) {
      const s = start(c);
      expect(moorOffers(s).call).toBeNull();
      expect(step(s, { kind: "call" }).text).toMatch(/^\(/);
      step(s, dusk);
      expect(moorOffers(s).call !== null).toBe(deaths.includes(c));
    }
    const s = start(deaths[0]!);
    step(s, dusk);
    step(s, { kind: "call" });
    expect(step(s, { kind: "call" }).text).toMatch(/^\(/);
  });

  it("bringt eine Spur, die auf den Täter passt, nie nur auf ihn, und legt nicht fest, wer antwortet", () => {
    for (const c of deaths) {
      const s = start(c);
      step(s, dusk);
      step(s, { kind: "call" });
      const t = s.forged.find((x) => x.at !== undefined)!;
      expect(t.pointsTo.some((id) => role(c, id) === "culprit")).toBe(true);
      expect(t.pointsTo.length).toBeGreaterThan(1);
      expect(t.reading).toContain("weißt du nicht");
    }
  });

  it("am Abend darauf holt das Moor einen Unschuldigen, und die Leute sagen es", () => {
    let taken = 0;
    let said = 0;
    for (const c of deaths) {
      const s = start(c);
      step(s, dusk);
      step(s, { kind: "call" });
      expect(s.moorTook).toBeNull();
      step(s, sleep);
      step(s, dusk);
      step(s, { kind: "wait", until: "night" });
      if (s.ended !== null || s.moorTook === null) continue;
      taken++;
      expect(role(c, s.moorTook)).toBe("involved");
      expect(s.moorDebt).toBeNull();
      const out = carryOut(s);
      expect(out.dead).toContain(s.moorTook);
      expect(out.taken!.filter((t) => t.by === "brack")).toEqual([]);
      for (const id of s.known) if (!s.dead.has(id) && !s.verhoer.closed.has(id)) step(s, { kind: "ask", who: id, occasion: "whereabouts" });
      if (s.moorSaid.size > 0) said++;
    }
    expect(taken).toBeGreaterThan(5);
    expect(said).toBeGreaterThan(3);
  });

  it("wer vorher anklagt, zahlt trotzdem: der nächste Fall erzählt es, einmal", () => {
    const c = deaths[0]!;
    const s = start(c);
    step(s, dusk);
    step(s, { kind: "call" });
    step(s, { kind: "drop" });
    const out = carryOut(s);
    const t = out.taken!.find((x) => x.by === "brack")!;
    expect(out.dead).toContain(t.id);
    const next = cases.find((x) => !x.cast.participants.some((p) => out.dead.includes(p.id)))!;
    const n = startInvestigation(next.before, next.cast, bank, { carry: out });
    expect(n.carried.filter((x) => x.includes(person(s, t.id).name) && x.includes("Moor"))).toHaveLength(1);
    expect(carryOut(n).taken).toEqual([]);
    expect(carryOut(n).dead).toContain(t.id);
  });

  it("in der wieder aufgeschlagenen Akte fehlt derselbe, und bezahlt wird nur einmal", () => {
    const c = deaths[0]!;
    const s = start(c);
    step(s, dusk);
    step(s, { kind: "call" });
    const hanged = s.evidence.suspects.find((id) => role(c, id) === "involved")!;
    s.ended = { t: s.t, kind: "rival", text: "", rivalHanged: hanged };
    const t = carryOut(s).taken!.find((x) => x.by === "brack")!;
    expect(t.id).not.toBe(hanged);
    reopenCase(s, s.t + 3000);
    expect(s.dead.has(t.id)).toBe(true);
    expect(s.moorDebt).toBeNull();
  });

  it("im letzten Fall holt das Moor vor der Neumondnacht", () => {
    const c = deaths[0]!;
    const s = startInvestigation(c.before, c.cast, bank, { plot: { sect: "sect:waage", caseIndex: 5, cases: 5 } });
    step(s, dusk);
    step(s, { kind: "call" });
    step(s, { kind: "drop" });
    expect(s.moorTook).not.toBeNull();
    expect(s.night!.lines.some((l) => l.includes(person(s, s.moorTook!).name))).toBe(true);
  });

  it("Levis alte Schuld trifft ihn oder den auf dem Zettel, nur wenn beide noch da sind", () => {
    const hits = cases.map((c) => leviPays(village, c.cast, new Set())).filter((x) => x !== null);
    expect(hits.length).toBeGreaterThan(0);
    for (const h of hits) expect(["villager:levi-kibble", "villager:godfrey-ingleby"]).toContain(h.id);
    for (const c of cases) expect(leviPays(village, c.cast, new Set(["villager:godfrey-ingleby"]))).toBeNull();
  });
});

describe("Spielstand", () => {
  it("die neuen Handlungen stehen im Link und spielen sich gleich nach", () => {
    const c = deaths[1]!;
    const who = startInvestigation(c.before, c.cast, bank, {}).evidence.report.known[0]!;
    const log: Action[] = [{ kind: "draw" }, { kind: "ask", who, occasion: "greeting" }, { kind: "pay", who, with: MOOR_WATER }, { kind: "hour", who }, dusk, { kind: "call" }];
    expect(decodeInvestigation(encodeInvestigation(log))).toEqual(log);
    const texts = () => replayInvestigation(c.before, c.cast, bank, log).log.map((e) => e.text);
    expect(texts()).toEqual(texts());
  });

  it("wen das Moor geholt hat, der steckt in keinem späteren Fall des Runs", () => {
    let checked = 0;
    for (let seed = 900; seed < 906; seed++) {
      const first = playCase(village, bank, seed, 1, [])!.case;
      if (first.cast.target !== null || !["murder", "disappearance"].includes(first.cast.crime)) continue;
      const logs: Action[][] = [[dusk, { kind: "call" }, { kind: "drop" }]];
      const second = playCase(village, bank, seed, 2, logs)!;
      const taken = second.desk.current.carry.taken!.map((t) => t.id);
      expect(taken.length).toBeGreaterThan(0);
      for (const id of taken) expect(second.case.cast.participants.some((p) => p.id === id)).toBe(false);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });
});
