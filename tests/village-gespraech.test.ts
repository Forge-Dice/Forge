import { describe, expect, it } from "vitest";
import { hagsend } from "../src/village/hagsend.ts";
import { generateRun } from "../src/village/run.ts";
import { defaultBank } from "../src/village/voice/bank-files.ts";
import { talkMarkdown, transcribe } from "../src/village/voice/gespraech.ts";
import { heartpieceAccusative } from "../src/village/interrogation.ts";
import { investigatorLines } from "../src/village/ermittler.ts";
import type { Carry } from "../src/village/investigation.ts";

const bank = defaultBank();
const village = hagsend();
const runs = [1, 2, 3, 4].map((seed) => ({ seed, run: generateRun(village, seed, { bank }) }));

describe("Gesprächs-Mitschrift (probe:gespraech)", () => {
  it("spielt jeden Fall mit mehreren Gesprächen, Brack und Person im Wechsel", () => {
    for (const { seed, run } of runs) {
      for (const c of run.cases) {
        const t = transcribe(c.before, c.cast, bank, seed);
        expect(t.talks.length).toBeGreaterThan(1);
        for (const talk of t.talks) {
          const said = talk.lines.filter((l) => l.kind !== "notiz");
          expect(said[0]?.speaker).toBe("Brack");
          // Auf jede Zeile des Ermittlers folgt eine Antwort der Person (oder eine Notiz, wenn sie fertig ist).
          said.forEach((l, i) => {
            if (l.kind === "ermittler") expect(said[i + 1]?.kind ?? "person", `${seed}/${c.index} ${talk.name}: ${l.text}`).toBe("person");
          });
          for (const l of said) {
            expect(l.text).not.toMatch(/[{}]/);
            expect(l.text.trim()).not.toBe("");
          }
        }
      }
    }
  });

  it("ist reproduzierbar: gleicher Seed, gleiche Mitschrift", () => {
    const c = runs[0]!.run.cases[0]!;
    const a = transcribe(c.before, c.cast, bank, 1).talks.map((t) => talkMarkdown(t)).join("\n");
    const b = transcribe(c.before, c.cast, bank, 1).talks.map((t) => talkMarkdown(t)).join("\n");
    expect(a).toBe(b);
  });

  it("zeigt die Handlungen, die ein Spieler im Gespräch hat: Ton, Nachhaken, Gegenfrage, Einwurf, Druckmittel", () => {
    const all = runs.flatMap(({ seed, run }) => run.cases.flatMap((c) => transcribe(c.before, c.cast, bank, seed).talks));
    const notes = all.flatMap((t) => t.lines.filter((l) => l.kind === "notiz").map((l) => l.text)).join("\n");
    expect(all.length).toBeGreaterThan(20);
    expect(notes).toMatch(/Geduld/);
    expect(notes).toMatch(/Notizbuch/);
  });
});

describe("Standardlüge mit geschriebenen Antworten (Auftrag 12)", () => {
  it("nimmt eine der Antworten statt der nackten Behauptung, beim Nachhaken eine andere", async () => {
    const { startInterrogation, act } = await import("../src/village/interrogation.ts");
    const { checkVillage } = await import("../src/village/check.ts");
    let checked = false;
    for (const { run } of runs) {
      for (const c of run.cases) {
        const s0 = startInterrogation(c.before, c.cast, bank);
        const liar = [...s0.reactions.values()].find((r) => r.answers.some((a) => a.occasion === "own_secret" && a.blockId === "standardluege"));
        if (liar === undefined) continue;
        const answers = ["Eins: Ich war nie am Steg.", "Zwei: Ich war nie am Steg, frag wen du willst.", "Drei: Am Steg? Ich doch nicht."];
        const villagers = c.before.villagers.map((v) => (v.id === liar.villager.id ? { ...v, standingLie: { ...v.standingLie, answers } } : v));
        const village2 = { ...c.before, villagers };
        const s = startInterrogation(village2, c.cast, bank);
        const who = liar.villager.id;
        s.patience.set(who, 99);
        const first = act(s, { kind: "ask", who, occasion: "own_secret" });
        if (first.answer?.blockId !== "standardluege") continue;
        expect(answers).toContain(first.text);
        const again = act(s, { kind: "ask", who, occasion: "own_secret" });
        expect(answers.some((x) => again.text.endsWith(x) && x !== first.text)).toBe(true);
        const v2 = villagers.find((v) => v.id === who)!;
        expect(checkVillage({ ...village2, villagers: [{ ...v2, standingLie: { ...v2.standingLie, answers: ["Lassen Sie mich in Ruhe, da war nichts."] } }, ...villagers.filter((v) => v.id !== who)] }).findings.some((i) => i.code === "LIE_ANSWER_FORMAL")).toBe(true);
        checked = true;
        break;
      }
      if (checked) break;
    }
    expect(checked).toBe(true);
  });
});

