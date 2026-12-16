import { describe, expect, it } from "vitest";
import { hagsend } from "../src/village/hagsend.ts";
import { padVillage } from "../src/village/filler.ts";
import { generateRun, type RunCase } from "../src/village/run.ts";
import { defaultBank } from "../src/village/voice/bank-files.ts";
import { act, COST, decodeActions, encodeActions, QUESTIONS, replay, startInterrogation, type Action, type InterrogationState } from "../src/village/interrogation.ts";
import { createWebHandler } from "../src/play/web.ts";

const bank = defaultBank();
const village = padVillage(hagsend(), 200, 7);
const cases: RunCase[] = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((seed) => [...generateRun(village, seed, { bank }).cases]);
const fresh = (c: RunCase) => startInterrogation(c.before, c.cast, bank);

/** Asks everyone every question once (as long as they still talk). */
function askAll(s: InterrogationState): void {
  for (const q of QUESTIONS) for (const who of s.reactions.keys()) if (!s.closed.has(who)) act(s, { kind: "ask", who, occasion: q });
}

describe("interrogation", () => {
  it("costs patience per question and closes the conversation at zero", () => {
    const s = fresh(cases[0]!);
    const [who] = [...s.reactions.keys()];
    const start = s.patience.get(who!)!;
    act(s, { kind: "ask", who: who!, occasion: "whereabouts" });
    expect(s.patience.get(who!)).toBe(start - COST.ask);
    for (let i = 0; i < start + 2; i++) act(s, { kind: "ask", who: who!, occasion: "whereabouts" });
    expect(s.closed.has(who!)).toBe(true);
    expect(s.patience.get(who!)).toBe(0);
    expect(act(s, { kind: "ask", who: who!, occasion: "about_victim" }).text).toBe("(schweigt)");
  });

  it("allows no pressure without leverage against that person", () => {
    const s = fresh(cases[0]!);
    const [who] = [...s.reactions.keys()];
    const before = s.patience.get(who!);
    const e = act(s, { kind: "press", who: who!, leverage: 1 });
    expect(e.effects.join(" ")).toContain("Druckmittel");
    expect(s.patience.get(who!)).toBe(before);
  });

  it("gets leverage only from what others say, never against the speaker", () => {
    let found = 0;
    for (const c of cases) {
      const s = fresh(c);
      askAll(s);
      for (const l of s.leverage) {
        expect(l.from).not.toBe(l.against);
        found++;
      }
    }
    expect(found).toBeGreaterThan(0);
  });

  it("punishes false leverage and turns it against the liar", () => {
    let checked = 0;
    for (const c of cases) {
      const s = fresh(c);
      askAll(s);
      const wrong = s.leverage.find((l) => !l.true && !s.closed.has(l.against));
      if (wrong === undefined) continue;
      const before = s.patience.get(wrong.against)!;
      act(s, { kind: "press", who: wrong.against, leverage: wrong.id });
      expect(s.patience.get(wrong.against)).toBe(Math.max(0, before - COST.wrongPress));
      expect(s.leverage.some((l) => l.kind === "lie" && l.against === wrong.from)).toBe(true);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("makes true leverage do something", () => {
    let checked = 0;
    for (const c of cases) {
      const s = fresh(c);
      askAll(s);
      const right = s.leverage.find((l) => l.true && !s.closed.has(l.against));
      if (right === undefined) continue;
      const e = act(s, { kind: "press", who: right.against, leverage: right.id });
      expect(e.text.length).toBeGreaterThan(0);
      expect(e.effects.length + (s.closed.has(right.against) ? 1 : 0)).toBeGreaterThan(0);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("replays the same actions to the same state", () => {
    const c = cases[1]!;
    const s = fresh(c);
    askAll(s);
    const actions: Action[] = s.log.map((e) => e.action);
    const lev = s.leverage[0];
    if (lev !== undefined) actions.push({ kind: "press", who: lev.against, leverage: lev.id });
    const a = replay(c.before, c.cast, bank, actions);
    const b = replay(c.before, c.cast, bank, decodeActions(encodeActions(actions)));
    expect(b.log.map((e) => e.text)).toEqual(a.log.map((e) => e.text));
    expect([...b.patience]).toEqual([...a.patience]);
  });

  it("drops malformed actions from a link", () => {
    expect(decodeActions("a:edith-scrope:whereabouts,x:y:z,a:edith-scrope:out_of_patience,a:edith-scrope:greeting,p:hosea-vantry:2,p:Evil:1")).toEqual([
      { kind: "ask", who: "villager:edith-scrope", occasion: "whereabouts" },
      { kind: "ask", who: "villager:edith-scrope", occasion: "greeting" },
      { kind: "press", who: "villager:hosea-vantry", leverage: 2 },
    ]);
  });

  it("serves the Verhör page in the tester", async () => {
    const handler = createWebHandler();
    const page = await handler("GET", "/dorf/verhoer?seed=3&fall=2&fuellen=1", async () => null);
    expect(page.status).toBe(200);
    expect(page.body).toContain("Geduld");
    const c = generateRun(village, 3, { bank }).cases[1]!;
    const who = c.cast.participants.find((p) => p.role !== "victim")!.id.replace("villager:", "");
    const next = await handler("GET", `/dorf/verhoer?seed=3&fall=2&fuellen=1&log=a:${who}:whereabouts`, async () => null);
    expect(next.body).toContain("Wo warst du?");
    expect((await handler("GET", "/dorf/verhoer?seed=3&fall=0", async () => null)).status).toBe(400);
    expect((await handler("GET", "/dorf/run?seed=3", async () => null)).body).toContain("/dorf/verhoer?seed=3");
  });
});
