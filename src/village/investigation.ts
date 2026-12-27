import type { Toll } from "./plan.ts";
import type { Cast } from "./casting.ts";
import { at, AWAKE_LIMIT, clockText, DAY as DAY_MIN, hourText, MINUTES, newMoonNight, nextHour, phaseOf, START } from "./clock.ts";
import { generateEvidence, type CaseEvidence, type Place, type PlaceId, type Trace } from "./evidence.ts";
import { act, decodeActions as decodeVerhoer, encodeActions as encodeVerhoer, brackLines, hearNight, metRecords, startInterrogation, type Action as VerhoerAction, type InterrogationState, type Met, type PastVerdict } from "./interrogation.ts";
import { sawOf } from "./nacht.ts";
import { blameLine, callable, heardLine, HOUR_PRICE, innkeeper, INNKEEPER, leviPays, MOOR_MINUTES, MOOR_WAIT, MOOR_WATER, moorTakes, smellsMoor, takenNow, takenText, TAVERN, type Taken } from "./moor.ts";
import { closeness, victimAlive } from "./reaction.ts";
import { prng, type VillageState, type Villager } from "./register.ts";
import type { Bank } from "./voice/blocks.ts";
import { COURT_DE, hold, type Verdict } from "./trial.ts";
import { CHECK_DE, judge, type CheckKind, type CheckResult } from "./checks.ts";
import { ATTACK, bandOf, exposeEffect, MURDER, SECT_ENEMIES, WARNING } from "./sects.ts";
import { PATH_FROM_CASE, PATHS, START_PATHS, type PathId } from "./paths.ts";
import { nightStep, openNight, resultOf, type CaseResult, type Ending, type Night } from "./finale.ts";
import { FRAGMENTS, plotPlace, type Plot } from "./plot.ts";
import { CULPRIT_GRACE, RIVAL_EVENING, schwereOf, SCHWERE_DE, type Schwere } from "./schwere.ts";
import { EVIDENCE_PRICE, FEE, GIFTS, giftEffect, infoPrice, priceOf, SEEN, START_PURSE, wealthOf } from "./purse.ts";

// Ermittlung (investigation): one case as the player works it. It wraps the interrogation
// (interrogation.ts) and adds what the concepts „Beweise und Info-Dosierung“ and „Zeit und
// Tagesablauf“ ask for:
// - The player starts with the report only; people enter the notebook when someone names them.
// - Traces lie at places, must be found (searching costs time) and mostly read by someone who
//   knows (and who may lie). Nothing is marked as important.
// - One clock: every action costs minutes, the day has four phases, traces decay, sleep is needed.
// - The culprit has a deadline the player does not see. Asking loudly about him warns him: in the
//   evening he destroys a trace or plants one on an enemy, and his deadline comes closer. At the
//   deadline a hard culprit strikes again once, then everyone flees by night (Nachtzug at new moon);
//   the evening before he goes, the village notices that someone is packing.
// Like the interrogation, the state is rebuilt by replaying the action list.

export type Action =
  | VerhoerAction
  | { readonly kind: "search"; readonly place: PlaceId }
  | { readonly kind: "read"; readonly trace: string; readonly reader: string }
  | { readonly kind: "wait"; readonly until: "evening" | "night" | "sleep" }
  | { readonly kind: "accuse"; readonly who: string; readonly church: boolean }
  | { readonly kind: "drop" }
  /** Ask around in the village for someone else who has to do with the case (1 hour). */
  | { readonly kind: "scout" }
  /** Market, mornings only. */
  | { readonly kind: "buy"; readonly gift: string }
  /** Pay a person: Schilling, a gift from the bag, a favour, or gossip (a leverage against someone else). */
  | { readonly kind: "pay"; readonly who: string; readonly with: string }
  /** Sell a found trace to someone (worth money only to the one it hurts). */
  | { readonly kind: "sell"; readonly trace: string; readonly to: string }
  /** Name someone publicly as a member of a sect. */
  | { readonly kind: "expose"; readonly who: string; readonly sect: string }
  /** Do a favour for a sect to win back its favour (3 hours). */
  | { readonly kind: "appease"; readonly sect: string }
  /** A check like in DnD, without dice: difficulty against what the situation gives. */
  | { readonly kind: "check"; readonly who: string; readonly check: CheckKind }
  /** Fill a flask with moor water at the edge of the moor (moor.ts). */
  | { readonly kind: "draw" }
  /** Call the dead or missing victim's name into the moor: it answers, and someone is owed for it. */
  | { readonly kind: "call" }
  /** Buy from the innkeeper what someone told her in the hour they have lost. */
  | { readonly kind: "hour"; readonly who: string }
  /** Answer the culprit's bribe. */
  | { readonly kind: "bribe"; readonly accept: boolean }
  /** Report the run's mastermind to the district judge (Hauptakte). */
  | { readonly kind: "plot"; readonly sect: string }
  /** A choice in the finale of the run, after the last case (finale.ts). */
  | { readonly kind: "night"; readonly choice: string }
  /** Brew and drink the first potion: enter a path (from the third case on). */
  | { readonly kind: "path"; readonly path: PathId }
  /** Take up the previous case's file again (a rival hanged an innocent there), or put it away (akte.ts). */
  | { readonly kind: "file"; readonly open: boolean };

export type Entry = { readonly t: number; readonly action: Action; readonly who?: string; readonly text: string; readonly effects: readonly string[]; readonly check?: CheckResult; /** The answer is one of the person's own signature lines. */ readonly ownVoice?: boolean; /** The line the person ends the talk with (patience gone), shown on its own. */ readonly closing?: string; /** What the investigator said (talk actions). */ readonly said?: string };

/** What one case of a run leaves for the next (Folgen über Fälle hinweg). */
export type Carry = {
  readonly purse: number;
  /** Owed to the district judge; withheld from the next fees. */
  readonly debt: number;
  readonly favour: readonly (readonly [string, number])[];
  readonly seenPayments: number;
  readonly exposed: readonly string[];
  /** People who hold a grudge against the investigator. */
  readonly grudges: readonly string[];
  /** Revenge for a verdict; `wait` is how many cases until it strikes (1: the next one). */
  readonly avengers: readonly { readonly id: string; readonly wait: number }[];
  /** People who know the investigator can be bought. */
  readonly buyers: readonly string[];
  /** Everyone the investigator talked to in earlier cases (latest talk per person), so a reunion is one. */
  readonly met?: readonly Met[];
  /** Accusations of earlier cases and their verdicts, so the accused and their people remember. */
  readonly verdicts?: readonly PastVerdict[];
  /** People killed in earlier cases of the run (the victims), so those close to them still grieve. */
  readonly mourned?: readonly string[];
  /** Brack's greeting and remark lines of earlier cases, so his jokes do not come back every case. */
  readonly brackSaid?: readonly string[];
  readonly dead: readonly string[];
  /** People the moor took after the last case (also among the dead), and whether Levi's debt is paid. */
  readonly taken?: readonly Taken[];
  readonly leviPaid?: boolean;
  /** People who left the village alive: banished, locked up or fled. Like the dead they are in no later case. */
  readonly gone?: Toll["gone"];
  /** Wrong verdicts not yet surfaced; `wait` is how many cases until the judge's letter (1: the next one). */
  readonly refunds: readonly { readonly name: string; readonly amount: number; readonly wait: number }[];
  /** Lost standing with all factions (0 or negative). */
  readonly standing: number;
  /** The last verdict was right and made up for some lost standing. */
  readonly mended?: boolean;
  /** Why the last case cost standing, as the next one tells it. */
  readonly slip?: string | undefined;
  /** People who took revenge or bear a grudge: they do not come along on the night of the finale. */
  readonly foes?: readonly string[];
  /** The investigator is dead: the run is over. */
  readonly over: string | null;
  /** Hauptakte: cases (1-based) whose fragment was found, and the sect reported to the judge. */
  readonly plotFound?: readonly number[];
  readonly named?: string | null;
  /** Signs noticed in earlier cases (person, sect), and how those cases ended: both matter in the finale. */
  readonly signs?: readonly (readonly [string, string])[];
  readonly results?: readonly CaseResult[];
  /** Path sequence (9 at the start, down to 7) and digestion points of the run. */
  readonly seq?: number;
  readonly digest?: number;
  /** The path drunk in an earlier case of the run. */
  readonly path?: PathId | null;
};

export const FRESH_CARRY: Carry = { purse: START_PURSE, debt: 0, favour: [], seenPayments: 0, exposed: [], grudges: [], avengers: [], buyers: [], dead: [], refunds: [], standing: 0, over: null };

export type Reading = { readonly reader: string; readonly text: string; readonly names: readonly string[]; readonly lied: boolean };

export type CulpritMove = { readonly t: number; readonly text: string };

export type CaseEnd = { readonly t: number; readonly kind: "fled" | "verdict" | "dropped" | "mob" | "deal" | "murdered" | "rival"; readonly text: string; readonly verdict?: Verdict; /** The rival hanged this innocent person. */ readonly rivalHanged?: string; /** The rival had the real culprit locked up. */ readonly rivalCaught?: string };

export type InvestigationState = {
  readonly cast: Cast;
  readonly village: VillageState;
  readonly evidence: CaseEvidence;
  readonly verhoer: InterrogationState;
  /** Run day (0-based) on which this case starts, and the moon age on run day 0. */
  readonly runDay: number;
  readonly moonAge: number;
  t: number;
  awakeSince: number;
  readonly known: Set<string>;
  /** People someone will mention with their first real answer (met at the greeting, said after it). */
  readonly mentionLater: Map<string, readonly string[]>;
  /** Traces that came up during the case: planted by the culprit, or the answer from the moor. */
  readonly forged: Trace[];
  readonly found: Map<string, number>;
  readonly readings: Map<string, Reading>;
  /** Further readings of a trace by other experts (zweite Meinung); a reader who covers the culprit stands out. */
  readonly secondOpinions: Map<string, Reading[]>;
  readonly destroyed: Set<string>;
  readonly dead: Set<string>;
  /** Warnings the culprit got since the last evening. */
  heat: number;
  /** Schilling in the purse, gifts in the bag, payments someone saw. */
  purse: number;
  readonly bag: Map<string, number>;
  seenPayments: number;
  readonly sold: Set<string>;
  /** The culprit's offer, if he made one. */
  bribe: number | null;
  /** Favour of each sect towards the investigator (-6..5). */
  readonly favour: Map<string, number>;
  /** Signs the investigator noticed on people (person → sect), and sects whose sign he can read. */
  readonly signs: Map<string, string>;
  readonly sectsKnown: Set<string>;
  readonly warned: Set<string>;
  readonly exposedMembers: Set<string>;
  wounded: boolean;
  /** Tries per person and check ("id|kind"), and people the player paid in this case. */
  readonly tries: Map<string, number>;
  readonly paid: Set<string>;
  /** Whom the investigator is talking to right now (the last person he asked, pressed, paid or checked). */
  talkingTo: string | null;
  readonly grudges: Set<string>;
  /** People who took revenge on the investigator during this run. */
  readonly foes: Set<string>;
  /** What each talk did, for the hour someone may forget (moor water): how things stood before it, and what it left. */
  readonly hours: Map<string, { readonly end: number; readonly evening: number; readonly patience: number; readonly closed: boolean; readonly grudge: boolean; readonly heat: number; readonly leverage: readonly number[] }[]>;
  /** Glasses of moor water per person; after the second they do not know the investigator any more. */
  readonly glasses: Map<string, number>;
  /** Lost hours bought back from the innkeeper. */
  readonly boughtHours: Set<string>;
  /** The name called into the moor in this case. */
  called: string | null;
  /** Since when the investigator owes the moor a person; null: nothing owed. */
  moorDebt: number | null;
  /** Whom the moor took during this case. */
  moorTook: string | null;
  /** Who has already said something about the call or its price (`id|ruf`, `id|preis`), and the lines used for it. */
  readonly moorSaid: Set<string>;
  readonly buyers: Set<string>;
  debt: number;
  standing: number;
  readonly carry: Carry;
  /** Revenge and refunds that wait for a later case. */
  readonly pending: { refunds: { name: string; amount: number; wait: number }[]; avengers: { id: string; wait: number }[] };
  /** What earlier cases of the run left behind, as shown at the start. */
  readonly carried: string[];
  /** Fear in the village: every night without an accusation and every new victim raise it. */
  fear: number;
  /** The village has said that it wants a name soon; only after that does it hang someone itself. */
  mobWarned: boolean;
  /** Someone is accused and the case waits for the judge: neither the village nor the rival acts any more. */
  charged: boolean;
  readonly mobAt: number;
  /** The last evening that was already processed. */
  lastEvening: number;
  deadline: number;
  /** The culprit leaves tonight, and the village has noticed that someone does. */
  leaving: boolean;
  struckAgain: boolean;
  ended: CaseEnd | null;
  readonly moves: CulpritMove[];
  readonly log: Entry[];
  overlooked: number;
  readonly rng: () => number;
  /** The investigator's path (Nebelakten-Pfad), rank at the district court and rival, from the meta progression. */
  path: PathId | null;
  /** Paths the investigator may choose once the formulas arrive (start paths plus unlocked ones). */
  readonly open: readonly PathId[];
  /** Hauptakte of the run, fragments found so far (case indices), the reported sect, and the finale. */
  readonly plot: Plot | null;
  plotFound: number[];
  named: string | null;
  finale: Ending | null;
  /** The night of the finale, open once the last case of the run is over (finale.ts). */
  night: Night | null;
  /** Sequence of the path (9 → 7) and digestion points; each step strengthens the path. */
  seq: number;
  digest: number;
  /** A sect attack that iron turned (for the meta progression). */
  survivedAttack: boolean;
  readonly rank: number;
  readonly rival: string | null;
  /** How hard the case is (schwere.ts): the rival and the culprit take longer for a harder one. */
  readonly schwere: Schwere;
  /** Evening (0 = the first) on which the rival names someone. */
  readonly rivalEvening: number;
  /** The case was taken up again in the next case (akte.ts): how it had ended before. */
  reopened: CaseEnd | null;
  /** The previous case's file, if it was taken up again during this case (its outcome travels on). */
  oldCase: InvestigationState | null;
};

/** Hours from the start of the case until the culprit is gone, by temperament (the player never sees it). */
const DEADLINE: Readonly<Record<Villager["temperament"], number>> = { hard: at(2, 19), soft: at(3, 12), sly: at(3, 19), cold: at(4, 12), mad: at(3, 2) };
/** Each warned evening brings the deadline this much closer (twice that after many warnings). */
const HEAT_STEP = 6 * 60;

const leadOf = (cast: Cast) => cast.participants.find((p) => p.role === "culprit" && p.culpritRole === "direct_actor")?.id ?? cast.participants.find((p) => p.role === "culprit")!.id;