describe("Reaktionen nach Temperament (Auftrag 13)", () => {
  it("nimmt meist die eigenen Zeilen des Temperaments, sonst die allgemeinen", async () => {
    const { reactionPool, parseInvestigatorLines, LINES_FILE } = await import("../src/village/ermittler.ts");
    const { readFileSync } = await import("node:fs");
    const general = ["allgemein"];
    const own = ["eigen"];
    let n = 0;
    let i = 0;
    const rng = () => ((i = (i * 37 + 11) % 100), i / 100);
    for (let k = 0; k < 400; k++) if (reactionPool(general, own, rng) === own) n++;
    expect(n).toBeGreaterThan(250);
    expect(n).toBeLessThan(400);
    expect(reactionPool(general, undefined, rng)).toBe(general);
    expect(reactionPool(undefined, own, rng)).toBe(own);
    // Das Format nimmt die neuen Felder an.
    const raw = JSON.parse(readFileSync(LINES_FILE, "utf8"));
    raw.einstiegAntwort.egal = { freundlich: ["Na gut."] };
    raw.einstiegAntwort.temperament = { cold: { schlecht: { freundlich: ["Spar dir das Lächeln."] } } };
    raw.einwuerfe.danken.temperament = { sly: { gut: ["Gern. Merk dir, wer dir geholfen hat."] } };
    const parsed = parseInvestigatorLines(JSON.stringify(raw));
    expect(parsed.einwuerfe.danken.temperament?.sly?.gut).toHaveLength(1);
  });

  it("lesbar (Seb 2026-12-19): Vorhalte nennen, wer es gesagt hat; Erwähnungen mit vollem Namen; Weiterschicken ist kein Druckmittel", () => {
    const all = runs.flatMap(({ seed, run }) => run.cases.flatMap((c) => transcribe(c.before, c.cast, bank, seed).talks));
    let presses = 0;
    for (const t of all) {
      t.lines.forEach((l, i) => {
        const m = /(\S+ \S+) sagt, du warst es\.$/.exec(l.kind === "ermittler" ? l.text : "");
        const answer = t.lines[i + 1];
        if (m === null || answer?.kind !== "person") return;
        presses++;
        // Die Antwort geht auf den Vorwurf ein: nennt, von wem er kommt, oder beginnt mit einer Antwort auf einen Vorhalt.
        const [first, last] = m[1]!.split(" ");
        const leads = Object.values(investigatorLines().vorhaltAntwort ?? {}).flatMap((r) => Object.values(r ?? {}).flat()).map((x) => (x ?? "").split("{Zeuge}")[0]!.replace(/\s+…/g, "…").slice(0, 12));
        expect(answer.text.includes(first!) || answer.text.includes(last!) || leads.some((x) => x !== "" && answer.text.startsWith(x)), `${t.name}: ${answer.text}`).toBe(true);
      });
      const notes = t.lines.filter((l) => l.kind === "notiz").map((l) => l.text);
      expect(notes.some((n) => /schickt dich weiter/.test(n)) && notes.some((n) => n.startsWith(`Druckmittel gegen`) && n.includes(`${t.name} beschuldigt`))).toBe(false);
    }
    expect(presses).toBeGreaterThan(3);
    // Lesefassung: ohne Geduld- und Notizbuch-Buchhaltung.
    const reading = all.map((t) => talkMarkdown(t, false)).join("\n");
    expect(reading).not.toMatch(/> _.*(Geduld|Neu im Notizbuch|Druckmittel gegen)/);
  });

  it("nennt ein Herzstück mit Artikel im Akkusativ", () => {
    expect(heartpieceAccusative({ name: "Taube Beileid", genus: "f" })).toBe("die Taube Beileid");
    expect(heartpieceAccusative({ name: "der weiße Strich vorm Schlagbaum" })).toBe("den weißen Strich vorm Schlagbaum");
    expect(heartpieceAccusative({ name: "das breite Fensterbrett in der Mühle", genus: "n" })).toBe("das breite Fensterbrett in der Mühle");
    expect(heartpieceAccusative({ name: "Krähe Dekanin", genus: "f" })).toBe("die Krähe Dekanin");
  });
});

