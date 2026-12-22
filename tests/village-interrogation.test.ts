import { describe, expect, it } from "vitest";
import { hagsend } from "../src/village/hagsend.ts";
import { padVillage } from "../src/village/filler.ts";
import { generateRun, type RunCase } from "../src/village/run.ts";
import { defaultBank } from "../src/village/voice/bank-files.ts";
import { aboutTargets, act, canFarewell, canReply, COST, decodeActions, encodeActions, QUESTIONS, remarkOptions, REMARK_BONUS_MAX, replay, startInterrogation, type Action, type InterrogationState } from "../src/village/interrogation.ts";
import { investigatorLines, OPEN_TONES, openOutcome, remarkOutcome, remarksFor } from "../src/village/ermittler.ts";
import { formalAddress, replaceWords, tidy } from "../src/village/voice/voice.ts";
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
      // Wer ehrlich geglaubt hat, was er sagte, hat sich nur geirrt: kein Druckmittel gegen ihn.
      expect(s.leverage.some((l) => l.kind === "lie" && l.against === wrong.from)).toBe(wrong.honest !== true);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("counts a sincere wrong accusation as a mistake, a lying one as a lie", () => {
    const seen = new Set<string>();
    for (const c of cases) {
      const s = fresh(c);
      askAll(s);
      for (const wrong of s.leverage.filter((l) => !l.true && l.kind === "accusation" && !s.closed.has(l.against))) {
        const e = act(s, { kind: "press", who: wrong.against, leverage: wrong.id });
        const note = e.effects.join(" ");
        if (wrong.honest === true) expect(note).toMatch(/hat sich geirrt/);
        else expect(note).toMatch(/aufgebunden/);
        seen.add(wrong.honest === true ? "honest" : "lie");
        break;
      }
    }
    expect(seen.has("honest")).toBe(true);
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
  const starts = (occasions: readonly string[]) => [...bank.blocks].filter((b) => occasions.includes(b.occasion)).map((b) => tidy(b.text).slice(0, 6));

  it("der Auftakt beim Nachhaken passt zu dem, was folgt", () => {
    const same = starts(["nachhaken"]);
    const more = starts(["nachlegen"]);
    const no = starts(["abwehren"]);
    const yes = starts(["einlenken"]);
    const seen = { nachhaken: 0, nachlegen: 0, abwehren: 0, einlenken: 0 };
    for (const c of cases.slice(0, 8)) {
      const s = fresh(c);
      for (const who of s.reactions.keys()) {
        s.patience.set(who, 99);
        for (const occasion of ["whereabouts", "about_victim", "suspicion"] as const) {
          const first = act(s, { kind: "ask", who, occasion });
          if (first.answer === undefined) continue;
          const again = act(s, { kind: "ask", who, occasion });
          if (again.answer?.blockId === "standardluege" || again.answer === undefined) continue;
          const gaveIn = again.effects.some((f) => f.includes("gibt nach"));
          const dodge = ["evade", "refuse", "deflect", "feign"].includes(again.answer.stance ?? "");
          const kind = gaveIn ? "einlenken" : dodge ? "abwehren" : occasion === "about_victim" ? "nachlegen" : "nachhaken";
          const pool = { einlenken: yes, abwehren: no, nachlegen: more, nachhaken: same }[kind];
          expect(pool.some((o) => again.text.startsWith(o)), `${kind}: ${again.text}`).toBe(true);
          seen[kind]++;
        }
      }
    }
    for (const n of Object.values(seen)) expect(n).toBeGreaterThan(3);
  });

  it("ein Stimm-Zusatz steht nie doppelt in einer Zeile und kommt je Person höchstens zweimal im Fall", () => {
    for (const c of cases.slice(0, 8)) {
      const s = fresh(c);
      for (const who of s.reactions.keys()) {
        s.patience.set(who, 99);
        const v = village.villagers.find((x) => x.id === who)!;
        const affixes = [...v.voiceRules.prefixes, ...v.voiceRules.suffixes].map((x) => tidy(x));
        const count = new Map<string, number>();
        const asks: Action[] = [...QUESTIONS.filter((q) => q !== "about_person").map((occasion) => ({ kind: "ask", who, occasion }) as Action), ...aboutTargets(s, who).map((about) => ({ kind: "ask", who, occasion: "about_person", about }) as Action)];
        for (const a of asks) {
          for (let i = 0; i < 2; i++) {
            const e = act(s, a);
            if (e.answer?.blockId?.startsWith("figur.") === true) continue;
            for (const x of affixes) {
              const n = e.text.split(x).length - 1;
              if (x.length > 5) expect(n, e.text).toBeLessThanOrEqual(1);
              if (e.text.startsWith(x) || e.text.endsWith(x)) count.set(x, (count.get(x) ?? 0) + 1);
            }
          }
        }
        for (const [x, n] of count) if (x.length > 5) expect(n, `${v.name}: ${x}`).toBeLessThanOrEqual(3);
      }
    }
  });
});

