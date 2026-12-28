import { SECT_ENEMIES } from "./sects.ts";
import { prng, type Capability, type Heartpiece, type VillageState, type Villager, type VillagerId } from "./register.ts";

// Besetzung (casting): draws the people of one case from the village register. Deterministic
// per seed. It decides who did it, who suffers, who else is involved and why each of them would
// lie. Turning a cast into a playable case package (truth, knowledge, dialogue rules) is the
// next step and not done here.

/** heartpiece: an animal is killed, an object stolen or a place desecrated (Herzstück-Fall). */
export const CRIMES = ["murder", "theft", "curse", "disappearance", "heartpiece"] as const;
export type Crime = (typeof CRIMES)[number];
/** Same three values as the case solution's mechanism. */
export const MECHANISMS = ["ordinary", "mixed", "supernatural"] as const;

/** How often a case has one anchor figure (priest, constable …) among the involved. */
export const ANCHOR_CHANCE = 0.25;
export type Mechanism = (typeof MECHANISMS)[number];

/** Why the culprit did it. "chance" is a victim without any tie, picked by opportunity. */
export const MOTIVES = ["feud", "silence", "debt", "family", "love", "complicity", "shield", "sect", "faction", "chance"] as const;
export type Motive = (typeof MOTIVES)[number];
/** Share of each motive among those that fit; feud and silence have the best stories in the register. */
const MOTIVE_WEIGHT: Readonly<Record<Motive, number>> = { feud: 1.5, silence: 1.2, debt: 1.2, family: 0.7, love: 1, complicity: 0.8, shield: 1, sect: 0.6, faction: 0.5, chance: 0.3 };

/** What earlier cases of the run already used, so this one looks different. */
export type Past = { readonly features: readonly string[]; readonly places: readonly string[]; /** Cases of the run before this one. */ readonly cases?: number };

export type CulpritRole = "direct_actor" | "planner" | "facilitator";

export type LieMotive = "culprit" | "cover" | "frame" | "own_secret";
export type Participant = {
  readonly id: VillagerId;
  readonly role: "culprit" | "victim" | "involved";
  readonly culpritRole?: CulpritRole;
  /** Why this person is in the case: ties to culprit and victim from the register. */
  readonly ties: readonly string[];
  /** Why this person will lie in this case, or null for someone who tells the truth. */
  readonly lie: { readonly motive: LieMotive; readonly reason: string } | null;
};

export type HeartpieceHarm = "killed" | "stolen" | "desecrated";
/** The target of a heartpiece case. The owner is the victim and speaks. */
export type HeartpieceTarget = { readonly owner: VillagerId; readonly heartpiece: Heartpiece; readonly harm: HeartpieceHarm };

export type CastOptions = {
  /** People who may not be culprits here (already culprits earlier in the run). */
  readonly excludeCulprits?: ReadonlySet<string>;
  /** Heartpieces already hit in this run, as "villagerId#heartpieceId". */
  readonly excludeHeartpieces?: ReadonlySet<string>;
  /** Crimes this case may have; default all. */
  readonly crimes?: readonly Crime[];
  /** How many cases of the run each person was already in: those come up less often. */
  readonly seen?: ReadonlyMap<string, number>;
  readonly past?: Past;
  readonly caseId?: string;
};

export type Cast = {
  readonly caseId: string;
  readonly seed: number;
  readonly crime: Crime;
  readonly mechanism: Mechanism;
  /** Only for crime "heartpiece". */
  readonly target: HeartpieceTarget | null;
  /** A crime that looks like a curse but is a human act (falscher Spuk). */
  readonly fakeHaunting: boolean;
  readonly participants: readonly Participant[];
  /** Why the culprit did it; the player learns the reason after a right verdict. */
  readonly motive: { readonly kind: Motive; readonly reason: string };
  readonly past?: Past;
  /** Pairs that quarrel instead of answering when questioned together. */
  readonly forbiddenPairs: readonly (readonly [VillagerId, VillagerId])[];
  readonly liarShare: number;
  /** Rule violations of this cast (for example too few liars); empty when it holds. */
  readonly problems: readonly string[];
};

export type CastResult = { readonly ok: true; readonly cast: Cast } | { readonly ok: false; readonly reason: string };

