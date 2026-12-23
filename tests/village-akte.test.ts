import { describe, expect, it } from "vitest";
import { hagsend } from "../src/village/hagsend.ts";
import { generateRun } from "../src/village/run.ts";
import { defaultBank } from "../src/village/voice/bank-files.ts";
import { runCalendar } from "../src/village/clock.ts";
import { carryOut, decodeInvestigation, encodeInvestigation, ofAge, placeOpen, replayInvestigation, startInvestigation, type Action } from "../src/village/investigation.ts";
import { deskStep, openDesk, reopenable, replayDesk } from "../src/village/akte.ts";
import type { Place } from "../src/village/evidence.ts";
import { courtOf } from "../src/village/trial.ts";
import { caseRecord } from "../src/village/meta.ts";
import { createWebHandler } from "../src/play/web.ts";

// Seed 158: beide ersten Fälle sind überschaubar (Rivale am zweiten Abend); im ersten hängt er einen Unschuldigen.
const bank = defaultBank();
const seed = 158;
const run = generateRun(hagsend(), seed, { bank });
const cal = runCalendar(seed, run.cases.length);
const opts = (i: number) => ({ runDay: cal.startDays[i - 1] ?? 0, moonAge: cal.moonAge, rival: "Silas Fenwick" });
const sleep3: Action[] = [{ kind: "wait", until: "sleep" }, { kind: "wait", until: "sleep" }, { kind: "wait", until: "sleep" }];
// Herumfragen, bis alle Beteiligten (auch der Täter) im Notizbuch stehen.
const scouts: Action[] = Array.from({ length: 10 }, () => ({ kind: "scout" as const }));
const caseOne = () => replayInvestigation(run.cases[0]!.before, run.cases[0]!.cast, bank, sleep3, opts(1));
const lead = run.cases[0]!.cast.participants.find((p) => p.role === "culprit" && p.culpritRole === "direct_actor")!.id;
const caseTwo = (prev: ReturnType<typeof caseOne>) => startInvestigation(run.cases[1]!.before, run.cases[1]!.cast, bank, { ...opts(2), carry: carryOut(prev) });

