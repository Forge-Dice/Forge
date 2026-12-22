import { describe, expect, it } from "vitest";
import { hagsend } from "../src/village/hagsend.ts";
import { padVillage } from "../src/village/filler.ts";
import { generateRun, type RunCase } from "../src/village/run.ts";
import { defaultBank } from "../src/village/voice/bank-files.ts";
import { generateEvidence } from "../src/village/evidence.ts";
import { at, moonOn, phaseOf, runCalendar } from "../src/village/clock.ts";
import { judge } from "../src/village/checks.ts";
import { allTraces, carryOut, FRESH_CARRY, decodeInvestigation, encodeInvestigation, placeOpen, replayInvestigation, startInvestigation, step, type Action } from "../src/village/investigation.ts";
import { closeness } from "../src/village/reaction.ts";
import { hold } from "../src/village/trial.ts";
import { createWebHandler } from "../src/play/web.ts";

const bank = defaultBank();
const small = hagsend();
const big = padVillage(hagsend(), 200, 7);
const cases: RunCase[] = [
  ...[1, 2, 3, 4, 5, 6].flatMap((seed) => [...generateRun(small, seed, { bank }).cases]),
  ...[1, 2, 3, 4].flatMap((seed) => [...generateRun(big, seed, { bank }).cases]),
];
const lead = (c: RunCase) => c.cast.participants.find((p) => p.role === "culprit" && p.culpritRole === "direct_actor")!.id;

describe("evidence", () => {
  it("never points a trace at a single person and starts with at most two people", () => {
    for (const c of cases) {
      const e = generateEvidence(c.before, c.cast);
      expect(e.report.known.length).toBeLessThanOrEqual(2);
      for (const t of e.traces) expect(t.pointsTo.length).toBeGreaterThanOrEqual(2);
      for (const t of e.traces) if (t.source.kind === "secret") expect(t.pointsTo).toContain(t.source.person);
    }
  });

  it("holds the concept's checks in most cases: two chains, slow narrowing, decay, noise", () => {
    const results = cases.map((c) => generateEvidence(c.before, c.cast));
    const clean = results.filter((e) => e.problems.length === 0).length;
    expect(clean / results.length).toBeGreaterThan(0.55);
    for (const e of results) {
      if (e.chains.length >= 2) expect(e.traces.some((t) => t.decaysAt !== null && t.decaysAt < at(3, 0))).toBe(true);
      // Jede Täterspur passt auf den Täter (nur gelogene Deutungen lassen ihn weg).
    }
    for (const c of cases) {
      const e = generateEvidence(c.before, c.cast);
      for (const t of e.traces) if (t.source.kind === "crime") expect(t.pointsTo).toContain(lead(c));
    }
  });

  it("is deterministic per cast", () => {
    const c = cases[3]!;
    expect(generateEvidence(c.before, c.cast)).toEqual(generateEvidence(c.before, c.cast));
  });
});