describe("Fehden in eigenen Worten (Seb 2026-12-19)", () => {
  it("erzählt eine echte Fehde mit dem Namen eingesetzt, höchstens einmal pro Paar und Gespräch", () => {
    const said = village.villagers.flatMap((v) => v.feuds.filter((f) => f.said !== undefined).map((f) => ({ v, f })));
    expect(said.length).toBeGreaterThan(200);
    // Ein langes Stück jedes Satzes ohne den Platzhalter, um es in der Mitschrift wiederzufinden.
    const marks = said.map(({ f }) => f.said!.split("{Name}").sort((a, b) => b.length - a.length)[0]!.trim().slice(0, 24)).filter((m) => m.length > 12);
    let hits = 0;
    for (const { seed, run } of runs) {
      for (const c of run.cases) {
        for (const talk of transcribe(c.before, c.cast, bank, seed).talks) {
          const text = talk.lines.filter((l) => l.kind === "person").map((l) => l.text).join("\n");
          for (const m of marks) {
            const n = text.split(m).length - 1;
            hits += n;
            expect(n, `${seed}/${c.index} ${talk.name}: ${m}`).toBeLessThanOrEqual(1);
          }
          expect(text).not.toContain("{Name}");
        }
      }
    }
    expect(hits).toBeGreaterThan(0);
  });
});

describe("Gerücht vor der Frage nach dem Geheimnis (Seb 2026-12-19)", () => {
  it("jede Person hat ein Gerücht, und Brack sagt es beim ersten Mal, bevor er nach dem Geheimnis fragt", () => {
    for (const v of village.villagers) expect(v.standingLie.rumour, v.id).toBeDefined();
    let seen = 0;
    for (const { seed, run } of runs) {
      for (const c of run.cases) {
        for (const talk of transcribe(c.before, c.cast, bank, seed).talks) {
          const rumour = village.villagers.find((v) => v.id === talk.who)?.standingLie.rumour;
          if (rumour !== undefined && talk.lines.some((l) => l.kind === "ermittler" && l.text.includes(rumour))) seen++;
        }
      }
    }
    expect(seen).toBeGreaterThan(3);
  }, 30_000);
});

describe("Lebende Opfer (Diebstahl, Fluch)", () => {
  it("niemand redet über ein lebendes Opfer wie über einen Toten", async () => {
    const { startInterrogation } = await import("../src/village/interrogation.ts");
    const { victimAlive } = await import("../src/village/reaction.ts");
    const { DEATH_WORDS } = await import("../src/village/voice/voice.ts");
    let checked = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      for (const c of generateRun(village, seed, { bank }).cases) {
        if (!victimAlive(c.cast)) continue;
        const s = startInterrogation(c.before, c.cast, bank);
        for (const r of s.reactions.values())
          for (const a of r.answers.filter((x) => x.occasion === "about_victim" && x.blockId !== null)) {
            const text = bank.blocks.find((b) => b.id === a.blockId)?.text ?? "";
            expect(DEATH_WORDS.test(text), `${seed}/${c.index}: ${text}`).toBe(false);
            checked++;
          }
      }
    }
    expect(checked).toBeGreaterThan(10);
  });
});

