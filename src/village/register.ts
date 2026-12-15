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
export const SecretIdSchema = z.string().regex(new RegExp(`^${SLUG}$`));
export type VillagerId = z.output<typeof VillagerIdSchema>;
export type FactionId = z.output<typeof FactionIdSchema>;
export type LawId = z.output<typeof LawIdSchema>;

const Text = z.string().regex(/\S/, "Text darf nicht leer sein");
const Trust = z.int().min(-100).max(100);

export const TIERS = ["anchor", "core", "generated"] as const;
export const STATUSES = ["alive", "dead", "banished", "jailed", "missing", "cursed"] as const;
export const PRESSURE_RESPONSES = ["confess", "lie_again", "rage", "break_down", "attack", "flee"] as const;
export const CAPABILITIES = ["murder", "theft", "curse", "arson", "blackmail", "poison"] as const;
export const SUPERNATURAL = ["none", "believer", "contact", "afflicted"] as const;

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
  standingLie: z.strictObject({ claim: Text, protects: SecretIdSchema }),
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
  feuds: z.array(z.strictObject({ with: VillagerIdSchema, cause: Text })),
  protects: z.array(z.strictObject({ who: VillagerIdSchema, why: Text })),
  memories: z.array(MemorySchema),
  rumoursHeard: z.array(RumourSchema),
});

export const FactionSchema = z.strictObject({
  id: FactionIdSchema,
  name: Text,
  members: Text,
  believes: Text,
  hates: FactionIdSchema,
  hatesWhy: Text,
});

export const LawSchema = z.strictObject({ id: LawIdSchema, title: Text, text: Text });

/** Someone the register already refers to but who is not written yet (or long dead). */
export const PendingPersonSchema = z.strictObject({ id: VillagerIdSchema, name: Text, note: Text });

export const CaseOutcomeSchema = z.strictObject({
  caseId: Text,
  summary: Text,
  changes: z.array(Text),
});

export const VillageStateSchema = z.strictObject({
  name: Text,
  description: Text,
  villagers: z.array(VillagerSchema),
  pendingPeople: z.array(PendingPersonSchema),
  factions: z.array(FactionSchema),
  laws: z.array(LawSchema),
  history: z.array(CaseOutcomeSchema),
});

export type Secret = z.output<typeof SecretSchema>;
export type Villager = z.output<typeof VillagerSchema>;
export type Faction = z.output<typeof FactionSchema>;
export type Law = z.output<typeof LawSchema>;
export type CaseOutcome = z.output<typeof CaseOutcomeSchema>;
export type VillageState = z.output<typeof VillageStateSchema>;
export type VillageInput = z.input<typeof VillageStateSchema>;
export type Capability = (typeof CAPABILITIES)[number];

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