describe("investigation", () => {
  it("knows only the people of the report and refuses questions to strangers", () => {
    const c = cases[0]!;
    const s = startInvestigation(c.before, c.cast, bank);
    expect([...s.known]).toEqual([...s.evidence.report.known]);
    const stranger = c.cast.participants.find((p) => !s.known.has(p.id) && p.role !== "victim")!;
    const e = step(s, { kind: "ask", who: stranger.id, occasion: "whereabouts" });
    expect(e.text).toContain("kennst du noch nicht");
    expect(s.t).toBe(7 * 60);
  });

  it("brings people into the notebook through readers and answers", () => {
    let grew = 0;
    for (const c of cases.slice(0, 15)) {
      const s = startInvestigation(c.before, c.cast, bank);
      const before = s.known.size;
      for (const p of s.evidence.places) if (placeOpen(s, p) === null) step(s, { kind: "search", place: p.id });
      for (const t of allTraces(s)) if (s.found.has(t.id) && t.readBy.length > 0 && !s.readings.has(t.id)) step(s, { kind: "read", trace: t.id, reader: t.readBy[0]! });
      if (s.known.size > before) grew++;
    }
    expect(grew).toBeGreaterThan(10);
  });

  it("costs time per action, closes the tavern by day and lets footprints wash away", () => {
    const c = cases.find((x) => generateEvidence(x.before, x.cast).traces.some((t) => t.decaysAt === at(1, 10)))!;
    const s = startInvestigation(c.before, c.cast, bank);
    const tavern = s.evidence.places.find((p) => p.id === "taverne")!;
    expect(placeOpen(s, tavern)).not.toBeNull();
    step(s, { kind: "wait", until: "evening" });
    expect(phaseOf(s.t)).toBe("evening");
    expect(placeOpen(s, tavern)).toBeNull();
    const rain = s.evidence.traces.find((t) => t.decaysAt === at(1, 10))!;
    step(s, { kind: "search", place: rain.place });
    expect(s.found.has(rain.id)).toBe(false);
    const fresh = startInvestigation(c.before, c.cast, bank);
    step(fresh, { kind: "search", place: rain.place });
    expect(fresh.found.has(rain.id)).toBe(true);
    expect(fresh.t).toBeGreaterThan(7 * 60);
  });

  it("warns the culprit when the player asks around him, and he runs out of patience at his deadline", () => {
    const c = cases[1]!;
    const s = startInvestigation(c.before, c.cast, bank);
    const deadline = s.deadline;
    s.known.add(lead(c));
    step(s, { kind: "ask", who: lead(c), occasion: "whereabouts" });
    expect(s.heat).toBeGreaterThan(0);
    step(s, { kind: "wait", until: "evening" });
    step(s, { kind: "wait", until: "sleep" });
    expect(s.deadline).toBeLessThan(deadline);
    expect(s.moves.length + (s.ended ? 1 : 0)).toBeGreaterThan(0);
    for (let i = 0; i < 6 && s.ended === null; i++) step(s, { kind: "wait", until: "sleep" });
    expect(["fled", "mob"]).toContain(s.ended?.kind);
    expect(step(s, { kind: "search", place: "tatort" }).text).toContain("vorbei");
  });

  it("replays the same link to the same state", () => {
    const c = cases[2]!;
    const actions: Action[] = [{ kind: "search", place: "tatort" }, { kind: "wait", until: "evening" }, { kind: "search", place: "taverne" }, { kind: "wait", until: "sleep" }];
    const raw = encodeInvestigation(actions);
    expect(decodeInvestigation(raw)).toEqual(actions);
    const a = replayInvestigation(c.before, c.cast, bank, actions);
    const b = replayInvestigation(c.before, c.cast, bank, decodeInvestigation(raw));
    expect(a.t).toBe(b.t);
    expect([...a.found]).toEqual([...b.found]);
    expect(decodeInvestigation("s:../x,r:s1:EVIL,a:edith-scrope:whereabouts,w:schlaf")).toEqual([{ kind: "ask", who: "villager:edith-scrope", occasion: "whereabouts" }, { kind: "wait", until: "sleep" }]);
  });
});

describe("trial", () => {
  it("holds the accusation before the accused's court and ends the case", () => {
    const courts = new Set<string>();
    for (const c of cases.slice(0, 20)) {
      const s = startInvestigation(c.before, c.cast, bank);
      const who = lead(c);
      s.known.add(who);
      step(s, { kind: "accuse", who, church: false });
      expect(s.ended?.kind).toMatch(/verdict|fled/);
      if (s.ended?.verdict !== undefined) {
        courts.add(s.ended.verdict.court);
        expect(s.ended.verdict.right).toBe(true);
      }
      expect(step(s, { kind: "search", place: "tatort" }).text).toContain("vorbei");
    }
    expect(courts.size).toBeGreaterThan(1);
  });

  it("makes the culprit bleed in church when he denies loudly, and never an innocent", () => {
    let bled = 0;
    for (const c of cases) {
      const s = startInvestigation(c.before, c.cast, bank);
      s.known.add(lead(c));
      step(s, { kind: "accuse", who: lead(c), church: true });
      if (s.ended?.verdict?.exhibits.some((e) => e.what.includes("Kirchenblut"))) bled++;
      const innocent = c.cast.participants.find((p) => p.role === "involved")!;
      const t = startInvestigation(c.before, c.cast, bank);
      t.known.add(innocent.id);
      step(t, { kind: "accuse", who: innocent.id, church: true });
      expect(t.ended?.verdict?.exhibits.some((e) => e.what.includes("Kirchenblut")) ?? false).toBe(false);
    }
    expect(bled).toBeGreaterThan(0);
  });

  it("lets the player drop the case and encodes accusations in the link", () => {
    const actions: Action[] = [{ kind: "accuse", who: "villager:edith-scrope", church: true }, { kind: "drop" }];
    expect(decodeInvestigation(encodeInvestigation(actions))).toEqual(actions);
    const c = cases[0]!;
    const s = startInvestigation(c.before, c.cast, bank);
    step(s, { kind: "drop" });
    expect(s.ended?.kind).toBe("dropped");
  });
});