export function startInvestigation(village: VillageState, cast: Cast, bank: Bank, opts: { runDay?: number; moonAge?: number; carry?: Carry; path?: PathId | null; open?: readonly PathId[]; rank?: number; rival?: string | null; plot?: Plot | null } = {}): InvestigationState {
  const evidence = generateEvidence(village, cast);
  const verhoer = startInterrogation(village, cast, bank, { ...(opts.carry?.met !== undefined ? { met: opts.carry.met } : {}), ...(opts.carry?.verdicts !== undefined ? { verdicts: opts.carry.verdicts } : {}), ...(opts.carry?.mourned !== undefined ? { mourned: opts.carry.mourned } : {}), ...(opts.carry?.brackSaid !== undefined ? { brackSaid: opts.carry.brackSaid } : {}), laterCase: opts.carry !== undefined && opts.carry !== FRESH_CARRY });
  // Wer laut Meldung die Leiche gefunden oder das Verschwinden gemeldet hat, wird danach gefragt.
  verhoer.finder = evidence.report.known.find((id) => cast.participants.some((p) => p.id === id && p.role !== "victim") && evidence.report.text.includes(village.villagers.find((v) => v.id === id)?.name ?? "\u0000"));
  const lead = village.villagers.find((v) => v.id === leadOf(cast))!;
  const runDay = opts.runDay ?? 0;
  const moonAge = opts.moonAge ?? 10;
  const schwere = schwereOf(evidence).grade;
  let deadline = DEADLINE[lead.temperament] + CULPRIT_GRACE[schwere] * 60;
  // Ein wahnhafter Täter wartet auf Neumond, wenn er in den nächsten Tagen kommt. Nicht schon in der ersten Nacht: Da wäre der Fall vorbei, ehe er anfängt.
  if (lead.temperament === "mad") for (let d = 2; d <= 5; d++) if (newMoonNight(moonAge, runDay, d)) { deadline = at(d + 1, 0, 14); break; }
  const s: InvestigationState = {
    cast,
    village,
    evidence,
    verhoer,
    runDay,
    moonAge,
    t: START,
    awakeSince: at(1, 6),
    known: new Set(evidence.report.known),
    mentionLater: new Map(),
    forged: [],
    found: new Map(),
    readings: new Map(),
    secondOpinions: new Map(),
    destroyed: new Set(),
    dead: new Set(),
    heat: 0,
    purse: START_PURSE,
    bag: new Map(),
    seenPayments: 0,
    sold: new Set(),
    bribe: null,
    favour: new Map(village.sects.map((x) => [x.id as string, 0])),
    signs: new Map(),
    sectsKnown: new Set(),
    warned: new Set(),
    exposedMembers: new Set(),
    wounded: false,
    tries: new Map(),
    paid: new Set(),
    talkingTo: null,
    grudges: new Set(opts.carry?.grudges ?? []),
    foes: new Set(opts.carry?.foes ?? []),
    hours: new Map(),
    glasses: new Map(),
    boughtHours: new Set(),
    called: null,
    moorDebt: null,
    moorTook: null,
    moorSaid: new Set(),
    buyers: new Set(opts.carry?.buyers ?? []),
    debt: opts.carry?.debt ?? 0,
    standing: opts.carry?.standing ?? 0,
    carry: opts.carry ?? FRESH_CARRY,
    pending: { refunds: [], avengers: [] },
    carried: [],
    fear: 0,
    mobWarned: false,
    charged: false,
    mobAt: 3 + Math.floor(prng(cast.seed ^ 0x30b)() * 3),
    lastEvening: -1,
    deadline,
    leaving: false,
    struckAgain: false,
    ended: null,
    moves: [],
    log: [],
    overlooked: 0,
    rng: prng(cast.seed ^ 0x1a7e),
    path: opts.path ?? opts.carry?.path ?? null,
    open: [...START_PATHS, ...(opts.open ?? [])],
    plot: opts.plot ?? null,
    plotFound: [...(opts.carry?.plotFound ?? [])],
    named: opts.carry?.named ?? null,
    finale: null,
    night: null,
    seq: opts.carry?.seq ?? 9,
    digest: opts.carry?.digest ?? 0,
    survivedAttack: false,
    rank: opts.rank ?? 0,
    rival: opts.rival ?? null,
    schwere,
    rivalEvening: RIVAL_EVENING[schwere],
    reopened: null,
    oldCase: null,
  };
  if (opts.carry !== undefined) applyCarry(s, opts.carry);
  applyMeta(s, opts.carry === undefined || opts.carry === FRESH_CARRY);
  return s;
}

/** Path and rank at the start of a case. Start gifts only come with the first case of a run. */
function applyMeta(s: InvestigationState, firstCase: boolean): void {
  if (s.ended !== null) return;
  if (firstCase) {
    const gifts = ["kerzen", "tabak", "gin"].slice(0, s.rank);
    for (const g of gifts) s.bag.set(g, (s.bag.get(g) ?? 0) + 1);
  }
  if (s.rank >= 2) {
    const lead = person(s, leadOf(s.cast));
    const faction = s.village.factions.find((f) => f.id === lead.faction)?.name ?? "einem Lager";
    s.carried.push(`Brief des Kreisrichters: „Man hört, die Sache hat mit ${faction} zu tun. Sehen Sie dort genauer hin.“`);
  }
  if (s.rank >= 3) for (const [id, p] of s.verhoer.patience) s.verhoer.patience.set(id, p + 1);
  if (s.path === "moor") moorWelcome(s, false);
}

/** The moor folk take to a moor walker; the mud parish only once per run, when the path is drunk. */
function moorWelcome(s: InvestigationState, fresh: boolean): void {
  for (const [id, p] of s.verhoer.patience) if (person(s, id).faction === "faction:moorleute") s.verhoer.patience.set(id, p + 2 + power(s));
  if (fresh) s.favour.set("sect:schlammgemeinde", (s.favour.get("sect:schlammgemeinde") ?? 0) + 2);
}

/** Whether the formulas have arrived: from the third case of a run on (always without a run plot). */
export const formulasHere = (s: InvestigationState): boolean => s.path === null && (s.plot === null || s.plot.caseIndex >= PATH_FROM_CASE);

/** A wound, unless the path of iron turns it. */
function wound(s: InvestigationState): boolean {
  if (s.path === "eisen" || s.wounded) return false;
  s.wounded = true;
  s.verhoer.wounded = true;
  return true;
}

/** Digestion points needed for sequence 8 and 7. */
export const DIGEST_AT = { 8: 3, 7: 7 } as const;

/** How far the path has grown: 0 at sequence 9, 2 at sequence 7. */
export const power = (s: InvestigationState): number => 9 - s.seq;

/** Acting along the path digests the potion; enough of it lifts the sequence. */
function digest(s: InvestigationState, effects: string[], n = 1): void {
  if (s.path === null || s.seq <= 7) return;
  s.digest += n;
  const next = s.seq - 1;
  const need = DIGEST_AT[next as 8 | 7];
  if (s.digest >= need) {
    s.seq = next;
    effects.push(`Der Trank ist verdaut: Sequenz ${next}. Dein Pfad wird stärker.`);
  } else effects.push(`Das passt zu deinem Pfad: der Trank setzt sich (${s.digest}/${need}).`);
}

/** What one piece of information costs this investigator. */
export function priceFor(s: InvestigationState, v: Villager): number {
  const p = infoPrice(v);
  return s.path === "maske" ? Math.max(1, Math.round(p * (2 - power(s) * 0.4) / 3)) : s.path === "waage" ? Math.max(1, p - 2 - power(s)) : p;
}

/** Earlier cases of the run reach into this one: money, favour, the dead, grudges, a judge's letter. */
function applyCarry(s: InvestigationState, c: Carry): void {
  const name = (id: string) => s.village.villagers.find((v) => v.id === id)?.name ?? id;
  s.purse = c.purse;
  for (const [k, v] of c.favour) s.favour.set(k, v);
  s.seenPayments = Math.floor(c.seenPayments / 2);
  for (const id of c.exposed) s.exposedMembers.add(id);
  if (c.over !== null) {
    s.ended = { t: s.t, kind: "murdered", text: `Der Run ist vorbei: ${c.over}` };
    return;
  }
  // Der Brief vom Kreisrichter: ein Fehlurteil ist aufgeflogen.
  // Manchmal fliegt es gleich im nächsten Fall auf, manchmal erst im übernächsten.
  for (const r of c.refunds) {
    if (r.wait > 1) {
      s.pending.refunds.push({ ...r, wait: r.wait - 1 });
      continue;
    }
    const pay = Math.min(s.purse, r.amount);
    s.purse -= pay;
    s.debt += r.amount - pay;
    s.standing -= 1;
    s.carried.push(`Brief vom Kreisrichter: ${r.name} war unschuldig. Er verlangt das Honorar zurück, plus die Hälfte als Strafe: ${r.amount} Schilling.${pay < r.amount ? ` Du kannst nur ${pay} zahlen; ${r.amount - pay} stehen als Schuld, er behält die nächsten Honorare ein.` : ""} Im Dorf spricht es sich herum.`);
  }
  if (c.refunds.every((r) => r.wait > 1) && s.debt > 0) s.carried.push(`Du schuldest dem Kreisrichter noch ${s.debt} Schilling.`);
  if (c.seenPayments > 0) s.carried.push(`Man erzählt sich noch, dass du für Aussagen zahlst (${s.seenPayments}× zählt das noch gegen dich).`);
  for (const t of c.taken ?? []) s.carried.push(takenText(t, person(s, t.id)));
  // Wer tot ist, bleibt tot, auch wenn ihn dieser Fall braucht.
  for (const id of c.dead) {
    if (!s.cast.participants.some((p) => p.id === id)) continue;
    s.dead.add(id);
    s.verhoer.closed.add(id);
    s.carried.push(`${name(id)} ist seit einem früheren Fall tot.`);
  }
  const striking = new Set<string>();
  for (const a of c.avengers) {
    if (a.wait > 1 || s.dead.has(a.id)) s.pending.avengers.push({ ...a, wait: Math.max(1, a.wait - 1) });
    else {
      striking.add(a.id);
      s.foes.add(a.id);
    }
  }
  // Rache, die jetzt fällig ist, trifft auch, wenn der Rächer nicht in diesem Fall steckt.
  for (const id of striking) {
    const v = person(s, id);
    // Wer selbst tot oder fort ist, rächt sich nicht mehr.
    if (s.verhoer.reactions.has(id) || (v.status !== "alive" && v.status !== "cursed")) continue;
    if ((v.temperament === "hard" || v.temperament === "mad") && !s.wounded) {
      s.carried.push(wound(s) ? `Rache: ${v.name} hat dir aufgelauert. Du bist verletzt.` : `Rache: ${v.name} hat dir aufgelauert. Du hast dich gewehrt, ohne einen Kratzer.`);
    } else {
      s.carried.push(`Rache: ${v.name} erzählt überall, was du getan hast.`);
      s.standing -= 1;
      s.verhoer.gossip ??= id;
    }
  }
  if (c.slip !== undefined) s.carried.push(c.slip);
  // Ruf bei den Lagern: jeder Verlust kostet jeden Beteiligten Geduld. Erst jetzt, mit allem, was die Rächer erzählt haben.
  if (c.mended === true) s.carried.push(s.standing < 0 ? "Dein letztes Urteil hat gestimmt, und das spricht sich herum. Dein Ruf erholt sich ein Stück." : "Dein letztes Urteil hat gestimmt, und das spricht sich herum. Dein Ruf ist wieder sauber.");
  if (s.standing < 0) {
    for (const [id, p] of s.verhoer.patience) s.verhoer.patience.set(id, Math.max(Math.min(p, LEAST_PATIENCE), p + s.standing));
    s.carried.push(`Dein Ruf ist angeschlagen (${s.standing}): alle haben weniger Geduld mit dir.`);
  }
  for (const id of new Set([...c.grudges, ...striking])) {
    if (!s.verhoer.reactions.has(id) || s.dead.has(id)) continue;
    s.grudges.add(id);
    s.verhoer.patience.set(id, 1);
    const v = person(s, id);
    const avenger = striking.has(id);
    s.carried.push(`${v.name} hat dir ${avenger ? "das Urteil" : "den letzten Fall"} nicht vergessen und redet kaum mit dir.`);
    if (avenger && (v.temperament === "hard" || v.temperament === "mad") && !s.wounded) {
      s.verhoer.attacker = id;
      s.carried.push(wound(s) ? `${v.name} hat dir in der ersten Nacht aufgelauert. Du bist verletzt.` : `${v.name} hat dir in der ersten Nacht aufgelauert. Eisen hält.`);
    }
  }
  for (const id of c.buyers) {
    if (!s.cast.participants.some((p) => p.id === id) || s.dead.has(id)) continue;
    s.seenPayments += 2;
    s.carried.push(`${name(id)} weiß, dass du käuflich bist, und erzählt es jedem, der fragt.`);
  }
}

/** One or two cases, fixed per case and person. */
const delay = (s: InvestigationState, id: string) => (prng(s.cast.seed ^ [...id].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261))() < 0.6 ? 1 : 2);

/** However bad the reputation: this many questions everyone still puts up with, or a run with three acquittals is lost before its last case. */
const LEAST_PATIENCE = 3;

/** Why this case costs standing with everyone; undefined when it does not. */
function slipOf(s: InvestigationState): string | undefined {
  const v = s.ended?.verdict;
  if (v !== undefined) return v.convicted ? undefined : `${person(s, v.accused).name} ist freigesprochen worden, und das hängt dir nach. Das kostet dich Ruf.`;
  const hanged = s.ended?.rivalHanged;
  if (hanged !== undefined) return `${s.rival} hat ${person(s, hanged).name} an den Galgen gebracht, unschuldig, und du hattest keinen anderen Namen. Das kostet dich Ruf.`;
  switch (s.ended?.kind) {
    case "rival": return `Den letzten Fall hat ${s.rival} gelöst, nicht du. Das kostet dich Ruf.`;
    case "mob": return "Im letzten Fall hat das Dorf selbst gerichtet, weil von dir kein Name kam. Das kostet dich Ruf.";
    case "fled": return "Im letzten Fall ist dir der Täter davongefahren. Das kostet dich Ruf.";
    case "dropped": return "Den letzten Fall hast du aufgegeben. Das kostet dich Ruf.";
    default: return undefined;
  }
}

