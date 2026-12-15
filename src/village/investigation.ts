import type { Cast } from "./casting.ts";
import { at, AWAKE_LIMIT, clockText, MINUTES, newMoonNight, nextHour, phaseOf, START } from "./clock.ts";
import { generateEvidence, type CaseEvidence, type Place, type PlaceId, type Trace } from "./evidence.ts";
import { act, decodeActions as decodeVerhoer, encodeActions as encodeVerhoer, startInterrogation, type Action as VerhoerAction, type InterrogationState } from "./interrogation.ts";
import { closeness } from "./reaction.ts";
import { prng, type VillageState, type Villager } from "./register.ts";
import type { Bank } from "./voice/blocks.ts";
import { COURT_DE, hold, type Verdict } from "./trial.ts";
import { ATTACK, bandOf, exposeEffect, MURDER, SECT_ENEMIES, WARNING } from "./sects.ts";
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
//   deadline a hard culprit strikes again once, then everyone flees (Nachtzug at new moon).
// Like the interrogation, the state is rebuilt by replaying the action list.

export type Action =
  | VerhoerAction
  | { readonly kind: "search"; readonly place: PlaceId }
  | { readonly kind: "read"; readonly trace: string; readonly reader: string }
  | { readonly kind: "wait"; readonly until: "evening" | "sleep" }
  | { readonly kind: "accuse"; readonly who: string; readonly church: boolean }
  | { readonly kind: "drop" }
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
  /** Answer the culprit's bribe. */
  | { readonly kind: "bribe"; readonly accept: boolean };

export type Entry = { readonly t: number; readonly action: Action; readonly who?: string; readonly text: string; readonly effects: readonly string[] };

export type Reading = { readonly reader: string; readonly text: string; readonly names: readonly string[]; readonly lied: boolean };

export type CulpritMove = { readonly t: number; readonly text: string };

export type CaseEnd = { readonly t: number; readonly kind: "fled" | "verdict" | "dropped" | "mob" | "deal" | "murdered"; readonly text: string; readonly verdict?: Verdict };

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
  /** Traces the culprit planted during the case. */
  readonly forged: Trace[];
  readonly found: Map<string, number>;
  readonly readings: Map<string, Reading>;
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
  /** Fear in the village: every night without an accusation and every new victim raise it. */
  fear: number;
  readonly mobAt: number;
  /** The last evening that was already processed. */
  lastEvening: number;
  deadline: number;
  struckAgain: boolean;
  ended: CaseEnd | null;
  readonly moves: CulpritMove[];
  readonly log: Entry[];
  overlooked: number;
  readonly rng: () => number;
};

/** Hours from the start of the case until the culprit is gone, by temperament (the player never sees it). */
const DEADLINE: Readonly<Record<Villager["temperament"], number>> = { hard: at(2, 19), soft: at(3, 12), sly: at(3, 19), cold: at(4, 12), mad: at(3, 2) };
/** Each warned evening brings the deadline this much closer (twice that after many warnings). */
const HEAT_STEP = 6 * 60;

const leadOf = (cast: Cast) => cast.participants.find((p) => p.role === "culprit" && p.culpritRole === "direct_actor")?.id ?? cast.participants.find((p) => p.role === "culprit")!.id;

export function startInvestigation(village: VillageState, cast: Cast, bank: Bank, opts: { runDay?: number; moonAge?: number } = {}): InvestigationState {
  const evidence = generateEvidence(village, cast);
  const verhoer = startInterrogation(village, cast, bank);
  const lead = village.villagers.find((v) => v.id === leadOf(cast))!;
  const runDay = opts.runDay ?? 0;
  const moonAge = opts.moonAge ?? 10;
  let deadline = DEADLINE[lead.temperament];
  // Ein wahnhafter Täter wartet auf Neumond, wenn er in den nächsten Tagen kommt.
  if (lead.temperament === "mad") for (let d = 1; d <= 5; d++) if (newMoonNight(moonAge, runDay, d)) { deadline = at(d + 1, 0, 14); break; }
  return {
    cast,
    village,
    evidence,
    verhoer,
    runDay,
    moonAge,
    t: START,
    awakeSince: at(1, 6),
    known: new Set(evidence.report.known),
    forged: [],
    found: new Map(),
    readings: new Map(),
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
    fear: 0,
    mobAt: 3 + Math.floor(prng(cast.seed ^ 0x30b)() * 3),
    lastEvening: -1,
    deadline,
    struckAgain: false,
    ended: null,
    moves: [],
    log: [],
    overlooked: 0,
    rng: prng(cast.seed ^ 0x1a7e),
  };
}

