import { describe, expect, it } from "vitest";
import { accuseView, nightRows, tooYoung } from "../src/village/angebot.ts";
import { companions } from "../src/village/finale.ts";
import { hagsend } from "../src/village/hagsend.ts";
import { carryOut, COURT_AGE, FRESH_CARRY, ofAge, searchedOut, startInvestigation, step, type InvestigationState } from "../src/village/investigation.ts";
import { canVouch, hearNight } from "../src/village/interrogation.ts";
import { confirmOf, HOME, nightOf, sawOf } from "../src/village/nacht.ts";
import { generateRun, type RunCase } from "../src/village/run.ts";
import { caseAgainst, courtInfo, courtOf, hold, weigher } from "../src/village/trial.ts";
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

  it("hält auch den fest, der in dieser Nacht fahren wollte", () => {
    const c = railway[0]!;
    const s = startInvestigation(c.before, c.cast, bank);
    s.known.add(leadOf(c));
    s.deadline = s.t + 6 * 60;
    step(s, { kind: "accuse", who: leadOf(c), church: false });
    expect(s.ended?.kind).toBe("verdict");
  });
});

describe("Flucht", () => {
  it("nur nachts, zur Abfahrtszeit, und am Abend davor fällt es auf", () => {
    const zeiten = new Set<number>();
    for (const c of cases) {
      const s = startInvestigation(c.before, c.cast, bank, { moonAge: c.index % 2 === 0 ? 28 : 10 });
      const said: string[] = [];
      for (let i = 0; i < 20 && s.ended === null; i++) {
        const known = s.leaving;
        said.push(...step(s, { kind: "wait", until: "sleep" }).effects);
        // Wer schlafen will und davon hört, steht am selben Abend noch einmal vor der Wahl.
        if (s.leaving && !known) expect(s.ended).toBeNull();
      }
      const end = s.ended as InvestigationState["ended"];
      if (end?.kind !== "fled") continue;
      expect(said.join(" ")).toContain("dann heute noch");
      zeiten.add(end.t % 1440);
      expect(end.t).toBeGreaterThan(30 * 60);
    }
    expect([...zeiten].every((t) => [14, 60, 240].includes(t))).toBe(true);
    expect(zeiten.size).toBeGreaterThan(1);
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

describe("Vor der Anklage", () => {
  it("sagt, wie stark die Beweise sind, und das Gericht wiegt sie genauso", () => {
    for (const c of cases) {
      const s = startInvestigation(c.before, c.cast, bank);
      for (const id of s.evidence.suspects.filter((x) => ofAge(s, x))) {
        expect(caseAgainst(s, id, false).level).toBe("low");
        // Ein Geständnis ist vor jedem Gericht stark, und niemand erfährt vorher, ob jemand schuldig ist.
        s.verhoer.confessed.add(id);
        expect(caseAgainst(s, id, false).level).toBe("high");
        expect(hold(s, id, false).level).toBe("high");
        s.verhoer.confessed.delete(id);
      }
    }
  });

  it("niemand sitzt über sich selbst zu Gericht", () => {
    const s = startInvestigation(cases[0]!.before, cases[0]!.cast, bank);
    const miller = s.village.villagers.find((v) => v.trade === "Müller")!;
    const priest = s.village.villagers.find((v) => v.trade === "Pfarrer")!;
    expect(weigher(s, miller.id)).toBeUndefined();
    expect(courtInfo(s, "waage", miller.id).name).toContain("Ohne Hamish Crowle");
    expect(courtInfo(s, "kirche", priest.id).name).toContain("ohne den Pfarrer");
    s.dead.add(miller.id);
    expect(weigher(s, priest.id)).toBeUndefined();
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

  it("in der Kirche statt vor dem eigenen Gericht anklagen kostet Ruf", () => {
    const c = cases.find((x) => courtOf(x.before.villagers.find((v) => v.id === leadOf(x))!) !== "kirche")!;
    const s = startInvestigation(c.before, c.cast, bank);
    s.known.add(leadOf(c));
    s.verhoer.confessed.add(leadOf(c));
    step(s, { kind: "accuse", who: leadOf(c), church: true });
    expect(s.ended?.verdict?.convicted).toBe(true);
    expect(carryOut(s).standing).toBe(-1);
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

describe("Zeugen und Spuren", () => {
  it("wer andere am selben Ort gesehen hat, nennt alle", () => {
    let many = 0;
    for (const c of cases) {
      const n = nightOf(c.before, c.cast);
      for (const [who, stay] of n.stays) {
        const there = sawOf(n, who).filter((x) => x.t.kind === "there");
        // Wem der gewässerte Gin die Stunde genommen hat, der nennt keinen (village-moor.test.ts).
        if (stay.lies || there.length < 3 || n.lost.has(who)) continue;
        const s = startInvestigation(c.before, c.cast, bank);
        s.known.add(who);
        step(s, { kind: "ask", who, occasion: "greeting" });
        step(s, { kind: "witness", who });
        const said = `${step(s, { kind: "witness", who }).text} ${s.log.map((e) => e.text).join(" ")}`;
        if (s.verhoer.closed.has(who)) continue;
        many++;
        for (const x of there) expect(said).toContain(person(s, x.who).name);
      }
    }
    expect(many).toBeGreaterThan(0);
  });

  it("eine beseitigte Spur hinterlässt eine Lücke, und eine erklärte zählt vor Gericht nicht", () => {
    const s = cases.map((c) => startInvestigation(c.before, c.cast, bank)).find((x) => x.evidence.traces.some((t) => t.source.kind === "secret" && t.kind === "physical" && t.hour == null))!;
    for (const t of s.evidence.traces) if (t.place === "tatort") s.destroyed.add(t.id);
    if (s.evidence.traces.some((t) => t.place === "tatort")) expect(step(s, { kind: "search", place: "tatort" }).text).toContain("jemand vor dir");
    const t = s.evidence.traces.find((x) => x.source.kind === "secret" && x.kind === "physical" && x.hour == null)!;
    if (t.source.kind !== "secret") throw new Error("unreachable");
    s.found.set(t.id, s.t);
    s.readings.set(t.id, { reader: "x", text: "", names: [...t.pointsTo], lied: false });
    const other = s.evidence.suspects.find((id) => !t.pointsTo.includes(id) && ofAge(s, id))!;
    expect(hold(s, other, true).exhibits.some((e) => e.what.includes(t.text))).toBe(true);
    s.verhoer.exposed.add(`${t.source.person}#${t.source.secretId}`);
    expect(hold(s, other, true).exhibits.some((e) => e.what.includes(t.text))).toBe(false);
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

describe("Was der nächste Fall erzählt", () => {
  it("sagt, warum der Ruf gesunken ist", () => {
    const c = cases[0]!;
    const next = cases[1]!;
    const dropped = startInvestigation(c.before, c.cast, bank);
    step(dropped, { kind: "drop" });
    expect(startInvestigation(next.before, next.cast, bank, { carry: carryOut(dropped) }).carried.join(" ")).toContain("aufgegeben");

    let hanged = 0;
    for (const x of cases) {
      const s = startInvestigation(x.before, x.cast, bank, { rival: "Silas Fenwick" });
      for (let i = 0; i < 12 && s.ended === null; i++) step(s, { kind: "wait", until: "sleep" });
      if (s.ended?.kind !== "rival") continue;
      const slip = carryOut(s).slip!;
      expect(slip).toContain("Silas Fenwick");
      if (s.ended.rivalHanged === undefined) continue;
      expect(slip).toContain(person(s, s.ended.rivalHanged).name);
      hanged++;
    }
    expect(hanged).toBeGreaterThan(0);
  });

  it("ein richtiges Urteil kostet nichts und erklärt nichts", () => {
    expect(carryOut(startInvestigation(cases[0]!.before, cases[0]!.cast, bank)).slip).toBeUndefined();
  });

  it("dieselbe Begegnung steht nur einmal im Notizbuch", () => {
    for (const c of cases) {
      const s = startInvestigation(c.before, c.cast, bank);
      for (const id of s.verhoer.reactions.keys()) {
        s.known.add(id);
        s.verhoer.patience.set(id, 99);
        for (const a of [{ kind: "witness", who: id }, { kind: "witness", who: id }, { kind: "ask", who: id, occasion: "suspicion" }] as const) step(s, a);
      }
      const keys = s.verhoer.testimonies.map((x) => `${x.from}|${x.about}|${x.t.kind}`);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});

describe("Spuren aus einer anderen Stunde", () => {
  it("zählen vor Gericht weder für noch gegen jemanden", () => {
    let checked = 0;
    for (const c of cases) {
      const s = startInvestigation(c.before, c.cast, bank);
      for (const t of s.evidence.traces) (s.found.set(t.id, s.t), s.readings.set(t.id, { reader: "x", text: t.reading, names: [...t.pointsTo], lied: false }));
      const who = s.evidence.suspects.find((id) => ofAge(s, id))!;
      const what = hold(s, who, true).exhibits.map((e) => e.what).join("\n");
      for (const t of s.evidence.traces) {
        if (t.hour == null || t.kind === "statement") continue;
        const inside = (t.hour - s.evidence.report.hour! + 24) % 24 < 2;
        if (!inside) (expect(what).not.toContain(t.text), checked++);
      }
    }
    expect(checked).toBeGreaterThan(20);
  });
});

describe("Wer als Zeuge genannt wird", () => {
  it("lebt noch und ist nicht der, der es sagt (Lauf 316456: der ermordete Müller sah in Fall 4 noch jemanden)", () => {
    const c = cases.find((x) => !x.cast.participants.some((p) => ["Müller", "Pfarrer"].includes(x.before.villagers.find((v) => v.id === p.id)?.trade ?? "")))!;
    const s = startInvestigation(c.before, c.cast, bank);
    const miller = s.village.villagers.find((v) => v.trade === "Müller")!;
    const line = "Der Müller hat mich gesehen, glaub ich.";
    const who = c.cast.participants[0]!.id;
    expect(canVouch(s.verhoer, who, line)).toBe(true);
    expect(canVouch(s.verhoer, miller.id, line)).toBe(false);
    s.verhoer.slain.add(miller.id);
    expect(canVouch(s.verhoer, who, line)).toBe(false);
    expect(canVouch(s.verhoer, who, "Da war es still.")).toBe(true);
  });
});

describe("Moorfall (Lauf 20, Fall 1)", () => {
  const murders = Array.from({ length: 60 }, (_, i) => i + 1).map((seed) => generateRun(village, seed, { bank }).cases[0]!).filter((c) => c.cast.crime === "murder").map((c) => ({ c, s: startInvestigation(c.before, c.cast, bank) }));

  it("lässt niemanden in der Tatstunde gemütlich am Tatort sitzen, und auf dem Friedhof gibt es kein Fensterbrett", () => {
    const graves = murders.filter((x) => /Friedhof/.test(x.s.evidence.report.place));
    const church = murders.filter((x) => /Kirch/.test(x.s.evidence.report.place));
    expect(graves.length).toBeGreaterThan(0);
    for (const x of graves) {
      expect([...x.s.verhoer.night.stays.values()].flatMap((y) => [y.real, y.claim])).not.toContain("auf dem Friedhof");
      for (const t of x.s.evidence.traces.filter((y) => y.place === "tatort")) expect(t.text).not.toMatch(/Fenster|Türanschlag|Türpfosten|Schwelle/);
    }
    for (const x of church) expect([...x.s.verhoer.night.stays.values()].map((y) => y.real)).not.toContain("in der Kirche");
  });

  it("sagt im Notizbuch, wer zwar gelogen hat, aber nicht am Tatort war, und glaubt keinem ertappten Lügner", () => {
    const { s, c } = murders.find((x) => [...x.s.verhoer.night.stays.values()].filter((y) => y.claim === HOME).length >= 2)!;
    const [a, b] = [...s.verhoer.night.stays].filter(([, y]) => y.claim === HOME).map(([id]) => id) as [string, string];
    const other = c.before.villagers.find((v) => !c.cast.participants.some((p) => p.id === v.id))!.id;
    for (const id of [a, b]) { s.known.add(id); s.verhoer.placed.add(id); }
    const effects: string[] = [];
    hearNight(s.verhoer, [{ from: other, about: a, t: { kind: "there", place: "in der Taverne" } }, { from: a, about: b, t: { kind: "there", place: "in der Taverne" } }], effects);
    const row = (id: string) => nightRows(s).find((r) => r.id === id)!;
    expect(row(a).cleared).toMatch(/nicht am Tatort/);
    expect(row(a).against[0]!.name).not.toMatch(/widerlegt/);
    expect(row(b).against[0]!.name).toMatch(/selbst widerlegt/);
  });

  it("zeigt vor der Anklage von Bahnleuten auch, wie die Beweise in der Kirche stünden", () => {
    for (const { s } of murders.slice(0, 15)) for (const id of s.evidence.suspects) {
      const a = accuseView(s, id);
      if (a !== null) expect(a.church !== null).toBe(courtOf(person(s, id)) === "kreisrichter");
    }
  });
});

describe("Handylauf (Lauf 731904)", () => {
  const list = Array.from({ length: 40 }, (_, i) => generateRun(village, i + 1, { bank }).cases[0]!).map((c) => ({ c, s: startInvestigation(c.before, c.cast, bank) }));

  it("macht aus einer Begegnung vor der Tatzeit kein geplatztes Alibi vor Gericht", () => {
    const { c, s } = list.find((x) => [...x.s.verhoer.night.stays].some(([id, y]) => y.claim === HOME && x.s.evidence.suspects.includes(id) && ofAge(x.s, id)))!;
    const [id] = [...s.verhoer.night.stays].find(([x, y]) => y.claim === HOME && s.evidence.suspects.includes(x) && ofAge(s, x))!;
    const other = c.before.villagers.find((v) => !c.cast.participants.some((p) => p.id === v.id))!.id;
    s.known.add(id);
    s.verhoer.placed.add(id);
    hearNight(s.verhoer, [{ from: other, about: id, t: { kind: "outside", hour: (s.verhoer.night.hour + 22) % 24 } }], []);
    expect(s.verhoer.leverage.some((l) => l.against === id && l.text.includes("nicht zur Tatzeit"))).toBe(true);
    expect(nightRows(s).find((r) => r.id === id)!.against[0]).toMatchObject({ text: expect.stringMatching(/nicht zur Tatzeit/), breaks: false });
    expect(caseAgainst(s, id, true).text).toMatch(/geplatztes Alibi/);
    const second = c.before.villagers.find((v) => v.id !== other && !c.cast.participants.some((p) => p.id === v.id))!.id;
    hearNight(s.verhoer, [{ from: second, about: id, t: { kind: "outside", hour: s.verhoer.night.hour } }], []);
    expect(caseAgainst(s, id, true).text).not.toMatch(/geplatztes Alibi/);
  });

  it("lässt niemanden den verdächtigen, dem er selbst ein Alibi gibt", () => {
    let odd = 0;
    let all = 0;
    for (const { s } of list) for (const [id, r] of s.verhoer.reactions) {
      const about = r.answers.find((a) => a.occasion === "suspicion")?.about?.suspect;
      if (about === undefined) continue;
      all++;
      const stays = s.verhoer.night.stays;
      if (stays.get(id)?.claim === `with:${about}` || stays.get(about)?.claim === `with:${id}`) odd++;
    }
    expect(all).toBeGreaterThan(100);
    expect(odd / all).toBeLessThan(0.01);
  });

  it("baut im selben Fall nicht zwei Tatortspuren mit demselben Satzanfang", () => {
    for (const { s } of list) {
      const starts = s.evidence.traces.filter((t) => t.place === "tatort" && t.kind === "physical").map((t) => t.text.split(" ").slice(0, 5).join(" "));
      expect(new Set(starts).size).toBe(starts.length);
    }
  });

  it("sagt, wenn der Täter etwas weggeräumt hat, auch wenn noch anderes dort liegt, und schickt niemanden umsonst zurück", () => {
    const { s } = list.find((x) => x.s.evidence.traces.filter((t) => t.place === "tatort").length >= 2)!;
    const [gone] = s.evidence.traces.filter((t) => t.place === "tatort");
    expect(searchedOut(s, "tatort")).toBe(false);
    s.destroyed.add(gone!.id);
    step(s, { kind: "search", place: "tatort" });
    expect(s.log.at(-1)!.effects.join(" ")).toMatch(/jemand war vor dir hier/);
    expect(searchedOut(s, "tatort")).toBe(true);
  });

  it("lässt auch bei ganz schlechtem Ruf jedem noch drei Fragen, die er vorher hatte", () => {
    const c = cases[0]!;
    const good = startInvestigation(c.before, c.cast, bank);
    const bad = startInvestigation(c.before, c.cast, bank, { carry: { ...FRESH_CARRY, standing: -9 } });
    expect(bad.standing).toBe(-9);
    for (const [id, p] of bad.verhoer.patience) expect(p).toBe(Math.max(Math.min(good.verhoer.patience.get(id)!, 3), good.verhoer.patience.get(id)! - 9));
  });

  it("droht im letzten Fall nicht mit späteren Fällen", () => {
    let seen = 0;
    for (const c of cases) {
      const s = startInvestigation(c.before, c.cast, bank, { plot: { sect: "sect:haarbund", caseIndex: 5, cases: 5 } });
      s.known.add(leadOf(c));
      step(s, { kind: "accuse", who: leadOf(c), church: false });
      const told = s.log.at(-1)!.effects.join(" ");
      if (/Rache:|rächt sich selbst/.test(told)) seen++;
      expect(told).not.toMatch(/später|Folgefall/);
    }
    expect(seen).toBeGreaterThan(5);
  });
});
