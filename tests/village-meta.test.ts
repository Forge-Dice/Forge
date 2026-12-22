import { describe, expect, it } from "vitest";
import { hagsend } from "../src/village/hagsend.ts";
import { generateRun } from "../src/village/run.ts";
import { defaultBank } from "../src/village/voice/bank-files.ts";
import { runCalendar } from "../src/village/clock.ts";
import { allTraces, carryOut, FRESH_CARRY, placeOpen, startInvestigation, step, type Carry, type InvestigationState } from "../src/village/investigation.ts";
import { caseRecord, META_CLIENT, META_DATA, type CaseRecord } from "../src/village/meta.ts";
import { parseRunMeta, runMetaQuery, type PathId } from "../src/village/paths.ts";
import { createWebHandler } from "../src/play/web.ts";
import { PLOT_SECTS, plotSectOf } from "../src/village/plot.ts";
import { RIVAL_EVENING } from "../src/village/schwere.ts";

const bank = defaultBank();
const village = hagsend();

/** A plain bot: search what is open, have every trace explained, ask everyone, accuse the most named. */
function play(s: InvestigationState): void {
  for (let round = 0; round < 3 && s.ended === null; round++) {
    for (const p of s.evidence.places) if (s.ended === null && placeOpen(s, p) === null && !s.log.some((e) => e.action.kind === "search" && e.action.place === p.id)) step(s, { kind: "search", place: p.id });
    for (const t of allTraces(s)) if (s.ended === null && s.found.has(t.id) && !s.readings.has(t.id) && t.readBy[0] !== undefined) step(s, { kind: "read", trace: t.id, reader: t.readBy[0] });
    for (const id of [...s.known]) {
      if (s.ended !== null || !s.verhoer.reactions.has(id) || s.verhoer.asked.has(`${id}|suspicion`)) continue;
      step(s, { kind: "ask", who: id, occasion: "greeting" });
      step(s, { kind: "ask", who: id, occasion: "suspicion" });
    }
  }
  if (s.ended !== null) return;
  const score = new Map<string, number>();
  for (const [id, r] of s.readings) for (const n of r.reader === "" ? (allTraces(s).find((t) => t.id === id)?.pointsTo ?? []) : r.names) score.set(n, (score.get(n) ?? 0) + 1);
  const who = [...score].filter(([id]) => s.evidence.suspects.includes(id) && s.known.has(id) && !s.dead.has(id)).sort((a, b) => b[1] - a[1])[0]?.[0];
  step(s, who === undefined ? { kind: "drop" } : { kind: "accuse", who, church: false });
}

function playRun(seed: number, path: PathId | null, rival: string | null, name: "right" | "wrong" | "none" = "none"): CaseRecord[] {
  const run = generateRun(village, seed, { bank });
  const cal = runCalendar(seed, run.cases.length);
  let carry: Carry = FRESH_CARRY;
  const out: CaseRecord[] = [];
  for (const c of run.cases) {
    const s = startInvestigation(c.before, c.cast, bank, { runDay: cal.startDays[c.index - 1] ?? 0, moonAge: cal.moonAge, carry, path, rank: 2, rival, plot: { sect: plotSectOf(seed), caseIndex: c.index, cases: run.cases.length } });
    if (c.index === run.cases.length - 1 && name !== "none") {
      // Im vorletzten Fall: erst alles absuchen (dort liegt das vierte Bruchstück), dann melden.
      for (const p of s.evidence.places) if (s.ended === null && placeOpen(s, p) === null) step(s, { kind: "search", place: p.id });
      step(s, { kind: "plot", sect: name === "right" ? plotSectOf(seed) : PLOT_SECTS.find((x) => x !== plotSectOf(seed))! });
    }
    play(s);
    // Die Neumondnacht nach dem letzten Fall: an den richtigen Ort, allein, dazwischengehen.
    if (s.night !== null && s.finale === null) for (const choice of [`ort-${plotSectOf(seed).slice(5)}`, "allein", "halt"]) step(s, { kind: "night", choice });
    out.push(caseRecord(s, { seed, caseIndex: c.index, cases: run.cases.length, title: `Fall ${c.index}`, next: null }));
    if (s.ended?.kind === "murdered") break;
    carry = carryOut(s);
  }
  return out;
}

const client = new Function(`${META_CLIENT}; return { derive, panel, akte };`)() as {
  derive: (store: unknown, data: unknown) => { runs: { done: boolean }[]; rank: number; points: number; unlocked: string[]; cards: Record<string, { secrets: string[] }>; rival: string | null; pick?: string };
  panel: (m: unknown, data: unknown) => string;
  akte: (m: unknown, data: unknown) => string;
};