/** What this case leaves for the next one of the run. */
export function carryOut(s: InvestigationState): Carry {
  const v = s.ended?.verdict;
  const dead = new Set([...s.carry.dead, ...s.dead]);
  if (v !== undefined && v.convicted && /Galgen/.test(v.sentence)) dead.add(v.accused);
  if (s.ended?.rivalHanged !== undefined) dead.add(s.ended.rivalHanged);
  let standing = s.standing;
  if (s.ended === null || s.ended.kind === "dropped" || s.ended.kind === "mob" || s.ended.kind === "fled" || s.ended.kind === "rival" || (v !== undefined && !v.convicted)) standing -= 1;
  // Die wieder aufgenommene alte Akte: wer dort stirbt, bleibt tot; ein richtiggestelltes Urteil hebt den Ruf.
  const old = s.oldCase;
  const ov = old?.ended?.verdict;
  if (old !== null) {
    for (const id of old.dead) dead.add(id);
    if (ov !== undefined && ov.convicted && /Galgen/.test(ov.sentence)) dead.add(ov.accused);
    if (ov !== undefined && ov.convicted && ov.right) standing += 1;
  }
  // Ein richtiges Urteil macht wieder gut, was frühere Fälle gekostet haben; mehr als sauber wird der Ruf nicht.
  const mended = v !== undefined && v.convicted && v.right && !v.movedToChurch && standing < 0;
  // Wer einem Lager sein Gericht wegnimmt, zahlt mit seinem Ruf, wie es am Knopf steht.
  if (v?.movedToChurch === true) standing -= 1;
  if (mended) standing += 1;
  // Wer verbannt, eingesperrt oder geflohen ist, steckt in keinem späteren Fall mehr.
  const gone = new Map((s.carry.gone ?? []).map((g) => [g.id, g] as const));
  for (const x of old === null ? [s] : [s, old]) {
    const w = x.ended?.verdict;
    if (w !== undefined && w.convicted && !/Galgen/.test(w.sentence)) gone.set(w.accused, { id: w.accused, status: /Verbannung/.test(w.sentence) ? "banished" : "jailed" });
    if (x.ended?.kind === "fled") gone.set(leadOf(x.cast), { id: leadOf(x.cast), status: "missing" });
    if (x.ended?.rivalCaught !== undefined) gone.set(x.ended.rivalCaught, { id: x.ended.rivalCaught, status: "jailed" });
  }
  // Das Moor holt, was noch offen ist: für einen Ruf des Ermittlers, dessen Fall vorher endete, oder für Levi Kibble.
  const taken: Taken[] = [];
  for (const x of old === null ? [s] : [s, old]) {
    const t = x.moorDebt === null || x.ended === null ? undefined : owedPerson(x, new Set([...dead, ...gone.keys()]));
    if (t !== undefined) {
      taken.push({ id: t.id, by: "brack" });
      dead.add(t.id);
    }
  }
  const away = new Set([...dead, ...gone.keys(), ...s.cast.participants.map((p) => p.id as string)]);
  const levi = s.ended === null || s.plot === null || s.plot.caseIndex >= s.plot.cases || s.carry.leviPaid === true ? null : leviPays(s.village, s.cast, away);
  if (levi !== null) {
    taken.push(levi);
    dead.add(levi.id);
  }
  // Wer zwei Gläser Moorwasser getrunken hat, kennt den Ermittler nicht mehr, auch nicht im nächsten Fall.
  const stranger = (id: string) => (s.glasses.get(id) ?? 0) >= 2;
  const name = (id: string) => person(s, id).name;
  return {
    purse: s.purse,
    debt: s.debt,
    favour: [...s.favour],
    seenPayments: s.seenPayments,
    exposed: [...s.exposedMembers],
    grudges: [...s.grudges],
    // Rache und Rückforderung kommen im nächsten oder erst im übernächsten Fall.
    avengers: [...s.pending.avengers, ...[...(v?.avengers ?? []), ...(ov?.avengers ?? [])].map((id) => ({ id, wait: delay(s, id) }))],
    buyers: [...s.buyers],
    met: [...(s.carry.met ?? []).filter((m) => !s.verhoer.log.some((e) => e.who === m.id)), ...metRecords(s.verhoer)].filter((m) => !stranger(m.id)),
    verdicts: [...(s.carry.verdicts ?? []), ...[v, ov].filter((x) => x !== undefined).map((x) => ({ id: x.accused, convicted: x.convicted, hanged: x.convicted && /Galgen/.test(x.sentence) }))],
    brackSaid: [...new Set([...(s.carry.brackSaid ?? []), ...brackLines(s.verhoer)])].slice(-300),
    mourned: [...(s.carry.mourned ?? []), ...(victimAlive(s.cast) || s.cast.target !== null ? [] : s.cast.participants.filter((p) => p.role === "victim").map((p) => p.id)), ...s.verhoer.slain, ...taken.map((t) => t.id)],
    dead: [...dead],
    taken,
    leviPaid: s.carry.leviPaid === true || levi !== null,
    gone: [...gone.values()].filter((g) => !dead.has(g.id)),
    refunds: [...s.pending.refunds, ...(v !== undefined && v.convicted && !v.right ? [{ name: name(v.accused), amount: Math.round(FEE * 1.5), wait: delay(s, v.accused) }] : [])],
    standing,
    mended,
    slip: slipOf(s),
    foes: [...new Set([...s.foes, ...s.grudges])],
    over: s.ended?.kind === "murdered" ? s.ended.text : s.carry.over,
    plotFound: [...s.plotFound],
    named: s.named,
    signs: [...new Map([...(s.carry.signs ?? []), ...s.signs, ...(old?.signs ?? [])])],
    results: [
      ...(s.carry.results ?? []).map((r) => (old !== null && r.index === s.carry.results!.length ? resultOf(old, r.index) : r)),
      ...(s.ended !== null ? [resultOf(s, (s.carry.results?.length ?? 0) + 1)] : []),
    ],
    seq: s.seq,
    digest: s.digest,
    path: s.path,
  };
}

const person = (s: InvestigationState, id: string) => s.village.villagers.find((v) => v.id === id)!;
/** Whom the moor takes for the investigator's call, besides whom it leaves alone (the accused, the hanged, whoever he is talking to). */
function owedPerson(s: InvestigationState, away: ReadonlySet<string>): Villager | undefined {
  const spared = new Set([...away, ...s.dead, ...[s.ended?.verdict?.accused, s.ended?.rivalHanged, s.ended?.rivalCaught, s.ended === null ? s.talkingTo : undefined].filter((x): x is string => typeof x === "string")]);
  return moorTakes(s.village, s.cast, (id) => s.verhoer.log.some((e) => e.who === id), spared);
}

/** The moor collects: the person dies during the case. False when there is nobody it could take. */
function collect(s: InvestigationState): Villager | undefined {
  const v = owedPerson(s, new Set());
  if (v === undefined) return undefined;
  s.moorDebt = null;
  s.moorTook = v.id;
  s.dead.add(v.id);
  s.verhoer.closed.add(v.id);
  s.verhoer.slain.add(v.id);
  s.moves.push({ t: s.t, text: `Das Moor holt ${v.name}, für deinen Ruf.` });
  return v;
}

function moorEvening(s: InvestigationState, effects: string[]): void {
  if (s.moorDebt === null || s.charged || s.t - s.moorDebt < MOOR_WAIT) return;
  const v = collect(s);
  if (v === undefined) return;
  s.fear++;
  effects.push(takenNow(v, s.called ?? "einen Namen"));
}

/** The person whose exposed secret explains this side trace, if any (it has nothing to do with the crime). */
export function explainedBy(s: InvestigationState, t: Trace): string | null {
  return t.source.kind === "secret" && s.verhoer.exposed.has(`${t.source.person}#${t.source.secretId}`) ? t.source.person : null;
}
/** Children are never culprits (check.ts), and nobody in Hagsend puts one before a court or on a rope. */
export const COURT_AGE = 14;
export const ofAge = (s: InvestigationState, id: string): boolean => person(s, id).age >= COURT_AGE;
const isCulprit = (s: InvestigationState, id: string) => s.cast.participants.some((p) => p.id === id && p.role === "culprit");
export const allTraces = (s: InvestigationState): readonly Trace[] => [...s.evidence.traces, ...s.forged];
export const exhausted = (s: InvestigationState) => s.t - s.awakeSince > AWAKE_LIMIT;

/** Whether a place can be searched now, and if not, why. */
export function placeOpen(s: InvestigationState, p: Place): string | null {
  const echo = s.path === "echo" && p.id === "totennacht";
  if (echo) return p.until !== undefined && s.t >= p.until + (1 + power(s)) * 24 * 60 ? "vorbei" : null;
  if (p.until !== undefined && s.t >= p.until) return "vorbei";
  if (s.path !== "schluessel" && p.phases !== undefined && !p.phases.includes(phaseOf(s.t))) return `nur ${p.phases.map((x) => ({ morning: "morgens (6 bis 12 Uhr)", day: "tagsüber (12 bis 18 Uhr)", evening: "abends (18 bis 22 Uhr)", night: "nachts (22 bis 6 Uhr)" })[x]).join(" oder ")}`;
  return null;
}

/** How many people of the case someone mentions the first time you talk to them. */
export const MENTIONS = 2;

/** How the person passes the names on, said in their own words after the greeting. */
// Ohne Anführungszeichen: der Hinweis ist Teil dessen, was die Person sagt, kein Zitat (Seb 2026-12-19).
const MENTION_LINES: readonly ((names: string, many: boolean) => string)[] = [
  // Neue Namen voll nennen: der Spieler kennt sie noch nicht, und gleiche Nachnamen klangen wie „Nettleby und Nettleby“.
  (n) => `Red mal mit ${n}. Da erfährst du vielleicht mehr als bei mir.`,
  (n) => `Wenn du schon fragst: Frag auch ${n}.`,
  (n) => `Geh danach zu ${n}.`,
  (n, many) => `Mehr als ich ${many ? "wissen" : "weiß"} bestimmt ${n}.`,
  (n) => `Wenn du was hören willst, versuch’s bei ${n}.`,
  (n) => `Frag auch bei ${n} nach. Augen im Kopf haben hier noch mehr Leute.`,
  (n, many) => `${n} ${many ? "können" : "kann"} dir sicher auch was erzählen.`,
  (n) => `Ich an deiner Stelle würd auch mit ${n} reden.`,
  (n) => `Hast du schon mit ${n} gesprochen? Mach das ruhig.`,
  (n, many) => `${n} ${many ? "wissen" : "weiß"} da mehr, glaub ich.`,
  (n) => `Frag mal ${n}. Ich sag nicht, warum.`,
  (n, many) => `Wenn einer was weiß, dann ${many ? "eher" : ""} ${n}.`,
  (n) => `Schau auch bei ${n} vorbei.`,
  // Mehr Sätze, damit im Lauf (rund 18 Hinweise in fünf Fällen) nicht dieselben wiederkommen.
  (n, many) => `Mit ${n} solltest du auch reden. ${many ? "Die kriegen" : "Da kriegt man"} mehr mit als ich.`,
  (n) => `Klopf mal bei ${n} an.`,
  (n, many) => `Und ${n}? ${many ? "Die haben" : "Hat"} bestimmt auch was gesehen.`,
  (n) => `Ich würd noch zu ${n} gehen, an deiner Stelle.`,
  (n) => `Vergiss ${n} nicht, wenn du schon rumfragst.`,
  (n) => `Bei ${n} sind die Fenster nachts länger hell als bei mir.`,
  (n) => `Frag ${n}. Mehr sag ich dazu nicht.`,
];

/** Said at goodbye: the people the person still wanted to name. */
const FAREWELL_MENTIONS: readonly ((names: string, many: boolean) => string)[] = [
  (n) => `Ach, und bevor du gehst: Red auch mit ${n}.`,
  (n) => `Eins noch. Schau mal bei ${n} vorbei.`,
  (n, many) => `Und frag ${n}. ${many ? "Die wissen" : "Da weißt du"} vielleicht mehr.`,
  (n) => `Ach ja, ${n} solltest du auch noch fragen.`,
];

/** One mention line, not the same twice in a case (it came up to three times in six talks). */
function mentionLine(s: InvestigationState, names: string, many: boolean, farewell: boolean): string {
  const list = farewell ? FAREWELL_MENTIONS : MENTION_LINES;
  const prefix = farewell ? "abschied" : "erwaehnung";
  const free = list.map((_, i) => i).filter((i) => !s.verhoer.saidLines.has(`${prefix}|${i}`));
  // Erst die, die im ganzen Lauf noch keiner gesagt hat (sonst „Da erfährst du vielleicht mehr als bei mir.“ in jedem Fall).
  const fresh = free.filter((i) => !s.verhoer.saidLines.has(`lauf:${prefix}|${i}`));
  const pool = fresh.length > 0 ? fresh : free.length > 0 ? free : list.map((_, i) => i);
  const i = pool[Math.floor(s.rng() * pool.length)]!;
  s.verhoer.saidLines.add(`${prefix}|${i}`);
  return list[i]!(names, many).replace(/\s+/g, " ");
}

function learn(s: InvestigationState, ids: readonly string[], effects: string[]): void {
  const fresh = [...new Set(ids)].filter((id) => !s.known.has(id) && s.cast.participants.some((p) => p.id === id));
  for (const id of fresh) s.known.add(id);
  if (fresh.length > 0) effects.push(`Neu im Notizbuch: ${fresh.map((id) => person(s, id).name).join(", ")}.`);
}

/** Lets the clock run to `to`, with everything that happens on the way (evenings, deadline). `awake`: stop when someone is seen packing. */
function advance(s: InvestigationState, to: number, effects: string[], awake = false): void {
  while (s.ended === null) {
    const evening = nextHour(Math.max(s.t - 1, s.lastEvening), 20);
    const next = Math.min(evening, s.deadline);
    const known = s.leaving;
    if (next > to) break;
    s.t = next;
    if (next === s.deadline) culpritDeadline(s, effects);
    else {
      s.lastEvening = next;
      moorEvening(s, effects);
      culpritEvening(s, effects);
      if (s.ended === null && s.reopened === null) rivalEvening(s, effects);
      if (s.ended === null && !s.leaving && leavesTonight(s)) packing(s, effects);
    }
    // Wer schlafen wollte, hört davon und kann noch etwas tun.
    if (awake && !known && s.leaving && s.ended === null) return;
  }
  if (s.ended === null) s.t = to;
}

/**
 * The rival (from the second run on) is faster and less careful: on an evening that depends on how
 * hard the case is (second evening for a simple one, fourth for a very tangled one), he accuses
 * someone himself. Sometimes he is right. The evening before he says so in the tavern.
 */
function rivalEvening(s: InvestigationState, effects: string[]): void {
  if (s.rival === null || s.charged) return;
  const day = Math.floor(s.t / 1440);
  if (day < s.rivalEvening - 1) {
    if (day === 0) effects.push(`${s.rival}, der andere Pfadgänger des Kreisgerichts, ist auch im Dorf. Er hört sich um, aber der Fall ist ${SCHWERE_DE[s.schwere]}. Noch meldet er nichts.`);
    return;
  }
  if (day === s.rivalEvening - 1) {
    effects.push(`${s.rival}, der andere Pfadgänger des Kreisgerichts, sitzt in der Taverne und schreibt eifrig. Morgen Abend will er einen Namen nach der Kreisstadt melden.`);
    return;
  }
  const alive = s.evidence.suspects.filter((id) => !s.dead.has(id));
  if (alive.length === 0) return;
  const culprits = alive.filter((id) => isCulprit(s, id));
  const innocents = alive.filter((id) => !isCulprit(s, id) && ofAge(s, id));
  const right = culprits.length > 0 && (innocents.length === 0 || s.rng() < 0.4);
  const pool = right ? culprits : innocents;
  const who = pool[Math.floor(s.rng() * pool.length)]!;
  const v = person(s, who);
  const text = right
    ? `${s.rival} war schneller: Er klagt ${v.name} an, und ${v.sex === "f" ? "sie" : "er"} war es. Das Honorar geht an ihn, sein Name steht im Bericht.`
    : `${s.rival} war schneller: Er klagt ${v.name} an, das Gericht folgt ihm, und ${v.name} hängt bei Sonnenaufgang. Unschuldig. Der Täter bleibt im Dorf, und der Kreisrichter liest nur den Namen des Rivalen.`;
  s.ended = { t: s.t, kind: "rival", text, ...(right ? { rivalCaught: who } : { rivalHanged: who }) };
  s.moves.push({ t: s.t, text: `Der Rivale klagt ${v.name} an (${right ? "richtig" : "falsch"}).` });
  effects.push(text);
}

