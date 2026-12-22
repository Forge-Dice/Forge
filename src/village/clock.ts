import { prng } from "./register.ts";

// Uhr (clock): a case has no fixed length and no fixed number of actions. Every action costs
// minutes on one clock; the day has four phases that decide what is possible (concept „Zeit und
// Tagesablauf“). Minute 0 is midnight before the first day of the case; the report arrives at 07:00.

export const PHASES = ["morning", "day", "evening", "night"] as const;
export type Phase = (typeof PHASES)[number];
export const PHASE_DE: Readonly<Record<Phase, string>> = { morning: "Morgen", day: "Tag", evening: "Abend", night: "Nacht" };

export const DAY = 24 * 60;
export const START = 7 * 60;
/** Minute of `day` (1-based) at `hour`. */
export const at = (day: number, hour: number, minute = 0) => (day - 1) * DAY + hour * 60 + minute;

export function phaseOf(t: number): Phase {
  const h = Math.floor((t % DAY) / 60);
  if (h >= 6 && h < 12) return "morning";
  if (h >= 12 && h < 18) return "day";
  if (h >= 18 && h < 22) return "evening";
  return "night";
}

export const dayOf = (t: number) => Math.floor(t / DAY) + 1;

export function clockText(t: number): string {
  const h = Math.floor((t % DAY) / 60);
  const m = t % 60;
  return `Tag ${dayOf(t)}, ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")} (${PHASE_DE[phaseOf(t)]})`;
}

/** The next time the clock shows `hour` after t (strictly later). */
export function nextHour(t: number, hour: number): number {
  const base = Math.floor(t / DAY) * DAY + hour * 60;
  return base > t ? base : base + DAY;
}

/** What an action costs, in minutes. */
export const MINUTES = { greet: 10, remark: 5, ask: 30, confirm: 15, press: 45, read: 60, deadNight: 120 } as const;

/** Awake longer than this without sleep: exhausted, every third material trace is overlooked. */
export const AWAKE_LIMIT = 18 * 60;

// Mondkalender: the five cases of a run spread over about a month and lead up to the new moon
// (Nachtzug 0:14, Neumondmesse): it falls a few nights into the last case, and the finale of the run
// is that night (finale.ts). The player sees the calendar and can plan for it.

export const LUNATION = 29.53;
export type MoonDay = { readonly offset: number; readonly phase: "new" | "waxing" | "full" | "waning"; readonly symbol: string };

/** Day of the run (0-based) on which each case starts, and the moon age on day 0. */
export function runCalendar(seed: number, cases: number): { readonly startDays: readonly number[]; readonly moonAge: number } {
  const rng = prng(seed ^ 0x300f);
  const startDays: number[] = [];
  let d = 0;
  for (let i = 0; i < cases; i++) {
    startDays.push(d);
    d += 3 + Math.floor(rng() * 6); // ein paar Tage bis gut eine Woche
  }
  // Neumond in der fünften oder sechsten Nacht nach Beginn des letzten Falls: die meisten sind dann gerade vorbei.
  const newMoon = startDays.at(-1)! + 4 + Math.floor(rng() * 2);
  return { startDays, moonAge: (((-newMoon % LUNATION) + LUNATION) % LUNATION) };
}

export function moonOn(moonAge: number, runDay: number): MoonDay {
  const age = (((moonAge + runDay) % LUNATION) + LUNATION) % LUNATION;
  const phase = age < 1 || age > LUNATION - 1 ? "new" : age < LUNATION / 2 - 1 ? "waxing" : age < LUNATION / 2 + 1 ? "full" : "waning";
  const symbol = phase === "new" ? "●" : phase === "full" ? "○" : phase === "waxing" ? "☽" : "☾";
  return { offset: runDay, phase, symbol };
}

/** Whether the night between case day `day` and the next is a new-moon night. */
export function newMoonNight(moonAge: number, runStartDay: number, day: number): boolean {
  return moonOn(moonAge, runStartDay + day - 1).phase === "new";
}

/** Night hours a crime can fall into, and how the clock is said. */
const CRIME_HOURS = [22, 23, 0, 1, 2, 3] as const;
const HOUR_DE: Readonly<Record<number, string>> = { 20: "acht Uhr abends", 21: "neun Uhr abends", 22: "zehn Uhr abends", 23: "elf Uhr", 0: "Mitternacht", 1: "ein Uhr", 2: "zwei Uhr", 3: "drei Uhr", 4: "vier Uhr früh", 5: "fünf Uhr früh" };
export const hourText = (h: number) => HOUR_DE[h] ?? `${h} Uhr`;
/** The hour a case's crime window (two hours) starts at; the report, the traces and the talks all use it. */
export const crimeHour = (seed: number): number => CRIME_HOURS[Math.floor(prng(seed ^ 0x70d)() * CRIME_HOURS.length)]!;
