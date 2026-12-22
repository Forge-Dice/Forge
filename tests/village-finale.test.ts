import { describe, expect, it } from "vitest";
import { playBot } from "../src/village/balance.ts";
import { deskStep, openDesk } from "../src/village/akte.ts";
import { runCalendar, newMoonNight } from "../src/village/clock.ts";
import { companions, finaleOpen, finaleView, NEED, PRICE_BAND, resultOf, signOf, strength } from "../src/village/finale.ts";
import { hagsend } from "../src/village/hagsend.ts";
import { carryOut, decodeInvestigation, encodeInvestigation, FRESH_CARRY, startInvestigation, step, type Action, type Carry, type InvestigationState } from "../src/village/investigation.ts";
import { caseRecord } from "../src/village/meta.ts";
import { runPlanner, RUN_CASES } from "../src/village/plan.ts";
import { ALTERED, FINALE_HAPPENS, FINALE_PREVENTED, FINALE_WHO, FRAGMENTS, JOINED, PLACE, PLOT_SECTS, plotSectOf, PREVENTED_ALONE, SCENE } from "../src/village/plot.ts";
import { runQuery } from "../src/village/lauf.ts";
import { defaultBank } from "../src/village/voice/bank-files.ts";
import { createWebHandler } from "../src/play/web.ts";

const bank = defaultBank();

/** Plays all five cases of a run with the bot; the last state has the night open. */
function playRun(seed: number, change: (c: Carry) => Carry = (c) => c): { last: InvestigationState; logs: Action[][] } {
  const planner = runPlanner(hagsend(), seed);
  const cal = runCalendar(seed, RUN_CASES);
  let carry: Carry = FRESH_CARRY;
  const logs: Action[][] = [];
  for (let i = 1; ; i++) {
    const c = planner.next(carry)!;
    if (i === RUN_CASES) carry = change(carry);
    const r = playBot(c.before, c.cast, bank, { questions: 3, start: { runDay: cal.startDays[i - 1]!, moonAge: cal.moonAge, carry, plot: { sect: plotSectOf(seed), caseIndex: i, cases: RUN_CASES } } });
    logs.push([...r.actions]);
    if (i < RUN_CASES) expect(r.state.night).toBeNull();
    if (i === RUN_CASES) return { last: r.state, logs };
    carry = carryOut(r.state);
  }
}
const view = (s: InvestigationState) => finaleView(s, carryOut(s))!;
const go = (s: InvestigationState, choice: string) => step(s, { kind: "night", choice });
const place = (seed: number) => `ort-${plotSectOf(seed).slice(5)}`;

