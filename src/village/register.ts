import { z } from "zod";

// Dorfregister (village register): the persistent layer above single cases. It holds every
// villager of the village with secrets, standing lie, voice, trust and memories, plus the
// factions and the supernatural laws. A case draws its cast from here (casting.ts) and writes
// its consequences back (outcome.ts). Rules: "Dorfregeln für Nebelakten 2".

const SLUG = "[a-z0-9][a-z0-9_-]{0,63}";
const id = <B extends string>(prefix: string) =>
  z.string().regex(new RegExp(`^${prefix}:${SLUG}$`), `Erwartet eine ID der Form "${prefix}:<slug>"`).brand<B>();

export const VillagerIdSchema = id<"VillagerId">("villager");
export const FactionIdSchema = id<"FactionId">("faction");
export const LawIdSchema = id<"LawId">("law");
export const SectIdSchema = id<"SectId">("sect");
export const SecretIdSchema = z.string().regex(new RegExp(`^${SLUG}$`));
export type VillagerId = z.output<typeof VillagerIdSchema>;
export type FactionId = z.output<typeof FactionIdSchema>;
export type LawId = z.output<typeof LawIdSchema>;
export type SectId = z.output<typeof SectIdSchema>;

const Text = z.string().regex(/\S/, "Text darf nicht leer sein");
const Trust = z.int().min(-100).max(100);

export const TIERS = ["anchor", "core", "generated"] as const;
export const STATUSES = ["alive", "dead", "banished", "jailed", "missing", "cursed"] as const;
export const PRESSURE_RESPONSES = ["confess", "lie_again", "rage", "break_down", "attack", "flee"] as const;
export const CAPABILITIES = ["murder", "theft", "curse", "arson", "blackmail", "poison"] as const;
export const SUPERNATURAL = ["none", "believer", "contact", "afflicted"] as const;
/** How a person shows feelings: weich, hart, kalt, verschlagen, wahnhaft. */
export const TEMPERAMENTS = ["soft", "hard", "cold", "sly", "mad"] as const;
/** owes: this person owes the other; owed: the other owes this person. */
export const BOND_KINDS = ["family", "love", "loyalty", "owes", "owed", "feud", "complicity"] as const;
/** How much money means to a person (Währung): arm, bescheiden, reich. */
export const WEALTH = ["poor", "modest", "rich"] as const;
/** What a person can be paid with: Schilling, Gaben, Gefallen, Gerede. */
export const PAYMENTS = ["coin", "gift", "favour", "gossip"] as const;
export const HEARTPIECE_KINDS = ["animal", "object", "place"] as const;
/** Grammatical form of a victim, for pronouns in text blocks: feminine, masculine, neuter, plural. */
export const GENERA = ["f", "m", "n", "pl"] as const;
export type Genus = (typeof GENERA)[number];
export const HEARTPIECE_STATUSES = ["intact", "dead", "stolen", "desecrated"] as const;
/** How a villager names other living people when speaking. */
export const NAME_STYLES = ["full", "surname", "firstname"] as const;
/** How a villager says a time: "gegen elf" or "23:04". */
export const TIME_STYLES = ["plain", "timetable"] as const;

export const SecretSchema = z.strictObject({
  id: SecretIdSchema,
  text: Text,
  severity: z.int().min(1).max(5),
  /** Who else knows it (villagers or people not yet in the register). */
  knownBy: z.array(VillagerIdSchema),
  exposed: z.boolean(),
});

export const VoiceSchema = z.strictObject({
  syntax: Text,
  favouriteWord: z.string(),
  tic: z.string(),
  addressesInvestigatorAs: z.string(),
  sampleLines: z.array(Text).min(1),
});

/** A tie to another villager with kind and strength 1-5 (Bindung). Feuds and protects stay as before. */
export const BondSchema = z.strictObject({
  to: VillagerIdSchema,
  kind: z.enum(BOND_KINDS),
  strength: z.int().min(1).max(5),
  note: Text,
  /** The tie in the person's own words, present tense, for talks ({Name} = the other). */
  said: Text.optional(),
  /** The tie in past tense, said when the other is the dead victim of the case ({Name}). */
  mourn: Text.optional(),
});

/** Animal, object or place a person cannot replace (Herzstück); can be the target of a whole case. */
export const HeartpieceSchema = z.strictObject({
  id: SecretIdSchema,
  kind: z.enum(HEARTPIECE_KINDS),
  name: Text,
  text: Text,
  strength: z.int().min(1).max(5),
  /** Needed when the name has no article or "die" means plural ("die neun Stricke"). */
  genus: z.enum(GENERA).optional(),
  status: z.enum(HEARTPIECE_STATUSES).default("intact"),
  /** What the neighbours know about it ({Name} = the owner), said when the case is about this piece. */
  known: z.array(Text).optional(),
});