describe("currency", () => {
  it("sells gifts in the morning only, and money changes patience, not facts", () => {
    const c = cases[0]!;
    const s = startInvestigation(c.before, c.cast, bank);
    expect(step(s, { kind: "buy", gift: "gin" }).text).toContain("kaufst");
    expect(s.purse).toBe(17);
    expect(s.bag.get("gin")).toBe(1);
    step(s, { kind: "wait", until: "evening" });
    expect(step(s, { kind: "buy", gift: "gin" }).text).toContain("nur morgens");
    const payer = [...s.known].find((id) => s.verhoer.reactions.has(id))!;
    const before = s.verhoer.patience.get(payer)!;
    const answers = s.verhoer.reactions.get(payer)!.answers;
    step(s, { kind: "pay", who: payer, with: "gin" });
    expect(s.verhoer.patience.get(payer)).not.toBe(before);
    expect(s.verhoer.reactions.get(payer)!.answers).toBe(answers);
  });

  it("insults the priest with money", () => {
    const c = cases.find((x) => x.cast.participants.some((p) => p.id === "villager:hosea-vantry"))!;
    const s = startInvestigation(c.before, c.cast, bank);
    s.known.add("villager:hosea-vantry");
    const before = s.verhoer.patience.get("villager:hosea-vantry")!;
    step(s, { kind: "pay", who: "villager:hosea-vantry", with: "coin" });
    expect(s.purse).toBe(20);
    expect(s.verhoer.patience.get("villager:hosea-vantry")).toBe(Math.max(0, before - 3));
  });

  it("sells a secret trace to the person whose secret it is, and only as a lead", () => {
    let checked = 0;
    for (const c of cases.slice(0, 30)) {
      const s = startInvestigation(c.before, c.cast, bank);
      for (const p of s.evidence.places) if (placeOpen(s, p) === null) step(s, { kind: "search", place: p.id });
      if (s.ended !== null) continue;
      const t = allTraces(s).find((x) => s.found.has(x.id) && x.source.kind === "secret");
      if (t === undefined || t.source.kind !== "secret") continue;
      const owner = t.source.person;
      const stranger = s.evidence.suspects.find((id) => id !== owner && !t.pointsTo.includes(id) && !c.cast.participants.some((p) => p.id === id && p.role === "culprit"));
      if (stranger !== undefined) {
        s.known.add(stranger);
        s.talkingTo = stranger;
        expect(step(s, { kind: "sell", trace: t.id, to: stranger }).text).toMatch(/Was geht mich das an/);
        expect(s.destroyed.has(t.id)).toBe(false);
      }
      s.known.add(owner);
      s.talkingTo = owner;
      const purse = s.purse;
      const e = step(s, { kind: "sell", trace: t.id, to: owner });
      if (s.ended !== null) continue;
      expect(s.purse).toBeGreaterThan(purse);
      expect(s.destroyed.has(t.id)).toBe(true);
      expect(s.readings.has(t.id)).toBe(false);
      expect(e.effects.join(" ")).toMatch(/hat mit dieser Spur zu tun/);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("lets the culprit buy evidence against him, and nobody else", () => {
    for (const c of cases.slice(0, 20)) {
      const s = startInvestigation(c.before, c.cast, bank);
      for (const p of s.evidence.places) if (placeOpen(s, p) === null) step(s, { kind: "search", place: p.id });
      const t = allTraces(s).find((x) => s.found.has(x.id) && x.source.kind === "crime");
      if (t === undefined || s.ended !== null) continue;
      const innocent = s.evidence.suspects.find((id) => !c.cast.participants.some((p) => p.id === id && p.role === "culprit") && !(t.source.kind === "secret" && t.source.person === id) && !c.cast.participants.some((p) => p.role === "culprit" && t.pointsTo.includes(p.id) && closeness(s.village.villagers.find((v) => v.id === id)!, s.village.villagers.find((v) => v.id === p.id)!) >= 3))!;
      s.known.add(innocent);
      s.known.add(lead(c));
      const purse = s.purse;
      s.talkingTo = lead(c);
      step(s, { kind: "sell", trace: t.id, to: innocent });
      expect(s.purse).toBe(purse);
      s.talkingTo = innocent;
      step(s, { kind: "sell", trace: t.id, to: lead(c) });
      expect(s.purse).toBe(purse);
      expect(s.destroyed.has(t.id)).toBe(false);
      s.talkingTo = innocent;
      step(s, { kind: "sell", trace: t.id, to: innocent });
      expect(s.purse).toBe(purse);
      s.talkingTo = lead(c);
      step(s, { kind: "sell", trace: t.id, to: lead(c) });
      expect(s.purse).toBeGreaterThan(purse);
      expect(s.destroyed.has(t.id)).toBe(true);
      return;
    }
    throw new Error("kein Fall mit gefundener Täterspur");
  });

  it("ends the case when the investigator takes the culprit's money, and encodes it all", () => {
    const c = cases[0]!;
    const s = startInvestigation(c.before, c.cast, bank);
    s.bribe = 12;
    step(s, { kind: "bribe", accept: true });
    expect(s.ended?.kind).toBe("deal");
    expect(s.purse).toBe(32);
    const actions: Action[] = [{ kind: "buy", gift: "mehl" }, { kind: "pay", who: "villager:nell-bunce", with: "gossip:3" }, { kind: "pay", who: "villager:nell-bunce", with: "coin" }, { kind: "sell", trace: "s4", to: "villager:hamish-crowle" }, { kind: "bribe", accept: false }];
    expect(decodeInvestigation(encodeInvestigation(actions))).toEqual(actions);
  });
});

describe("sects", () => {
  const withMember = cases.find((c) => c.cast.participants.some((p) => p.role !== "victim" && c.before.villagers.find((v) => v.id === p.id)!.sect !== null))!;
  const member = withMember.cast.participants.map((p) => withMember.before.villagers.find((v) => v.id === p.id)!).find((v) => v.sect !== null)!;

  it("lowers a sect's favour when a member is exposed and raises its enemies'", () => {
    const s = startInvestigation(withMember.before, withMember.cast, bank);
    s.known.add(member.id);
    step(s, { kind: "expose", who: member.id, sect: member.sect! });
    expect(s.favour.get(member.sect!)).toBe(-3);
    expect(s.exposedMembers.has(member.id)).toBe(true);
    expect(s.verhoer.closed.has(member.id)).toBe(true);
  });

  it("warns before it hurts and hurts before it kills", () => {
    const s = startInvestigation(withMember.before, withMember.cast, bank);
    s.favour.set(member.sect!, -6);
    (s as { fear: number }).fear = -99;
    s.deadline = 99 * 24 * 60;
    step(s, { kind: "wait", until: "evening" });
    step(s, { kind: "wait", until: "sleep" });
    expect(s.warned.has(member.sect!)).toBe(true);
    expect(s.ended).toBeNull();
    for (let i = 0; i < 3 && s.ended === null; i++) step(s, { kind: "wait", until: "sleep" });
    const enemyProtects = s.village.sects.some((x) => (s.favour.get(x.id) ?? 0) >= 3);
    if (!enemyProtects) expect(s.ended?.kind).toBe("murdered");
  });

  it("encodes exposing and appeasing", () => {
    const actions: Action[] = [{ kind: "expose", who: "villager:edith-scrope", sect: "sect:witwenwache" }, { kind: "appease", sect: "sect:waage" }];
    expect(decodeInvestigation(encodeInvestigation(actions))).toEqual(actions);
  });
});

describe("checks without dice", () => {
  it("weighs the situation against the difficulty, the same every time", () => {
    const v = small.villagers.find((x) => x.temperament === "soft")!;
    const base = { kind: "intimidate" as const, person: v, feeling: "indifference", patienceLeft: 4, leverage: 0, tracesNaming: 0, secretExposed: false, paid: false, evening: false, night: false, exhausted: false, wounded: false, tries: 0, grudge: false };
    expect(judge(base)).toEqual(judge(base));
    expect(judge(base).success).toBe(false);
    expect(judge({ ...base, leverage: 1, feeling: "fear" }).success).toBe(true);
    expect(judge({ ...base, leverage: 1, feeling: "fear", tries: 3 }).success).toBe(false);
    expect(judge({ ...base, grudge: true }).difficulty).toBe(judge(base).difficulty + 2);
  });

  it("shows the breakdown and makes a failed intimidation a grudge", () => {
    const c = cases[0]!;
    const s = startInvestigation(c.before, c.cast, bank);
    const who = [...s.known].find((id) => s.verhoer.reactions.has(id))!;
    const e = step(s, { kind: "check", who, check: "intimidate" });
    expect(e.check?.difficulty).toBeGreaterThan(0);
    if (e.check?.success === false) {
      expect(s.grudges.has(who)).toBe(true);
      expect(carryOut(s).grudges).toContain(who);
    }
    expect(decodeInvestigation(encodeInvestigation([{ kind: "check", who, check: "insight" }]))).toEqual([{ kind: "check", who, check: "insight" }]);
  });
});

describe("consequences across cases", () => {
  const run = generateRun(small, 5, { bank }).cases;
  const wrongVerdict = () => {
    for (const c of run) {
      for (const p of c.cast.participants.filter((x) => x.role === "involved")) {
        const s = startInvestigation(c.before, c.cast, bank);
        s.known.add(p.id);
        step(s, { kind: "accuse", who: p.id, church: false });
        if (s.ended?.verdict?.convicted === true) return { c, s };
      }
    }
    return null;
  };

  it("never surfaces a wrong verdict in its own case, but one or two cases later", () => {
    const w = wrongVerdict();
    expect(w).not.toBeNull();
    const { c, s } = w!;
    expect(s.carried).toHaveLength(0);
    const out = carryOut(s);
    expect(out.refunds).toHaveLength(1);
    expect([1, 2]).toContain(out.refunds[0]!.wait);
    const next = run[c.index] ?? run[0]!;
    const b = startInvestigation(next.before, next.cast, bank, { carry: out });
    const letter = (x: { carried: string[] }) => x.carried.some((t) => t.includes("Kreisrichter"));
    if (out.refunds[0]!.wait === 1) {
      expect(letter(b)).toBe(true);
      expect(b.purse).toBeLessThan(out.purse);
    } else {
      expect(letter(b)).toBe(false);
      const later = carryOut(b);
      expect(later.refunds[0]!.wait).toBe(1);
      expect(letter(startInvestigation(next.before, next.cast, bank, { carry: later }))).toBe(true);
    }
  });

  it("carries money and sect favour, and keeps the dead dead", () => {
    const c = run[0]!;
    const s = startInvestigation(c.before, c.cast, bank);
    step(s, { kind: "buy", gift: "gin" });
    s.favour.set("sect:waage", -3);
    const victim = c.cast.participants.find((p) => p.role === "involved")!.id;
    s.dead.add(victim);
    step(s, { kind: "drop" });
    const out = carryOut(s);
    expect(out.purse).toBe(17);
    expect(out.standing).toBe(-1);
    const later = run.find((x) => x.cast.participants.some((p) => p.id === victim) && x !== c);
    const t = startInvestigation((later ?? c).before, (later ?? c).cast, bank, { carry: out });
    expect(t.purse).toBe(17);
    expect(t.favour.get("sect:waage")).toBe(-3);
    if (later !== undefined) expect(t.dead.has(victim)).toBe(true);
    expect(FRESH_CARRY.purse).toBe(20);
  });

  it("plays the cases of a run one after another in the tester", async () => {
    const handler = createWebHandler();
    const one = await handler("GET", "/dorf/ermittlung?seed=5&fall=1&l1=x:aufgeben", async () => null);
    expect(one.body).toContain("Weiter zu Fall 2");
    const two = await handler("GET", "/dorf/ermittlung?seed=5&fall=2&l1=x:aufgeben", async () => null);
    expect(two.body).toContain("Aus früheren Fällen");
    expect(two.body).toContain("Ruf");
  });
});

describe("voices", () => {
  it("lets the people speak with their own signature lines often, but not always the same", () => {
    let own = 0;
    let all = 0;
    for (const c of cases.slice(0, 30)) {
      const s = startInvestigation(c.before, c.cast, bank);
      for (const r of s.verhoer.reactions.values())
        for (const a of r.answers) {
          if (a.blockId === null) continue;
          all++;
          if (a.blockId.startsWith("figur.") || a.blockId.startsWith("antwort.")) {
            own++;
            expect(a.blockId).toContain(r.villager.id.replace("villager:", ""));
            expect(a.text).not.toMatch(/\{[A-Za-z]+\}/);
          }
        }
    }
    // Etwa ein Viertel eigene Sätze: genug Stimme, ohne dass jemand in jedem Run denselben Satz sagt. Seit
    // Signatursätze nur noch im eigenen Gefühl kommen (2026-12-21), sind es etwas weniger als ein Drittel.
    expect(own / all).toBeGreaterThan(0.2);
  });
});

describe("clock", () => {
  it("spreads a run over about a month with one new moon in view", () => {
    const cal = runCalendar(4, 5);
    expect(cal.startDays[0]).toBe(0);
    expect(cal.startDays[4]!).toBeGreaterThan(10);
    const moons = Array.from({ length: 30 }, (_, d) => moonOn(cal.moonAge, d).phase);
    expect(moons).toContain("new");
    expect(phaseOf(at(1, 7))).toBe("morning");
    expect(phaseOf(at(1, 23))).toBe("night");
  });
});

describe("tester page", () => {
  it("serves /dorf/ermittlung and links it from the run", async () => {
    const handler = createWebHandler();
    const page = await handler("GET", "/dorf/ermittlung?seed=3&fall=2", async () => null);
    expect(page.status).toBe(200);
    expect(page.body).toContain("Mondkalender");
    expect(page.body).toContain("Durchsuchen");
    const next = await handler("GET", "/dorf/ermittlung?seed=3&fall=2&log=s:tatort,w:abend", async () => null);
    expect(next.body).toContain("Abend");
    expect((await handler("GET", "/dorf/ermittlung?seed=3&fall=0", async () => null)).status).toBe(400);
    expect((await handler("GET", "/dorf/run?seed=3", async () => null)).body).toContain("/dorf/ermittlung?seed=3");
  });

  it("starts a talk with a greeting: the person answers, then the questions open on a wide card", async () => {
    const handler = createWebHandler();
    const first = (await handler("GET", "/dorf/ermittlung?seed=3&fall=1", async () => null)).body;
    expect(first).toContain("Ansprechen");
    const slug = /a%3A([a-z0-9-]+)%3Agreeting/.exec(first)![1]!;
    const talk = (await handler("GET", `/dorf/ermittlung?seed=3&fall=1&l1=a:${slug}:greeting`, async () => null)).body;
    expect(talk).toContain("im Gespräch");
    expect(talk).toContain('class="talk"');
    // Brack spricht zuerst, mit einer echten Zeile (welche, hängt am Fall).
    expect(talk).toMatch(/class="me"[^<]*<span[^<]*<\/span>[^<]{10,}/);
    expect(talk).toContain("Auf den Ton eingehen");
    expect(first).toContain("Ansprechen, im Ton:");
    const rough = (await handler("GET", `/dorf/ermittlung?seed=3&fall=1&l1=a:${slug}:greeting:schroff,t:${slug}:erzaehlen`, async () => null)).body;
    expect(rough).toContain("im Gespräch");
    expect(rough).not.toContain("Auf den Ton eingehen");
    expect(talk).toContain("Wo warst du?");
  });

  it("greets without costing patience or giving anything away", () => {
    const c = cases[0]!;
    const s = startInvestigation(c.before, c.cast, bank);
    const who = [...s.known].find((id) => s.verhoer.reactions.has(id))!;
    const before = s.verhoer.patience.get(who);
    const t = s.t;
    const e = step(s, { kind: "ask", who, occasion: "greeting" });
    expect(e.text.length).toBeGreaterThan(0);
    expect(s.verhoer.patience.get(who)).toBe(before);
    expect(s.verhoer.leverage.length).toBe(0);
    expect(s.t - t).toBe(10);
    expect(s.talkingTo).toBe(who);
  });
});

describe("Spur deuten (Überarbeitung 2026-12-18)", () => {
  it("zählt den Deuter nicht selbst unter „Da fallen mir ein“, sondern sagt es offen", () => {
    let checked = 0;
    for (const c of cases) {
      const s = startInvestigation(c.before, c.cast, bank);
      const t = allTraces(s).find((x) => x.readBy.some((r) => x.pointsTo.includes(r)));
      if (t === undefined) continue;
      const reader = t.readBy.find((r) => t.pointsTo.includes(r))!;
      if (c.before.villagers.find((v) => v.id === reader)?.status !== "alive") continue;
      s.found.set(t.id, s.t);
      s.known.add(reader);
      const e = step(s, { kind: "read", trace: t.id, reader });
      if (e.text.startsWith("(")) continue;
      const name = c.before.villagers.find((v) => v.id === reader)!.name;
      const list = /Da fallen mir ein: ([^.]*)\./.exec(e.text)?.[1] ?? "";
      expect(list).not.toContain(name);
      if (s.readings.get(t.id)?.names.includes(reader)) expect(e.text).toMatch(/ich selbst|mich selbst/);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe("Neue Leute finden (Überarbeitung 2026-12-18)", () => {
  it("Herumfragen bringt eine neue Person aus dem Fall, bis keiner mehr übrig ist", () => {
    for (const c of cases.slice(0, 6)) {
      const s = startInvestigation(c.before, c.cast, bank);
      const talkable = c.cast.participants.filter((p) => s.verhoer.reactions.has(p.id) && p.role !== "victim").length;
      let guard = 0;
      while (s.ended === null && guard++ < 20) {
        const before = s.known.size;
        const t0 = s.t;
        const e = step(s, { kind: "scout" });
        if (s.ended !== null) break;
        if (e.text.includes("schon in deinem Notizbuch")) break;
        expect(s.known.size).toBe(before + 1);
        expect(s.t).toBeGreaterThan(t0);
      }
      if (s.ended === null) expect([...s.known].filter((id) => s.verhoer.reactions.has(id) && c.cast.participants.find((p) => p.id === id)?.role !== "victim").length).toBe(talkable);
    }
    expect(decodeInvestigation(encodeInvestigation([{ kind: "scout" }]))).toEqual([{ kind: "scout" }]);
  });

  it("wer zum ersten Mal redet, erwähnt neue Leute aus dem Fall, mit der ersten echten Antwort", () => {
    let grew = 0;
    for (const c of cases) {
      const s = startInvestigation(c.before, c.cast, bank);
      const [who] = [...s.known].filter((id) => s.verhoer.reactions.has(id));
      if (who === undefined) continue;
      const before = s.known.size;
      step(s, { kind: "ask", who, occasion: "greeting" });
      // Der Gruß ist nur ein Gruß (Seb 2026-12-19); die Namen fallen mit der nächsten Antwort.
      if (!s.verhoer.closed.has(who)) expect(s.known.size).toBe(before);
      const e = step(s, { kind: "ask", who, occasion: "whereabouts" });
      if (s.known.size > before) {
        grew++;
        expect(e.effects.join(" ")).toMatch(/Neu im Notizbuch/);
      }
    }
    expect(grew).toBeGreaterThan(cases.length / 2);
  });

  it("eine Spur lässt sich einem zweiten Fachmann zeigen", () => {
    let checked = 0;
    for (const c of cases) {
      const s = startInvestigation(c.before, c.cast, bank);
      const t = allTraces(s).find((x) => x.readBy.filter((r) => c.before.villagers.find((v) => v.id === r)?.status === "alive").length >= 2);
      if (t === undefined) continue;
      const [a, b] = t.readBy.filter((r) => c.before.villagers.find((v) => v.id === r)?.status === "alive");
      s.found.set(t.id, s.t);
      step(s, { kind: "read", trace: t.id, reader: a! });
      if (s.ended !== null || !s.readings.has(t.id)) continue;
      const e = step(s, { kind: "read", trace: t.id, reader: b! });
      if (s.ended !== null) continue;
      expect(s.secondOpinions.get(t.id)?.[0]?.reader).toBe(b);
      expect(e.effects.join(" ")).toMatch(/Zweite Meinung/);
      expect(step(s, { kind: "read", trace: t.id, reader: b! }).text).toMatch(/schon erklärt/);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe("Befunde aus dem blinden Durchgang", () => {
  it("vor Gericht zählt die zweite Meinung, wenn der erste Fachmann den Täter verschweigt", () => {
    let checked = 0;
    for (const c of cases) {
      const s = startInvestigation(c.before, c.cast, bank);
      const culprit = lead(c);
      const t = s.evidence.traces.find((x) => x.source.kind === "crime" && x.readBy.length > 0 && x.pointsTo.length >= 2);
      if (t === undefined) continue;
      s.found.set(t.id, s.t);
      s.readings.set(t.id, { reader: "villager:a", text: "", names: t.pointsTo.filter((x) => x !== culprit), lied: true });
      const against = () => hold(s, culprit, false).exhibits.find((x) => x.what.includes(t.text));
      expect(against()?.weight ?? 0).toBeLessThanOrEqual(0);
      s.secondOpinions.set(t.id, [{ reader: "villager:b", text: "", names: [...t.pointsTo], lied: false }]);
      expect(against()?.weight).toBeGreaterThan(0);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("das Opfer rächt den Verurteilten nicht", () => {
    let related = 0;
    for (const c of cases) {
      const s = startInvestigation(c.before, c.cast, bank);
      const culprit = lead(c);
      s.verhoer.confessed.add(culprit);
      const victims = c.cast.participants.filter((p) => p.role === "victim").map((p) => p.id as string);
      const v = hold(s, culprit, false);
      if (v.convicted && c.before.villagers.some((x) => victims.includes(x.id) && x.bonds.some((b) => b.to === culprit && b.kind === "family" && b.strength >= 3))) related++;
      for (const id of victims) expect(v.avengers).not.toContain(id);
    }
    expect(related).toBeGreaterThan(0);
  });

  it("wer gerade im Gespräch ist, wird nicht tot aufgefunden", () => {
    let struck = 0;
    for (const c of cases) {
      const s = startInvestigation(c.before, c.cast, bank);
      if (c.before.villagers.find((v) => v.id === lead(c))!.temperament !== "hard") continue;
      const who = c.cast.participants.find((p) => p.role === "involved" && s.verhoer.reactions.has(p.id))!.id;
      s.known.add(who);
      step(s, { kind: "ask", who, occasion: "greeting" });
      s.deadline = s.t + 10;
      step(s, { kind: "ask", who, occasion: "whereabouts" });
      expect(s.dead.has(who)).toBe(false);
      if (s.struckAgain) struck++;
    }
    expect(struck).toBeGreaterThan(0);
  });
});

describe("Spuren aus Bausteinen (spuren.json)", () => {
  it("setzt Spurtexte aus Ding, Stelle, Zustand und Rahmen zusammen und prüft die Bausteine", async () => {
    const { generateEvidence, checkTraceTexts, traceVariety } = await import("../src/village/evidence.ts");
    let used = 0;
    for (const c of cases.slice(0, 10)) {
      const base = generateEvidence(c.before, c.cast);
      const t = base.traces.find((x) => x.source.kind === "crime");
      if (t === undefined) continue;
      const parts = {
        spuren: [{ feature: t.feature, place: t.place, dinge: ["ein Ding A", "ein Ding B", "ein Ding C"], deutungen: ["Deutung A.", "Deutung B."] }],
        stellen: { [t.place]: ["an Stelle eins", "an Stelle zwei"] },
        zustaende: { [t.kind]: ["frisch", "halb verwischt"] },
        rahmen: { [t.kind]: ["{Stelle} liegt {Ding}, {Zustand}.", "Man sieht {Ding}."] },
      };
      const village = { ...c.before, traceParts: parts };
      expect(checkTraceTexts(village)).toEqual([]);
      expect(traceVariety(village, t.feature, t.place, t.kind)).toBe(3 * 2 * 2 + 3);
      const again = generateEvidence(village, c.cast).traces.find((x) => x.id === t.id)!;
      expect(again.feature).toBe(t.feature);
      expect(again.text).toMatch(/Ding [ABC]/);
      expect(again.text).not.toMatch(/[{}]/);
      expect(["Deutung A.", "Deutung B."]).toContain(again.reading.split(" ").slice(0, 2).join(" "));
      used++;
    }
    expect(used).toBeGreaterThan(0);
    const v = cases[0]!.before;
    const bad = { ...v, traceParts: { spuren: [{ feature: "gibt:es:nicht", place: "tatort", dinge: ["x"], deutungen: [] }], stellen: { nirgends: ["da"] }, zustaende: {}, rahmen: { physical: ["ohne Ding", "{Ding} {Wetter}"] } } };
    const msg = checkTraceTexts(bad).join(" ");
    expect(msg).toMatch(/keine Spur/);
    expect(msg).toMatch(/unbekannter Ort/);
    expect(msg).toMatch(/ohne \{Ding\}/);
    expect(msg).toMatch(/unbekannter Platzhalter/);
  });
});

describe("Notizbuch nur aus dem, was gesagt wurde", () => {
  it("trägt aus einer Antwort nur Leute ein, deren Name im Satz vorkommt", () => {
    let checked = 0;
    for (const c of cases.slice(0, 12)) {
      const s = startInvestigation(c.before, c.cast, bank);
      for (const id of [...s.known]) {
        if (s.ended !== null) break;
        for (const occasion of ["suspicion", "about_victim", "suspicion"] as const) {
          if (s.ended !== null) break;
          const e = step(s, { kind: "ask", who: id, occasion });
          const line = e.effects.find((f) => f.startsWith("Neu im Notizbuch:"));
          if (line === undefined) continue;
          for (const name of line.slice("Neu im Notizbuch: ".length, -1).split(", ")) {
            expect(name.split(/\s+/).some((w) => w.length > 2 && e.text.toLowerCase().includes(w.toLowerCase()))).toBe(true);
            checked++;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});
