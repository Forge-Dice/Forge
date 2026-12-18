import { describe, expect, it } from "vitest";
import { hagsend } from "../src/village/hagsend.ts";
import { padVillage } from "../src/village/filler.ts";
import { generateRun, type RunCase } from "../src/village/run.ts";
import { defaultBank } from "../src/village/voice/bank-files.ts";
import { aboutTargets, act, canReply, COST, decodeActions, encodeActions, QUESTIONS, replay, startInterrogation, type Action, type InterrogationState } from "../src/village/interrogation.ts";
import { formalAddress, tidy } from "../src/village/voice/voice.ts";
import { canGiveIn } from "../src/village/reaction.ts";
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

describe("Textbank im Verhör", () => {
  it("Nachhaken sagt dasselbe mit anderen Worten", () => {
    let changed = 0;
    let total = 0;
    for (const c of cases.slice(0, 10)) {
      const s = fresh(c);
      for (const [who, r] of s.reactions) {
        s.patience.set(who, 99);
        const a = r.answers.find((x) => x.occasion === "about_victim" || x.occasion === "whereabouts");
        if (a === undefined || a.blockId === "standardluege") continue;
        const first = act(s, { kind: "ask", who, occasion: a.occasion });
        const second = act(s, { kind: "ask", who, occasion: a.occasion });
        // Wer nur ausgewichen ist, gibt beim Nachhaken nach; sonst bleibt die Haltung.
        if (!second.effects.some((f) => f.includes("gibt nach"))) expect(second.answer?.stance).toBe(first.answer?.stance);
        expect(second.answer?.facts).toEqual(first.answer?.facts);
        total++;
        if (second.text !== first.text) changed++;
      }
    }
    expect(total).toBeGreaterThan(20);
    expect(changed / total).toBeGreaterThan(0.9);
  });

  it("fragt jede Person nach jeder anderen Person des Falls", () => {
    const c = cases.find((x) => x.cast.participants.filter((p) => p.role !== "victim").length >= 4)!;
    const s = fresh(c);
    const [who] = [...s.reactions.keys()].filter((id) => c.cast.participants.find((p) => p.id === id)?.role !== "victim");
    s.patience.set(who!, 99);
    const others = c.cast.participants.filter((p) => p.id !== who && p.role !== "victim").map((p) => p.id);
    const texts = new Set<string>();
    for (const t of others) {
      const e = act(s, { kind: "ask", who: who!, occasion: "about_person", about: t });
      expect(e.answer?.about?.person).toBe(t);
      expect(e.text).not.toMatch(/kein Baustein/);
      texts.add(e.text);
    }
    expect(texts.size).toBe(others.length);
    // Das zweite Mal über dieselbe Person ist Nachhaken, nicht eine neue Frage.
    const before = s.patience.get(who!)!;
    act(s, { kind: "ask", who: who!, occasion: "about_person", about: others[0]! });
    expect(s.patience.get(who!)).toBe(before - COST.repeat);
    // Über sich selbst oder das Opfer gibt es nichts.
    expect(act(s, { kind: "ask", who: who!, occasion: "about_person", about: who! }).text).toMatch(/nichts sagen/);
  });

  it("schreibt die Frage nach einer bestimmten Person in den Link", () => {
    const actions: Action[] = [{ kind: "ask", who: "villager:edith-scrope", occasion: "about_person", about: "villager:nell-bunce" }, { kind: "ask", who: "villager:edith-scrope", occasion: "about_person" }];
    expect(encodeActions(actions)).toBe("a:edith-scrope:about_person:nell-bunce,a:edith-scrope:about_person");
    expect(decodeActions(encodeActions(actions))).toEqual(actions);
    expect(decodeActions("a:edith-scrope:whereabouts:nell-bunce")).toEqual([]);
  });
});