describe("Bindungen und Decken in eigenen Worten (Auftrag 13)", () => {
  it("sagt bonds.said, protects.said und bonds.mourn mit eingesetztem Namen, höchstens einmal pro Paar", () => {
    const lines = village.villagers.flatMap((v) => [...v.bonds.flatMap((b) => [b.said, b.mourn]), ...v.protects.map((p) => p.said)]).filter((x): x is string => x !== undefined);
    expect(lines.length).toBeGreaterThan(1500);
    const marks = lines.map((x) => x.split("{Name}").sort((a, b) => b.length - a.length)[0]!.trim().slice(0, 24)).filter((m) => m.length > 12);
    let hits = 0;
    const more = [5, 6, 7, 8].map((seed) => ({ seed, run: generateRun(village, seed, { bank }) }));
    for (const { seed, run } of [...runs, ...more]) {
      for (const c of run.cases) {
        for (const talk of transcribe(c.before, c.cast, bank, seed).talks) {
          const text = talk.lines.filter((l) => l.kind === "person").map((l) => l.text).join("\n");
          expect(text).not.toContain("{Name}");
          for (const m of marks) {
            const n = text.split(m).length - 1;
            hits += n;
            expect(n, `${seed}/${c.index} ${talk.name}: ${m}`).toBeLessThanOrEqual(1);
          }
        }
      }
    }
    expect(hits).toBeGreaterThan(5);
  }, 20_000);
});

describe("Ausweichen beim eigenen Geheimnis", () => {
  it("winkt erst ab, bevor eine allgemeine Ausweich-Zeile das Thema wechselt", async () => {
    const { startInvestigation, step } = await import("../src/village/investigation.ts");
    const leads = investigatorLines().geruecht?.ausweichen ?? {};
    let seen = 0;
    for (let seed = 1; seed <= 15; seed++) {
      const run = generateRun(village, seed, { bank });
      for (const c of run.cases.slice(0, 2)) {
        const s = startInvestigation(c.before, c.cast, bank);
        for (const p of c.cast.participants) {
          if (!s.verhoer.reactions.has(p.id)) continue;
          s.known.add(p.id);
          step(s, { kind: "ask", who: p.id, occasion: "greeting", tone: "amtlich" });
          const e = step(s, { kind: "ask", who: p.id, occasion: "own_secret" });
          const a = s.verhoer.log.at(-1)?.answer;
          if (a?.occasion !== "own_secret" || a.stance !== "evade" || a.blockId?.startsWith("figur.") !== false) continue;
          seen++;
          const pool = leads[a.feeling] ?? [];
          expect(pool.some((l) => e.text?.startsWith(l.replace(/\s*\{Anrede\}\s*,?/g, "").slice(0, 8))), e.text).toBe(true);
        }
      }
    }
    expect(seen).toBeGreaterThan(3);
  }, 30_000);
});

describe("Standardlüge ohne Einheitsauftakt", () => {
  it("lässt nicht mehrere Leute im selben Fall mit denselben Worten abwiegeln", async () => {
    const { startInvestigation, step } = await import("../src/village/investigation.ts");
    let checked = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const run = generateRun(village, seed, { bank });
      for (const c of run.cases.slice(0, 2)) {
        const s = startInvestigation(c.before, c.cast, bank);
        const openers: string[] = [];
        for (const p of c.cast.participants) {
          if (!s.verhoer.reactions.has(p.id)) continue;
          s.known.add(p.id);
          step(s, { kind: "ask", who: p.id, occasion: "greeting", tone: "amtlich" });
          const e = step(s, { kind: "ask", who: p.id, occasion: "own_secret" });
          if (s.verhoer.log.at(-1)?.answer?.blockId !== "standardluege") continue;
          openers.push((e.text ?? "").match(/^[^.!?:]+[.!?:]/)?.[0] ?? "");
        }
        expect(new Set(openers).size, openers.join(" | ")).toBe(openers.length);
        checked += openers.length;
      }
    }
    expect(checked).toBeGreaterThan(20);
  }, 30_000);
});

