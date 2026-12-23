import type { Cast, Participant } from "./casting.ts";
import { HOME, nightOf, sawOf } from "./nacht.ts";
import { genusOf, prng, type BondKind, type Genus, type VillageState, type Villager } from "./register.ts";
import { type Bank, type Feeling, type Occasion, type Stance, type Toward, type VictimKind } from "./voice/blocks.ts";
import { nameAs, pickBlock, renderBlock, STRANGER_WORD, timeAs, unstrange, type Facts } from "./voice/voice.ts";

// Reaktion (reaction): how one villager meets one case. Step 1 ("Was") works out what the person
// feels and how they answer each question, from their ties to victim and culprit and what they
// stand to lose. Step 2 ("Wie") turns that into a sentence in their voice (voice/voice.ts).
// The same Edith grieves for her cat, gloats over the priest and lies for Cuthbert.

/** -5 (hated) .. 5 (loved) for the victim; culpritTie the same for the culprit; ownRisk 0..5. */
export type Stake = {
  readonly victimCloseness: number;
  readonly culpritTie: number;
  readonly ownRisk: number;
  /** Severity of an own secret the victim knew (0 = none). Dead victims take it with them. */
  readonly victimKnewSecret: number;
  /** Money or inheritance the case brings. */
  readonly gain: number;
  /** Loss of a close person earlier in this run. */
  readonly grudge: number;
};

export type Answer = {
  readonly occasion: Occasion;
  readonly stance: Stance | null;
  readonly feeling: Feeling;
  readonly blockId: string | null;
  readonly text: string;
  /** true: the claim is true; false: a lie; null: no claim (evading, refusing …). */
  readonly truthful: boolean | null;
  /** Who and what the answer points at, for leverage: the suspect named, the person talked about, the alibi given. */
  readonly about?: AnswerAbout | undefined;
  /** The facts the line was filled with; asking again says the same thing in other words. */
  readonly facts?: Facts | undefined;
  /** about_person: whether the line speaks warmly or coldly of the person (a lie turns it round). */
  readonly toward?: Toward | undefined;
  /** The colour sentence added after the fact, by what it relates to (a place, the tie to a named person). */
  readonly colour?: string | undefined;
};

export type AnswerAbout = { readonly suspect?: string; readonly person?: string; readonly witness?: string; readonly place?: string };

export type Reaction = {
  readonly villager: Villager;
  readonly role: Participant["role"];
  readonly stake: Stake;
  /** What the person shows. */
  readonly feeling: Feeling;
  readonly secondFeeling: Feeling;
  /** What the person really feels; differs only for culprits, and slips through now and then. */
  readonly realFeeling: Feeling;
  /** Questions until "Für dich bin ich fertig", after feeling. */
  readonly patience: number;
  readonly answers: readonly Answer[];
  /** Short readable reasons for the feeling, for the tester. */
  readonly why: readonly string[];
  /** Facts every answer of this person may use (victim, deed, time, heartpieces). */
  readonly base: Facts;
};

export type ReactionContext = {
  readonly village: VillageState;
  readonly cast: Cast;
  readonly bank: Bank;
  /** Shared across a run: which blocks each speaker already used (Wiederholsperre). */
  readonly used: Set<string>;
  /** People who died or vanished earlier in this run. */
  readonly losses?: readonly string[];
  readonly investigatorSurname?: string | undefined;
  /** All standard answers, without stopping at the patience limit (the interrogation keeps its own meter). */
  readonly allAnswers?: boolean | undefined;
  /** Not the first case of the run: the investigator is no stranger in the village any more. */
  readonly laterCase?: boolean | undefined;
};

const POSITIVE: readonly BondKind[] = ["family", "love", "loyalty"];
const clamp5 = (n: number) => Math.max(-5, Math.min(5, n));