/** In the evening the village talks about the day's questions, and a warned culprit acts. */
function culpritEvening(s: InvestigationState, effects: string[]): void {
  // Sitzt schon jemand fest, bleibt es ruhig: Der Täter ist es selbst, oder er fühlt sich sicher.
  if (s.charged) return;
  // In einer wieder aufgenommenen Akte hat das Dorf seinen Gehenkten schon; Sekten handeln im laufenden Fall.
  if (s.reopened === null) {
    s.fear++;
    if (s.fear >= s.mobAt && s.mobWarned) {
      mob(s, effects);
      if (s.ended !== null) return;
    }
    // Ein zweiter Toter kann die Furcht über zwei Stufen heben: Gewarnt wird trotzdem immer einen Abend vorher.
    if (s.fear >= s.mobAt - 1 && !s.mobWarned) {
      s.mobWarned = true;
      effects.push("In der Taverne wird nicht mehr geflüstert. Sie wollen einen Namen, und zwar bis morgen Abend. Sonst suchen sie sich selbst einen.");
    }
    sectsEvening(s, effects);
  }
  if (s.ended !== null || s.heat === 0) return;
  const lead = leadOf(s.cast);
  const v = person(s, lead);
  // Ist der Täter in einer Sekte, nimmt die Sekte übel, dass du ihm nahe kommst.
  if (v.sect !== null) s.favour.set(v.sect, Math.max(-6, (s.favour.get(v.sect) ?? 0) - 1));
  s.deadline = Math.max(s.t + 60, s.deadline - HEAT_STEP * Math.min(s.heat, 2));
  s.heat = 0;
  effects.push("Abends in der Taverne reden sie über deine Fragen. Jemand hört sehr genau zu.");
  // Ein verschlagener oder kalter Täter versucht es erst mit Geld.
  if (s.bribe === null && (v.temperament === "sly" || v.temperament === "cold") && s.rng() < 0.6) {
    s.bribe = Math.round(EVIDENCE_PRICE[wealthOf(v)] * 1.5);
    effects.push(`Unter deiner Tür liegt ein Umschlag: ${s.bribe} Schilling und ein Zettel, „Lass es.“ Kein Name.`);
    s.moves.push({ t: s.t, text: `${v.name} bietet dir ${s.bribe} Schilling.` });
  }
  // Spur vernichten: eine noch nicht gefundene, die auf ihn zeigt. Sonst einem Feind eine unterschieben.
  // Nie die letzte ihrer Kette: Sonst passt der Rest auf mehrere gleich gut, und der Fall ist nicht mehr zu lösen.
  const lies = (t: Trace) => !s.destroyed.has(t.id) && (t.decaysAt === null || t.decaysAt > s.t);
  const target = allTraces(s).find((t) => t.source.kind === "crime" && t.place !== "totennacht" && !s.found.has(t.id) && lies(t) && t.pointsTo.includes(lead) && allTraces(s).some((o) => o !== t && o.chain === t.chain && o.place !== "totennacht" && (s.found.has(o.id) || lies(o))));
  const enemy = s.cast.participants.map((p) => person(s, p.id)).find((x) => x.id !== lead && closeness(v, x) <= -3 && !s.dead.has(x.id) && !isCulprit(s, x.id));
  if (target !== undefined && (enemy === undefined || s.rng() < 0.6)) {
    s.destroyed.add(target.id);
    s.moves.push({ t: s.t, text: `${v.name} vernichtet Spur ${target.id} (${target.text})` });
    return;
  }
  if (enemy !== undefined) {
    const fits = s.evidence.suspects.filter((id) => id !== lead && closeness(v, person(s, id)) <= -3);
    const pointsTo = [...new Set([enemy.id, ...fits, ...s.evidence.suspects.filter((id) => id !== lead && person(s, id).faction === enemy.faction)])];
    if (pointsTo.length < 2) pointsTo.push(s.evidence.suspects.find((id) => id !== lead && !pointsTo.includes(id)) ?? enemy.id);
    const forged: Trace = {
      id: `f${s.forged.length + 1}`,
      kind: "physical",
      place: "weg",
      text: `Am Weg liegt etwas, das ${enemy.sex === "f" ? "ihr" : "ihm"} gehören könnte: ein Knopf, ein Tuch, gut sichtbar.`,
      reading: `Das gehört zu Leuten wie ${enemy.name}.`,
      feature: `forged:${enemy.id}`,
      pointsTo: pointsTo.filter((x, i, a) => a.indexOf(x) === i),
      source: { kind: "forged", by: lead },
      chain: null,
      weight: 3,
      decaysAt: null,
      decayText: null,
      readBy: [],
      forgeable: true,
    };
    s.forged.push(forged);
    s.moves.push({ t: s.t, text: `${v.name} schiebt ${enemy.name} eine Spur unter (${forged.id}).` });
  }
}

/** Every evening each sect acts on its favour: hints, warnings, attacks, murder. */
function sectsEvening(s: InvestigationState, effects: string[]): void {
  for (const sect of s.village.sects) {
    const f = s.favour.get(sect.id) ?? 0;
    const band = bandOf(f);
    const protector = (SECT_ENEMIES[sect.id] ?? []).find((e) => (s.favour.get(e) ?? 0) >= 3);
    if (band === "high") {
      // Ein Hinweis mit dem Zeichen: eine gefundene, ungedeutete Täterspur wird gedeutet.
      const t = allTraces(s).find((x) => x.source.kind === "crime" && s.found.has(x.id) && !s.readings.has(x.id));
      if (t !== undefined) {
        s.readings.set(t.id, { reader: "", text: `${t.reading} (Ein Zettel mit dem Zeichen: ${sect.sign})`, names: [...t.pointsTo], lied: false });
        learn(s, t.pointsTo, effects);
        effects.push(`Unter deiner Tür ein Zettel, gezeichnet: ${sect.sign} Jemand meint es gut mit dir.`);
      }
      continue;
    }
    if (band === "neutral") continue;
    if (!s.warned.has(sect.id) || band === "low") {
      if (!s.warned.has(sect.id)) {
        s.warned.add(sect.id);
        effects.push(WARNING[sect.id] ?? `Eine Warnung: ${sect.sign}`);
        s.moves.push({ t: s.t, text: `${sect.name} warnt dich.` });
      }
      continue;
    }
    if (protector !== undefined) {
      effects.push(`Etwas sollte dir heute Nacht zustoßen, aber ${s.village.sects.find((x) => x.id === protector)?.name ?? "jemand"} stand dazwischen.`);
      continue;
    }
    if (band === "very_low" && !s.wounded) {
      if (wound(s)) {
        effects.push(ATTACK[sect.id] ?? "Ein Anschlag. Du bist verletzt.");
        s.moves.push({ t: s.t, text: `${sect.name} verletzt dich.` });
      } else {
        s.survivedAttack = true;
        digest(s, effects, 2);
        effects.push(`${ATTACK[sect.id] ?? "Ein Anschlag."} Aber Eisen hält: du kommst ohne Wunde davon.`);
        s.moves.push({ t: s.t, text: `${sect.name} greift dich an, ohne Erfolg.` });
      }
    } else if (band === "bottom") {
      s.ended = { t: s.t, kind: "murdered", text: `${MURDER[sect.id] ?? "Du stirbst."} Der Run ist vorbei.` };
      s.moves.push({ t: s.t, text: `${sect.name} ermordet dich.` });
      effects.push(s.ended.text);
      return;
    }
  }
}

/** The fear is too high: the village hangs whoever most gossip runs about. */
function mob(s: InvestigationState, effects: string[]): void {
  const counts = new Map<string, number>();
  for (const r of s.verhoer.reactions.values()) {
    const sus = r.answers.find((a) => a.occasion === "suspicion")?.about?.suspect;
    if (sus !== undefined && !s.dead.has(sus) && ofAge(s, sus) && s.cast.participants.some((p) => p.id === sus && p.role !== "victim")) counts.set(sus, (counts.get(sus) ?? 0) + 1);
  }
  const target = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (target === undefined) return;
  const v = person(s, target);
  s.dead.add(target);
  const right = isCulprit(s, target);
  s.ended = { t: s.t, kind: "mob", text: `Das Dorf richtet selbst. Ein Haufen mit Fackeln holt ${v.name} aus dem Haus und hängt ${v.sex === "f" ? "sie" : "ihn"} an der Mühlenwinde. Kein Honorar.` };
  s.moves.push({ t: s.t, text: `Mob: ${v.name} (${right ? "der Täter" : "unschuldig"}).` });
  effects.push(s.ended.text);
}

/** The culprit's time is up: a hard one strikes again once, then he is gone. */
function culpritDeadline(s: InvestigationState, effects: string[]): void {
  const lead = leadOf(s.cast);
  const v = person(s, lead);
  if (v.temperament === "hard" && !s.struckAgain) {
    s.struckAgain = true;
    // Wer gerade vor dem Ermittler steht, kann nicht anderswo tot aufgefunden werden.
    const knows = s.cast.participants.filter((p) => p.role === "involved" && p.id !== s.talkingTo && !s.dead.has(p.id) && person(s, p.id).tier !== "anchor");
    const victim = knows.find((p) => v.secrets.some((x) => x.knownBy.includes(p.id))) ?? knows[0];
    if (victim !== undefined) {
      s.dead.add(victim.id);
      s.verhoer.closed.add(victim.id);
      s.verhoer.slain.add(victim.id);
      effects.push(`${person(s, victim.id).name} wird tot aufgefunden. Wer etwas wusste, kann es jetzt nicht mehr sagen.`);
      s.moves.push({ t: s.t, text: `${v.name} tötet ${person(s, victim.id).name}, einen Mitwisser.` });
      s.deadline = s.t + 24 * 60;
      s.fear += 2;
      return;
    }
  }
  if (!s.leaving) {
    // Am helllichten Tag geht keiner: Er wartet auf die Nacht, und am Abend fällt es auf.
    if (s.t % DAY_MIN >= 20 * 60) packing(s, effects);
    else s.deadline = nextHour(s.t, 20) + 60;
    return;
  }
  const how = wayOut(s).how;
  s.ended = { t: s.t, kind: "fled", text: `Zu spät. Jemand hat Hagsend verlassen, ${how}. Die Spuren sind kalt.` };
  s.moves.push({ t: s.t, text: `${v.name} flieht ${how}.` });
  effects.push(s.ended.text);
}

/** How the culprit gets away in the night that begins on the evening of the current day, and when. */
function wayOut(s: InvestigationState): { readonly at: number; readonly how: string; readonly sign: string } {
  // Kurz nach Mitternacht gehört die Uhr noch zur Nacht des Vortags.
  const day = Math.floor(s.t / DAY_MIN) + (s.t % DAY_MIN < 6 * 60 ? 0 : 1);
  if (newMoonNight(s.moonAge, s.runDay, day)) return { at: at(day + 1, 0, 14), how: "mit dem Nachtzug um 0:14, bei Neumond", sign: "Am Bahnhof hat heute jemand eine Karte für den Nachtzug um 0:14 gekauft, ohne Rückfahrt. Der Schalterbeamte sagt nur, dass die Hände gezittert haben." };
  if (person(s, leadOf(s.cast)).faction === "faction:moorleute") return { at: at(day + 1, 1), how: "über das Moor", sign: "Am Bohlenweg liegt ein gepacktes Bündel unter dem Geländer. Jemand will heute Nacht über das Moor, ohne Abschied." };
  return { at: at(day + 1, 4), how: "mit der Postkutsche vor Morgengrauen", sign: "Für die Postkutsche um vier Uhr früh hat jemand einen Platz bezahlt, ohne Rückfahrt. Einen Namen hat der Kutscher nicht verlangt." };
}

/** Whether the culprit's time runs out before the next morning (a hard one strikes again first). */
function leavesTonight(s: InvestigationState): boolean {
  if (s.deadline >= nextHour(s.t, 6)) return false;
  return s.struckAgain || person(s, leadOf(s.cast)).temperament !== "hard";
}

function packing(s: InvestigationState, effects: string[]): void {
  const way = wayOut(s);
  s.leaving = true;
  s.deadline = way.at;
  effects.push(`${way.sign} Wenn du jemanden anklagen willst, dann heute noch.`);
}

/** The Hauptakte fragment lying at this place in this case, if not found yet. */
export function fragmentHere(s: InvestigationState, placeId: string): string | null {
  const p = s.plot;
  if (p === null || p.caseIndex >= p.cases || s.plotFound.includes(p.caseIndex)) return null;
  if (plotPlace(s.evidence.places.map((x) => x.id), s.cast.seed) !== placeId) return null;
  const list = FRAGMENTS[p.sect] ?? [];
  return list[Math.min(list.length - 1, p.caseIndex - 1)] ?? null;
}

export function searchMinutes(s: InvestigationState, p: Place): number {
  const m = s.path === "schluessel" ? Math.round(p.minutes * (2 - power(s) * 0.3) / 3) : s.path === "echo" && p.id === "totennacht" ? Math.round(p.minutes / (1 + power(s) * 0.5)) : p.minutes;
  return s.wounded ? Math.round(m * 1.5) : m;
}

/** Searched, and nothing is left that could still be found there: searching again would only cost time. */
export function searchedOut(s: InvestigationState, placeId: PlaceId): boolean {
  const been = s.log.some((e) => e.action.kind === "search" && e.action.place === placeId && !e.text.startsWith("("));
  return been && fragmentHere(s, placeId) === null && !allTraces(s).some((t) => t.place === placeId && !s.found.has(t.id) && !s.destroyed.has(t.id) && (t.decaysAt === null || s.t < t.decaysAt));
}