describe("Aufgeflogenes Geheimnis", () => {
  it("sagt den Satz, der für genau dieses Geheimnis geschrieben ist", async () => {
    const { pickBlock } = await import("../src/village/voice/voice.ts");
    const hosea = village.villagers.find((x) => x.id === "villager:hosea-vantry")!;
    for (let i = 0; i < 20; i++) {
      const r = (i + 0.5) / 20;
      const b = pickBlock(bank, { occasion: "secret_exposed", feeling: "fear", stance: "*", victimKind: "human", victimForm: null, secret: "beichtverkauf" }, hosea, {}, new Set(), () => r);
      expect(b?.secret).toBe("beichtverkauf");
    }
  });
});

describe("Wiedersehen in einem späteren Fall des Laufs", () => {
  it("Brack stellt sich Bekannten nicht neu vor, und sie wiederholen ihre Sätze aus dem letzten Fall nicht", () => {
    const intros = new Set(Object.values(investigatorLines().einstiege).flatMap((t) => t.saetze));
    let reunions = 0;
    for (const seed of [3001, 3002, 3003, 3005, 3007]) {
      const run = generateRun(village, seed, { bank });
      let carry: Carry | undefined;
      const said = new Map<string, Set<string>>();
      for (const c of run.cases) {
        const t = transcribe(c.before, c.cast, bank, seed * 10 + c.index, carry !== undefined ? { carry } : {});
        for (const talk of t.talks) {
          const before = said.get(talk.who);
          const lines = talk.lines.filter((l) => l.kind === "person").map((l) => l.text);
          if (before !== undefined) {
            reunions++;
            const first = talk.lines.find((l) => l.kind === "ermittler")!.text;
            expect(intros.has(first), `${seed}/${c.index} ${talk.name}: ${first}`).toBe(false);
            // Ganze Antworten von mehr als ein paar Wörtern kommen nicht wörtlich wieder (die Standardlüge darf bleiben).
            for (const l of lines) if (l.split(" ").length > 6 && !/Ich war (zu Hause|im Bett)/.test(l)) expect(before.has(l), `${seed}/${c.index} ${talk.name}: ${l}`).toBe(false);
          }
          said.set(talk.who, new Set([...(before ?? []), ...lines]));
        }
        carry = t.carry;
      }
    }
    expect(reunions).toBeGreaterThan(3);
  });
});

describe("Urteil aus einem früheren Fall", () => {
  it("wen Brack angeklagt hat, und wer jemandem nahesteht, den er an den Galgen gebracht hat, sagt das zuerst", async () => {
    const { startInterrogation, act } = await import("../src/village/interrogation.ts");
    const u = investigatorLines().urteil!;
    const c = runs[0]!.run.cases[1]!;
    const people = c.cast.participants.filter((p) => p.role !== "victim").map((p) => p.id);
    const accused = people[0]!;
    let s = startInterrogation(c.before, c.cast, bank, { verdicts: [{ id: accused, convicted: false, hanged: false }] });
    let e = act(s, { kind: "ask", who: accused, occasion: "greeting", tone: "amtlich" });
    expect(u.brack.selbst).toContain(e.said);
    expect(u.antwort.selbst.some((x) => e.text.startsWith(x))).toBe(true);
    // Jemand mit enger Bindung an einen Gehenkten.
    const close = c.before.villagers.find((v) => people.includes(v.id) && v.bonds.some((b) => (b.kind === "family" || b.kind === "love" || b.kind === "loyalty") && b.strength >= 3 && !people.includes(b.to)));
    expect(close).toBeDefined();
    if (close === undefined) return;
    const bond = close.bonds.find((b) => (b.kind === "family" || b.kind === "love" || b.kind === "loyalty") && b.strength >= 3 && !people.includes(b.to))!;
    const name = c.before.villagers.find((v) => v.id === bond.to)!.name.split(" ")[0]!;
    s = startInterrogation(c.before, c.cast, bank, { verdicts: [{ id: bond.to, convicted: true, hanged: true }] });
    e = act(s, { kind: "ask", who: close.id, occasion: "greeting", tone: "freundlich" });
    expect(e.said).toContain(name);
    expect(u.antwort.galgen.map((x) => x.replaceAll("{Name}", name)).some((x) => e.text.startsWith(x))).toBe(true);
  });
});