/** The voice as data, used by the voice filter when a text block is rendered (Stimmregeln). */
export const VoiceRulesSchema = z.strictObject({
  /** What {Anrede} becomes; empty means the person never addresses the investigator. */
  address: z.string().default(""),
  nameStyle: z.enum(NAME_STYLES).default("full"),
  timeStyle: z.enum(TIME_STYLES).default("plain"),
  /** Put in front of an answer now and then (Cuthbert: "Entschuldigung."). */
  prefixes: z.array(Text).default([]),
  /** Put after an answer now and then (Dunnage: "Vermerkt."). */
  suffixes: z.array(Text).default([]),
  /** Chance per answer for a prefix or suffix. */
  affixChance: z.number().min(0).max(1).default(0.35),
  /** Block tags this person never uses (Winifred never sits: "sitting"). */
  forbiddenTags: z.array(z.string()).default([]),
  /** Word swaps, for example "Gott" to "das Moor". */
  replace: z.array(z.strictObject({ from: Text, to: z.string() })).default([]),
});

/** What a person takes as payment and what insults them (concept „Währung: Niemand hilft umsonst“). */
export const PriceSchema = z.strictObject({
  takes: z.array(z.enum(PAYMENTS)).min(1),
  insultedBy: z.array(z.enum(PAYMENTS)).default([]),
  /** The one gift she would do almost anything for, concrete ("eine Flasche Wacholdergin"). */
  favourite: Text,
  /** The favour she asks of the investigator, concrete ("Bring Jonahs Strick aus der Wachstube"). */
  favourAsk: Text,
});

export const MemorySchema = z.strictObject({
  caseId: Text,
  text: Text,
  /** What this villager told in that case; a lie stays the same until it is exposed. */
  told: z.array(z.strictObject({ claim: Text, true: z.boolean() })),
});

export const RumourSchema = z.strictObject({ about: VillagerIdSchema, text: Text, from: VillagerIdSchema, true: z.boolean() });

export const VillagerSchema = z.strictObject({
  id: VillagerIdSchema,
  /** anchor: never culprit, appears in almost every case. */
  tier: z.enum(TIERS),
  name: Text,
  sex: z.enum(["f", "m"]),
  age: z.int().min(0).max(120),
  trade: Text,
  home: Text,
  faction: FactionIdSchema,
  status: z.enum(STATUSES),
  secrets: z.array(SecretSchema),
  /**
   * `answers` (Auftrag 12): whole answers to „Was verschweigst du?“ that tell the same lie with context,
   * each understandable on its own. Without them the engine says `claim` with a denial in front.
   */
  // rumour: what the village whispers, said by the investigator before he asks about the secret, so the answer has a topic (Seb 2026-12-19).
  standingLie: z.strictObject({ claim: Text, rumour: Text.optional(), protects: SecretIdSchema, answers: z.array(Text).optional() }),
  quirks: z.array(z.strictObject({ text: Text, behaviour: Text })),
  voice: VoiceSchema,
  pressureResponse: z.enum(PRESSURE_RESPONSES),
  /** What exactly the villager does when exposed. */
  pressureText: Text,
  /** Questions until "Für dich bin ich fertig". */
  patience: z.int().min(1).max(12),
  capableOf: z.array(z.enum(CAPABILITIES)),
  hasKilled: z.boolean(),
  supernatural: z.enum(SUPERNATURAL),
  trust: z.strictObject({ investigator: Trust, villagers: z.record(z.string(), Trust) }),
  /**
   * `said`: the feud in the person's own words, for talks ({Name} = the other, as the speaker names them).
   * `told`: the same feud as a third person tells it ({Name} = this person, {Gegner} = the other).
   */
  feuds: z.array(z.strictObject({ with: VillagerIdSchema, cause: Text, said: Text.optional(), told: Text.optional() })),
  /** `said`: what the person says to shield them when asked about them ({Name}). */
  protects: z.array(z.strictObject({ who: VillagerIdSchema, why: Text, said: Text.optional() })),
  memories: z.array(MemorySchema),
  rumoursHeard: z.array(RumourSchema),
  temperament: z.enum(TEMPERAMENTS),
  bonds: z.array(BondSchema).default([]),
  heartpieces: z.array(HeartpieceSchema).default([]),
  /** What anyone in the village can tell about this person ({Name}): `now` while they live, `gone` when they are dead or missing, `odd` what makes someone suspect them. */
  known: z.strictObject({ now: z.array(Text), gone: z.array(Text), odd: z.array(Text).optional() }).optional(),
  voiceRules: VoiceRulesSchema.prefault({}),
  wealth: z.enum(WEALTH).optional(),
  price: PriceSchema.optional(),
  /** One of the five secret sects, or null (most people are in none). */
  sect: SectIdSchema.nullable().default(null),
});