function search(s: InvestigationState, placeId: PlaceId, effects: string[]): string {
  const p = s.evidence.places.find((x) => x.id === placeId);
  if (p === undefined) return "(diesen Ort gibt es in diesem Fall nicht)";
  const closed = placeOpen(s, p);
  if (closed !== null) return `(${p.name}: ${closed})`;
  advance(s, s.t + searchMinutes(s, p), effects);
  if (s.ended !== null) return "Dazu kommt es nicht mehr.";
  const here = allTraces(s).filter((t) => t.place === placeId && !s.found.has(t.id));
  const lines: string[] = [];
  for (const t of here) {
    if (s.destroyed.has(t.id)) continue;
    if (t.decaysAt !== null && s.t >= t.decaysAt) {
      if (t.decayText !== null && !lines.includes(t.decayText)) lines.push(t.decayText);
      continue;
    }
    // Erschöpft übersieht man jede dritte Sachspur.
    if (exhausted(s) && (t.kind === "physical" || t.kind === "body") && ++s.overlooked % 3 === 0) continue;
    s.found.set(t.id, s.t);
    lines.push(`${t.text}${t.readBy.length === 0 ? ` (${t.reading})` : ""}`);
    if (t.readBy.length === 0) s.readings.set(t.id, { reader: "", text: t.reading, names: [], lied: false });
    else if (s.path === "kessel" && (t.kind === "body" || t.kind === "supernatural" || (power(s) >= 2 && t.kind === "physical"))) {
      digest(s, effects);
      s.readings.set(t.id, { reader: "", text: `${t.reading} (Das liest du selbst: Kessel.)`, names: [...t.pointsTo], lied: false });
      learn(s, t.pointsTo, effects);
    }
  }
  if (exhausted(s)) effects.push("Du bist übermüdet. Dir entgeht etwas, du weißt nur nicht was.");
  if ((s.path === "schluessel" && lines.length > 0) || (s.path === "echo" && (placeId === "totennacht" || placeId === "leiche"))) digest(s, effects);
  // Hat der Täter hier eine Spur beseitigt, merkt man das: Sonst hält man den Ort für unwichtig.
  const cleared = here.some((t) => s.destroyed.has(t.id));
  if (cleared && lines.length > 0) effects.push("An einer Stelle ist der Staub frisch verwischt. Da lag noch etwas, und jemand war vor dir hier.");
  const frag = fragmentHere(s, placeId);
  if (frag !== null) {
    s.plotFound.push(s.plot!.caseIndex);
    effects.push(`Etwas, das nicht zu diesem Fall gehört (Hauptakte): ${frag}`);
  }
  return lines.length === 0 ? (cleared ? "Hier war schon jemand vor dir: Der Staub ist verwischt, und was hier lag, ist weg." : frag !== null ? "Zu diesem Fall liegt hier nichts." : "Nichts, was dir auffällt.") : lines.join(" · ");
}

function read(s: InvestigationState, traceId: string, readerId: string, effects: string[]): string {
  const t = allTraces(s).find((x) => x.id === traceId);
  if (t === undefined || !s.found.has(traceId)) return "(diese Spur hast du nicht)";
  if (!t.readBy.includes(readerId)) return "(davon versteht diese Person nichts)";
  if (s.dead.has(readerId) || person(s, readerId).status !== "alive") return "(diese Person kann nichts mehr sagen)";
  const earlier = s.readings.get(traceId);
  if (earlier !== undefined && earlier.reader === "") return "(die Spur ist schon klar, dafür brauchst du niemanden)";
  if (earlier !== undefined && (earlier.reader === readerId || (s.secondOpinions.get(traceId) ?? []).some((r) => r.reader === readerId))) return "(das hat dir diese Person schon erklärt)";
  advance(s, s.t + (s.path === "faden" ? 30 - 5 * power(s) : MINUTES.read), effects);
  if (s.path === "faden") digest(s, effects);
  if (s.ended !== null) return "Dazu kommt es nicht mehr.";
  const reader = person(s, readerId);
  const lead = leadOf(s.cast);
  // Wer den Täter deckt oder selbst Täter ist, deutet falsch: er lässt den Täter weg und nennt einen Feind.
  const covers = isCulprit(s, readerId) || reader.protects.some((p) => p.who === lead) || closeness(reader, person(s, lead)) >= 4;
  const lies = covers && t.pointsTo.includes(lead);
  let names = [...t.pointsTo];
  let text = t.reading;
  if (lies) {
    names = names.filter((id) => !isCulprit(s, id));
    const enemy = s.evidence.suspects.find((id) => !names.includes(id) && closeness(reader, person(s, id)) < 0 && !isCulprit(s, id));
    if (enemy !== undefined) names.push(enemy);
    text = `${t.reading.split(".")[0]}.`;
  }
  const reading = { reader: readerId, text, names, lied: lies };
  if (earlier === undefined) s.readings.set(t.id, reading);
  else {
    // Zweite Meinung: dieselbe Spur, ein anderer Fachmann. Gehen die Namen auseinander, sagt einer nicht alles.
    s.secondOpinions.set(t.id, [...(s.secondOpinions.get(t.id) ?? []), reading]);
    const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));
    const before = [earlier, ...(s.secondOpinions.get(t.id) ?? []).slice(0, -1)];
    effects.push(before.every((r) => same(r.names, names)) ? `Zweite Meinung: ${reader.name} sieht es genauso.` : `Zweite Meinung: ${reader.name} nennt andere Namen. Einer von beiden sagt dir nicht alles.`);
  }
  if (t.feature.startsWith("sect:")) s.sectsKnown.add(t.feature);
  if (names.some((id) => isCulprit(s, id))) s.heat++; // wer herumfragt, wessen Spur das ist, warnt ihn
  learn(s, names, effects);
  // Wer selbst zu den Genannten gehört, sagt das offen, statt sich in der Liste mitzuzählen.
  const self = names.includes(readerId);
  const who = names.filter((id) => id !== readerId).map((id) => person(s, id).name);
  const list = who.length > 0 ? `Da fallen mir ein: ${who.join(", ")}.` : "";
  const own = self ? (who.length > 0 ? " Und ich selbst, das sag ich dir lieber gleich." : "Das trifft auf mich selbst zu, das sag ich dir lieber gleich.") : "";
  return `${text}${list !== "" || own !== "" ? ` „${list}${own}“` : ""}`;
}

/**
 * Im Dorf herumfragen: one hour on the lanes brings one more person of the case into the notebook,
 * with what people say about them (only their tie to the victim, never who did it).
 */
function scout(s: InvestigationState, effects: string[]): string {
  advance(s, s.t + MINUTES.read, effects);
  if (s.ended !== null) return "Dazu kommt es nicht mehr.";
  const victims = s.cast.participants.filter((p) => p.role === "victim").map((p) => person(s, p.id));
  const tie = (v: Villager) => Math.max(0, ...victims.map((x) => Math.abs(closeness(v, x))));
  const open = s.cast.participants
    .filter((p) => p.role !== "victim" && !s.known.has(p.id) && s.verhoer.reactions.has(p.id) && !s.dead.has(p.id))
    .map((p) => person(s, p.id))
    .sort((a, b) => tie(b) - tie(a) || a.id.localeCompare(b.id));
  if (open.length === 0) return "Du hörst dich im Dorf um. Alle, die mit dem Fall zu tun haben, stehen schon in deinem Notizbuch.";
  const v = open[Math.floor(s.rng() * Math.min(3, open.length))]!;
  const victim = victims.slice().sort((a, b) => Math.abs(closeness(v, b)) - Math.abs(closeness(v, a)))[0];
  const c = victim !== undefined ? closeness(v, victim) : 0;
  const why =
    victim === undefined ? "hat in der Nacht etwas mitbekommen, heißt es"
    : c >= 2 ? `stand ${victim.name} nahe`
    : c <= -2 ? `hatte Streit mit ${victim.name}`
    : victim.faction === v.faction ? `gehört zu denselben Leuten wie ${victim.name}`
    : "war in der Nacht unterwegs, heißt es";
  learn(s, [v.id], effects);
  return `Du hörst dich im Dorf um. Man schickt dich zu ${v.name} (${v.trade}): ${v.sex === "f" ? "sie" : "er"} ${why}.`;
}

function seen(s: InvestigationState, effects: string[]): void {
  if (s.rng() < SEEN[phaseOf(s.t)]) {
    s.seenPayments++;
    effects.push("Jemand hat gesehen, wie du bezahlst. Morgen weiß es das halbe Dorf.");
  }
}

function buy(s: InvestigationState, giftId: string, effects: string[]): string {
  const g = GIFTS.find((x) => x.id === giftId);
  if (g === undefined) return "(das gibt es hier nicht)";
  if (phaseOf(s.t) !== "morning") return "(der Markt ist nur morgens)";
  if (s.purse < g.price) return `(${g.name} kostet ${g.price} Schilling, du hast ${s.purse})`;
  s.purse -= g.price;
  s.bag.set(g.id, (s.bag.get(g.id) ?? 0) + 1);
  advance(s, s.t + 15, effects);
  return `Du kaufst ${g.name} für ${g.price} Schilling.`;
}

function draw(s: InvestigationState, effects: string[]): string {
  if ((s.bag.get(MOOR_WATER) ?? 0) > 0) return "(du hast schon eine Flasche Moorwasser, und mehr trägt keiner freiwillig mit sich herum)";
  advance(s, s.t + MOOR_MINUTES.draw, effects);
  if (s.ended !== null) return "Dazu kommt es nicht mehr.";
  s.bag.set(MOOR_WATER, 1);
  return "Du kniest am Moorrand und füllst eine Flasche. Das Wasser ist braun wie Tee und riecht für dich nach nichts. Als du aufstehst, musst du kurz überlegen, warum du hier bist.";
}

/** Whether the name can be called now; if not, why. Null: yes. */
export function callClosed(s: InvestigationState): string | null {
  if (s.called !== null) return `Du hast ${s.called} schon gerufen. Zweimal ruft hier keiner.`;
  if (callable(s.village, s.cast) === undefined) return "In diesem Fall fehlt keiner, den man rufen könnte.";
  const ph = phaseOf(s.t);
  return ph === "evening" || ph === "night" ? null : "Antwort gibt es nur abends und nachts (18 bis 6 Uhr).";
}

function call(s: InvestigationState, effects: string[]): string {
  const closed = callClosed(s);
  if (closed !== null) return `(${closed})`;
  const v = callable(s.village, s.cast)!;
  advance(s, s.t + MOOR_MINUTES.call, effects);
  if (s.ended !== null) return "Dazu kommt es nicht mehr.";
  s.called = v.name;
  s.moorDebt = s.t;
  // Die Antwort gehört zu einer Spurkette, von der er noch nichts Gedeutetes in der Hand hat.
  const clear = (id: string) => allTraces(s).some((t) => t.chain === id && s.readings.has(t.id));
  const chains = [...s.evidence.chains].reverse();
  const c = chains.find((x) => !clear(x.id)) ?? chains[0];
  if (s.path === "moor") digest(s, effects);
  else for (const [id, p] of s.verhoer.patience) if (person(s, id).faction === "faction:moorleute" && p > 1) s.verhoer.patience.set(id, p - 1);
  s.favour.set("sect:schlammgemeinde", Math.min(5, (s.favour.get("sect:schlammgemeinde") ?? 0) + 1));
  effects.push(`Du schuldest dem Moor jetzt einen Menschen.${s.path === "moor" ? "" : " Die Moorleute haben dich gehört und haben weniger Geduld mit dir."}`);
  const head = `Du stehst am Moorrand und rufst ${v.name}, einmal, laut. Lange kommt nichts.`;
  if (c === undefined) return `${head} Dann sagt etwas deinen Namen.`;
  const t: Trace = {
    id: `f${s.forged.length + 1}`,
    kind: "supernatural",
    place: "weg",
    at: "Am Moorrand",
    text: `Du hast ${v.name} ins Moor gerufen. Zurück kam ein Wort: „…${c.word}…“`,
    reading: `Gemeint ist wohl: ${c.label}. Ob ${v.name} das war oder etwas anderes, weißt du nicht.`,
    feature: c.feature,
    pointsTo: c.fits,
    source: { kind: "crime" },
    chain: c.id,
    weight: 3,
    decaysAt: null,
    decayText: null,
    readBy: [],
    forgeable: false,
    hour: null,
  };
  s.forged.push(t);
  s.found.set(t.id, s.t);
  s.readings.set(t.id, { reader: "", text: t.reading, names: [], lied: false });
  effects.push(t.reading);
  return `${head} Dann kommt über das Wasser eine Antwort, in einer Stimme, die du nicht kennst: „…${c.word}…“`;
}

/** Whether the innkeeper can sell this person's lost hour; if not, why. */
export function hourClosed(s: InvestigationState, who: string): string | null {
  if (!s.verhoer.gaps.has(who)) return "Dieser Person fehlt keine Stunde, von der du wüsstest.";
  if (s.boughtHours.has(who)) return "Diese Stunde hast du schon gekauft.";
  const g = innkeeper(s.village, s.cast);
  if (g === undefined || s.dead.has(g.id)) return "Winifred Gall steht nicht mehr am Zapfhahn. Was sie wusste, weiß keiner mehr.";
  return s.purse < HOUR_PRICE ? `Winifred Gall will ${HOUR_PRICE} Schilling, du hast ${s.purse}.` : null;
}

/** The innkeeper sells what a guest told her in the lost hour: whom they saw, and who of the others was never there. */
function lostHour(s: InvestigationState, who: string, effects: string[]): string {
  const closed = hourClosed(s, who);
  if (closed !== null) return `(${closed})`;
  advance(s, s.t + MOOR_MINUTES.hour, effects);
  if (s.ended !== null) return "Dazu kommt es nicht mehr.";
  s.purse -= HOUR_PRICE;
  s.boughtHours.add(who);
  const v = person(s, who);
  const stays = s.verhoer.night.stays;
  const here = (id: string) => stays.get(id)?.real === TAVERN;
  const head = `Winifred Gall streicht ${HOUR_PRICE} Schilling ein, im Stehen.`;
  const absent = [...s.verhoer.placed].filter((id) => id !== who && stays.get(id)?.claim === TAVERN && !here(id));
  const told: Parameters<typeof hearNight>[1][number][] = absent.map((about) => ({ from: INNKEEPER, about, t: { kind: "absent", place: TAVERN } }));
  const names = (ids: readonly string[]) => ids.map((id) => person(s, id).name).join(", ").replace(/, ([^,]*)$/, " und $1");
  const parts: string[] = [];
  if (!here(who)) {
    told.push({ from: INNKEEPER, about: who, t: { kind: "absent", place: TAVERN } });
    parts.push(`${v.name}? ${v.sex === "f" ? "Der" : "Dem"} hab ich in der Nacht kein Glas hingestellt, Kundschaft. ${v.sex === "f" ? "Die" : "Der"} war nicht da. Das Loch im Kopf hat ${v.sex === "f" ? "sie" : "er"} nicht von mir.`);
  } else {
    told.push({ from: INNKEEPER, about: who, t: { kind: "there", place: TAVERN } });
    const seen = sawOf(s.verhoer.night, who).filter((x) => !s.verhoer.slain.has(x.who));
    const there = seen.filter((x) => x.t.kind === "there").map((x) => x.who);
    const outside = seen.filter((x) => x.t.kind === "outside");
    for (const id of there) told.push({ from: INNKEEPER, about: id, t: { kind: "there", place: TAVERN } });
    for (const x of outside) told.push({ from: who, about: x.who, t: x.t });
    parts.push(`${v.name} war da, zwei Gläser lang.`);
    parts.push(there.length > 0 ? `Am Tresen ${there.length > 1 ? "standen" : "stand"} auch ${names(there)}.` : "Sonst war keiner da, den du suchst.");
    for (const x of outside) if (x.t.kind === "outside") parts.push(`Und erzählt hat ${v.sex === "f" ? "sie" : "er"} mir, dass ${v.sex === "f" ? "ihr" : "ihm"} ${person(s, x.who).name} begegnet ist, draußen, gegen ${hourText(x.t.hour)}.`);
  }
  if (absent.length > 0) parts.push(`${names(absent)}? ${absent.length > 1 ? "Die waren" : person(s, absent[0]!).sex === "f" ? "Die war" : "Der war"} nicht da, egal, was man dir erzählt.`);
  hearNight(s.verhoer, told, effects);
  learn(s, told.map((x) => x.about), effects);
  return `${head} „${parts.join(" ")}“`;
}