describe("Antworten passen zur Frage (Überarbeitung 2026-12-18)", () => {
  const ask = (s: InterrogationState, who: string, occasion: Action extends infer A ? (A extends { kind: "ask"; occasion: infer O } ? O : never) : never, about?: string) =>
    act(s, about === undefined ? { kind: "ask", who, occasion } : { kind: "ask", who, occasion, about });

  it("„Was hältst du von X?“ bringt meistens eine echte Aussage über X", () => {
    let real = 0;
    let all = 0;
    for (const c of cases) {
      const s = fresh(c);
      for (const who of s.reactions.keys()) {
        s.patience.set(who, 99);
        for (const t of aboutTargets(s, who)) {
          const a = ask(s, who, "about_person", t).answer;
          if (a === undefined) continue;
          all++;
          if (a.stance === "truth" || a.stance === "lie") real++;
          expect(a.text).toContain(a.facts?.Person ?? "");
        }
      }
    }
    expect(all).toBeGreaterThan(100);
    expect(real / all).toBeGreaterThan(0.75);
  });

  it("klebt den Abschiedssatz nicht an die Antwort", () => {
    const s = fresh(cases[0]!);
    const [who] = [...s.reactions.keys()];
    s.patience.set(who!, 1);
    const e = ask(s, who!, "whereabouts");
    expect(e.closing).toBeDefined();
    expect(e.text).not.toContain(e.closing!);
    expect(e.text).not.toContain(" … ");
  });

  it("Nachhaken bricht Ausweichen bei Leuten, die nichts zu verbergen haben", () => {
    let broke = 0;
    for (const c of cases) {
      const s = fresh(c);
      for (const who of s.reactions.keys()) {
        s.patience.set(who, 99);
        for (const occasion of ["whereabouts", "about_victim"] as const) {
          const first = ask(s, who, occasion).answer;
          if (first?.stance === undefined || first.stance === null || !["evade", "refuse", "deflect", "feign"].includes(first.stance)) continue;
          if (!canGiveIn(s.ctx, who, first)) continue;
          const again = ask(s, who, occasion);
          expect(again.answer?.stance).toBe("truth");
          expect(again.effects.join(" ")).toMatch(/gibt nach/);
          broke++;
        }
      }
    }
    expect(broke).toBeGreaterThan(0);
  });

  it("lässt auf eine Gegenfrage antworten: ehrlich gibt Geduld, die Gegenfrage ist eine Frage", () => {
    let replied = 0;
    for (const c of cases) {
      const s = fresh(c);
      for (const who of s.reactions.keys()) {
        s.patience.set(who, 3);
        for (const occasion of ["whereabouts", "about_victim", "own_secret"] as const) {
          const e = ask(s, who, occasion);
          if (!canReply(s, who)) continue;
          expect(e.answer?.stance).toBe("deflect");
          expect(e.text).toMatch(/\?/);
          const before = s.patience.get(who)!;
          const r = act(s, { kind: "reply", who, how: "ehrlich" });
          expect(s.patience.get(who)).toBe(Math.min(s.maxPatience.get(who)!, before + 1));
          expect(r.answer?.stance).not.toBe("deflect");
          expect(canReply(s, who)).toBe(false);
          // Zweimal antworten geht nicht.
          expect(act(s, { kind: "reply", who, how: "ehrlich" }).text).toMatch(/keine Gegenfrage/);
          replied++;
        }
      }
    }
    expect(replied).toBeGreaterThan(0);
    const actions: Action[] = [{ kind: "reply", who: "villager:edith-scrope", how: "bestimmt" }];
    expect(encodeActions(actions)).toBe("q:edith-scrope:bestimmt");
    expect(decodeActions("q:edith-scrope:bestimmt,q:edith-scrope:quatsch")).toEqual(actions);
  });

  it("mischt kein Sie in ein Gespräch, in dem der Ermittler du sagt", () => {
    for (const c of cases) {
      const s = fresh(c);
      for (const r of s.reactions.values()) for (const a of r.answers) if (a.blockId?.startsWith("figur.")) expect(formalAddress(a.text, true)).toBe(false);
    }
  });
});

describe("Übergänge im Gespräch", () => {
  it("Nachhaken beginnt mit einem Auftakt, der an die erste Antwort anschließt", () => {
    const openers = [...bank.blocks].filter((b) => b.occasion === "nachhaken" || b.occasion === "einlenken").map((b) => tidy(b.text).slice(0, 6));
    expect(openers.length).toBeGreaterThan(0);
    let checked = 0;
    for (const c of cases.slice(0, 5)) {
      const s = fresh(c);
      for (const who of s.reactions.keys()) {
        s.patience.set(who, 99);
        act(s, { kind: "ask", who, occasion: "whereabouts" });
        const again = act(s, { kind: "ask", who, occasion: "whereabouts" });
        if (again.answer?.blockId === "standardluege") continue;
        expect(openers.some((o) => again.text.includes(o))).toBe(true);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(5);
  });
});