const NEEDS: Readonly<Record<Crime, readonly Capability[]>> = {
  murder: ["murder"],
  theft: ["theft"],
  curse: ["curse"],
  disappearance: ["murder", "curse"],
  heartpiece: [],
};

const HARM: Readonly<Record<Heartpiece["kind"], HeartpieceHarm>> = { animal: "killed", object: "stolen", place: "desecrated" };
const HEARTPIECE_NEEDS: Readonly<Record<Heartpiece["kind"], readonly Capability[]>> = {
  animal: ["murder", "poison", "curse"],
  object: ["theft"],
  place: ["arson", "curse", "theft", "murder"],
};

const touchesSupernatural = (v: Villager): boolean => v.supernatural === "contact" || v.supernatural === "afflicted" || v.capableOf.includes("curse");

function canCommit(v: Villager, crime: Crime, mechanism: Mechanism, hp?: Heartpiece): boolean {
  const needs = crime === "heartpiece" ? (hp === undefined ? [] : HEARTPIECE_NEEDS[hp.kind]) : NEEDS[crime];
  if (!needs.some((c) => v.capableOf.includes(c))) return false;
  // Behind almost every supernatural act stands a human who used it.
  // A mixed one needs no gift of one's own: a sect has its rites and its helpers.
  if (mechanism === "supernatural" && !touchesSupernatural(v)) return false;
  if (mechanism === "mixed" && !touchesSupernatural(v) && v.sect === null) return false;
  return true;
}

function weighted<T>(rng: () => number, items: readonly (readonly [T, number])[]): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [item, w] of items) {
    r -= w;
    if (r < 0) return item;
  }
  return items[items.length - 1]![0];
}

const hates = (a: Villager, b: Villager): boolean => a.feuds.some((f) => f.with === b.id);
const covers = (a: Villager, b: Villager): boolean => a.protects.some((p) => p.who === b.id);
const knowsSecretOf = (a: Villager, b: Villager): boolean => b.secrets.some((s) => s.knownBy.includes(a.id));

/** Ties of v to the people already chosen, as short readable reasons. */
function tiesOf(v: Villager, culprits: readonly Villager[], victims: readonly Villager[]): string[] {
  const out: string[] = [];
  for (const c of culprits) {
    if (c.id === v.id) continue;
    if (covers(v, c)) out.push(`deckt ${c.name}`);
    if (hates(v, c)) out.push(`hasst ${c.name}`);
    if (knowsSecretOf(v, c)) out.push(`kennt ein Geheimnis von ${c.name}`);
  }
  for (const x of victims) {
    if (x.id === v.id) continue;
    if (hates(v, x)) out.push(`hasste ${x.name}`);
    if (covers(v, x)) out.push(`deckte ${x.name}`);
    if (hates(x, v)) out.push(`wurde von ${x.name} gehasst`);
  }
  return out;
}