describe("Spätere Fälle des Laufs", () => {
  it("ab dem zweiten Fall ist Brack nicht mehr neu in Hagsend", async () => {
    const { startInterrogation, act } = await import("../src/village/interrogation.ts");
    for (const { run } of runs) {
      for (const c of run.cases) {
        const s = startInterrogation(c.before, c.cast, bank, { laterCase: true });
        for (const p of c.cast.participants) {
          if (!s.reactions.has(p.id)) continue;
          for (const tone of ["freundlich", "amtlich", "locker"] as const) {
            const e = act(s, { kind: "ask", who: p.id, occasion: "greeting", tone });
            expect(e.said ?? "").not.toMatch(/neu in Hagsend|noch schlecht aus|\bFremde[nr]?\b/);
          }
        }
      }
    }
  });
});

describe("Gerede nach einem Urteil", () => {
  it("wer herumerzählt, was Brack getan hat: der Erste, den Brack begrüßt, hat davon gehört, der Zweite sagt es nicht noch mal", async () => {
    const { startInterrogation, act } = await import("../src/village/interrogation.ts");
    const g = investigatorLines().gerede!;
    const c = runs[0]!.run.cases[1]!;
    const people = c.cast.participants.filter((p) => p.role !== "victim").map((p) => p.id);
    const teller = c.before.villagers.find((v) => !c.cast.participants.some((p) => p.id === v.id) && v.status === "alive")!;
    const s = startInterrogation(c.before, c.cast, bank);
    s.gossip = teller.id;
    const first = act(s, { kind: "ask", who: people[0]!, occasion: "greeting", tone: "amtlich" });
    const said = [...g.gut, ...g.egal, ...g.schlecht];
    expect(said.some((x) => [teller.name, teller.name.split(" ")[0]!, teller.name.split(" ").at(-1)!].some((n) => first.text.startsWith(x.replaceAll("{Name}", n))))).toBe(true);
    const second = act(s, { kind: "ask", who: people[1]!, occasion: "greeting", tone: "amtlich" });
    expect(said.some((x) => second.text.includes(x.split("{Name}")[1]!.trim() || x))).toBe(false);
  });
});

describe("Trauer um ein früheres Opfer", () => {
  it("wer einem Opfer eines früheren Falls nahestand, dem sagt Brack sein Beileid, und die Person antwortet darauf", async () => {
    const { startInterrogation, act } = await import("../src/village/interrogation.ts");
    const t = investigatorLines().trauer!;
    for (const { run } of runs) {
      const c = run.cases[1]!;
      const people = c.cast.participants.filter((p) => p.role !== "victim").map((p) => p.id);
      const close = c.before.villagers.find((v) => people.includes(v.id) && v.bonds.some((b) => (b.kind === "family" || b.kind === "love") && b.strength >= 3 && !people.includes(b.to)));
      if (close === undefined) continue;
      const lost = close.bonds.find((b) => (b.kind === "family" || b.kind === "love") && b.strength >= 3 && !people.includes(b.to))!.to;
      const s = startInterrogation(c.before, c.cast, bank, { mourned: [lost], laterCase: true });
      const e = act(s, { kind: "ask", who: close.id, occasion: "greeting", tone: "mitfuehlend" });
      expect(t.brack.some((x) => (e.said ?? "").startsWith(x.split("{Name}")[0]!))).toBe(true);
      const answers = [...t.antwort.gut, ...t.antwort.egal, ...t.antwort.schlecht].map((x) => x.split("{Name}")[0]!);
      expect(answers.some((x) => e.text.startsWith(x))).toBe(true);
      return;
    }
    throw new Error("kein Fall mit enger Bindung gefunden");
  });
});
