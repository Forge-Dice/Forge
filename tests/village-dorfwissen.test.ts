import { describe, expect, it } from "vitest";
import { akin, canTell, feudBetween } from "../src/village/dorfwissen.ts";
import { hagsend } from "../src/village/hagsend.ts";
import { act, COUNTER_KINDS, startInterrogation } from "../src/village/interrogation.ts";
import { investigatorLines } from "../src/village/ermittler.ts";
import { generateRun } from "../src/village/run.ts";
import { defaultBank } from "../src/village/voice/bank-files.ts";

const bank = defaultBank();
const village = hagsend();
const byId = new Map(village.villagers.map((v) => [v.id as string, v]));

describe("Dorfwissen (known, feuds.told, heartpieces.known)", () => {
  it("gibt es für jede Person, jede Fehde und jedes Herzstück, kein Satz doppelt", () => {
    const seen = new Set<string>();
    for (const v of village.villagers) {
      expect(v.known?.now.length, v.name).toBeGreaterThanOrEqual(4);
      expect(v.known?.gone.length, v.name).toBeGreaterThanOrEqual(3);
      for (const h of v.heartpieces) expect(h.known?.length, `${v.name} ${h.id}`).toBeGreaterThanOrEqual(2);
      for (const f of v.feuds) expect(f.told, `${v.name} ${f.with}`).toBeDefined();
      for (const x of [...v.known!.now, ...v.known!.gone, ...v.heartpieces.flatMap((h) => h.known ?? []), ...v.feuds.map((f) => f.told!)]) {
        expect(seen.has(x), x).toBe(false);
        seen.add(x);
      }
    }
  });

  it("lässt niemanden über sich selbst, den eigenen Beruf oder Tote reden, als wären sie da", () => {
    const priest = village.villagers.find((v) => v.trade === "Pfarrer")!;
    const other = village.villagers.find((v) => v.trade !== "Pfarrer" && !akin(v, priest))!;
    const about = village.villagers.find((v) => v.id !== priest.id && v.id !== other.id && !akin(v, other) && !akin(v, priest))!;
    const line = "{Name} schiebt dem Pfarrer gemalte Rätsel unter der Tür durch.";
    expect(canTell(line, priest, [about], village.villagers, new Set())).toBe(false);
    expect(canTell(line, other, [about], village.villagers, new Set())).toBe(true);
    const first = other.name.split(" ")[0]!;
    expect(canTell(`{Name} hat ${first} geärgert.`, other, [about], village.villagers, new Set())).toBe(false);
    expect(canTell(`{Name} hat ${first} geärgert.`, priest, [about], village.villagers, new Set([other.id]))).toBe(false);
  });

  it("antwortet ohne Platzhalter und in einem Lauf keinen Satz zweimal; ein erzählter Streit ist ein echter", () => {
    let known = 0;
    let feuds = 0;
    for (let seed = 1; seed <= 12; seed++) {
      for (const c of generateRun(village, seed, { bank }).cases) {
        const s = startInterrogation(c.before, c.cast, bank);
        const told: string[] = [];
        for (const who of [...s.reactions.keys()]) {
          for (const occasion of ["about_victim", "suspicion", "about_person"] as const) {
            const size = new Set(s.saidLines);
            const last = act(s, { kind: "ask", who, occasion });
            expect(last.text).not.toMatch(/[{}]/);
            for (const k of s.saidLines) {
              if (size.has(k)) continue;
              if (k.startsWith("wissen|")) told.push(k);
              if (k.startsWith("fehde|")) {
                const [, a, b] = k.split("|");
                expect(feudBetween(byId.get(a!)!, byId.get(b!)!), k).toBeDefined();
                expect([a, b]).not.toContain(who);
                feuds++;
              }
            }
          }
        }
        expect(new Set(told).size).toBe(told.length);
        known += told.length;
      }
    }
    expect(known).toBeGreaterThan(200);
    expect(feuds).toBeGreaterThan(5);
  });

  it("nennt für jeden Verdacht einen Grund, auch wenn jemand nur weiterschickt", () => {
    // Ein Grund ist etwas Seltsames, ein Streit, eine Beobachtung aus der Nacht oder offen gesagt nur ein Gefühl.
    const { nacht, wissen } = investigatorLines();
    const reasons = new Set([...nacht.grund, ...wissen!.bekannt, ...wissen!.gefuehl]);
    const bare: string[] = [];
    let named = 0;
    for (let seed = 1; seed <= 12; seed++) {
      for (const c of generateRun(village, seed, { bank }).cases) {
        const s = startInterrogation(c.before, c.cast, bank);
        for (const who of [...s.reactions.keys()]) {
          const size = new Set(s.saidLines);
          const last = act(s, { kind: "ask", who, occasion: "suspicion" });
          const a = last.answer;
          if (a?.about?.suspect === undefined || !c.cast.participants.some((p) => p.id === a.about!.suspect && p.role !== "victim")) continue;
          if (a.stance !== "truth" && a.stance !== "lie" && a.stance !== "deflect") continue;
          named++;
          if (![...s.saidLines].some((k) => !size.has(k) && (/^(wissen|fehde|feud)\|/.test(k) || reasons.has(k)))) bare.push(`${seed} ${who}: ${last.text}`);
        }
      }
    }
    expect(named).toBeGreaterThan(50);
    expect(bare).toEqual([]);
  });

  it("hat für jede Art Gegenfrage Antworten von Brack", () => {
    const lines = investigatorLines().gegenfrageAuf!;
    expect(Object.keys(lines).sort()).toEqual(COUNTER_KINDS.map(([k]) => k).sort());
  });
});