/** Why `a` would do something to `b`, as far as the register knows: every motive that fits, with its reason. */
export function motivesOf(village: VillageState, a: Villager, b: Villager): { readonly kind: Motive; readonly reason: string }[] {
  const out: { kind: Motive; reason: string }[] = [];
  const own = a.feuds.find((f) => f.with === b.id);
  const theirs = b.feuds.find((f) => f.with === a.id);
  if (own !== undefined) out.push({ kind: "feud", reason: `${a.name} lag mit ${b.name} im Streit. ${own.cause}` });
  else if (theirs !== undefined) out.push({ kind: "feud", reason: `${b.name} lag mit ${a.name} im Streit. ${theirs.cause}` });
  const secret = a.secrets.filter((s) => !s.exposed && s.severity >= 3 && s.knownBy.includes(b.id)).sort((x, y) => y.severity - x.severity)[0];
  if (secret !== undefined) out.push({ kind: "silence", reason: `${b.name} wusste zu viel über ${a.name}: „${secret.text}“` });
  const bond = (...kinds: readonly string[]) => a.bonds.find((x) => x.to === b.id && kinds.includes(x.kind));
  const debt = bond("owes", "owed");
  if (debt !== undefined) out.push({ kind: "debt", reason: `Zwischen ${a.name} und ${b.name} war eine Schuld offen. ${debt.note}` });
  const family = bond("family");
  if (family !== undefined) out.push({ kind: "family", reason: `${a.name} und ${b.name} sind eine Familie, und das hat nicht geholfen. ${family.note}` });
  const love = bond("love", "loyalty");
  if (love !== undefined) out.push({ kind: "love", reason: `${a.name} und ${b.name} standen sich nah. Nah genug, um enttäuscht zu werden. ${love.note}` });
  const shared = bond("complicity");
  if (shared !== undefined) out.push({ kind: "complicity", reason: `${a.name} und ${b.name} hatten eine gemeinsame Sache, und einer von beiden wollte aussteigen. ${shared.note}` });
  const ward = a.protects.find((p) => p.who !== b.id && b.feuds.some((f) => f.with === p.who));
  if (ward !== undefined) {
    const name = village.villagers.find((v) => v.id === ward.who)?.name;
    if (name !== undefined) out.push({ kind: "shield", reason: `${b.name} hatte es auf ${name} abgesehen, und ${name} steht unter dem Schutz von ${a.name}. ${ward.why}` });
  }
  if (a.sect !== null && b.sect !== null && (SECT_ENEMIES[a.sect] ?? []).includes(b.sect)) out.push({ kind: "sect", reason: `${a.name} gehört zu „${sectName(village, a.sect)}“, ${b.name} zu „${sectName(village, b.sect)}“. Die beiden vertragen sich nicht.` });
  const camp = village.factions.find((f) => f.id === a.faction);
  if (camp !== undefined && camp.hates === b.faction) out.push({ kind: "faction", reason: `Alter Hass zwischen den Lagern. ${camp.hatesWhy}` });
  return out;
}
const sectName = (village: VillageState, id: string) => village.sects.find((s) => s.id === id)?.name ?? id;
const CHANCE = (b: Villager) => ({ kind: "chance" as const, reason: `Es hätte jeden treffen können. ${b.name} war nur zur falschen Zeit am falschen Ort.` });

/** How likely each crime is by mechanism: a curse is never ordinary and a theft never purely supernatural. */
const CRIME_WEIGHT: Readonly<Record<Mechanism, Readonly<Record<Crime, number>>>> = {
  ordinary: { murder: 1, theft: 1.6, curse: 0, disappearance: 1, heartpiece: 1 },
  mixed: { murder: 1, theft: 1, curse: 0.8, disappearance: 1, heartpiece: 1 },
  supernatural: { murder: 0.8, theft: 0, curse: 1.2, disappearance: 0.9, heartpiece: 1 },
};

/** Weight of someone who was already in earlier cases of the run. */
const SEEN = [1, 0.5, 0.15] as const;

/** Extra weight for someone who feuds with a person already in the case. */
export const FEUD_PULL = 1;