/** A glass of moor water: the first costs the person the last hour, the second every face, also the investigator's. */
function pour(s: InvestigationState, who: string, effects: string[]): string {
  if (!s.known.has(who) || !s.verhoer.reactions.has(who) || s.dead.has(who)) return "(dieser Person kannst du nichts einschenken)";
  if ((s.bag.get(MOOR_WATER) ?? 0) === 0) return "(du hast kein Moorwasser dabei)";
  const v = person(s, who);
  const she = v.sex === "f" ? "sie" : "er";
  if (v.age < 16) return "(einem Kind schenkst du das nicht ein)";
  if (s.verhoer.confessed.has(who)) return "(ein Geständnis lässt man niemanden vergessen)";
  const glasses = s.glasses.get(who) ?? 0;
  if (glasses >= 2) return "(noch ein Glas, und da sitzt niemand mehr)";
  const recent = (s.hours.get(who) ?? []).filter((h) => h.end > s.t - 60);
  if (glasses === 0 && recent.length === 0) return `(in der letzten Stunde hast du mit ${v.name} nicht geredet, da gäbe es nichts zu vergessen)`;
  s.bag.set(MOOR_WATER, 0);
  advance(s, s.t + MOOR_MINUTES.pour, effects);
  if (s.ended !== null) return "Dazu kommt es nicht mehr.";
  if (smellsMoor(v)) {
    const left = Math.max(0, (s.verhoer.patience.get(who) ?? 0) - 3);
    s.verhoer.patience.set(who, left);
    if (left === 0) s.verhoer.closed.add(who);
    effects.push("Geduld -3. Wer das Moor kennt, erkennt es auch im Glas.");
    return `${v.name} hebt das Glas, riecht daran und gießt es dir langsam vor die Füße. „Das trinkst du selber.“`;
  }
  s.glasses.set(who, glasses + 1);
  const said = glasses === 0 ? recent.flatMap((h) => h.leverage) : s.verhoer.leverage.filter((l) => l.from === who).map((l) => l.id);
  for (const id of said) s.verhoer.forgotten.add(id);
  if (said.length > 0) effects.push(`Auch vergessen: was ${she} dir ${glasses === 0 ? "in dieser Stunde" : "in diesem Fall"} gegen andere gesagt hat. Vor Gericht zählt das nicht mehr.`);
  const warned = recent.filter((h) => h.evening === s.lastEvening).reduce((n, h) => n + h.heat, 0);
  s.heat = Math.max(0, s.heat - warned);
  s.hours.delete(who);
  const now = s.verhoer.patience.get(who) ?? 0;
  if (glasses === 0) {
    const first = recent[0]!;
    s.verhoer.patience.set(who, Math.max(now, first.patience));
    if (!first.closed && first.patience > 0) s.verhoer.closed.delete(who);
    if (!first.grudge) s.grudges.delete(who);
    effects.push(`${v.name} hat die letzte Stunde vergessen: Geduld wieder ${s.verhoer.patience.get(who)}.`);
    return `${v.name} trinkt aus und sieht dich an, als wärst du gerade zur Tür hereingekommen. „Ach. Du. Was wolltest du gleich?“`;
  }
  s.verhoer.patience.set(who, Math.max(now, s.verhoer.maxPatience.get(who) ?? 1));
  s.verhoer.closed.delete(who);
  s.grudges.delete(who);
  s.foes.delete(who);
  effects.push(`${v.name} kennt dich nicht mehr, auch im nächsten Fall nicht. Die Geduld ist wie am ersten Tag.`);
  return `${v.name} trinkt auch das zweite Glas und sieht dir lange ins Gesicht. „Kennen wir uns?“ Dann sieht ${she} auf die Hände im Schoß, und auch bei denen dauert es.`;
}

function pay(s: InvestigationState, who: string, means: string, effects: string[]): string {
  if (means === MOOR_WATER) return pour(s, who, effects);
  if (!s.known.has(who) || !s.verhoer.reactions.has(who) || s.dead.has(who)) return "(diese Person kannst du nicht bezahlen)";
  if (s.verhoer.closed.has(who)) return "(für dich ist sie fertig, da hilft auch nichts mehr)";
  const v = person(s, who);
  s.paid.add(who);
  const price = priceOf(v);
  const max = (s.verhoer.maxPatience.get(who) ?? 1) + 3;
  const change = (n: number) => {
    const left = Math.max(0, Math.min(max, (s.verhoer.patience.get(who) ?? 0) + n));
    s.verhoer.patience.set(who, left);
    if (left === 0) s.verhoer.closed.add(who);
    effects.push(n >= 0 ? `Geduld +${n}.` : `Geduld ${n}.`);
  };
  if (means === "coin") {
    if (price.insultedBy.includes("coin")) {
      change(-3);
      return `${v.name} sieht auf die Münzen und dann auf dich. „Steck das weg, bevor es jemand sieht.“`;
    }
    if (!price.takes.includes("coin")) return `${v.name} nimmt kein Geld.`;
    const cost = priceFor(s, v);
    if (s.purse < cost) return `(${v.name} will ${cost} Schilling, du hast ${s.purse})`;
    s.purse -= cost;
    advance(s, s.t + 15, effects);
    seen(s, effects);
    change(3);
    if (s.path === "waage") digest(s, effects);
    // Geld kauft Worte, nicht Wahrheit: wer ein schweres Geheimnis schützt, nimmt das Geld und lügt weiter.
    const heavy = v.secrets.some((x) => !x.exposed && x.severity >= 4);
    return `${v.name} nimmt ${cost} Schilling.${heavy ? " „Frag.“ Ob die Antworten mehr wert sind als vorher, sagt dir keiner." : " „Frag.“"}`;
  }
  if (means === "favour") {
    if (!price.takes.includes("favour")) return `${v.name} will keinen Gefallen von dir.`;
    advance(s, s.t + 120, effects);
    if (s.ended !== null) return "Dazu kommt es nicht mehr.";
    change(3);
    if (s.path === "maske") digest(s, effects);
    return `Du erledigst, was ${v.name} verlangt: ${price.favourAsk}`;
  }
  if (means.startsWith("gossip:")) {
    const lev = s.verhoer.leverage.find((l) => l.id === Number(means.slice(7)));
    if (lev === undefined || lev.against === who || s.verhoer.usedLeverage.has(lev.id)) return "(dieses Gerede hast du nicht mehr)";
    if (!price.takes.includes("gossip")) return `${v.name} will kein Gerede hören.`;
    s.verhoer.usedLeverage.add(lev.id);
    advance(s, s.t + 15, effects);
    change(3);
    effects.push(`Gerede verliert an Wert, je mehr es wissen: gegen ${person(s, lev.against).name} taugt es nicht mehr als Druckmittel.`);
    return `Du erzählst ${v.name}, was du über ${person(s, lev.against).name} weißt. Die Augen werden schmal und interessiert.`;
  }
  const g = GIFTS.find((x) => x.id === means);
  if (g === undefined || (s.bag.get(g.id) ?? 0) === 0) return "(das hast du nicht dabei)";
  s.bag.set(g.id, s.bag.get(g.id)! - 1);
  advance(s, s.t + 15, effects);
  const e = giftEffect(v, g);
  change(e.patience);
  return e.text;
}

const PATH_BONUS: Readonly<Record<string, { label: string } & Partial<Record<CheckKind, number>>>> = {
  laterne: { label: "Laterne", insight: 3 },
  maske: { label: "Maske", persuade: 3 },
  eisen: { label: "Eisen", intimidate: 2 },
};

function check(s: InvestigationState, who: string, kind: CheckKind, effects: string[], done: (text: string, who?: string) => Entry): Entry {
  const r = s.verhoer.reactions.get(who);
  if (!s.known.has(who) || r === undefined || s.dead.has(who)) return done("(diese Person kannst du nicht prüfen)");
  if (s.verhoer.closed.has(who)) return done("(für dich ist sie fertig)", who);
  const v = person(s, who);
  const key = `${who}|${kind}`;
  const tries = s.tries.get(key) ?? 0;
  s.tries.set(key, tries + 1);
  const ph = phaseOf(s.t);
  const result = judge({
    kind,
    person: v,
    feeling: r.feeling,
    patienceLeft: s.verhoer.patience.get(who) ?? 0,
    leverage: s.verhoer.leverage.filter((l) => l.against === who && !s.verhoer.usedLeverage.has(l.id)).length,
    tracesNaming: [...s.readings].filter(([id, x]) => (x.reader === "" ? (allTraces(s).find((t) => t.id === id)?.pointsTo ?? []) : x.names).includes(who)).length,
    secretExposed: [...s.verhoer.exposed].some((k) => k.startsWith(`${who}#`)),
    paid: s.paid.has(who),
    evening: ph === "evening",
    night: ph === "night",
    exhausted: exhausted(s),
    wounded: s.wounded,
    tries,
    grudge: s.grudges.has(who),
    ...(PATH_BONUS[s.path ?? ""]?.[kind] !== undefined ? { bonus: { label: `Pfad: ${PATH_BONUS[s.path!]!.label}, Sequenz ${s.seq}`, value: PATH_BONUS[s.path!]![kind]! + power(s) } } : {}),
  });
  advance(s, s.t + 30, effects);
  const entry = (text: string): Entry => {
    const e: Entry = { t: s.t, action: { kind: "check", who, check: kind }, who, text, effects, check: result };
    s.log.push(e);
    return e;
  };
  if (s.ended !== null) return entry("Dazu kommt es nicht mehr.");
  const head = `${CHECK_DE[kind]}: ${result.total} gegen ${result.difficulty}, ${result.success ? "gelingt" : "misslingt"}.`;
  if (result.success && PATH_BONUS[s.path ?? ""]?.[kind] !== undefined) digest(s, effects);
  const asked = r.answers.filter((a) => s.verhoer.asked.has(`${who}|${a.occasion}`) && a.truthful !== null);
  if (kind === "insight") {
    if (!result.success) return entry(`${head} ${v.name} gibt dir nichts zu lesen.`);
    const lies = asked.filter((a) => a.truthful === false);
    if (asked.length === 0) return entry(`${head} Du hast ${v.sex === "f" ? "sie" : "ihn"} noch nichts gefragt, was man lesen könnte.`);
    return entry(`${head} ${lies.length === 0 ? `Was ${v.sex === "f" ? "sie" : "er"} bisher gesagt hat, glaubt ${v.sex === "f" ? "sie" : "er"} selbst.` : `Gelogen hat ${v.sex === "f" ? "sie" : "er"} bei: ${lies.map((a) => `„${QUESTION_DE[a.occasion] ?? a.occasion}“`).join(", ")}.`}`);
  }
  if (kind === "persuade") {
    const max = (s.verhoer.maxPatience.get(who) ?? 1) + 3;
    const left = s.verhoer.patience.get(who) ?? 0;
    s.verhoer.patience.set(who, result.success ? Math.min(max, left + 3) : Math.max(0, left - 1));
    if (!result.success && left - 1 <= 0) s.verhoer.closed.add(who);
    return entry(`${head} ${result.success ? `${v.name} setzt sich wieder. „Na gut. Frag.“` : `${v.name} verschränkt die Arme.`}`);
  }
  // Einschüchtern
  if (isCulprit(s, who)) s.heat++;
  if (!result.success) {
    s.verhoer.closed.add(who);
    s.grudges.add(who);
    effects.push(`${v.name} merkt sich das, über diesen Fall hinaus.`);
    return entry(`${head} ${v.name} lacht dir ins Gesicht und schlägt die Tür zu.`);
  }
  s.verhoer.patience.set(who, Math.max(0, (s.verhoer.patience.get(who) ?? 0) - 1));
  const lie = asked.find((a) => a.truthful === false && (a.occasion === "whereabouts" || a.occasion === "suspicion"));
  if (lie === undefined) return entry(`${head} ${v.name} wiederholt zitternd, was ${v.sex === "f" ? "sie" : "er"} schon gesagt hat. Es klingt nach der Wahrheit.`);
  const text = lie.occasion === "whereabouts" ? `${v.name} gibt zu, nicht dort gewesen zu sein, wo ${v.sex === "f" ? "sie" : "er"} gesagt hat.` : `${v.name} gibt zu, den Namen nur genannt zu haben, um jemanden reinzureiten.`;
  const id = s.verhoer.leverage.length + 1;
  s.verhoer.leverage.push({ id, against: who, from: who, kind: "lie", text, true: true });
  effects.push(`Druckmittel gegen ${v.name}: ${text}`);
  return entry(`${head} ${text}`);
}

const QUESTION_DE: Readonly<Record<string, string>> = { whereabouts: "Wo warst du?", about_victim: "Über das Opfer", suspicion: "Wer war es?", about_person: "Über jemanden", own_secret: "Was verbirgst du?" };

function expose(s: InvestigationState, who: string, sectId: string, effects: string[]): string {
  const sect = s.village.sects.find((x) => x.id === sectId);
  if (sect === undefined || !s.known.has(who) || s.dead.has(who)) return "(so kannst du niemanden entlarven)";
  if (s.exposedMembers.has(who)) return "(das weiß das Dorf schon)";
  const v = person(s, who);
  advance(s, s.t + 30, effects);
  if (s.ended !== null) return "Dazu kommt es nicht mehr.";
  s.verhoer.closed.add(who);
  s.fear++;
  if (v.sect === sectId) {
    s.exposedMembers.add(who);
    exposeEffect(s.favour, sectId);
    effects.push(`${sect.name} wird dir das nicht verzeihen. Ihre Feinde schon.`);
    return `Du sagst es laut, in der Taverne: ${v.name} gehört zu ${sect.name}. Es wird sehr still. ${sect.fear}`;
  }
  s.favour.set(sectId, Math.max(-6, (s.favour.get(sectId) ?? 0) - 1));
  return `Du sagst es laut: ${v.name} gehört zu ${sect.name}. Niemand glaubt dir, und ${v.name} redet nie wieder mit dir.`;
}