const person = (s: InvestigationState, id: string) => s.village.villagers.find((v) => v.id === id)!;
const isCulprit = (s: InvestigationState, id: string) => s.cast.participants.some((p) => p.id === id && p.role === "culprit");
export const allTraces = (s: InvestigationState): readonly Trace[] => [...s.evidence.traces, ...s.forged];
export const exhausted = (s: InvestigationState) => s.t - s.awakeSince > AWAKE_LIMIT;

/** Whether a place can be searched now, and if not, why. */
export function placeOpen(s: InvestigationState, p: Place): string | null {
  if (p.phases !== undefined && !p.phases.includes(phaseOf(s.t))) return `nur ${p.phases.map((x) => ({ morning: "morgens", day: "tagsüber", evening: "abends", night: "nachts" })[x]).join(" oder ")}`;
  if (p.until !== undefined && s.t >= p.until) return "vorbei";
  return null;
}

function learn(s: InvestigationState, ids: readonly string[], effects: string[]): void {
  const fresh = [...new Set(ids)].filter((id) => !s.known.has(id) && s.cast.participants.some((p) => p.id === id));
  for (const id of fresh) s.known.add(id);
  if (fresh.length > 0) effects.push(`Neu im Notizbuch: ${fresh.map((id) => person(s, id).name).join(", ")}.`);
}

/** Lets the clock run to `to`, with everything that happens on the way (evenings, deadline). */
function advance(s: InvestigationState, to: number, effects: string[]): void {
  while (s.ended === null) {
    const evening = nextHour(Math.max(s.t - 1, s.lastEvening), 20);
    const next = Math.min(evening, s.deadline);
    if (next > to) break;
    s.t = next;
    if (next === s.deadline) culpritDeadline(s, effects);
    else {
      s.lastEvening = next;
      culpritEvening(s, effects);
    }
  }
  if (s.ended === null) s.t = to;
}

/** In the evening the village talks about the day's questions, and a warned culprit acts. */
function culpritEvening(s: InvestigationState, effects: string[]): void {
  s.fear++;
  if (s.fear >= s.mobAt) {
    mob(s, effects);
    return;
  }
  if (s.fear === s.mobAt - 1) effects.push("In der Taverne wird nicht mehr geflüstert. Sie wollen einen Namen, und zwar bald.");
  sectsEvening(s, effects);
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
  const target = allTraces(s).find((t) => t.source.kind === "crime" && t.place !== "totennacht" && !s.found.has(t.id) && !s.destroyed.has(t.id) && (t.decaysAt === null || t.decaysAt > s.t) && t.pointsTo.includes(lead));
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
      s.wounded = true;
      effects.push(ATTACK[sect.id] ?? "Ein Anschlag. Du bist verletzt.");
      s.moves.push({ t: s.t, text: `${sect.name} verletzt dich.` });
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
    if (sus !== undefined && !s.dead.has(sus) && s.cast.participants.some((p) => p.id === sus && p.role !== "victim")) counts.set(sus, (counts.get(sus) ?? 0) + 1);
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
    const knows = s.cast.participants.filter((p) => p.role === "involved" && !s.dead.has(p.id) && person(s, p.id).tier !== "anchor");
    const victim = knows.find((p) => v.secrets.some((x) => x.knownBy.includes(p.id))) ?? knows[0];
    if (victim !== undefined) {
      s.dead.add(victim.id);
      s.verhoer.closed.add(victim.id);
      effects.push(`${person(s, victim.id).name} wird tot aufgefunden. Wer etwas wusste, kann es jetzt nicht mehr sagen.`);
      s.moves.push({ t: s.t, text: `${v.name} tötet ${person(s, victim.id).name}, einen Mitwisser.` });
      s.deadline = s.t + 24 * 60;
      s.fear += 2;
      return;
    }
  }
  let train = false;
  for (let d = 1; d <= Math.ceil(s.t / (24 * 60)); d++) if (newMoonNight(s.moonAge, s.runDay, d)) train = true;
  const how = train ? "mit dem Nachtzug um 0:14, bei Neumond" : v.faction === "faction:moorleute" ? "über das Moor" : "mit der Postkutsche vor Morgengrauen";
  s.ended = { t: s.t, kind: "fled", text: `Zu spät. Jemand hat Hagsend verlassen, ${how}. Die Spuren sind kalt.` };
  s.moves.push({ t: s.t, text: `${v.name} flieht ${how}.` });
  effects.push(s.ended.text);
}

