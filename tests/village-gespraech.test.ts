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
