import { describe, expect, it } from "vitest";
import { hagsend } from "../src/village/hagsend.ts";
import { generateRun } from "../src/village/run.ts";
import { defaultBank } from "../src/village/voice/bank-files.ts";
import { talkMarkdown, transcribe } from "../src/village/voice/gespraech.ts";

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
    const a = transcribe(c.before, c.cast, bank, 1).talks.map(talkMarkdown).join("\n");
    const b = transcribe(c.before, c.cast, bank, 1).talks.map(talkMarkdown).join("\n");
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
});