describe("der Ermittler redet mit", () => {
  it("ein Einstieg im passenden Ton bringt Geduld, im falschen kostet er, amtlich ändert nichts", () => {
    const outcomes = new Set<string>();
    for (const c of cases.slice(0, 6)) {
      for (const tone of OPEN_TONES) {
        const s = fresh(c);
        for (const who of s.reactions.keys()) {
          const before = s.patience.get(who)!;
          const e = act(s, { kind: "ask", who, occasion: "greeting", tone });
          const r = s.reactions.get(who)!;
          const want = openOutcome(tone, r.villager.temperament, r.feeling);
          expect(e.outcome).toBe(want);
          expect(s.patience.get(who)).toBe(want === "gut" ? before + 1 : want === "schlecht" ? Math.max(1, before - 1) : before);
          // Wer im Fall einen Angehörigen verloren hat, bekommt zuerst Bracks Beileid.
          if (!s.saidLines.has(`trauer|${who}`)) expect(investigatorLines().einstiege[tone].saetze).toContain(e.said);
          if (tone === "amtlich") expect(want).toBe("egal");
          outcomes.add(want);
        }
      }
    }
    expect([...outcomes].sort()).toEqual(["egal", "gut", "schlecht"]);
  });

  it("stellt die Frage in Worten, nennt Opfer und Person und sagt beim Nachhaken etwas anderes", () => {
    const s = fresh(cases[0]!);
    const [who] = [...s.reactions.keys()];
    s.patience.set(who!, 99);
    const about = aboutTargets(s, who!)[0]!;
    const q = act(s, { kind: "ask", who: who!, occasion: "about_person", about });
    expect(q.said).toContain(village.villagers.find((v) => v.id === about)!.name);
    const first = act(s, { kind: "ask", who: who!, occasion: "whereabouts" });
    const again = act(s, { kind: "ask", who: who!, occasion: "whereabouts" });
    expect(first.said).toMatch(/\?$|\.$/);
    expect(again.said).not.toBe(first.said);
    expect(investigatorLines().nachfragen.some((n) => again.said!.startsWith(n))).toBe(true);
  });

  it("auf den Ton der letzten Zeile kann man einmal eingehen; es kostet keine Geduld, außer es geht daneben", () => {
    let made = 0;
    const results = new Set<string>();
    for (const c of cases.slice(0, 8)) {
      const s = fresh(c);
      for (const who of s.reactions.keys()) {
        expect(remarkOptions(s, who)).toEqual([]);
        act(s, { kind: "ask", who, occasion: "greeting" });
        const offers = remarkOptions(s, who);
        expect(offers).toContain("erzaehlen");
        const v = s.reactions.get(who)!.villager;
        if (v.age < 18) expect(offers).not.toContain("flirten");
        const tone = offers[made % offers.length]!;
        const before = s.patience.get(who)!;
        const e = act(s, { kind: "remark", who, tone });
        expect(investigatorLines().einwuerfe[tone].saetze).toContain(e.said);
        // Die Reaktion kommt aus den allgemeinen Zeilen oder aus denen ihres Temperaments (Auftrag 13).
        const lines = investigatorLines().einwuerfe[tone];
        const pool = [...lines[e.outcome!], ...(lines.temperament?.[v.temperament]?.[e.outcome!] ?? []), ...Object.values(lines.antworten ?? {}).flatMap((x) => x[e.outcome!] ?? [])];
        expect(pool.map((t) => t.replace(/,? ?\{Anrede\}/, "").slice(0, 8))).toContain(e.text.slice(0, 8));
        expect(s.patience.get(who)).toBe(e.outcome === "schlecht" ? before - 1 : before);
        results.add(e.outcome!);
        // Derselbe Augenblick kommt nicht wieder.
        expect(remarkOptions(s, who)).toEqual([]);
        expect(act(s, { kind: "remark", who, tone }).text).toMatch(/Augenblick vorbei/);
        made++;
      }
    }
    expect(made).toBeGreaterThan(20);
    expect([...results].sort()).toEqual(["egal", "gut", "schlecht"]);
  });

  it("ein guter Einwurf holt verlorene Geduld zurück, aber nicht beliebig oft", () => {
    for (const c of cases) {
      const s = fresh(c);
      for (const who of s.reactions.keys()) {
        const r = s.reactions.get(who)!;
        if (s.patience.get(who)! < 6) continue;
        let won = 0;
        for (const occasion of ["whereabouts", "about_victim", "suspicion", "own_secret"] as const) {
          const e = act(s, { kind: "ask", who, occasion });
          if (e.answer === undefined) continue;
          // Jeder Einwurf geht nur einmal je Person: den nächsten, der gerade gut ankäme.
          const tone = remarkOptions(s, who).find((t) => remarkOutcome(t, r.villager.temperament, e.answer!.feeling) === "gut");
          if (tone === undefined) continue;
          const before = s.patience.get(who)!;
          act(s, { kind: "remark", who, tone });
          won += s.patience.get(who)! - before;
        }
        expect(won).toBeLessThanOrEqual(REMARK_BONUS_MAX);
        if (won === REMARK_BONUS_MAX) return;
      }
    }
    throw new Error("kein Fall mit zwei guten Einwürfen gefunden");
  });

  it("Einstieg und Einwurf überstehen den Link", () => {
    const actions: Action[] = [
      { kind: "ask", who: "villager:edith-scrope", occasion: "greeting", tone: "schroff" },
      { kind: "remark", who: "villager:edith-scrope", tone: "kontern" },
      { kind: "ask", who: "villager:edith-scrope", occasion: "greeting" },
    ];
    expect(encodeActions(actions)).toBe("a:edith-scrope:greeting:schroff,t:edith-scrope:kontern,a:edith-scrope:greeting");
    expect(decodeActions(encodeActions(actions))).toEqual(actions);
    expect(decodeActions("a:edith-scrope:greeting:frech,t:edith-scrope:boxen")).toEqual([]);
  });
});