describe("meta progression", () => {
  it("records whole runs and derives rank, cards, unlocks and the rival in the browser code", () => {
    const records: Record<string, CaseRecord & { at: number }> = {};
    let at = 1;
    for (const seed of [11, 12]) for (const r of playRun(seed, seed === 11 ? "faden" : "laterne", null)) records[`${r.seed}:${r.case}`] = { ...r, at: at++ };
    const m = client.derive({ records }, META_DATA);
    expect(m.runs.length).toBe(2);
    expect(Object.keys(m.cards).length).toBeGreaterThan(5);
    expect(m.unlocked).toEqual(expect.arrayContaining(["laterne", "faden", "echo"]));
    expect(m.rival).not.toBeNull();
    const panel = client.panel({ ...m, pick: "faden" }, META_DATA);
    expect(panel).toContain("Chronik");
    expect(panel).toContain("Run 11");
    expect(client.akte(m, META_DATA)).toContain("Karteikarten");
    expect(client.derive({ records: {} }, META_DATA).rival).toBeNull();
  });

  it("lays one Hauptakte fragment per case and ends the last case with the finale", () => {
    let prevented = 0;
    let happened = 0;
    for (const seed of [21, 22, 23, 24]) {
      for (const name of ["right", "wrong"] as const) {
        const recs = playRun(seed, null, null, name);
        const last = recs[recs.length - 1]!;
        if (last.case !== 5 || last.runOver) continue;
        expect(last.fragments!).toBeGreaterThanOrEqual(2);
        expect(["prevented", "happened"]).toContain(last.finale);
        expect(last.finaleOpen).toBe(false);
        if (last.finale === "prevented") prevented++;
        if (last.finale === "happened") happened++;
        expect(last.plan).not.toBeNull();
        for (const r of recs.slice(0, -1)) expect(r.finale ?? null).toBeNull();
      }
    }
    expect(prevented).toBeGreaterThan(0);
    expect(happened).toBeGreaterThan(0);
  });

  it("gives every path its own effect in a case", () => {
    const run = generateRun(village, 5, { bank });
    const c = run.cases[0]!;
    const base = startInvestigation(c.before, c.cast, bank);
    const place = base.evidence.places.find((p) => p.id === "tatort")!;
    const fast = startInvestigation(c.before, c.cast, bank, { path: "schluessel" });
    step(base, { kind: "search", place: place.id });
    step(fast, { kind: "search", place: place.id });
    expect(fast.t).toBeLessThan(base.t);
    const t = allTraces(base).find((x) => base.found.has(x.id) && x.readBy.length > 0)!;
    const faden = startInvestigation(c.before, c.cast, bank, { path: "faden" });
    step(faden, { kind: "search", place: place.id });
    const t0 = faden.t;
    step(faden, { kind: "read", trace: t.id, reader: t.readBy[0]! });
    expect(faden.t - t0).toBe(30);
    const rich = startInvestigation(c.before, c.cast, bank, { rank: 3 });
    expect(rich.bag.get("kerzen")).toBe(1);
    expect(rich.bag.get("gin")).toBe(1);
    expect(rich.carried.some((x) => x.includes("Brief des Kreisrichters"))).toBe(true);
  });

  it("lifts the sequence when the investigator acts along the path, and carries it to the next case", () => {
    const run = generateRun(village, 31, { bank });
    const [c1, c2] = run.cases;
    const s = startInvestigation(c1!.before, c1!.cast, bank, { path: "faden" });
    expect(s.seq).toBe(9);
    for (const p of s.evidence.places) if (placeOpen(s, p) === null) step(s, { kind: "search", place: p.id });
    const readable = allTraces(s).filter((t) => s.found.has(t.id) && !s.readings.has(t.id) && t.readBy.length > 0);
    for (const t of readable.slice(0, 3)) step(s, { kind: "read", trace: t.id, reader: t.readBy[0]! });
    if (readable.length >= 3 && s.ended === null) expect(s.seq).toBe(8);
    const next = startInvestigation(c2!.before, c2!.cast, bank, { path: "faden", carry: carryOut(s) });
    expect(next.seq).toBe(s.seq);
    expect(next.digest).toBe(s.digest);
  });

  it("lets the rival take an open case on an evening that depends on how hard it is", () => {
    const run = generateRun(village, 8, { bank });
    const c = run.cases[0]!;
    const s = startInvestigation(c.before, c.cast, bank, { rival: "Silas Fenwick" });
    expect(s.rivalEvening).toBe(RIVAL_EVENING[s.schwere]);
    for (let i = 0; i < s.rivalEvening; i++) step(s, { kind: "wait", until: "sleep" });
    expect(s.ended?.kind === "rival").toBe(false);
    step(s, { kind: "wait", until: "sleep" });
    expect(s.ended).not.toBeNull();
  });

  it("starts without a path; the formulas come in the third case, with the unlocked ones", async () => {
    const q = runMetaQuery(parseRunMeta(new URLSearchParams("offen=uhr&rang=1&rivale=2")));
    expect(q).toBe("&offen=uhr&rang=1&rivale=2");
    const web = createWebHandler();
    const first = (await web("GET", `/dorf/ermittlung?seed=3&fall=1${q}`, async () => null)).body;
    expect(first).toContain("Noch ohne Pfad");
    expect(first).not.toContain("Brauen und trinken");
    expect(first).toContain("offen=uhr");
    expect(first).toContain("Ignaz Vellacott");
    const third = (await web("GET", `/dorf/ermittlung?seed=3&fall=3${q}`, async () => null)).body;
    expect(third).toContain("Brauen und trinken");
    expect(third).toContain("Pfad der Uhr");
    expect(third).not.toContain("Pfad des Schlüssels</b>");
    const drunk = (await web("GET", `/dorf/ermittlung?seed=3&fall=3&l3=f:uhr${q}`, async () => null)).body;
    expect(drunk).toContain("Sequenz 9");
    expect(drunk).toContain("Die Uhr:");
    const run = generateRun(village, 3, { bank });
    const early = startInvestigation(run.cases[0]!.before, run.cases[0]!.cast, bank, { plot: { sect: plotSectOf(3), caseIndex: 1, cases: 5 } });
    step(early, { kind: "path", path: "faden" });
    expect(early.path).toBeNull();
    const later = startInvestigation(run.cases[2]!.before, run.cases[2]!.cast, bank, { plot: { sect: plotSectOf(3), caseIndex: 3, cases: 5 } });
    step(later, { kind: "path", path: "maske" });
    expect(later.path).toBeNull();
    step(later, { kind: "path", path: "faden" });
    expect(later.path).toBe("faden");
    const next = startInvestigation(run.cases[3]!.before, run.cases[3]!.cast, bank, { carry: carryOut(later), plot: { sect: plotSectOf(3), caseIndex: 4, cases: 5 } });
    expect(next.path).toBe("faden");
  });

});