function sell(s: InvestigationState, traceId: string, to: string, effects: string[]): string {
  const t = allTraces(s).find((x) => x.id === traceId);
  if (t === undefined || !s.found.has(traceId) || s.sold.has(traceId)) return "(diese Spur hast du nicht)";
  if (!s.known.has(to) || s.dead.has(to)) return "(diese Person erreichst du nicht)";
  // Verkaufen geht nur im Gespräch: erst reden, dann leise etwas anbieten.
  if (s.talkingTo !== to) return `(du redest gerade nicht mit ${person(s, to).name}; verkaufen kannst du nur im Gespräch)`;
  const v = person(s, to);
  advance(s, s.t + 30, effects);
  if (s.ended !== null) return "Dazu kommt es nicht mehr.";
  // Kaufen will nur, wem die Spur schadet: der Täter, auf den sie zeigt, wer ein eigenes Geheimnis
  // darin sieht, oder wer einen Täter deckt, auf den sie zeigt. Allen anderen ist sie egal (Seb 2026-12-18).
  // Ein Kauf verrät also, dass die Person mit der Spur zu tun hat, aber nicht wie, und die Spur ist weg:
  // vor Gericht zählt sie nicht mehr.
  const why = buyerReason(s, t, to);
  if (why !== null) {
    const price = Math.round(EVIDENCE_PRICE[wealthOf(v)] * (why === "culprit" ? 1 : 0.5) * (s.path === "waage" ? 1.5 + 0.25 * power(s) : 1));
    if (s.path === "waage") digest(s, effects, 2);
    s.purse += price;
    s.buyers.add(to);
    s.sold.add(traceId);
    s.readings.delete(traceId);
    s.secondOpinions.delete(traceId);
    s.destroyed.add(traceId);
    seen(s, effects);
    s.moves.push({ t: s.t, text: `${v.name} kauft dir Spur ${traceId} ab und vernichtet sie.` });
    effects.push("Der Beweis ist weg und zählt vor Gericht nicht mehr. Und jemand weiß jetzt, dass du käuflich bist.");
    effects.push(`Du weißt jetzt: ${v.name} hat mit dieser Spur zu tun. Beweisen musst du es anders.`);
    return `${v.name} zählt ${price} Schilling auf den Tisch, ohne dich anzusehen, und steckt ein, was du mitgebracht hast.`;
  }
  const r = s.verhoer.reactions.get(to);
  if (r !== undefined && !s.verhoer.closed.has(to)) s.verhoer.patience.set(to, Math.max(0, (s.verhoer.patience.get(to) ?? 0) - 2));
  return t.pointsTo.includes(to) ? `${v.name} sieht sich das an und schiebt es zurück. „Soll doch jeder sehen. Ich hab damit nichts zu tun.“` : `${v.name} lacht dich aus. „Was geht mich das an? Warum sollte ich dafür bezahlen?“`;
}

/** Why someone would pay to make a trace disappear, or null when it does not touch them. */
function buyerReason(s: InvestigationState, t: Trace, to: string): "culprit" | "secret" | "cover" | null {
  if (isCulprit(s, to) && t.pointsTo.includes(to)) return "culprit";
  if (t.source.kind === "secret" && t.source.person === to) return "secret";
  const v = person(s, to);
  const covers = s.cast.participants.some((p) => p.role === "culprit" && p.id !== to && t.pointsTo.includes(p.id) && closeness(v, person(s, p.id)) >= 3);
  return covers && t.source.kind === "crime" ? "cover" : null;
}

export function step(s: InvestigationState, action: Action): Entry {
  const who = action.kind === "ask" || action.kind === "press" || action.kind === "reply" || action.kind === "remark" || action.kind === "witness" || action.kind === "check" || (action.kind === "pay" && action.with !== MOOR_WATER) ? action.who : null;
  const before = who === null ? null : { evening: s.lastEvening, patience: s.verhoer.patience.get(who) ?? 0, closed: s.verhoer.closed.has(who), grudge: s.grudges.has(who), heat: s.heat, leverage: s.verhoer.leverage.length };
  const e = stepCore(s, action);
  // Was dieses Gespräch bewirkt hat, falls die Person es später vergisst (Moorwasser).
  if (who !== null && before !== null && s.ended === null && s.verhoer.reactions.has(who)) {
    const leverage = s.verhoer.leverage.slice(before.leverage).filter((l) => l.from === who).map((l) => l.id);
    s.hours.set(who, [...(s.hours.get(who) ?? []), { ...before, end: s.t, heat: Math.max(0, s.heat - before.heat), leverage }]);
  }
  // Ist der letzte Fall vorbei, kommt die Nacht des Finales.
  settleNight(s);
  return e;
}

/** Opens the night of the finale once the last case is over; a debt to the moor is collected before it. */
function settleNight(s: InvestigationState): void {
  openNight(s);
  if (s.night === null || s.moorDebt === null || s.ended?.kind === "murdered") return;
  const v = collect(s);
  if (v !== undefined) s.night.lines.push(takenText({ id: v.id, by: "brack" }, v));
}

function stepCore(s: InvestigationState, action: Action): Entry {
  const t0 = s.t;
  // Ein Gespräch dauert, solange man mit derselben Person redet; jede andere Handlung beendet es.
  const partner = action.kind === "ask" || action.kind === "press" || action.kind === "reply" || action.kind === "remark" || action.kind === "witness" || action.kind === "check" || action.kind === "pay" ? action.who : action.kind === "read" ? action.reader : action.kind === "sell" ? s.talkingTo : null;
  if (action.kind !== "sell") s.talkingTo = partner !== null && s.known.has(partner) && s.verhoer.reactions.has(partner) && !s.dead.has(partner) ? partner : null;
  const effects: string[] = [];
  const done = (text: string, who?: string): Entry => {
    const e: Entry = { t: t0, action, ...(who !== undefined ? { who } : {}), text, effects };
    s.log.push(e);
    return e;
  };
  if (action.kind === "file") return done("(eine alte Akte gibt es nur im nächsten Fall)");
  if (action.kind === "night") return done(nightStep(s, carryOut(s), action.choice));
  if (s.ended !== null) return done("(der Fall ist vorbei)");
  if (action.kind === "ask" || action.kind === "press" || action.kind === "reply" || action.kind === "remark" || action.kind === "witness" || action.kind === "farewell") {
    if (!s.known.has(action.who)) return done("(diese Person kennst du noch nicht)");
    if (s.dead.has(action.who)) return done("(tot)", action.who);
    const first = ![...s.verhoer.asked].some((k) => k.startsWith(`${action.who}|`));
    const before = allTraces(s).filter((t) => s.found.has(t.id) && explainedBy(s, t) !== null).length;
    const r = act(s.verhoer, action);
    effects.push(...r.effects);
    const nowExplained = allTraces(s).filter((t) => s.found.has(t.id) && explainedBy(s, t) !== null);
    if (nowExplained.length > before) effects.push(`Damit erklärt sich auch eine Spur, die du gefunden hast: ${nowExplained.at(-1)!.text.replace(/[.…]$/, "")}. Mit der Tat hat sie nichts zu tun.`);
    const met = person(s, action.who);
    if (first && met.sect !== null && !s.signs.has(met.id) && s.rng() < 0.5) {
      s.signs.set(met.id, met.sect);
      const sign = s.village.sects.find((x) => x.id === met.sect)?.sign ?? "";
      effects.push(`Dir fällt etwas auf: ${sign.charAt(0).toLowerCase()}${sign.slice(1)}`);
    }
    let mentionText = "";
    // Wer zum ersten Mal mit dir redet, erwähnt zwei Leute aus dem Fall, mit denen er zu tun hat.
    // So führt jedes Gespräch zu neuen Leuten, und man fährt sich nicht fest (Seb 2026-12-18).
    // Gesagt wird das nicht schon beim Gruß, sondern mit der ersten echten Antwort: „Guten Tag, geh zu X und Y“
    // war ein Wegweiser statt einer Begrüßung (Seb 2026-12-19: Chatverläufe prüfen).
    const isGreeting = action.kind === "ask" && action.occasion === "greeting";
    const later = s.mentionLater.get(action.who);
    // Nicht hinter eine traurige Geschichte oder ein Geheimnis gehängt, sondern an eine sachliche Antwort (oder ans Ende).
    // Auch nicht hinter ein Ausweichen: „Bist du von Sinnen? Wenn du schon fragst: Frag auch Winifred.“ passt nicht.
    const answered = r.answer?.stance === "truth" || r.answer?.stance === "lie";
    const matterOfFact = action.kind === "ask" && answered && (action.occasion === "whereabouts" || action.occasion === "suspicion" || action.occasion === "about_person");
    if (later !== undefined && !isGreeting && (matterOfFact || action.kind === "reply" || action.kind === "farewell" || s.verhoer.closed.has(action.who))) {
      s.mentionLater.delete(action.who);
      // Wen die Antwort selbst schon nennt („Ich war bei Harriet.“), den nennt der Hinweis nicht noch einmal.
      // Vor- oder Nachname: „Poynder war’s.“ und gleich danach „Frag mal Quentin Poynder“ klang wie ein Echo.
      const inAnswer = (id: string) => person(s, id).name.split(/\s+/).some((w) => w.length > 2 && r.text.includes(w));
      const still = later.filter((id) => !s.known.has(id) && !s.dead.has(id) && !inAnswer(id)).map((id) => person(s, id));
      if (still.length > 0) {
        mentionText = mentionLine(s, still.map((x) => x.name).join(" und "), still.length > 1, action.kind === "farewell");
        learn(s, still.map((x) => x.id), effects);
        for (const x of still) s.verhoer.spoken.add(`${action.who}|${x.id}`);
        for (const x of still) if (!s.verhoer.referred.has(x.id)) s.verhoer.referred.set(x.id, action.who);
      }
    }
    if (isGreeting && first) {
      const mention = s.cast.participants
        .filter((p) => p.id !== met.id && !s.known.has(p.id) && s.verhoer.reactions.has(p.id) && !s.dead.has(p.id))
        .map((p) => person(s, p.id))
        .sort((a, b) => Math.abs(closeness(met, b)) - Math.abs(closeness(met, a)) || a.id.localeCompare(b.id))
        .slice(0, MENTIONS);
      if (mention.length > 0 && s.verhoer.closed.has(met.id)) {
        mentionText = mentionLine(s, mention.map((x) => x.name).join(" und "), mention.length > 1, false);
        learn(s, mention.map((x) => x.id), effects);
        for (const x of mention) s.verhoer.spoken.add(`${met.id}|${x.id}`);
        for (const x of mention) if (!s.verhoer.referred.has(x.id)) s.verhoer.referred.set(x.id, met.id);
      } else if (mention.length > 0) s.mentionLater.set(met.id, mention.map((x) => x.id));
    }
    // Wen die Antwort nennt, steht danach im Notizbuch.
    const ans = action.kind === "ask" || action.kind === "reply" ? r.answer : undefined;
    // Nur wer im Satz wirklich vorkommt: eine Gegenfrage oder ein Ausweichen nennt das Ziel oft nicht (Seb 2026-12-18).
    const said = r.text.toLowerCase();
    const spoken = (id: string) => person(s, id).name.split(/\s+/).some((w) => w.length > 2 && said.includes(w.toLowerCase()));
    const named = [ans?.about?.suspect, ans?.about?.person, ans?.about?.witness, ...(r.named ?? [])].filter((x): x is string => x !== undefined && spoken(x));
    const lev = s.verhoer.leverage.filter((l) => r.effects.some((f) => f.includes(l.text))).flatMap((l) => [l.against, l.from]);
    learn(s, [...named, ...lev], effects);
    const lead = leadOf(s.cast);
    const v = person(s, lead);
    const greeting = action.kind === "ask" && action.occasion === "greeting";
    if (greeting && first && s.path === "moor" && met.faction === "faction:moorleute") digest(s, effects);
    if (!greeting && action.kind !== "remark" && action.kind !== "farewell" && (action.who === lead || named.includes(lead) || closeness(v, person(s, action.who)) >= 3)) s.heat++;
    advance(s, s.t + (greeting ? MINUTES.greet : action.kind === "remark" || action.kind === "farewell" ? MINUTES.remark : action.kind === "reply" ? (action.how === "abwinken" ? 0 : MINUTES.greet) : action.kind === "ask" ? MINUTES.ask : action.kind === "witness" ? MINUTES.night : MINUTES.press), effects);
    // Die Erwähnung sagt die Person selbst, im Anschluss an ihre erste Antwort.
    const moorText = answered || action.kind === "witness" ? moorRemark(s, met) : "";
    const e0 = done([r.text, mentionText, moorText].filter((x) => x !== "").join(" "), action.who);
    const e: Entry = r.closing !== undefined || r.said !== undefined ? { ...e0, ...(r.closing !== undefined ? { closing: r.closing } : {}), ...(r.said !== undefined ? { said: r.said } : {}) } : e0;
    if (e !== e0) s.log[s.log.length - 1] = e;
    if (ans?.blockId?.startsWith("figur.") === true && !s.verhoer.closed.has(action.who)) {
      const own: Entry = { ...e, ownVoice: true };
      s.log[s.log.length - 1] = own;
      return own;
    }
    return e;
  }
  if (action.kind === "search") return done(search(s, action.place, effects));
  if (action.kind === "buy") return done(buy(s, action.gift, effects));
  if (action.kind === "check") return check(s, action.who, action.check, effects, done);
  if (action.kind === "expose") return done(expose(s, action.who, action.sect, effects), action.who);
  if (action.kind === "appease") {
    const sect = s.village.sects.find((x) => x.id === action.sect);
    if (sect === undefined) return done("(diese Sekte gibt es nicht)");
    if ((s.favour.get(sect.id) ?? 0) >= 0) return done(`(${sect.name} schuldet dir nichts und du ihr nichts)`);
    advance(s, s.t + 180, effects);
    if (s.ended !== null) return done("Dazu kommt es nicht mehr.");
    s.favour.set(sect.id, (s.favour.get(sect.id) ?? 0) + 2);
    return done(`Du tust ${sect.name} einen Gefallen, über den du nie reden wirst. ${sect.ritual.split(".")[0]}. Die Gunst steigt.`);
  }
  if (action.kind === "pay") return done(pay(s, action.who, action.with, effects), action.who);
  if (action.kind === "sell") return done(sell(s, action.trace, action.to, effects), action.to);
  if (action.kind === "path") {
    if (s.path !== null) return done("(du gehst schon einen Pfad)");
    if (!formulasHere(s)) return done("(du hast noch keine Formel)");
    if (!s.open.includes(action.path)) return done("(diese Formel hast du nicht)");
    advance(s, s.t + 60, effects);
    if (s.ended !== null) return done("Dazu kommt es nicht mehr.");
    s.path = action.path;
    s.seq = 9;
    s.digest = 0;
    if (s.path === "moor") moorWelcome(s, true);
    const info = PATHS.find((x) => x.id === action.path)!;
    return done(`Du braust den Trank in der Küche der Taverne, auf einem Herd, der nach Torf und Fett riecht, und trinkst ihn in einem Zug. Etwas in dir dreht sich um, wie ein Schlüssel. ${info.title}, Sequenz 9: ${info.does}`);
  }
  if (action.kind === "plot") {
    if (s.plot === null) return done("(in diesem Run gibt es keine Hauptakte)");
    if (s.named !== null) return done(`(du hast dem Kreisrichter schon ${s.village.sects.find((x) => x.id === s.named)?.name ?? "jemanden"} gemeldet)`);
    if (s.plotFound.length < 2) return done("(dafür hast du zu wenig in der Hand: mindestens zwei Bruchstücke der Hauptakte)");
    const sect = s.village.sects.find((x) => x.id === action.sect);
    if (sect === undefined) return done("(diese Sekte gibt es nicht)");
    advance(s, s.t + 30, effects);
    if (s.ended !== null) return done("Dazu kommt es nicht mehr.");
    s.named = sect.id;
    return done(`Du schreibst dem Kreisrichter, wer hinter allem steckt: ${sect.name}. Der Brief geht mit der Postkutsche. Ob du recht hast, zeigt sich nach dem letzten Fall, bei Neumond.`);
  }
  if (action.kind === "bribe") {
    if (s.bribe === null) return done("(niemand hat dir etwas angeboten)");
    if (!action.accept) {
      s.bribe = null;
      return done("Du schiebst den Umschlag in den Ofen. Das Geld brennt schlecht.");
    }
    s.purse += s.bribe;
    s.buyers.add(leadOf(s.cast));
    s.ended = { t: s.t, kind: "deal", text: `Du nimmst die ${s.bribe} Schilling. Der Täter bleibt im Dorf, und er weiß jetzt, dass du käuflich bist. Wer das erfährt, hat dich in der Hand.` };
    s.bribe = null;
    return done(s.ended.text);
  }
  if (action.kind === "scout") return done(scout(s, effects));
  if (action.kind === "draw") return done(draw(s, effects));
  if (action.kind === "call") return done(call(s, effects));
  if (action.kind === "hour") return done(lostHour(s, action.who, effects), action.who);
  if (action.kind === "drop") {
    if (s.reopened !== null) return done("(die Akte legst du einfach wieder weg)");
    s.ended = { t: s.t, kind: "dropped", text: "Du klagst niemanden an. Kein Honorar, der Täter bleibt im Dorf, und dein Ruf sinkt bei allen Lagern." };
    return done(s.ended.text);
  }
  if (action.kind === "accuse") {
    if (!s.known.has(action.who) || !s.evidence.suspects.includes(action.who) || s.dead.has(action.who) || !ofAge(s, action.who)) return done("(diese Person kannst du nicht anklagen)");
    const v = hold(s, action.who, action.church);
    // Der Kreisrichter braucht zwei Tage. So lange sitzt der Angeklagte in der Wartehalle fest.
    if (v.court === "kreisrichter") {
      // Bis dahin hat das Dorf seinen Namen: kein Mob, kein Rivale. Und der Täter bleibt: Er sitzt fest, oder es trifft den Falschen, und er fühlt sich sicher.
      s.charged = true;
      s.deadline = Infinity;
      // An der alten Akte wartet niemand zwei Tage auf die Postkutsche: Das kostete den laufenden Fall die frischen Spuren und den Vorsprung vor dem Rivalen.
      advance(s, s.t + (s.reopened !== null ? 60 : 2 * 24 * 60), effects);
      const ended = s.ended as CaseEnd | null;
      if (ended !== null) return done(`Du schickst nach dem Kreisrichter und wartest zwei Tage. ${ended.text}`, action.who);
    }
    const text = `${person(s, action.who).name} vor ${COURT_DE[v.court].before}. ${v.story.join(" ")} Urteil: ${v.sentence}`;
    s.ended = { t: s.t, kind: "verdict", text, verdict: v };
    if (s.path === "uhr" && v.convicted && v.right && s.t < s.deadline) digest(s, effects, 2);
    if (v.convicted) {
      const kept = Math.min(s.debt, FEE);
      s.debt -= kept;
      s.purse += FEE - kept;
      effects.push(kept > 0 ? `Der Kreisrichter behält ${kept} Schilling vom Honorar ein (Schuld).${FEE - kept > 0 ? ` ${FEE - kept} kommen an.` : ""}` : `Die Postkutsche bringt ${FEE} Schilling Honorar vom Kreisrichter.`);
    }
    effects.push(...v.consequences);
    if (s.reopened?.rivalHanged !== undefined) {
      const hanged = person(s, s.reopened.rivalHanged);
      effects.push(
        v.convicted && v.right
          ? `Der Kreisrichter hebt das Urteil gegen ${hanged.name} auf. Zu spät für ${hanged.sex === "f" ? "sie" : "ihn"}, aber das Grab bekommt einen Namen und keine Schande. ${s.rival ?? "Der Rivale"} muss das Honorar zurückzahlen und schreibt dir einen kurzen, sehr höflichen Brief.`
          : `${hanged.name} bleibt gehenkt, und jetzt ${v.convicted && /Galgen/.test(v.sentence) ? "hängt noch jemand neben " + (hanged.sex === "f" ? "ihr" : "ihm") : "glaubt dir im Dorf keiner mehr, dass du es besser weißt als " + (s.rival ?? "der Rivale")}.`,
      );
    }
    return done(text, action.who);
  }
  if (action.kind === "read") return done(read(s, action.trace, action.reader, effects), action.reader);
  if (action.until === "evening") {
    const ph = phaseOf(s.t);
    if (ph === "evening") return done("(es ist schon Abend)");
    advance(s, nextHour(s.t, 18), effects);
    return done("Du wartest, bis die Lampen angehen.");
  }
  if (action.until === "night") {
    // Für die Totennacht: bis 22 Uhr wach bleiben, statt bis zum Morgen zu schlafen.
    if (phaseOf(s.t) === "night") return done("(es ist schon Nacht)");
    advance(s, nextHour(s.t, 22), effects);
    return done("Du bleibst wach, bis im Dorf die letzten Lampen ausgehen.");
  }
  const morning = nextHour(s.t, 6);
  advance(s, morning, effects, true);
  if (s.ended === null && s.t < morning) return done("Du willst schlafen gehen, aber vor der Tür reden sie. Du bleibst noch auf.");
  if (s.ended === null) s.awakeSince = s.t;
  return done("Du schläfst. Hagsend nicht.");
}