describe("alte Akte nach Fehlurteil des Rivalen", () => {
  it("seed 158 has two simple cases, so the rival comes on the second evening", () => {
    expect(caseOne().rivalEvening).toBe(1);
    expect(caseTwo(caseOne()).rivalEvening).toBe(1);
  });

  it("the rival's innocent is dead in the next case, and the file can be taken up again", () => {
    const one = caseOne();
    expect(one.ended?.kind).toBe("rival");
    const hanged = one.ended!.rivalHanged!;
    expect(hanged).toBeDefined();
    expect(carryOut(one).dead).toContain(hanged);
    expect(reopenable(one)).toBe(true);
    const desk = replayDesk(caseTwo(one), one, [{ kind: "file", open: true }]);
    expect(desk.focus).toBe("old");
    expect(desk.old!.ended).toBeNull();
    expect(desk.old!.dead.has(hanged)).toBe(true);
    // Die Uhr der alten Akte steht auf derselben Stunde wie der laufende Fall.
    expect(desk.old!.runDay * 1440 + desk.old!.t).toBe(desk.current.runDay * 1440 + desk.current.t);
  });

  it("time spent on the old file is missing in the running case", () => {
    const one = caseOne();
    const desk = replayDesk(caseTwo(one), one, [{ kind: "file", open: true }, { kind: "scout" }, { kind: "scout" }, { kind: "file", open: false }]);
    expect(desk.focus).toBe("current");
    expect(desk.current.t).toBe(7 * 60 + 2 * 60);
    // Zwei Tage an der alten Akte: im laufenden Fall kommt der Rivale am zweiten Abend.
    const long = replayDesk(caseTwo(caseOne()), caseOne(), [{ kind: "file", open: true }, ...sleep3]);
    expect(long.current.ended?.kind).toBe("rival");
    expect(long.news.some((n) => n.where === "current" && n.text.includes("war schneller"))).toBe(true);
  });

  it("convicting the real culprit sets the verdict right and travels on", () => {
    const one = caseOne();
    const hanged = one.ended!.rivalHanged!;
    const desk = replayDesk(caseTwo(one), one, [{ kind: "file", open: true }, ...scouts, { kind: "accuse", who: lead, church: false }]);
    const old = desk.old!;
    expect(old.ended?.verdict?.right).toBe(true);
    expect(old.log.at(-1)!.effects.join(" ")).toContain("hebt das Urteil");
    expect(desk.focus).toBe("current");
    expect(desk.current.purse).toBeGreaterThan(20);
    const carry = carryOut(desk.current);
    expect(carry.dead).toContain(hanged);
    expect(carry.standing).toBeGreaterThanOrEqual(carryOut(caseTwo(caseOne())).standing);
    const rec = caseRecord(old, { seed, caseIndex: 1, cases: 5, title: "x", next: null });
    expect(rec.kind).toBe("corrected");
    expect(rec.innocentDied).toBe(true);
    expect(rec.right).toBe(true);
    // Die alte Akte lässt sich danach nicht noch einmal öffnen.
    const again = replayDesk(caseTwo(caseOne()), caseOne(), [{ kind: "file", open: true }, ...scouts, { kind: "accuse", who: lead, church: false }, { kind: "file", open: true }]);
    expect(again.focus).toBe("current");
  });

  it("der Kreisrichter lässt den laufenden Fall nicht zwei Tage warten", () => {
    let held = 0;
    for (let sd = 1; sd <= 40 && held < 3; sd++) {
      const r = generateRun(hagsend(), sd, { bank, cases: 2 });
      const [a, b] = r.cases;
      const days = runCalendar(sd, r.cases.length).startDays;
      const one = replayInvestigation(a!.before, a!.cast, bank, sleep3, { rival: "Silas Fenwick", runDay: days[0]! });
      const cul = a!.cast.participants.find((p) => p.culpritRole === "direct_actor")!.id;
      if (!reopenable(one) || !ofAge(one, cul) || courtOf(a!.before.villagers.find((v) => v.id === cul)!) !== "kreisrichter") continue;
      const desk = openDesk(startInvestigation(b!.before, b!.cast, bank, { rival: "Silas Fenwick", runDay: days[1]!, carry: carryOut(one) }), one);
      deskStep(desk, { kind: "file", open: true });
      one.known.add(cul);
      const t = desk.current.t;
      deskStep(desk, { kind: "accuse", who: cul, church: false });
      expect(one.ended?.kind).toBe("verdict");
      expect(desk.current.t - t).toBe(60);
      expect(desk.current.ended).toBeNull();
      held++;
    }
    expect(held).toBeGreaterThan(0);
  });

  it("die Nacht bei der Leiche ist am dritten Tag vorbei und wird nicht mehr angeboten", () => {
    const s = startInvestigation(run.cases[0]!.before, run.cases[0]!.cast, bank);
    const night = { id: "totennacht", name: "", minutes: 120, note: "", phases: ["night"], until: 1440 + 360 } as unknown as Place;
    expect(placeOpen(s, night)).toContain("nachts");
    s.t = 3 * 1440 + 12 * 60;
    expect(placeOpen(s, night)).toBe("vorbei");
  });

  it("a file the rival got right cannot be reopened", () => {
    const one = replayInvestigation(run.cases[0]!.before, run.cases[0]!.cast, bank, [{ kind: "drop" }], opts(1));
    expect(reopenable(one)).toBe(false);
    expect(replayDesk(caseTwo(one), one, [{ kind: "file", open: true }]).focus).toBe("current");
  });

  it("encodes the switch in the running case's link and shows both views", async () => {
    const acts: Action[] = [{ kind: "file", open: true }, { kind: "scout" }];
    const enc = encodeInvestigation(acts);
    expect(enc).toBe("o:akte,u:herum");
    expect(decodeInvestigation(enc)).toEqual(acts);
    const handler = createWebHandler();
    const l1 = encodeInvestigation(sleep3);
    const base = `/dorf/ermittlung?seed=${seed}&fall=2&l1=${l1}&rivale=0`;
    const current = String((await handler("GET", base, async () => null)).body);
    expect(current).toContain("Alte Akte: Fall 1");
    expect(current).toContain("o%3Aakte");
    const old = String((await handler("GET", `${base}&l2=${enc}`, async () => null)).body);
    expect(old).toContain("Alte Akte, wieder aufgeschlagen");
    expect(old).toContain("o%3Aakte%2Cu%3Aherum%2Co%3Afall");
    expect(old).not.toContain("Niemanden anklagen");
  });
});