function search(s: InvestigationState, placeId: PlaceId, effects: string[]): string {
  const p = s.evidence.places.find((x) => x.id === placeId);
  if (p === undefined) return "(diesen Ort gibt es in diesem Fall nicht)";
  const closed = placeOpen(s, p);
  if (closed !== null) return `(${p.name}: ${closed})`;
  advance(s, s.t + (s.wounded ? Math.round(p.minutes * 1.5) : p.minutes), effects);
  if (s.ended !== null) return "(zu spät)";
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
  }
  if (exhausted(s)) effects.push("Du bist übermüdet. Dir entgeht etwas, du weißt nur nicht was.");
  return lines.length === 0 ? "Nichts, was dir auffällt." : lines.join(" · ");
}

function read(s: InvestigationState, traceId: string, readerId: string, effects: string[]): string {
  const t = allTraces(s).find((x) => x.id === traceId);
  if (t === undefined || !s.found.has(traceId)) return "(diese Spur hast du nicht)";
  if (!t.readBy.includes(readerId)) return "(davon versteht diese Person nichts)";
  if (s.dead.has(readerId) || person(s, readerId).status !== "alive") return "(diese Person kann nichts mehr sagen)";
  advance(s, s.t + MINUTES.read, effects);
  if (s.ended !== null) return "(zu spät)";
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
  s.readings.set(t.id, { reader: readerId, text, names, lied: lies });
  if (t.feature.startsWith("sect:")) s.sectsKnown.add(t.feature);
  if (names.some((id) => isCulprit(s, id))) s.heat++; // wer herumfragt, wessen Spur das ist, warnt ihn
  learn(s, names, effects);
  const who = names.map((id) => person(s, id).name);
  return `${text}${who.length > 0 ? ` „Da fallen mir ein: ${who.join(", ")}.“` : ""}`;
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

function pay(s: InvestigationState, who: string, means: string, effects: string[]): string {
  if (!s.known.has(who) || !s.verhoer.reactions.has(who) || s.dead.has(who)) return "(diese Person kannst du nicht bezahlen)";
  if (s.verhoer.closed.has(who)) return "(für dich ist sie fertig, da hilft auch nichts mehr)";
  const v = person(s, who);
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
    const cost = infoPrice(v);
    if (s.purse < cost) return `(${v.name} will ${cost} Schilling, du hast ${s.purse})`;
    s.purse -= cost;
    advance(s, s.t + 15, effects);
    seen(s, effects);
    change(3);
    // Geld kauft Worte, nicht Wahrheit: wer ein schweres Geheimnis schützt, nimmt das Geld und lügt weiter.
    const heavy = v.secrets.some((x) => !x.exposed && x.severity >= 4);
    return `${v.name} nimmt ${cost} Schilling.${heavy ? " „Frag.“ Ob die Antworten mehr wert sind als vorher, sagt dir keiner." : " „Frag.“"}`;
  }
  if (means === "favour") {
    if (!price.takes.includes("favour")) return `${v.name} will keinen Gefallen von dir.`;
    advance(s, s.t + 120, effects);
    if (s.ended !== null) return "(zu spät)";
    change(3);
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

function expose(s: InvestigationState, who: string, sectId: string, effects: string[]): string {
  const sect = s.village.sects.find((x) => x.id === sectId);
  if (sect === undefined || !s.known.has(who) || s.dead.has(who)) return "(so kannst du niemanden entlarven)";
  if (s.exposedMembers.has(who)) return "(das weiß das Dorf schon)";
  const v = person(s, who);
  advance(s, s.t + 30, effects);
  if (s.ended !== null) return "(zu spät)";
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
  const v = person(s, to);
  advance(s, s.t + 30, effects);
  if (s.ended !== null) return "(zu spät)";
  if (isCulprit(s, to) && t.pointsTo.includes(to)) {
    const price = EVIDENCE_PRICE[wealthOf(v)];
    s.purse += price;
    s.sold.add(traceId);
    s.readings.delete(traceId);
    s.destroyed.add(traceId);
    seen(s, effects);
    s.moves.push({ t: s.t, text: `${v.name} kauft dir Spur ${traceId} ab und vernichtet sie.` });
    effects.push("Der Beweis ist weg. Und jemand weiß jetzt, dass du käuflich bist.");
    return `${v.name} zählt ${price} Schilling auf den Tisch, ohne dich anzusehen, und steckt ein, was du mitgebracht hast.`;
  }
  const r = s.verhoer.reactions.get(to);
  if (r !== undefined && !s.verhoer.closed.has(to)) s.verhoer.patience.set(to, Math.max(0, (s.verhoer.patience.get(to) ?? 0) - 2));
  return `${v.name} lacht dich aus. „Warum sollte ich dafür bezahlen?“`;
}

export function step(s: InvestigationState, action: Action): Entry {
  const t0 = s.t;
  const effects: string[] = [];
  const done = (text: string, who?: string): Entry => {
    const e: Entry = { t: t0, action, ...(who !== undefined ? { who } : {}), text, effects };
    s.log.push(e);
    return e;
  };
  if (s.ended !== null) return done("(der Fall ist vorbei)");
  if (action.kind === "ask" || action.kind === "press") {
    if (!s.known.has(action.who)) return done("(diese Person kennst du noch nicht)");
    if (s.dead.has(action.who)) return done("(tot)", action.who);
    const first = ![...s.verhoer.asked].some((k) => k.startsWith(`${action.who}|`));
    const r = act(s.verhoer, action);
    effects.push(...r.effects);
    const met = person(s, action.who);
    if (first && met.sect !== null && !s.signs.has(met.id) && s.rng() < 0.5) {
      s.signs.set(met.id, met.sect);
      const sign = s.village.sects.find((x) => x.id === met.sect)?.sign ?? "";
      effects.push(`Dir fällt etwas auf: ${sign.charAt(0).toLowerCase()}${sign.slice(1)}`);
    }
    // Wen die Antwort nennt, steht danach im Notizbuch.
    const ans = action.kind === "ask" ? s.verhoer.reactions.get(action.who)?.answers.find((a) => a.occasion === action.occasion) : undefined;
    const named = [ans?.about?.suspect, ans?.about?.person, ans?.about?.witness].filter((x): x is string => x !== undefined);
    const lev = s.verhoer.leverage.filter((l) => r.effects.some((f) => f.includes(l.text))).flatMap((l) => [l.against, l.from]);
    learn(s, [...named, ...lev], effects);
    const lead = leadOf(s.cast);
    const v = person(s, lead);
    if (action.who === lead || named.includes(lead) || closeness(v, person(s, action.who)) >= 3) s.heat++;
    advance(s, s.t + (action.kind === "ask" ? MINUTES.ask : MINUTES.press), effects);
    return done(r.text, action.who);
  }
  if (action.kind === "search") return done(search(s, action.place, effects));
  if (action.kind === "buy") return done(buy(s, action.gift, effects));
  if (action.kind === "expose") return done(expose(s, action.who, action.sect, effects), action.who);
  if (action.kind === "appease") {
    const sect = s.village.sects.find((x) => x.id === action.sect);
    if (sect === undefined) return done("(diese Sekte gibt es nicht)");
    if ((s.favour.get(sect.id) ?? 0) >= 0) return done(`(${sect.name} schuldet dir nichts und du ihr nichts)`);
    advance(s, s.t + 180, effects);
    if (s.ended !== null) return done("(zu spät)");
    s.favour.set(sect.id, (s.favour.get(sect.id) ?? 0) + 2);
    return done(`Du tust ${sect.name} einen Gefallen, über den du nie reden wirst. ${sect.ritual.split(".")[0]}. Die Gunst steigt.`);
  }
  if (action.kind === "pay") return done(pay(s, action.who, action.with, effects), action.who);
  if (action.kind === "sell") return done(sell(s, action.trace, action.to, effects), action.to);
  if (action.kind === "bribe") {
    if (s.bribe === null) return done("(niemand hat dir etwas angeboten)");
    if (!action.accept) {
      s.bribe = null;
      return done("Du schiebst den Umschlag in den Ofen. Das Geld brennt schlecht.");
    }
    s.purse += s.bribe;
    s.ended = { t: s.t, kind: "deal", text: `Du nimmst die ${s.bribe} Schilling. Der Täter bleibt im Dorf, und er weiß jetzt, dass du käuflich bist. Wer das erfährt, hat dich in der Hand.` };
    s.bribe = null;
    return done(s.ended.text);
  }
  if (action.kind === "drop") {
    s.ended = { t: s.t, kind: "dropped", text: "Du klagst niemanden an. Kein Honorar, der Täter bleibt im Dorf, und dein Ruf sinkt bei allen Lagern." };
    return done(s.ended.text);
  }
  if (action.kind === "accuse") {
    if (!s.known.has(action.who) || !s.evidence.suspects.includes(action.who) || s.dead.has(action.who)) return done("(diese Person kannst du nicht anklagen)");
    const v = hold(s, action.who, action.church);
    // Der Kreisrichter braucht zwei Tage; wer schuldig ist und Zeit hat, flieht vorher.
    if (v.court === "kreisrichter") {
      const t = s.t + 2 * 24 * 60;
      if (v.right && s.deadline < t) {
        advance(s, t, effects);
        const ended = s.ended as CaseEnd | null;
        if (ended !== null) return done(`Du schickst nach dem Kreisrichter. ${ended.text}`);
      } else advance(s, t, effects);
    }
    const text = `${person(s, action.who).name} vor ${COURT_DE[v.court].name}. ${v.story.join(" ")} Urteil: ${v.sentence}`;
    s.ended = { t: s.t, kind: "verdict", text, verdict: v };
    if (v.convicted) {
      s.purse += FEE;
      effects.push(`Die Postkutsche bringt ${FEE} Schilling Honorar vom Kreisrichter.`);
    }
    effects.push(...v.consequences);
    return done(text, action.who);
  }
  if (action.kind === "read") return done(read(s, action.trace, action.reader, effects), action.reader);
  if (action.until === "evening") {
    const ph = phaseOf(s.t);
    if (ph === "evening") return done("(es ist schon Abend)");
    advance(s, nextHour(s.t, 18), effects);
    return done("Du wartest, bis die Lampen angehen.");
  }
  advance(s, nextHour(s.t, 6), effects);
  if (s.ended === null) s.awakeSince = s.t;
  return done("Du schläfst. Hagsend nicht.");
}

export function replayInvestigation(village: VillageState, cast: Cast, bank: Bank, actions: readonly Action[], opts: { runDay?: number; moonAge?: number } = {}): InvestigationState {
  const s = startInvestigation(village, cast, bank, opts);
  for (const a of actions) step(s, a);
  return s;
}

/** Actions for a link: the interrogation's a:/p: plus s:<place>, r:<trace>:<reader>, w:abend, w:schlaf. */
export function encodeInvestigation(actions: readonly Action[]): string {
  const slug = (id: string) => id.replace(/^villager:/, "");
  return actions
    .map((a) => {
      if (a.kind === "ask" || a.kind === "press") return encodeVerhoer([a]);
      if (a.kind === "search") return `s:${a.place}`;
      if (a.kind === "read") return `r:${a.trace}:${slug(a.reader)}`;
      if (a.kind === "accuse") return `k:${slug(a.who)}${a.church ? ":kirche" : ""}`;
      if (a.kind === "drop") return "x:aufgeben";
      if (a.kind === "buy") return `m:${a.gift}`;
      if (a.kind === "pay") return `z:${slug(a.who)}:${a.with.replace(":", "-")}`;
      if (a.kind === "sell") return `v:${a.trace}:${slug(a.to)}`;
      if (a.kind === "bribe") return a.accept ? "b:ja" : "b:nein";
      if (a.kind === "expose") return `e:${slug(a.who)}:${a.sect.replace(/^sect:/, "")}`;
      if (a.kind === "appease") return `g:${a.sect.replace(/^sect:/, "")}`;
      return a.until === "evening" ? "w:abend" : "w:schlaf";
    })
    .join(",");
}

const PLACES: readonly PlaceId[] = ["tatort", "leiche", "nachlass", "taverne", "schuldbuch", "kirchenbuch", "weg", "totennacht"];

export function decodeInvestigation(raw: string, max = 300): Action[] {
  const out: Action[] = [];
  for (const part of raw.split(",").slice(0, max)) {
    if (/^[ap]:/.test(part)) {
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
    const m = /^m:([a-z]{1,20})$/.exec(part);
    if (m !== null) out.push({ kind: "buy", gift: m[1]! });
    const z = /^z:([a-z0-9-]{1,64}):(coin|favour|gossip-[0-9]{1,4}|[a-z]{1,20})$/.exec(part);
    if (z !== null) out.push({ kind: "pay", who: `villager:${z[1]}`, with: z[2]!.replace("-", ":") });
    const v = /^v:([sf][0-9]{1,3}):([a-z0-9-]{1,64})$/.exec(part);
    if (v !== null) out.push({ kind: "sell", trace: v[1]!, to: `villager:${v[2]}` });
    const e = /^e:([a-z0-9-]{1,64}):([a-z0-9_-]{1,64})$/.exec(part);
    if (e !== null) out.push({ kind: "expose", who: `villager:${e[1]}`, sect: `sect:${e[2]}` });
    const g = /^g:([a-z0-9_-]{1,64})$/.exec(part);
    if (g !== null) out.push({ kind: "appease", sect: `sect:${g[1]}` });
    if (part === "b:ja") out.push({ kind: "bribe", accept: true });
    if (part === "b:nein") out.push({ kind: "bribe", accept: false });
    if (part === "w:abend") out.push({ kind: "wait", until: "evening" });
    if (part === "w:schlaf") out.push({ kind: "wait", until: "sleep" });
  }
  return out;
}

export { clockText };