export function castCase(village: VillageState, seed: number, opts: CastOptions = {}): CastResult {
  const rng = prng(seed);
  const alive = village.villagers.filter((v) => v.status === "alive");
  const culpritPool = alive.filter((v) => v.tier !== "anchor" && v.age >= 14 && !(opts.excludeCulprits?.has(v.id) ?? false));
  const allowed = opts.crimes ?? CRIMES;

  // Herzstücke, die noch heil sind und deren Besitzer lebt.
  const hearts = alive.flatMap((o) => o.heartpieces.filter((h) => h.status === "intact" && !(opts.excludeHeartpieces?.has(`${o.id}#${h.id}`) ?? false)).map((h) => ({ owner: o, h })));
  const heartCulprits = (mechanism: Mechanism, t: { owner: Villager; h: Heartpiece }) => culpritPool.filter((v) => v.id !== t.owner.id && canCommit(v, "heartpiece", mechanism, t.h));

  const mechanism = MECHANISMS[Math.floor(rng() * MECHANISMS.length)]!;
  const crimes = allowed.filter((c) => {
    if (c === "heartpiece") return hearts.some((t) => heartCulprits(mechanism, t).length > 0);
    return CRIME_WEIGHT[mechanism][c] > 0 && culpritPool.some((v) => canCommit(v, c, mechanism));
  });
  if (crimes.length === 0) return { ok: false, reason: `Niemand im Dorf kann eine Tat mit Mechanismus „${mechanism}“ begehen.` };
  const crime = weighted(rng, crimes.map((c) => [c, CRIME_WEIGHT[mechanism][c]] as const));
  const fresh = (v: Villager) => SEEN[Math.min(opts.seen?.get(v.id) ?? 0, SEEN.length - 1)]!;

  let target: HeartpieceTarget | null = null;
  let lead: Villager;
  if (crime === "heartpiece") {
    const options = hearts.filter((t) => heartCulprits(mechanism, t).length > 0);
    const t = weighted(rng, options.map((o) => [o, o.h.strength * fresh(o.owner)] as const));
    target = { owner: t.owner.id, heartpiece: t.h, harm: HARM[t.h.kind] };
    // Täter: wer einen Grund hat, zuerst.
    lead = weighted(rng, heartCulprits(mechanism, t).map((v) => [v, (1 + (motivesOf(village, v, t.owner).some((m) => m.kind !== "faction") ? 20 : 0)) * fresh(v)] as const));
  } else {
    // Täter: fähig, mit leichtem Vorzug für Blut an den Händen. Mehr Vorzug gab immer dieselben Täter.
    const capable = culpritPool.filter((v) => canCommit(v, crime, mechanism));
    lead = weighted(rng, capable.map((v) => [v, (1 + (v.hasKilled ? 0.3 : 0)) * fresh(v)] as const));
  }
  const culprits: Villager[] = [lead];
  const roles = new Map<string, CulpritRole>([[lead.id, "direct_actor"]]);

  // Mittäter: jemand, der den Täter deckt oder von ihm gedeckt wird.
  const accomplices = culpritPool.filter((v) => v.id !== lead.id && v.id !== target?.owner && v.capableOf.length > 0 && (covers(v, lead) || covers(lead, v)));
  if (accomplices.length > 0 && rng() < 0.3) {
    const a = accomplices[Math.floor(rng() * accomplices.length)]!;
    culprits.push(a);
    roles.set(a.id, rng() < 0.5 ? "planner" : "facilitator");
  }

  // Opfer: nie Anker. Zuerst fällt der Grund, unter allen, die der Täter bei irgendwem hat, dann das
  // Opfer, zu dem er passt: so sind die Gründe gemischt und kaum ein Opfer ist beliebig. Beim Herzstück der Besitzer.
  const victims: Villager[] = [];
  let motiveKind: Motive | null = null;
  if (target !== null) {
    victims.push(alive.find((v) => v.id === target!.owner)!);
  } else {
    const victimPool = alive.filter((v) => v.tier !== "anchor" && !culprits.includes(v));
    if (victimPool.length === 0) return { ok: false, reason: "Es gibt kein mögliches Opfer." };
    const victimCount = (crime === "murder" || crime === "disappearance") && victimPool.length > 1 && rng() < 0.2 ? 2 : 1;
    const reasons = new Map(victimPool.map((v) => [v, motivesOf(village, lead, v).map((m) => m.kind)] as const));
    while (victims.length < victimCount) {
      const pool = victimPool.filter((v) => !victims.includes(v));
      const kinds = MOTIVES.filter((k) => k === "chance" || pool.some((v) => reasons.get(v)!.includes(k)));
      const kind = weighted(rng, kinds.map((k) => [k, MOTIVE_WEIGHT[k]] as const));
      const matching = kind === "chance" ? pool : pool.filter((v) => reasons.get(v)!.includes(kind));
      if (victims.length === 0) motiveKind = kind;
      victims.push(weighted(rng, matching.map((v) => [v, fresh(v)] as const)));
    }
  }
  const fitting = motivesOf(village, lead, victims[0]!);
  const motive = (motiveKind === null ? (fitting.length > 0 ? weighted(rng, fitting.map((m) => [m, MOTIVE_WEIGHT[m.kind]] as const)) : undefined) : fitting.find((m) => m.kind === motiveKind)) ?? CHANCE(victims[0]!);

  // Weitere Beteiligte: 5 bis 9 (Seb 2026-12-18: 3 bis 7 waren zu wenige zum Befragen). Bevorzugt Leute mit Verbindungen.
  const taken = new Set<string>([...culprits, ...victims].map((v) => v.id));
  const rest = alive.filter((v) => !taken.has(v.id));
  const wanted = Math.min(rest.length, 5 + Math.floor(rng() * 5));
  const involved: Villager[] = [];
  // Höchstens eine Ankerfigur (Pfarrer, Wachtmeister …) und nur in gut einem Drittel der Fälle: sonst
  // stehen in jedem Fall dieselben Leute (Seb 2026-12-18: „immer dieselben Personen beim Fall 1“).
  const anchors = rest.filter((v) => v.tier === "anchor");
  if (anchors.length > 0 && rng() < ANCHOR_CHANCE) involved.push(weighted(rng, anchors.map((v) => [v, fresh(v)] as const)));
  while (involved.length < wanted) {
    const pool = rest.filter((v) => v.tier !== "anchor" && !involved.includes(v));
    if (pool.length === 0) break;
    // Wer mit einem schon Beteiligten verfeindet ist, kommt eher dazu: dann hat er im Gespräch etwas zu erzählen (Seb 2026-12-19).
    const feudsIn = (v: Villager) => ([...involved, ...culprits, ...victims].some((x) => hates(v, x) || hates(x, v)) ? FEUD_PULL : 0);
    involved.push(weighted(rng, pool.map((v) => [v, (1 + 3 * tiesOf(v, culprits, victims).length + (victims.some((x) => x.faction === v.faction) ? 1 : 0) + feudsIn(v)) * fresh(v)] as const)));
  }

  // Wer lügt warum. Nur der Täter lügt aus dem Grund, den der Spieler sucht.
  const liveVictim = crime === "theft" || crime === "curse" || crime === "heartpiece";
  const participants: Participant[] = [];
  for (const c of culprits) {
    participants.push({ id: c.id, role: "culprit", culpritRole: roles.get(c.id)!, ties: tiesOf(c, culprits.filter((x) => x !== c), victims), lie: { motive: "culprit", reason: "Der Grund, den der Spieler sucht." } });
  }
  for (const x of victims) {
    const lie = liveVictim ? lieOf(x, culprits, [...involved, ...culprits]) : null;
    participants.push({ id: x.id, role: "victim", ties: tiesOf(x, culprits, []), lie });
  }
  for (const v of involved) participants.push({ id: v.id, role: "involved", ties: tiesOf(v, culprits, victims), lie: lieOf(v, culprits, [...involved, ...culprits]) });

  const speakers = participants.filter((p) => p.role !== "victim" || liveVictim);
  const liarShare = speakers.filter((p) => p.lie !== null).length / speakers.length;
  const everyone = [...culprits, ...victims, ...involved];
  const forbiddenPairs: [VillagerId, VillagerId][] = [];
  for (let i = 0; i < everyone.length; i++) {
    for (let j = i + 1; j < everyone.length; j++) {
      const a = everyone[i]!;
      const b = everyone[j]!;
      if (hates(a, b) && hates(b, a)) forbiddenPairs.push([a.id, b.id]);
    }
  }

  // Falscher Spuk: mindestens jeder vierte menschliche Mord oder jedes vierte Verschwinden sieht aus wie ein Fluch.
  const fakeHaunting = mechanism === "ordinary" && crime !== "theft" && crime !== "heartpiece" && rng() < 0.25;
  const problems: string[] = [];
  if (liarShare < 2 / 3) problems.push(`Nur ${Math.round(liarShare * 100)} % der Befragbaren lügen, verlangt sind mindestens zwei Drittel.`);
  const others = involved.length;
  if (others < 5) problems.push(`Nur ${others} weitere Beteiligte, verlangt sind 5 bis 9.`);

  return {
    ok: true,
    cast: {
      caseId: opts.caseId ?? `fall-${seed}`,
      seed,
      crime,
      mechanism,
      target,
      fakeHaunting,
      participants,
      motive,
      ...(opts.past === undefined ? {} : { past: opts.past }),
      forbiddenPairs,
      liarShare,
      problems,
    },
  };
}

/** Why an innocent participant lies: cover a culprit, frame an enemy, or guard an own secret. */
function lieOf(v: Villager, culprits: readonly Villager[], others: readonly Villager[]): Participant["lie"] {
  const covered = culprits.find((c) => covers(v, c));
  if (covered !== undefined) return { motive: "cover", reason: `Deckt ${covered.name}.` };
  const enemy = others.find((o) => o.id !== v.id && hates(v, o) && !culprits.includes(o));
  if (enemy !== undefined) return { motive: "frame", reason: `Will ${enemy.name} reinreiten.` };
  const secret = v.secrets.find((s) => !s.exposed && s.severity >= 2);
  if (secret !== undefined) return { motive: "own_secret", reason: `Schützt das eigene Geheimnis „${secret.id}“.` };
  return null;
}