export const FactionSchema = z.strictObject({
  id: FactionIdSchema,
  name: Text,
  members: Text,
  believes: Text,
  hates: FactionIdSchema,
  hatesWhy: Text,
});

/** A secret sect (Geheimsekte). Members know each other by the sign; nobody admits membership. */
export const SectSchema = z.strictObject({
  id: SectIdSchema,
  name: Text,
  believes: Text,
  ritual: Text,
  sign: Text,
  wants: Text,
  /** What exposure of a member costs the sect. */
  fear: Text,
});

export const LawSchema = z.strictObject({ id: LawIdSchema, title: Text, text: Text });

/** Someone the register already refers to but who is not written yet (or long dead). */
export const PendingPersonSchema = z.strictObject({ id: VillagerIdSchema, name: Text, note: Text });

export const CaseOutcomeSchema = z.strictObject({
  caseId: Text,
  summary: Text,
  changes: z.array(Text),
});

/**
 * Trace texts from parts (content/dorf/hagsend/spuren.json), so the same clue reads differently in
 * every run. Per trace (feature + place): the things that carry the clue (`dinge`, nominative noun
 * phrases, or for gossip an accusative "jemanden, der …") and what an expert reads from it
 * (`deutungen`). Shared: where in a place something lies (`stellen`), its state per trace kind
 * (`zustaende`), and sentence frames per kind (`rahmen`) with {Ding}, {Stelle}, {Zustand}.
 * 6 Dinge × 15 Stellen × 15 Zustände × 15 Rahmen are already 20 000 texts for one trace.
 */
const Phrase = z.string().min(2).max(240);
export const TracePartsSchema = z.strictObject({
  spuren: z.array(z.strictObject({ feature: z.string().min(1), place: z.string().min(1), dinge: z.array(Phrase).default([]), deutungen: z.array(Phrase).default([]) })).default([]),
  stellen: z.record(z.string(), z.array(Phrase)).default({}),
  zustaende: z.record(z.string(), z.array(Phrase)).default({}),
  rahmen: z.record(z.string(), z.array(Phrase)).default({}),
});
export type TraceParts = z.output<typeof TracePartsSchema>;

export const VillageStateSchema = z.strictObject({
  name: Text,
  description: Text,
  villagers: z.array(VillagerSchema),
  pendingPeople: z.array(PendingPersonSchema),
  factions: z.array(FactionSchema),
  sects: z.array(SectSchema).default([]),
  laws: z.array(LawSchema),
  history: z.array(CaseOutcomeSchema),
  /** Parts for trace texts, see TracePartsSchema. */
  traceParts: TracePartsSchema.default({ spuren: [], stellen: {}, zustaende: {}, rahmen: {} }),
});

export type Secret = z.output<typeof SecretSchema>;
export type Villager = z.output<typeof VillagerSchema>;
export type Faction = z.output<typeof FactionSchema>;
export type Law = z.output<typeof LawSchema>;
export type Sect = z.output<typeof SectSchema>;
export type Bond = z.output<typeof BondSchema>;
export type Heartpiece = z.output<typeof HeartpieceSchema>;
export type Temperament = (typeof TEMPERAMENTS)[number];
export type BondKind = (typeof BOND_KINDS)[number];
export type CaseOutcome = z.output<typeof CaseOutcomeSchema>;
export type VillageState = z.output<typeof VillageStateSchema>;
export type VillageInput = z.input<typeof VillageStateSchema>;
export type Capability = (typeof CAPABILITIES)[number];

/** Grammatical form of a heartpiece: explicit, else from the article ("die" counts as feminine). */
export function genusOf(h: { readonly name: string; readonly genus?: Genus | undefined }): Genus | null {
  if (h.genus !== undefined) return h.genus;
  const art = h.name.trim().split(/\s+/)[0]!.toLowerCase();
  return art === "der" ? "m" : art === "die" ? "f" : art === "das" ? "n" : null;
}

/** Parses a village; structure only. The rules of the village are checked by checkVillage. */
export function parseVillage(input: unknown): VillageState {
  return VillageStateSchema.parse(input);
}

/** Seeded PRNG (mulberry32), the same as the case generator's: deterministic per seed. */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