describe("Finale eines Runs", () => {
  it("has every text for every sect, and no placeholder left open", () => {
    for (const x of PLOT_SECTS) {
      for (const t of [SCENE, PREVENTED_ALONE, ALTERED, JOINED, FINALE_HAPPENS, FINALE_PREVENTED]) expect(t[x]).toBeTruthy();
      expect(PLACE[x]!.name).toBeTruthy();
      expect(FINALE_WHO[x]!.told).toBeTruthy();
      expect(FRAGMENTS[x]!.length).toBe(4);
    }
    for (const seed of [1, 2, 3, 5]) {
      for (const how of ["halt", "wandel", "dabei", "weg"]) {
        const { last: s } = playRun(seed);
        go(s, place(seed));
        go(s, view(s).options[0]!.choice);
        go(s, how);
        expect(s.night!.lines.join(" ")).not.toMatch(/[{}]|undefined/);
      }
    }
  }, 20_000);

  it("opens after the last case, in three steps, and ends with a report on all five cases", () => {
    const { last: s } = playRun(2);
    expect(finaleOpen(s)).toBe(true);
    expect(view(s).stage).toBe("ort");
    expect(view(s).options.length).toBe(5);
    expect(go(s, "halt").text).toMatch(/^\(/); // noch nicht dort
    go(s, place(2));
    expect(view(s).stage).toBe("begleitung");
    go(s, "allein");
    expect(view(s).stage).toBe("tat");
    expect(caseRecord(s, { seed: 2, caseIndex: 5, cases: 5, title: "x", next: null }).finaleOpen).toBe(true);
    go(s, "weg");
    expect(s.finale).toBe("happened");
    const v = view(s);
    expect(v.stage).toBe("vorbei");
    expect(v.report!.cases.length).toBe(5);
    expect(go(s, "halt").text).toMatch(/^\(/); // vorbei ist vorbei
    expect(s.finale).toBe("happened");
  });

  it("lets what the run brought decide: fragments, report, hanged innocents", () => {
    const strong = playRun(2, (c) => ({ ...c, plotFound: [1, 2, 3, 4], named: plotSectOf(2) })).last;
    const weak = playRun(2, (c) => ({ ...c, plotFound: [], named: PLOT_SECTS.find((x) => x !== plotSectOf(2))!, results: c.results!.map((r) => ({ ...r, right: false, innocentHanged: true })) })).last;
    for (const s of [strong, weak]) {
      go(s, place(2));
      go(s, "allein");
    }
    const [a, b] = [strength(strong, carryOut(strong)).total, strength(weak, carryOut(weak)).total];
    expect(a).toBeGreaterThan(b);
    expect(b).toBeLessThan(NEED - PRICE_BAND);
    go(strong, "halt");
    go(weak, "halt");
    expect(strong.finale).toBe("prevented");
    expect(weak.finale).toBe("happened");
  });

  it("comes too late from the wrong place: no talking and no joining", () => {
    const { last: s } = playRun(3);
    go(s, `ort-${PLOT_SECTS.find((x) => x !== plotSectOf(3))!.slice(5)}`);
    go(s, "allein");
    const v = view(s);
    expect(v.strength!.factors.some((f) => f.label === "Du kommst zu spät")).toBe(true);
    for (const c of ["wandel", "dabei"]) expect(v.options.find((o) => o.choice === c)!.blocked).not.toBeNull();
    go(s, "dabei");
    expect(s.finale).toBeNull();
  });

  it("offers only people who are still there, and turns a member of the sect into a traitor", () => {
    let traitors = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { last: s } = playRun(seed);
      const out = carryOut(s);
      const away = new Set([...out.dead, ...out.mourned!, ...out.gone!.map((g) => g.id)]);
      const mates = companions(s, out);
      for (const v of mates) expect(away.has(v.id)).toBe(false);
      const spy = mates.find((v) => v.sect === plotSectOf(seed));
      if (spy === undefined) continue;
      traitors++;
      go(s, place(seed));
      go(s, `mit-${spy.id.replace("villager:", "")}`);
      expect(view(s).strength!.factors.find((f) => f.label.startsWith(spy.name) && f.value === -2)).toBeDefined();
    }
    expect(traitors).toBeGreaterThan(0);
  });

  it("carries signs and case results through the run", () => {
    const { last: s } = playRun(4);
    const out = carryOut(s);
    expect(out.results!.map((r) => r.index)).toEqual([1, 2, 3, 4, 5]);
    expect(out.results![4]).toEqual(resultOf(s, 5));
    expect(out.signs!.length).toBeGreaterThan(0);
    for (const [id] of s.carry.signs!) expect(signOf(s, id)).not.toBeNull();
  });

  it("puts the new moon a few nights into the last case", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const { startDays, moonAge } = runCalendar(seed, 5);
      expect([4, 5, 6].some((d) => newMoonNight(moonAge, startDays[4]!, d))).toBe(true);
    }
  });

  it("travels in the link and is played by the tester page", async () => {
    const { last, logs } = playRun(2);
    const night: Action[] = [place(2), "allein", "halt"].map((choice) => ({ kind: "night", choice }));
    expect(decodeInvestigation(encodeInvestigation(night))).toEqual(night);
    const web = createWebHandler();
    const page = async (extra: Action[]) => (await web("GET", `/dorf/ermittlung?${runQuery(2, 5, [...logs.slice(0, 4), [...logs[4]!, ...extra]])}`, async () => null)).body;
    const open = await page([]);
    expect(last.night).not.toBeNull();
    expect(open).toContain("Die Neumondnacht");
    expect(open).toContain("Bahnsteig zwei");
    const over = await page(night);
    expect(over).toContain("Abschlussbericht an den Kreisrichter");
    expect(over).toContain("Fall 5:");
  });

  it("belongs to the running case even while an old file lies open", () => {
    const { last } = playRun(2);
    const desk = openDesk(last, null);
    deskStep(desk, { kind: "night", choice: place(2) });
    expect(last.night!.place).toBe(plotSectOf(2));
  });

  it("does not play for a murdered investigator", () => {
    const planner = runPlanner(hagsend(), 1);
    const c = planner.next()!;
    const s = startInvestigation(c.before, c.cast, bank, { plot: { sect: plotSectOf(1), caseIndex: 5, cases: 5 } });
    s.ended = { t: s.t, kind: "murdered", text: "tot" };
    step(s, { kind: "drop" });
    expect(s.finale).toBe("happened");
    expect(finaleOpen(s)).toBe(false);
  });
});