function hash(...parts: (string | number)[]): number {
  let h = 2166136261;
  for (const c of parts.join("|")) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Strength of a's tie to b, -5..5, from bonds, feuds, protects and a shared sect. */
export function closeness(a: Villager, b: Villager): number {
  let pos = 0;
  let neg = 0;
  for (const bond of a.bonds) {
    if (bond.to !== b.id) continue;
    if (POSITIVE.includes(bond.kind)) pos = Math.max(pos, bond.strength);
    else if (bond.kind === "complicity") pos = Math.max(pos, Math.ceil(bond.strength / 2));
    else if (bond.kind === "feud") neg = Math.max(neg, bond.strength);
  }
  if (a.protects.some((p) => p.who === b.id)) pos = Math.max(pos, 4);
  if (a.feuds.some((f) => f.with === b.id)) neg = Math.max(neg, 3);
  if (a.sect !== null && a.sect === b.sect) pos = Math.max(pos, 2);
  return clamp5(pos - neg);
}

const bondOf = (a: Villager, b: Villager, kind: BondKind) => a.bonds.find((x) => x.to === b.id && x.kind === kind);

export function stakeOf(ctx: ReactionContext, v: Villager): { stake: Stake; why: string[] } {
  const { village, cast } = ctx;
  const byId = new Map(village.villagers.map((x) => [x.id as string, x]));
  const get = (id: string) => byId.get(id)!;
  const culprits = cast.participants.filter((p) => p.role === "culprit").map((p) => get(p.id));
  const victims = cast.participants.filter((p) => p.role === "victim").map((p) => get(p.id));
  const others = cast.participants.filter((p) => p.id !== v.id).map((p) => get(p.id));
  const why: string[] = [];

  // Nähe zum Opfer. Beim Herzstück: eigenes Herzstück voll, sonst gedämpft über den Besitzer.
  let victimCloseness = 0;
  if (cast.target !== null) {
    const owner = get(cast.target.owner);
    if (owner.id === v.id) {
      victimCloseness = cast.target.heartpiece.strength;
      why.push(`es ist ${cast.target.heartpiece.name}, das eigene Herzstück`);
    } else {
      const c = closeness(v, owner);
      victimCloseness = Math.trunc(c * 0.7);
      if (c >= 3) why.push(`steht ${owner.name} nah`);
      if (c <= -3) why.push(`gönnt ${owner.name} den Schaden`);
    }
  } else {
    for (const x of victims) {
      const c = closeness(v, x);
      if (Math.abs(c) > Math.abs(victimCloseness)) victimCloseness = c;
      if (c >= 3) why.push(`stand ${x.name} nah`);
      if (c <= -3) why.push(`hasste ${x.name}`);
    }
  }

  // Nähe zum Täter (auch wenn die Person nicht weiß, dass er es war).
  let culpritTie = 0;
  for (const c of culprits) {
    if (c.id === v.id) continue;
    const t = closeness(v, c);
    if (Math.abs(t) > Math.abs(culpritTie)) culpritTie = t;
  }

  // Eigenes Risiko.
  let ownRisk = 0;
  const isCulprit = culprits.some((c) => c.id === v.id);
  if (isCulprit) {
    ownRisk = 5;
  } else {
    for (const s of v.secrets.filter((x) => !x.exposed)) {
      // Gefährlich ist nur, wer das Geheimnis kennt und ihr nicht wohlgesonnen ist.
      const holder = others.find((o) => s.knownBy.includes(o.id) && !victims.includes(o) && closeness(v, o) <= 0);
      if (holder !== undefined) {
        ownRisk = Math.max(ownRisk, Math.ceil(s.severity * 0.6));
        why.push(`${holder.name} kennt ein Geheimnis von ihr/ihm und ist im Fall`);
      }
    }
    if (v.sect !== null && cast.mechanism !== "ordinary" && culprits.some((c) => c.sect === v.sect)) {
      ownRisk = Math.max(ownRisk, 3);
      why.push("die eigene Sekte steckt mit drin");
    }
    if (v.hasKilled && v.capableOf.some((c) => c === "murder" || c === "poison")) ownRisk = Math.max(ownRisk, 2);
  }

  // Ein totes Opfer nimmt Geheimnisse mit ins Grab.
  let victimKnewSecret = 0;
  const victimGone = cast.crime === "murder" || cast.crime === "disappearance";
  if (victimGone) {
    for (const s of v.secrets.filter((x) => !x.exposed)) {
      if (victims.some((x) => s.knownBy.includes(x.id))) victimKnewSecret = Math.max(victimKnewSecret, s.severity);
    }
    if (victimKnewSecret > 0) why.push("das Opfer kannte ein Geheimnis von ihr/ihm");
  }

  // Geld und Erbe.
  let gain = 0;
  for (const x of victimGone ? victims : []) {
    const owes = bondOf(v, x, "owes");
    if (owes !== undefined) {
      gain = Math.max(gain, owes.strength);
      why.push(`schuldete ${x.name} etwas, das jetzt keiner mehr eintreibt`);
    }
    const family = bondOf(v, x, "family");
    if (family !== undefined && (v.temperament === "cold" || v.temperament === "sly")) {
      gain = Math.max(gain, family.strength);
      why.push(`erbt von ${x.name}`);
    }
  }

  let grudge = 0;
  for (const id of ctx.losses ?? []) {
    const lost = byId.get(id);
    if (lost !== undefined && closeness(v, lost) >= 3) {
      grudge = Math.max(grudge, 2);
      why.push(`hat ${lost.name} in diesem Run schon verloren`);
    }
  }

  return { stake: { victimCloseness, culpritTie, ownRisk, victimKnewSecret, gain, grudge }, why };
}

/** How strongly each temperament shows a feeling. */
const SHOW: Readonly<Record<Villager["temperament"], Readonly<Partial<Record<Feeling, number>>>>> = {
  soft: { grief: 2, anger: 0.7, glee: 0.6, fear: 1.3, indifference: 0.6 },
  hard: { grief: 0.8, anger: 2, glee: 1.4, fear: 0.7, indifference: 1 },
  cold: { grief: 0.5, anger: 0.8, glee: 1.1, fear: 0.8, indifference: 2, greed: 1.4 },
  sly: { grief: 0.9, anger: 0.8, glee: 2, fear: 1, indifference: 1, greed: 1.6 },
  mad: { grief: 1, anger: 1, glee: 1, fear: 1, indifference: 0.7, madness: 2 },
};

export function feelingScores(v: Villager, s: Stake, mechanism: Cast["mechanism"]): Record<Feeling, number> {
  const k = (f: Feeling) => SHOW[v.temperament][f] ?? 1;
  const close = Math.max(0, s.victimCloseness);
  const hate = Math.max(0, -s.victimCloseness);
  const touched = v.supernatural === "contact" || v.supernatural === "afflicted";
  return {
    grief: (close >= 2 ? close : 0) * k("grief"),
    anger: ((close >= 2 ? close * 0.9 : 0) + s.grudge) * k("anger"),
    glee: (hate >= 2 ? hate : 0) * k("glee"),
    relief: (s.victimKnewSecret * 1.1 + (s.gain > 0 && v.temperament === "soft" ? s.gain : 0)) * k("relief"),
    fear: s.ownRisk * 1.2 * k("fear") + (s.culpritTie >= 3 ? 1.5 : 0),
    greed: (v.temperament === "soft" ? 0 : s.gain * 1.1) * k("greed"),
    indifference: (close < 2 && hate < 2 ? 1.5 : 0.3) * k("indifference"),
    madness: touched ? (v.temperament === "mad" ? 4 : mechanism !== "ordinary" ? 1.8 : 0.5) * k("madness") : 0,
  };
}

function topTwo(scores: Record<Feeling, number>, rng: () => number): [Feeling, Feeling] {
  // Kleiner Zufall bricht Gleichstände und lässt knappe Fälle je Run kippen.
  const ranked = (Object.entries(scores) as [Feeling, number][]).map(([f, n]) => [f, n + rng() * 0.4] as const).sort((a, b) => b[1] - a[1]);
  return [ranked[0]![0], ranked[1]![0]];
}

const CRIME_DE: Readonly<Record<Cast["crime"], string>> = { murder: "der Mord", theft: "der Diebstahl", curse: "der Fluch", disappearance: "das Verschwinden", heartpiece: "die Sache" };
const HARM_DE = { killed: "der Tod", stolen: "der Diebstahl", desecrated: "die Schändung" } as const;
/** Orte, die Leute als Alibi nennen; die Weltkarte braucht jeden davon (check:orte). */
export const ELSEWHERE = ["in der Taverne", "am Bahnhof", "in der Kirche", "auf dem Friedhof", "am Moorrand", "an der Mühle", "im Bett", "auf dem Markt"];

type Ask = { readonly occasion: Occasion; readonly stance: Stance | null; readonly facts: Facts; readonly truthful: boolean | null; readonly about?: AnswerAbout; readonly toward?: Toward | undefined };

function chooseStance(v: Villager, p: Participant, occasion: Occasion, feeling: Feeling, rng: () => number, target?: Villager, culprits: readonly Villager[] = [], lies = false): Stance {
  const motive = p.lie?.motive ?? null;
  if (p.role === "culprit") {
    if (occasion === "whereabouts" || occasion === "own_secret") return "lie";
    if (occasion === "suspicion") return "deflect";
    if (occasion === "about_victim") return feeling === "glee" ? "truth" : rng() < 0.5 ? "feign" : "evade";
    // Über einen Mittäter redet ein Täter schön.
    if (occasion === "about_person" && target !== undefined && culprits.some((c) => c.id === target.id)) return "lie";
  }
  if (occasion === "whereabouts" && lies) return "lie";
  if (motive === "cover" && occasion === "suspicion") return "deflect";
  // Wer jemanden deckt, lobt ihn, wenn man nach ihm fragt.
  if (motive === "cover" && occasion === "about_person" && target !== undefined && culprits.some((c) => c.id === target.id) && closeness(v, target) > 0) return "lie";
  if (motive === "frame" && occasion === "suspicion") return "lie";
  if (motive === "own_secret" && occasion === "own_secret") return "lie";
  // Ein paar Gegenfragen bleiben (Seb mag sie): der Ermittler kann darauf antworten (interrogation.ts, reply).
  if (occasion !== "suspicion" && rng() < (DEFLECT_CHANCE[feeling] ?? 0.04)) return "deflect";
  if (occasion === "own_secret") return rng() < 0.6 ? "refuse" : "evade";
  const r = rng();
  if (occasion === "suspicion") {
    // Das Opfer will den Täter gefunden sehen: es nennt einen Namen, nur große Angst lässt es einmal zögern.
    if (p.role === "victim") return feeling === "fear" && r < 0.2 ? "evade" : "truth";
    if (feeling === "fear" && r < 0.5) return "evade";
    if (feeling === "anger" && r < 0.35) return "refuse";
    if (feeling === "indifference" && r < 0.3) return "feign";
    if (feeling === "madness" && r < 0.35) return "deflect";
    return "truth";
  }
  // Wo warst du, was weißt du über das Opfer, was hältst du von X: die Antwort ist in der Regel
  // eine echte Aussage. Ausweichen bleibt selten, und wer ausweicht, gibt beim Nachhaken nach.
  if (feeling === "fear" && r < 0.25) return "evade";
  if (feeling === "anger" && r < 0.2) return "refuse";
  if (feeling === "indifference" && r < 0.15 && occasion !== "whereabouts" && (target === undefined || Math.abs(closeness(v, target)) <= 1)) return "feign";
  return "truth";
}

/** How often someone answers a question (other than "Wer war es?") with a counter-question. */
const DEFLECT_CHANCE: Partial<Record<Feeling, number>> = { madness: 0.2, glee: 0.1, anger: 0.08 };

/** Extra questions everyone puts up with on top of their own patience. */
export const PATIENCE_BONUS = 2;

/** Stances that give no answer; asking again (Nachhaken) breaks them for people with nothing to hide. */
export const DODGES: readonly Stance[] = ["evade", "refuse", "deflect", "feign"];

/** What the speaker thinks of a person: warm, cold or neutral, from their ties. A lie turns it round. */
export function towardOf(v: Villager, target: Villager, stance: Stance | null): Toward {
  const c = closeness(v, target);
  // Wer mit jemandem in Fehde liegt, redet nicht warm über ihn, auch nicht in der Familie: sonst kam erst die
  // Geschichte vom vorgelesenen Mahnbrief und gleich danach „Mit Clara komm ich zurecht.“ (Seb 2026-12-19).
  const feud = v.feuds.some((f) => f.with === target.id);
  const real: Toward = feud ? "cold" : c >= 2 ? "warm" : c <= -2 ? "cold" : "neutral";
  if (stance !== "lie") return real;
  return real === "warm" ? "cold" : "warm";
}

/**
 * Two victims in one style: „Rhoda und Hodd“ came out when one needed the first name (a Rudge is in the
 * case twice) and the other got the speaker's usual surname. If one is called by first name, both are.
 */
function victimNames(victims: readonly Villager[], callName: (x: Villager) => string): string {
  const called = victims.map(callName);
  if (victims.length > 1 && called.some((c, i) => c === victims[i]!.name.split(/\s+/)[0]))
    return victims.map((x, i) => (called[i] === x.name ? x.name : x.name.split(/\s+/)[0]!)).join(" und ");
  return called.join(" und ");
}

/** Works out the reaction of one participant and lets them answer the standard questions. */
export function react(ctx: ReactionContext, participantId: string): Reaction {
  const { village, cast } = ctx;
  const byId = new Map(village.villagers.map((x) => [x.id as string, x]));
  const v = byId.get(participantId)!;
  const p = cast.participants.find((x) => x.id === participantId)!;
  const rng = prng(hash(cast.caseId, cast.seed, v.id));
  const { stake, why } = stakeOf(ctx, v);

  const isCulprit = p.role === "culprit";
  // Täter zeigen, was ein Unschuldiger mit denselben Bindungen zeigen würde.
  const shownStake = isCulprit ? { ...stake, ownRisk: 0 } : stake;
  const [feeling, secondFeeling] = topTwo(feelingScores(v, shownStake, cast.mechanism), rng);
  const realFeeling: Feeling = isCulprit ? (stake.victimCloseness <= -2 ? "glee" : "fear") : feeling;
  // Seb (2026-12-18): nach vier Fragen Schluss war zu kurz. Jeder hält zwei Fragen mehr aus, mindestens vier.
  const patience = Math.max(4, v.patience + PATIENCE_BONUS + (feeling === "glee" ? 2 : 0) - (feeling === "anger" || feeling === "fear" ? 1 : 0));

  const culprits = cast.participants.filter((x) => x.role === "culprit").map((x) => byId.get(x.id)!);
  const victims = cast.participants.filter((x) => x.role === "victim").map((x) => byId.get(x.id)!);
  const others = cast.participants.filter((x) => x.id !== v.id && x.role !== "victim").map((x) => byId.get(x.id)!);
  const victimKind: VictimKind = cast.target === null ? "human" : cast.target.heartpiece.kind;
  const victimForm: Genus | null = cast.target !== null ? genusOf(cast.target.heartpiece) : victims.length > 1 ? "pl" : victims[0]?.sex ?? null;
  const alive = victimAlive(cast);
  const owner = cast.target === null ? null : byId.get(cast.target.owner)!;
  const surname = ctx.investigatorSurname ?? "Brack";

  // Family by first name: "Ich war bei Nettleby" from a Nettleby reads like his own house.
  const lastName = (n: string) => n.split(/\s+/).at(-1);
  // Also when someone else in the case shares the surname: „Mein Verdacht ist Twigg“ when the victim is a Twigg too (Seb 2026-12-19).
  const inCase = cast.participants.map((x) => byId.get(x.id)!).filter((x) => x !== undefined);
  const callName = (x: Villager) =>
    lastName(x.name) === lastName(v.name) || inCase.some((y) => y.id !== x.id && lastName(y.name) === lastName(x.name)) ? x.name.split(/\s+/)[0]! : nameAs(v, x.name);
  // Fakten, die diese Person kennt oder behauptet.
  // Die Tatzeit aus der Meldung: vorher sagte jemand „gegen elf“, obwohl es zwischen zwei und vier passiert war.
  const night = nightOf(village, cast);
  const minutes = (night.hour * 60 + (hash(cast.caseId, "zeit") % 120)) % (24 * 60);
  const base: Facts = {
    Opfer: cast.target !== null ? cast.target.heartpiece.name : victimNames(victims, callName),
    Tat: cast.target !== null ? HARM_DE[cast.target.harm] : CRIME_DE[cast.crime],
    Zeit: timeAs(v, minutes),
    // Wie die anderen Namen: Florence Cripps sagt über den Glaser Elijah Cripps nicht „vor Cripps“.
    ...(owner !== null && owner.id !== v.id ? { Besitzer: callName(owner) } : {}),
    ...(v.heartpieces[0] !== undefined ? { Herzstueck: v.heartpieces[0].name } : {}),
  };
  // Wen er selbst in dieser Nacht bei sich hatte oder unter Leuten sah, den verdächtigt er nicht: Miles Prowse sagte
  // „Polly war bei mir, die ganze Nacht“ und gleich darauf „Ich würd Polly verdächtigen“ (Lauf 731904).
  const vouched = new Set([...sawOf(night, v.id).filter((x) => x.t.kind === "there").map((x) => x.who), ...[...night.stays].filter(([, x]) => x.claim === `with:${v.id}`).map(([id]) => id)]);
  const mine = night.stays.get(v.id)?.claim ?? HOME;
  if (mine.startsWith("with:")) vouched.add(mine.slice(5));
  const open = others.filter((o) => !vouched.has(o.id));
  // A feud the person can tell in their own words comes first: they name whom they really fight with.
  const feudFoe = open.find((o) => !culprits.includes(o) && v.feuds.some((f) => f.with === o.id && f.said !== undefined));
  const enemy = feudFoe ?? open.find((o) => closeness(v, o) <= -3 && !culprits.includes(o)) ?? open.find((o) => closeness(v, o) < 0);
  const knowsCulpritSecret = culprits.find((c) => c.id !== v.id && !vouched.has(c.id) && c.secrets.some((s) => s.knownBy.includes(v.id)));
  // Wer nachts jemanden draußen getroffen hat, verdächtigt oft den, und nicht irgendwen.
  const outside = sawOf(night, v.id).find((x) => x.t.kind === "outside" && x.who !== v.id && others.some((o) => o.id === x.who));
  const metOutside = outside !== undefined && hash(cast.caseId, cast.seed, v.id, "draussen") % 100 < 60 ? byId.get(outside.who) : undefined;
  // Index on the filtered list: with several culprits the old index on all others could miss (Auftrag 06).
  const pickOther = () => {
    const free = open.filter((o) => !culprits.includes(o) || !isCulprit);
    const pool = free.length > 0 ? free : others.filter((o) => !culprits.includes(o) || !isCulprit);
    return pool[Math.floor(rng() * pool.length)];
  };

  const facts = (occasion: Occasion, stance: Stance): { f: Facts; about: AnswerAbout } => {
    const f: Facts = { ...base };
    const about: { suspect?: string; person?: string; witness?: string; place?: string } = {};
    if (occasion === "whereabouts") {
      // Wo die Person war oder gewesen sein will, steht in der Tatnacht (nacht.ts): dort kann ihr jemand widersprechen.
      const stay = night.stays.get(v.id);
      const claim = stay?.claim ?? HOME;
      const at = claim.startsWith("with:") ? byId.get(claim.slice(5)) : undefined;
      f.Ort = at !== undefined ? `bei ${callName(at)}` : claim === HOME && hash(cast.caseId, v.id, "bett") % 4 === 0 ? "im Bett" : claim;
      about.place = claim;
      const witness = stay?.witness !== undefined ? byId.get(stay.witness) : undefined;
      if (witness !== undefined) {
        f.Zeuge = callName(witness);
        about.witness = witness.id;
      }
    }
    if (occasion === "suspicion") {
      const target =
        stance === "truth" ? (knowsCulpritSecret ?? metOutside ?? enemy ?? pickOther()) : stance === "lie" || stance === "deflect" ? (enemy ?? pickOther()) : undefined;
      if (target !== undefined && target.id !== v.id) {
        f.Verdaechtiger = callName(target);
        about.suspect = target.id;
      }
    }
    if (stance === "deflect" && f.Verdaechtiger === undefined) {
      const target = enemy ?? pickOther();
      if (target !== undefined && target.id !== v.id) {
        f.Verdaechtiger = callName(target);
        about.suspect = target.id;
      }
    }
    if (occasion === "about_person") {
      const ranked = [...others].sort((a, b) => Math.abs(closeness(v, b)) - Math.abs(closeness(v, a)));
      if (ranked[0] !== undefined) {
        f.Person = callName(ranked[0]);
        about.person = ranked[0].id;
      }
    }
    return { f, about };
  };

  const asks: Ask[] = [];
  const victimSpeaks = p.role !== "victim" || cast.crime === "theft" || cast.crime === "curse" || cast.crime === "heartpiece";
  if (victimSpeaks) {
    if (owner !== null && owner.id === v.id) asks.push({ occasion: "heartpiece_lost", stance: null, facts: base, truthful: null });
    asks.push({ occasion: "greeting", stance: null, facts: base, truthful: null });
    for (const occasion of ["whereabouts", "about_victim", "suspicion", "about_person", "own_secret"] as const) {
      // Das Opfer fragt man nicht nach dem Opfer; wer sein Herzstück verloren hat, erzählt, was passiert ist (heartpiece_lost).
      if (occasion === "about_victim" && p.role === "victim") continue;
      const target = occasion === "about_person" ? [...others].sort((a, b) => Math.abs(closeness(v, b)) - Math.abs(closeness(v, a)))[0] : undefined;
      const stance = chooseStance(v, p, occasion, feeling, rng, target, culprits, night.stays.get(v.id)?.lies ?? false);
      const { f, about } = facts(occasion, stance);
      const toward = target !== undefined ? towardOf(v, target, stance) : undefined;
      asks.push({ occasion, stance, facts: f, about, toward, truthful: stance === "truth" ? true : stance === "lie" ? false : null });
    }
  }

  const answers: Answer[] = [];
  let questions = 0;
  for (const a of asks) {
    if (a.stance !== null) questions++;
    if (questions > patience && ctx.allAnswers !== true) {
      answers.push({ ...speak(ctx, v, "out_of_patience", null, feeling, base, { victimKind, victimForm, alive }, rng, surname, null), facts: base });
      break;
    }
    // Täter verraten sich ab und zu: das echte Gefühl rutscht durch.
    const shown = isCulprit && a.stance !== null && rng() < 0.15 ? realFeeling : feeling;
    // Lügen bleiben stabil: die Standardlüge wird wörtlich wiederholt.
    if (a.occasion === "own_secret" && a.stance === "lie") {
      // Wem die Person die Lüge schon in einem früheren Fall erzählt hat, dem erzählt sie sie mit dem anderen Anfang.
      const first = lieAnswer(v, rng);
      // Der gemerkte Text trägt oft einen Vorsatz („Ach, das alte Lied. …“): darum enthält, nicht gleich (Seed 3606, Gilbert Haxby).
      // Auch der Anfang wird ausgetauscht („Da gibt’s nicht viel zu erzählen.“ → „Ach, das alte Lied.“): verglichen wird der Rest.
      const body = (x: string) => x.split(/(?<=[.!?])\s+/).slice(1).join(" ") || x;
      const told = (x: string) => [...ctx.used].some((k) => k.startsWith(`luege|${v.id}|`) && k.includes(body(x)));
      const other = [...lieOpeners(v.standingLie.answers ?? []), ...(v.standingLie.answers ?? [])].find((x) => x !== first && !told(x));
      const text = told(first) && other !== undefined ? other : first;
      answers.push({ occasion: a.occasion, stance: "lie", feeling: shown, blockId: "standardluege", text, truthful: false });
      continue;
    }
    // Eine Begrüßung, die das Opfer bloß mit „sie“ oder „ihn“ meint („Hast du sie jetzt oder nicht?“, „Er schwebt wohl
    // noch.“), versteht nur, wer selbst den Verlust hat. Alle anderen grüßen ohne solche Sätze.
    const form = a.occasion === "greeting" && p.role !== "victim" ? null : victimForm;
    const said = speak(ctx, v, a.occasion, a.stance, shown, a.facts, { victimKind, victimForm: form, alive }, rng, surname, a.truthful, a.toward);
    answers.push({ ...said, ...(a.occasion === "greeting" ? { text: clipGreeting(said.text) } : {}), about: a.about, facts: a.facts });
  }

  return { villager: v, role: p.role, stake, feeling, secondFeeling, realFeeling, patience, answers, why, base };
}

/** A greeting holds at most this many characters: whole sentences up to it, at least one (Seb 2026-12-21: short and clear). */
export const GREETING_MAX = 110;

export function clipGreeting(text: string): string {
  if (text.length <= GREETING_MAX) return text;
  const parts = text.match(/[^.!?…]+[.!?…]+[“”"»]*\s*/g)?.map((x) => x.trim()) ?? [text];
  let out = parts[0] ?? text;
  for (const p of parts.slice(1)) {
    if (`${out} ${p}`.length > GREETING_MAX) break;
    out = `${out} ${p}`;
  }
  return out;
}

/**
 * "Was hältst du von …?" about any other person of the case, not only the one the person would
 * name on their own. Same feeling and the same stance rules as the standard answers; whether a
 * truthful answer hints at a secret is decided by the interrogation (who knows what).
 */
export function opinionOf(ctx: ReactionContext, r: Reaction, targetId: string, rng: () => number): Answer | null {
  const { village, cast } = ctx;
  const v = r.villager;
  const target = village.villagers.find((x) => x.id === targetId);
  const p = cast.participants.find((x) => x.id === v.id);
  if (target === undefined || p === undefined || target.id === v.id) return null;
  const culprits = cast.participants.filter((x) => x.role === "culprit").map((x) => village.villagers.find((y) => y.id === x.id)!);
  const stance = chooseStance(v, p, "about_person", r.feeling, rng, target, culprits);
  const last = (n: string) => n.split(/\s+/).at(-1);
  const shared = last(target.name) === last(v.name) || cast.participants.some((x) => x.id !== target.id && last(village.villagers.find((y) => y.id === x.id)?.name ?? "") === last(target.name));
  const facts: Facts = { ...r.base, Person: shared ? target.name.split(/\s+/)[0]! : nameAs(v, target.name) };
  const a = speak(ctx, v, "about_person", stance, r.feeling, facts, victimOf(village, cast), rng, ctx.investigatorSurname ?? "Brack", stance === "truth" ? true : stance === "lie" ? false : null, towardOf(v, target, stance));
  return { ...a, about: { person: target.id }, facts };
}

/**
 * The standing lie as an answer to „Was verschweigst du?“. First ask: mostly the third written answer
 * (the „Verschweigen? …“ line, which says plainly what the person claims), sometimes the second (in the
 * person's voice). The first written answer repeats the bare claim behind „Nichts.“ and read as a riddle
 * (Seb 2026-12-19: „schwammig“), so it only comes when asked again. Asked again (`not` = what was
 * said): any other one. With fewer than three answers: one of the first two; without any, the bare claim.
 */
export const LIE_OPENERS = 2;
/** The answers a first ask can give, the likelier one first. */
export function lieOpeners(all: readonly string[]): readonly string[] {
  return all.length >= 3 ? [all[2]!, all[1]!] : all.slice(0, LIE_OPENERS);
}
export function lieAnswer(v: Villager, rng: () => number, not?: string): string {
  const all = v.standingLie.answers ?? [];
  if (not === undefined && all.length >= 3) return rng() < 0.7 ? all[2]! : all[1]!;
  const pool = not === undefined ? lieOpeners(all) : all.filter((x) => x !== not);
  if (pool.length === 0) return all[0] ?? v.standingLie.claim;
  return pool[Math.floor(rng() * pool.length)]!;
}

/**
 * The same answer again in other words (Nachhaken): same occasion, stance, feeling and facts, a
 * fresh block. With `to` the person answers in another stance: "truth" when they stop dodging (see canGiveIn).
 */
export function rephrase(ctx: ReactionContext, v: Villager, a: Answer, rng: () => number, to?: Stance, towardAs?: Toward): Answer {
  // Die Standardlüge bleibt dieselbe Lüge; mit geschriebenen Antworten in anderen Worten, sonst wörtlich.
  if (a.blockId === "standardluege") return (v.standingLie.answers?.length ?? 0) > 1 ? { ...a, text: lieAnswer(v, rng, a.text) } : a;
  if (a.facts === undefined) return a;
  if (to === "lie" && a.occasion === "own_secret") return { ...a, stance: "lie", truthful: false, blockId: "standardluege", text: lieAnswer(v, rng) };
  const target = a.about?.person !== undefined ? ctx.village.villagers.find((x) => x.id === a.about!.person) : undefined;
  const stance: Stance | null = to ?? a.stance;
  const truthful = to === undefined ? a.truthful : to === "truth" ? true : to === "lie" ? false : null;
  const toward = towardAs ?? (target !== undefined ? towardOf(v, target, stance) : a.toward);
  const again = speak(ctx, v, a.occasion, stance, a.feeling, a.facts, victimOf(ctx.village, ctx.cast), rng, ctx.investigatorSurname ?? "Brack", truthful, toward);
  return again.blockId === null ? a : { ...a, stance, truthful, toward, blockId: again.blockId, text: again.text };
}

/**
 * Whether asking again makes the person give up dodging: only for a dodge (not a lie), only for the
 * questions whose facts do not hang on the stance, and never for a culprit or someone with a reason
 * to lie about it.
 */
export function canGiveIn(ctx: ReactionContext, who: string, a: Answer): boolean {
  if (a.stance === null || !DODGES.includes(a.stance)) return false;
  if (a.occasion !== "whereabouts" && a.occasion !== "about_victim" && a.occasion !== "about_person") return false;
  const p = ctx.cast.participants.find((x) => x.id === who);
  if (p === undefined || p.role === "culprit") return false;
  const motive = p.lie?.motive ?? null;
  // Übers Alibi gibt nach, wer die Wahrheit zu sagen hat; ein Geheimnis allein hält niemanden mehr davon ab.
  if (motive === "cover" || (a.occasion === "whereabouts" && nightOf(ctx.village, ctx.cast).stays.get(who)?.lies === true)) return false;
  return true;
}

export type Victim = { readonly victimKind: VictimKind; readonly victimForm: Genus | null; readonly secret?: string | undefined; readonly alive?: boolean };

/** Theft and curse leave a human victim alive: then no line may talk of them as dead (Seb 2026-12-19). */
export function victimAlive(cast: Cast): boolean {
  return cast.target === null && (cast.crime === "theft" || cast.crime === "curse");
}

/** The victim of a cast as the text blocks see it. */
export function victimOf(village: VillageState, cast: Cast): Victim {
  if (cast.target !== null) return { victimKind: cast.target.heartpiece.kind, victimForm: genusOf(cast.target.heartpiece) };
  const victims = cast.participants.filter((p) => p.role === "victim").map((p) => village.villagers.find((x) => x.id === p.id)!);
  return { victimKind: "human", victimForm: victims.length > 1 ? "pl" : (victims[0]?.sex ?? null), alive: victimAlive(cast) };
}

/** Says one line outside the standard questions (pressure, exposed secret, end of patience). */
export function say(ctx: ReactionContext, v: Villager, occasion: Occasion, stance: Stance | string | null, feeling: Feeling, facts: Facts, victim: Victim, rng: () => number): Answer {
  return speak(ctx, v, occasion, stance as Stance | null, feeling, facts, victim, rng, ctx.investigatorSurname ?? "Brack", null);
}

function speak(ctx: ReactionContext, v: Villager, occasion: Occasion, stance: Stance | null, feeling: Feeling, facts: Facts, victim: Victim, rng: () => number, surname: string, truthful: boolean | null, toward?: Toward): Answer {
  // Eine Gegenfrage muss eine Frage sein, damit der Ermittler darauf antworten kann.
  const question = stance === "deflect" && occasion !== "suspicion";
  const query = (f: Feeling) => ({ occasion, feeling: f, stance: stance ?? "*", victimKind: victim.victimKind, victimForm: victim.victimForm, secret: victim.secret, toward, question, alive: victim.alive === true });
  // Wer wirr ist, beantwortet die Frage trotzdem klar; das Wirre ist nur Beigeschmack. Vorher kam auf „Wie stehst du
  // zu Abel?“ bloß „Für Abel heb ich den hellen Traum auf.“ (Seb 2026-12-19, Screenshot Sidney Yarrow).
  const clear = feeling === "madness" && FACT_OCCASIONS.includes(occasion) && (stance === "truth" || stance === "lie");
  const draw = () => (clear ? pickBlock(ctx.bank, query(CLEAR_FEELING), v, facts, ctx.used, rng) : null) ?? pickBlock(ctx.bank, query(feeling), v, facts, ctx.used, rng);
  let block = draw();
  // Über die eigene Schwester nicht „Wenn’s um Rose geht, kann ich dir bisher nur den Namen …“ (Seed 37xx, Minnie Rawdon).
  if (occasion === "about_person" && kinOf(ctx, v, facts.Person))
    for (let i = 0; i < 6 && block !== null && STRANGER.test(renderBlock(block, v, facts, () => 0, surname, new Set())); i++) block = draw() ?? block;
  const t = toward !== undefined ? { toward } : {};
  if (block === null) return { occasion, stance, feeling, blockId: null, text: `[kein Baustein für ${occasion} / ${feeling} / ${stance ?? "*"}]`, truthful, ...t };
  if (ctx.laterCase === true)
    for (let i = 0; i < 6 && block !== null && STRANGER_WORD.test(unstrange(renderBlock(block, v, facts, () => 0, surname, new Set()))); i++) block = draw() ?? block;
  let text = plain(renderBlock(block, v, facts, rng, surname, ctx.used), occasion, stance, facts, block.id);
  if (ctx.laterCase === true) text = unstrange(text);
  let shown: Feeling = feeling;
  if (clear && block.feeling !== "madness" && rng() < MAD_FLAVOUR) {
    const mad = pickBlock(ctx.bank, query("madness"), v, facts, ctx.used, rng);
    // Nicht der erste Satz einer wirren Antwort: der trägt oft selbst eine Aussage („Ich hab Sally gern um mich gehabt.“)
    // und widersprach dann der klaren („Ich hatte mit ihr kaum zu tun.“). Ein Satz ohne Namen und Ort, keine Frage.
    const values = Object.values(facts).filter((x): x is string => typeof x === "string" && x.length > 2).flatMap((x) => [x, ...x.split(/\s+/).filter((w) => w.length > 3)]);
    const sentences = mad === null ? [] : (renderBlock(mad, v, facts, rng, surname, ctx.used).match(/[^.!?…]+[.!…]+/g) ?? []).map((x) => x.trim());
    const first = sentences.slice(mad !== null && (mad.stance === "truth" || mad.stance === "lie") ? 1 : 0).find((x) => !values.some((f) => x.includes(f)) && !/\b(ich|mir|mich)\b.*\b(gern|mochte|mag|hass|kannte)\w*/i.test(x)) ?? "";
    if (first.length > 0 && first.length <= 60) text = `${text} ${first}`;
    else shown = block.feeling === "*" ? CLEAR_FEELING : block.feeling;
  } else if (clear && block.feeling !== "madness") shown = block.feeling === "*" ? CLEAR_FEELING : block.feeling;
  // Ohne wirren Beigeschmack zeigt die Antwort auch kein wirres Gefühl: sonst geht der Ermittler auf Spuk ein, den keiner sah.
  return { occasion, stance, feeling: shown, blockId: block.id, text, truthful, ...t };
}

/** Lines that say the speaker barely knows the person asked about. */
const STRANGER = /\bkaum\b|kenn ich nur|nie begegnet|Keine Ahnung, was .* für|nur vom Sehen|von weitem|noch nicht aus|vorläufig ein Name|bisher nur|nur über den Schalter|nur den Namen|weiß ich noch nicht viel|Viel weiß ich über .* noch nicht/i;

/** Whether the person named is close kin or a lover of the speaker. */
function kinOf(ctx: ReactionContext, v: Villager, name: string | undefined): boolean {
  if (name === undefined) return false;
  return v.bonds.some((b) => {
    const full = ctx.village.villagers.find((x) => x.id === b.to)?.name ?? "";
    return (b.kind === "family" || b.kind === "love") && b.strength >= 3 && (full === name || full.split(/\s+/)[0] === name);
  });
}

/** Feeling whose lines a confused person answers with, and how often a confused sentence follows as flavour. */
const CLEAR_FEELING: Feeling = "indifference";
export const MAD_FLAVOUR = 0.5;

/** Occasions where an answer states a fact (a place, a name, an opinion of someone). */
const FACT_OCCASIONS: readonly Occasion[] = ["whereabouts", "suspicion", "about_person", "about_victim"];

/** Share of fact answers that keep one colour sentence after the fact. */
export const COLOUR_SHARE = 0.35;

/** The fact a cut answer must keep, by question. */
const KEY_FACT: Partial<Record<Occasion, keyof Facts>> = { whereabouts: "Ort", suspicion: "Verdaechtiger", about_person: "Person", about_victim: "Opfer" };

/**
 * Keeps an answer to the point (Seb 2026-12-19, „ich kann das nicht lesen“): most bank lines say the
 * fact and then add a colour sentence that answers nothing („Ich war zu Hause. Brüll’s mir zurück,
 * Weißhand, damit ich hör, was du verstanden hast.“). Strung together, every answer ended on a non
 * sequitur. Now the answer ends with the sentence that carries the fact; one in three keeps one more.
 */
function plain(text: string, occasion: Occasion, stance: Stance | null, facts: Facts, id: string): string {
  if (!FACT_OCCASIONS.includes(occasion) || (stance !== "truth" && stance !== "lie")) return text;
  const sentences = text.match(/[^.!?…]+[.!?…]+[“”"»]*\s*/g)?.map((x) => x.trim()) ?? [text];
  if (sentences.length < 2) return text;
  const values = Object.values(facts).filter((x): x is string => typeof x === "string" && x.length > 2).flatMap((x) => [x, ...x.split(/\s+/).filter((w) => w.length > 3)]);
  // Erst der Satz mit der eigentlichen Aussage: „Ich zitter bloß um Eldred, um mich nicht! Ich war am Bahnhof!“
  // wurde nach dem Zeugen-Satz gekappt, und Brack antwortete „Am Bahnhof, merk ich mir“ auf etwas Ungesagtes.
  const key = facts[KEY_FACT[occasion] ?? "Ort"];
  const keyAt = key !== undefined && key.length > 2 ? sentences.findIndex((x) => x.toLowerCase().includes(key.toLowerCase())) : -1;
  const at = keyAt >= 0 ? keyAt : sentences.findIndex((x) => values.some((f) => x.includes(f)));
  if (at < 0) return text;
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let keep = ((h >>> 0) % 1000) / 1000 < COLOUR_SHARE ? at + 2 : at + 1;
  // Ein Echo („Taube Beileid?“) oder ein Halbsatz ist noch keine Antwort: dann den nächsten Satz dazu.
  const echo = (x: string) => /\?[“”"»]*$/.test(x);
  while (keep < sentences.length && (echo(sentences[keep - 1]!) || sentences.slice(0, keep).join(" ").length < 30)) keep++;
  // Nach einem Echo muss noch etwas Eigenes kommen, nicht nur ein Vorspann („Victor? Ich weiß, es klingt nicht nett.“).
  let lastEcho = -1;
  sentences.slice(0, keep).forEach((x, i) => {
    if (echo(x)) lastEcho = i;
  });
  while (lastEcho >= 0 && keep < sentences.length && sentences.slice(lastEcho + 1, keep).join(" ").length < 40) keep++;
  return sentences.slice(0, keep).join(" ");
}