/** What someone says about the investigator's call, once: the moor folk heard it, and whoever lost someone knows why. */
function moorRemark(s: InvestigationState, v: Villager): string {
  if (s.called === null || s.verhoer.closed.has(v.id)) return "";
  const once = (key: string) => !s.moorSaid.has(`${v.id}|${key}`) && s.moorSaid.add(`${v.id}|${key}`) !== undefined;
  const took = s.moorTook === null ? undefined : person(s, s.moorTook);
  if (took !== undefined && closeness(v, took) >= 2 && once("preis")) {
    s.moorSaid.add(`${v.id}|ruf`);
    return blameLine(s.cast, v.id, took.name, s.moorSaid);
  }
  return v.faction === "faction:moorleute" && s.path !== "moor" && once("ruf") ? heardLine(s.cast, v.id, s.called, s.moorSaid) : "";
}

/** Lets the clock of a case run to `t` (minutes of that case), with its evenings and deadline. */
export function passTime(s: InvestigationState, t: number): string[] {
  const effects: string[] = [];
  if (s.ended === null && t > s.t) advance(s, t, effects);
  settleNight(s);
  return effects;
}

/** How long a culprit who thinks he got away stays calm once the file is open again (minutes). */
const CALM: Readonly<Record<Villager["temperament"], number>> = { hard: 36 * 60, soft: 2 * DAY_MIN, sly: 3 * DAY_MIN, cold: 3 * DAY_MIN, mad: 2 * DAY_MIN };

/**
 * Takes up a case the rival closed with an innocent on the gallows. The clock jumps to `t` (minutes
 * of that case) without the nights in between: the culprit felt safe, the village had its hanged
 * one. The hanged person stays dead; traces that decayed meanwhile are gone.
 */
export function reopenCase(s: InvestigationState, t: number): void {
  const end = s.ended;
  if (end === null || end.kind !== "rival" || end.rivalHanged === undefined || s.reopened !== null) return;
  // Was das Moor inzwischen für einen Ruf in diesem Fall geholt hat, fehlt auch hier (carryOut hat es schon erzählt).
  if (s.moorDebt !== null) collect(s);
  s.reopened = end;
  s.ended = null;
  s.dead.add(end.rivalHanged);
  s.verhoer.closed.add(end.rivalHanged);
  s.t = Math.max(s.t, t);
  s.lastEvening = s.t;
  s.heat = 0;
  s.bribe = null;
  s.talkingTo = null;
  s.deadline = s.t + CALM[person(s, leadOf(s.cast)).temperament];
}

export function replayInvestigation(village: VillageState, cast: Cast, bank: Bank, actions: readonly Action[], opts: Parameters<typeof startInvestigation>[3] = {}): InvestigationState {
  const s = startInvestigation(village, cast, bank, opts);
  for (const a of actions) step(s, a);
  return s;
}

/** Actions for a link: the interrogation's a:/p: plus s:<place>, r:<trace>:<reader>, w:abend, w:schlaf. */
export function encodeInvestigation(actions: readonly Action[]): string {
  const slug = (id: string) => id.replace(/^villager:/, "");
  return actions
    .map((a) => {
      if (a.kind === "ask" || a.kind === "press" || a.kind === "reply" || a.kind === "remark" || a.kind === "witness" || a.kind === "farewell") return encodeVerhoer([a]);
      if (a.kind === "search") return `s:${a.place}`;
      if (a.kind === "read") return `r:${a.trace}:${slug(a.reader)}`;
      if (a.kind === "accuse") return `k:${slug(a.who)}${a.church ? ":kirche" : ""}`;
      if (a.kind === "drop") return "x:aufgeben";
      if (a.kind === "scout") return "u:herum";
      if (a.kind === "draw") return "y:wasser";
      if (a.kind === "call") return "y:ruf";
      if (a.kind === "hour") return `y:stunde:${slug(a.who)}`;
      if (a.kind === "buy") return `m:${a.gift}`;
      if (a.kind === "pay") return `z:${slug(a.who)}:${a.with.replace(":", "-")}`;
      if (a.kind === "sell") return `v:${a.trace}:${slug(a.to)}`;
      if (a.kind === "bribe") return a.accept ? "b:ja" : "b:nein";
      if (a.kind === "plot") return `h:${a.sect.replace(/^sect:/, "")}`;
      if (a.kind === "night") return `n:${a.choice}`;
      if (a.kind === "path") return `f:${a.path}`;
      if (a.kind === "expose") return `e:${slug(a.who)}:${a.sect.replace(/^sect:/, "")}`;
      if (a.kind === "check") return `c:${slug(a.who)}:${a.check}`;
      if (a.kind === "appease") return `g:${a.sect.replace(/^sect:/, "")}`;
      if (a.kind === "file") return a.open ? "o:akte" : "o:fall";
      return a.until === "evening" ? "w:abend" : a.until === "night" ? "w:nacht" : "w:schlaf";
    })
    .join(",");
}

const PLACES: readonly PlaceId[] = ["tatort", "leiche", "nachlass", "taverne", "schuldbuch", "kirchenbuch", "weg", "totennacht"];

export function decodeInvestigation(raw: string, max = 300): Action[] {
  const out: Action[] = [];
  for (const part of raw.split(",").slice(0, max)) {
    if (/^[ajlpqt]:/.test(part)) {
      out.push(...decodeVerhoer(part, 1));
      continue;
    }
    const s = /^s:([a-z]{1,20})$/.exec(part);
    if (s !== null && (PLACES as readonly string[]).includes(s[1]!)) {
      out.push({ kind: "search", place: s[1] as PlaceId });
      continue;
    }
    const r = /^r:([sf][0-9]{1,3}):([a-z0-9-]{1,64})$/.exec(part);
    if (r !== null) {
      out.push({ kind: "read", trace: r[1]!, reader: `villager:${r[2]}` });
      continue;
    }
    const k = /^k:([a-z0-9-]{1,64})(:kirche)?$/.exec(part);
    if (k !== null) {
      out.push({ kind: "accuse", who: `villager:${k[1]}`, church: k[2] !== undefined });
      continue;
    }
    if (part === "x:aufgeben") out.push({ kind: "drop" });
    if (part === "u:herum") out.push({ kind: "scout" });
    if (part === "y:wasser") out.push({ kind: "draw" });
    if (part === "y:ruf") out.push({ kind: "call" });
    const y = /^y:stunde:([a-z0-9-]{1,64})$/.exec(part);
    if (y !== null) out.push({ kind: "hour", who: `villager:${y[1]}` });
    const m = /^m:([a-z]{1,20})$/.exec(part);
    if (m !== null) out.push({ kind: "buy", gift: m[1]! });
    const z = /^z:([a-z0-9-]{1,64}):(coin|favour|gossip-[0-9]{1,4}|[a-z]{1,20})$/.exec(part);
    if (z !== null) out.push({ kind: "pay", who: `villager:${z[1]}`, with: z[2]!.replace("-", ":") });
    const v = /^v:([sf][0-9]{1,3}):([a-z0-9-]{1,64})$/.exec(part);
    if (v !== null) out.push({ kind: "sell", trace: v[1]!, to: `villager:${v[2]}` });
    const e = /^e:([a-z0-9-]{1,64}):([a-z0-9_-]{1,64})$/.exec(part);
    if (e !== null) out.push({ kind: "expose", who: `villager:${e[1]}`, sect: `sect:${e[2]}` });
    const ck = /^c:([a-z0-9-]{1,64}):(insight|intimidate|persuade)$/.exec(part);
    if (ck !== null) out.push({ kind: "check", who: `villager:${ck[1]}`, check: ck[2] as CheckKind });
    const g = /^g:([a-z0-9_-]{1,64})$/.exec(part);
    if (g !== null) out.push({ kind: "appease", sect: `sect:${g[1]}` });
    if (part === "o:akte") out.push({ kind: "file", open: true });
    if (part === "o:fall") out.push({ kind: "file", open: false });
    if (part === "b:ja") out.push({ kind: "bribe", accept: true });
    if (part === "b:nein") out.push({ kind: "bribe", accept: false });
    if (part === "w:abend") out.push({ kind: "wait", until: "evening" });
    if (part === "w:nacht") out.push({ kind: "wait", until: "night" });
    if (part === "w:schlaf") out.push({ kind: "wait", until: "sleep" });
    const f = /^f:([a-z]{1,20})$/.exec(part);
    if (f !== null && (PATHS as readonly { id: string }[]).some((x) => x.id === f[1])) out.push({ kind: "path", path: f[1] as PathId });
    const n = /^n:([a-z0-9-]{1,70})$/.exec(part);
    if (n !== null) out.push({ kind: "night", choice: n[1]! });
    const h = /^h:([a-z]{1,30})$/.exec(part);
    if (h !== null) out.push({ kind: "plot", sect: `sect:${h[1]}` });
  }
  return out;
}

export { clockText };
