import type { Villager } from "./register.ts";

// Proben (checks) „wie in DnD“, aber ohne Würfel und ohne Werte des Ermittlers (Seb, 2026-12-15):
// like a DnD skill check there is a difficulty and modifiers, but nothing is rolled and the
// investigator has no stats. The modifiers come only from the situation: what the player holds
// against the person, what he found, how the person feels, the hour, his own state. The player sees
// the difficulty and every modifier, so a check is a reading of the situation, not luck.

export const CHECKS = ["insight", "intimidate", "persuade"] as const;
export type CheckKind = (typeof CHECKS)[number];
export const CHECK_DE: Readonly<Record<CheckKind, string>> = { insight: "Durchschauen", intimidate: "Einschüchtern", persuade: "Überreden" };
export const CHECK_WHAT: Readonly<Record<CheckKind, string>> = {
  insight: "Gelingt es, weißt du, bei welchen Antworten die Person gelogen hat.",
  intimidate: "Gelingt es, gibt die Person eine Lüge zu (ein Druckmittel). Misslingt es, ist sie fertig mit dir.",
  persuade: "Gelingt es, bekommt die Person wieder Geduld. Misslingt es, verliert sie welche.",
};

export type Factor = { readonly label: string; readonly value: number };

/** Base difficulty by temperament and check: a cold person is hard to read, a hard one hard to scare. */
const BASE: Readonly<Record<CheckKind, Readonly<Record<Villager["temperament"], number>>>> = {
  insight: { soft: 2, hard: 3, cold: 6, sly: 6, mad: 4 },
  intimidate: { soft: 2, hard: 6, cold: 5, sly: 4, mad: 5 },
  persuade: { soft: 3, hard: 4, cold: 5, sly: 4, mad: 4 },
};

export type CheckInput = {
  readonly kind: CheckKind;
  readonly person: Villager;
  readonly feeling: string;
  readonly patienceLeft: number;
  /** Leverage the player holds against this person (unused). */
  readonly leverage: number;
  /** Traces whose reading names this person. */
  readonly tracesNaming: number;
  readonly secretExposed: boolean;
  /** The player paid or gave something to this person in this case. */
  readonly paid: boolean;
  readonly evening: boolean;
  readonly night: boolean;
  readonly exhausted: boolean;
  readonly wounded: boolean;
  /** Earlier attempts of the same check on the same person. */
  readonly tries: number;
  /** The person holds a grudge from an earlier case of the run. */
  readonly grudge: boolean;
  /** A bonus from the investigator's path. */
  readonly bonus?: Factor;
};

export type CheckResult = { readonly difficulty: number; readonly difficultyWhy: readonly Factor[]; readonly factors: readonly Factor[]; readonly total: number; readonly success: boolean };

const TEMPER_DE: Readonly<Record<Villager["temperament"], string>> = { hard: "hart", soft: "weich", sly: "verschlagen", cold: "kalt", mad: "wirr" };

export function judge(c: CheckInput): CheckResult {
  const [Er, er, ihm] = c.person.sex === "f" ? ["Sie", "sie", "ihr"] : ["Er", "er", "ihm"];
  const difficultyWhy: Factor[] = [{ label: `Temperament: ${TEMPER_DE[c.person.temperament]}`, value: BASE[c.kind][c.person.temperament] }];
  if (c.grudge) difficultyWhy.push({ label: "Groll aus einem früheren Fall", value: 2 });
  if (c.kind === "insight" && c.person.supernatural === "afflicted") difficultyWhy.push({ label: "Etwas anderes schaut mit aus den Augen", value: 1 });
  const difficulty = difficultyWhy.reduce((a, f) => a + f.value, 0);

  const f: Factor[] = [];
  const add = (label: string, value: number) => value !== 0 && f.push({ label, value });
  add("Druckmittel gegen die Person", Math.min(4, c.leverage * 2));
  add("Spuren, die auf die Person zeigen", Math.min(3, c.tracesNaming));
  if (c.secretExposed) add(`Ein Geheimnis von ${ihm} ist schon aufgeflogen`, 2);
  if (c.paid && c.kind !== "intimidate") add(`Du hast ${ihm} etwas gegeben`, 1);
  if (c.evening && c.kind !== "intimidate") add("Abend, Gin, lockere Zungen", 1);
  if (c.night && c.kind === "intimidate") add("Nachts, allein, an der Tür", 1);
  if (c.exhausted) add("Du bist übermüdet", -2);
  if (c.wounded) add(c.kind === "intimidate" ? `Du bist verletzt, und ${er} sieht es` : "Du bist verletzt", c.kind === "intimidate" ? -2 : -1);
  if (c.feeling === "fear") add(`${Er} hat Angst`, c.kind === "intimidate" ? 2 : c.kind === "insight" ? 1 : 0);
  if (c.feeling === "anger") add(`${Er} ist wütend`, c.kind === "persuade" ? -2 : c.kind === "intimidate" ? -1 : 0);
  if (c.feeling === "glee") add(`${Er} freut sich zu sehr`, c.kind === "insight" ? 2 : 0);
  if (c.feeling === "grief") add(`${Er} trauert`, c.kind === "persuade" ? 1 : c.kind === "intimidate" ? -1 : 0);
  if (c.feeling === "madness") add("Wahn", c.kind === "insight" ? -1 : 0);
  if (c.patienceLeft <= 1) add(c.kind === "intimidate" ? `${Er} hat blanke Nerven` : `${Er} will dich loswerden`, c.kind === "intimidate" ? 1 : -1);
  if (c.bonus !== undefined) add(c.bonus.label, c.bonus.value);
  add("Schon einmal versucht", -c.tries);
  const total = f.reduce((a, x) => a + x.value, 0);
  return { difficulty, difficultyWhy, factors: f, total, success: total >= difficulty };
}