describe("Wer einen Namen gesagt hat, kennt die Person (Gesprächsnotiz, Widerspruch)", () => {
  it("stellt sich bei dem eben Verdächtigten oder bei der eigenen Familie nicht unwissend", () => {
    let checked = 0;
    const last = (n: string) => n.split(/\s+/).at(-1);
    for (const c of cases) {
      const s = fresh(c);
      for (const who of s.reactions.keys()) {
        s.patience.set(who, 99);
        const named = act(s, { kind: "ask", who, occasion: "suspicion" }).answer?.about?.suspect;
        const me = c.before.villagers.find((v) => v.id === who)!;
        const family = aboutTargets(s, who).filter((t) => last(c.before.villagers.find((v) => v.id === t)!.name) === last(me.name));
        for (const t of new Set([...(named !== undefined && aboutTargets(s, who).includes(named) ? [named] : []), ...family])) {
          expect(act(s, { kind: "ask", who, occasion: "about_person", about: t }).answer?.stance).not.toBe("feign");
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(50);
  });

  it("wem Brack vorhält, dass X ihn beschuldigt, der redet danach nicht warm über X", () => {
    let checked = 0;
    for (const c of cases) {
      const s = fresh(c);
      for (const who of s.reactions.keys()) {
        s.patience.set(who, 99);
        act(s, { kind: "ask", who, occasion: "suspicion" });
      }
      for (const l of [...s.leverage]) {
        if (l.kind !== "accusation" || s.closed.has(l.against) || !aboutTargets(s, l.against).includes(l.from)) continue;
        s.patience.set(l.against, 99);
        act(s, { kind: "press", who: l.against, leverage: l.id });
        if (s.closed.has(l.against)) continue;
        const a = act(s, { kind: "ask", who: l.against, occasion: "about_person", about: l.from }).answer;
        if (a?.toward === undefined || (a.stance !== "truth" && a.stance !== "lie")) continue;
        expect(a.toward).not.toBe("warm");
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(10);
  });

  it("eine Ortsangabe nennt den Ort, auch wenn die Antwort gekürzt wird", () => {
    let checked = 0;
    for (const c of cases) {
      const s = fresh(c);
      for (const who of s.reactions.keys()) {
        s.patience.set(who, 99);
        const e = act(s, { kind: "ask", who, occasion: "whereabouts" });
        const a = e.answer;
        if (a === undefined || (a.stance !== "truth" && a.stance !== "lie") || a.facts?.Ort === undefined) continue;
        // „bei Lionel Harbottle“ darf beim zweiten Nennen „bei Lionel“ heißen (Name schon gesagt).
        const ort = a.facts.Ort.toLowerCase();
        const short = ort.startsWith("bei ") ? `bei ${ort.split(" ")[1]}` : ort;
        expect(e.text.toLowerCase(), `${a.blockId}: ${e.text}`).toContain(short);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it("wer eben jemanden beschuldigt hat, redet danach nicht warm über ihn", () => {
    let checked = 0;
    for (const c of cases) {
      const s = fresh(c);
      for (const who of s.reactions.keys()) {
        s.patience.set(who, 99);
        const named = act(s, { kind: "ask", who, occasion: "suspicion" }).answer?.about?.suspect;
        if (named === undefined || !s.leverage.some((l) => l.kind === "accusation" && l.from === who) || !aboutTargets(s, who).includes(named)) continue;
        const a = act(s, { kind: "ask", who, occasion: "about_person", about: named }).answer;
        // Ausweichen sagt nichts über die Person: die Regel gilt für Antworten (afterAccusation).
        if (a?.toward === undefined || (a.stance !== "truth" && a.stance !== "lie")) continue;
        expect(a.toward).not.toBe("warm");
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(20);
  });
});

describe("Wortersatz einer Stimme", () => {
  it("tauscht nur ganze Wörter und nicht nach einer Präposition", () => {
    const gott = [{ from: "Gott", to: "der Gärtner" }];
    expect(replaceWords("Gott ist mein Zeuge.", gott)).toBe("Der Gärtner ist mein Zeuge.");
    expect(replaceWords("Ach Herrgott! Gottlob.", gott)).toBe("Ach Herrgott! Gottlob.");
    expect(replaceWords("Das weiß nur Gott.", gott)).toBe("Das weiß nur der Gärtner.");
    expect(replaceWords("Ich schwör vor Gott.", gott)).toBe("Ich schwör vor Gott.");
    expect(replaceWords("Mein Wechselgeld, mein Geld.", [{ from: "Geld", to: "Wechselgeld" }])).toBe("Mein Wechselgeld, mein Wechselgeld.");
  });
});

describe("Abschied (Gesprächsnotiz: Gespräche brachen mitten im Satz ab)", () => {
  it("Brack verabschiedet sich, die Person antwortet, kostet keine Geduld, geht nur einmal", () => {
    const s = fresh(cases[0]!);
    const [who] = [...s.reactions.keys()];
    expect(canFarewell(s, who!)).toBe(false);
    act(s, { kind: "ask", who: who!, occasion: "greeting" });
    act(s, { kind: "ask", who: who!, occasion: "whereabouts" });
    const before = s.patience.get(who!);
    expect(canFarewell(s, who!)).toBe(true);
    const e = act(s, { kind: "farewell", who: who! });
    expect(e.said).toMatch(/\S/);
    expect(e.text).not.toMatch(/^\(/);
    expect(s.patience.get(who!)).toBe(before);
    expect(canFarewell(s, who!)).toBe(false);
    expect(act(s, { kind: "farewell", who: who! }).text).toMatch(/schon verabschiedet/);
    expect(decodeActions(encodeActions([{ kind: "farewell", who: who! }]))).toEqual([{ kind: "farewell", who: who! }]);
  });
});

describe("Gegenfrage: Brack antwortet auf das, was gefragt wurde (Gesprächsnotiz 4)", () => {
  it("nach dem Grund, umgedreht oder über ihn selbst", () => {
    const s = fresh(cases[0]!);
    const [who, other] = [...s.reactions.keys()];
    act(s, { kind: "ask", who: who!, occasion: "greeting" });
    const otherName = c0name(other!);
    const answer = (text: string, occasion: "about_person" | "whereabouts") => ({ occasion, stance: "deflect" as const, truthful: null, feeling: "indifference" as const, blockId: null, text, ...(occasion === "about_person" ? { about: { person: other! } } : {}) });
    const lines = investigatorLines();
    const replyTo = (text: string, occasion: "about_person" | "whereabouts") => {
      s.pending.set(who!, { key: `${who}|${occasion}`, answer: answer(text, occasion) as never });
      s.patience.set(who!, 9);
      return act(s, { kind: "reply", who: who!, how: "ehrlich" }).said!;
    };
    const fill = (xs: readonly string[]) => xs.map((x) => x.replaceAll("{Person}", otherName));
    expect(fill(lines.gegenfrageZu!.about_person!.selbst!)).toContain(replyTo(`Hältst du selber was von ${otherName.split(" ")[0]}?`, "about_person"));
    expect(fill(lines.gegenfrageZu!.about_person!.ehrlich)).toContain(replyTo(`Warum fragst du nach ${otherName.split(" ")[0]}?`, "about_person"));
    expect(lines.gegenfrageZu!.whereabouts!.selbst).toContain(replyTo("Und wo warst du denn?", "whereabouts"));
    expect(lines.gegenfrageSelbst).toContain(replyTo("Hast du Freunde?", "whereabouts"));
  });
  const c0name = (id: string) => cases[0]!.before.villagers.find((v) => v.id === id)!.name;
});

describe("Einwürfe passen zur Zeile", () => {
  it("kontern nur auf eine grobe Zeile, nicht auf jede Zeile einer wütenden Person", () => {
    const adult = { age: 40 };
    expect(remarksFor(null, "anger", adult, "truth", "Der kalte Absatz am Graben. Da haben wir die Füße auf den Stein gestellt.")).not.toContain("kontern");
    expect(remarksFor(null, "anger", adult, "truth", "Ich war zu Hause! Schreib’s bloß auf.")).toContain("kontern");
    expect(remarksFor(null, "anger", adult, "refuse", "Dazu sag ich nichts.")).toContain("gelassen");
    expect(remarksFor({ tags: ["crude"] }, "indifference", adult, "truth", "Scheiß drauf.")).toContain("kontern");
  });
});

describe("Geheimnis schon heraus", () => {
  it("lügt nicht weiter und hört das Gerücht nicht noch einmal", () => {
    let checked = 0;
    for (const c of cases) {
      const s = fresh(c);
      for (const who of s.reactions.keys()) {
        const v = c.before.villagers.find((x) => x.id === who)!;
        s.patience.set(who, 99);
        act(s, { kind: "ask", who, occasion: "greeting" });
        s.exposed.add(`${who}#${v.standingLie.protects}`);
        const e = act(s, { kind: "ask", who, occasion: "own_secret" });
        expect(e.answer?.stance).toBe("truth");
        expect(investigatorLines().geheimnisBekannt).toContain(e.text);
        if (v.standingLie.rumour !== undefined) expect(e.said).not.toContain(v.standingLie.rumour);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(20);
  });
});

describe("Andeutung (Gesprächsnotiz 1: das Buch wusste mehr als das Gespräch)", () => {
  it("eine Meinung, die ein Druckmittel bringt, deutet das Geheimnis hörbar an", () => {
    let hints = 0;
    for (const c of cases) {
      const s = fresh(c);
      for (const who of s.reactions.keys()) {
        s.patience.set(who, 99);
        for (const t of aboutTargets(s, who)) {
          const before = s.leverage.length;
          const e = act(s, { kind: "ask", who, occasion: "about_person", about: t });
          if (!s.leverage.slice(before).some((l) => l.kind === "secret")) continue;
          // Mit dem Namen oder, wenn er schon zweimal gefallen ist, ohne ihn (andeutungOhneName).
          const lines = [...investigatorLines().andeutung!, ...(investigatorLines().andeutungOhneName ?? [])].map((l) => l.split(/\{Name\}|\{er\}|\{Er\}/)[0]!.trim()).filter((x) => x.length > 3);
          expect(lines.some((l) => e.text.includes(l)), e.text).toBe(true);
          hints++;
        }
      }
    }
    expect(hints).toBeGreaterThan(5);
  });
});
