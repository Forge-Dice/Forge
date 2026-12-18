import { z } from "zod";
import { GENERA, PRESSURE_RESPONSES, TEMPERAMENTS } from "../register.ts";

// Textbausteine (text blocks): the shared bank of sentence patterns every villager speaks from.
// One block = one JSON object per line in content/stimmen/**/*.jsonl. The bank is written in
// bulk (by Codex, see docs/codex/textbausteine.md) and only checked here: the game never invents
// text, it picks a block that fits the moment (occasion x feeling x stance), fills the facts the
// case engine releases and runs it through the speaker's voice filter (voice.ts).

/** When a block is spoken. */
export const OCCASIONS = [
  "greeting", // erste Begegnung im Fall
  "whereabouts", // "Wo warst du zur Tatzeit?"
  "about_victim", // "Was weißt du über das Opfer?"
  "suspicion", // "Wer war es deiner Meinung nach?"
  "about_person", // "Was hältst du von {Person}?"
  "own_secret", // auf das eigene Geheimnis angesprochen (ohne Druckmittel)
  "pressured", // mit einem Druckmittel unter Druck gesetzt
  "out_of_patience", // Geduld ist aufgebraucht
  "secret_exposed", // das eigene Geheimnis ist aufgeflogen
  "heartpiece_lost", // das eigene Herzstück ist getötet, gestohlen oder geschändet
  "nachhaken", // Auftakt, wenn der Ermittler dieselbe Frage noch einmal stellt und die Person dabei bleibt („Hab ich doch gesagt.“)
  "einlenken", // Auftakt, wenn die Person nachgibt: nach Nachhaken oder nach deiner Antwort auf ihre Gegenfrage („Na schön.“)
  "nachlegen", // Auftakt, wenn der Ermittler bei einer Meinung nachhakt und die Person noch etwas dazu sagt („Was willst du noch hören?“)
  "abwehren", // Auftakt, wenn die Person auch beim zweiten Mal ausweicht („Du lässt nicht locker.“)
] as const;
export type Occasion = (typeof OCCASIONS)[number];

/** Openers that tie an answer to what was said before; they never carry a voice affix of their own. */
export const TRANSITIONS = ["nachhaken", "einlenken", "nachlegen", "abwehren"] as const satisfies readonly Occasion[];
export type Transition = (typeof TRANSITIONS)[number];

/** The questions the investigator asks; only these take a stance. */
export const QUESTION_OCCASIONS = ["whereabouts", "about_victim", "suspicion", "about_person", "own_secret"] as const satisfies readonly Occasion[];

export const FEELINGS = ["grief", "anger", "glee", "relief", "fear", "greed", "indifference", "madness"] as const;
export type Feeling = (typeof FEELINGS)[number];
export const FEELING_DE: Readonly<Record<Feeling, string>> = {
  grief: "Trauer",
  anger: "Wut",
  glee: "Schadenfreude",
  relief: "Erleichterung",
  fear: "Angst",
  greed: "Gier",
  indifference: "Gleichgültigkeit",
  madness: "Wahn",
};

/** How a person answers a question. */
export const STANCES = ["truth", "lie", "evade", "refuse", "deflect", "feign"] as const;
export type Stance = (typeof STANCES)[number];
export const STANCE_DE: Readonly<Record<Stance, string>> = {
  truth: "Wahrheit",
  lie: "Lüge",
  evade: "Ausweichen",
  refuse: "Verweigern",
  deflect: "Umdrehen",
  feign: "Unwissen vortäuschen",
};

/** about_person: how the line speaks of the person. warm = mag die Person, cold = mag sie nicht, neutral = weder noch. */
export const TOWARDS = ["warm", "cold", "neutral"] as const;
export type Toward = (typeof TOWARDS)[number];

export const VICTIM_KINDS = ["human", "animal", "object", "place"] as const;
export type VictimKind = (typeof VICTIM_KINDS)[number];

/**
 * Facts a block may use. The case engine fills only the facts it releases for this answer, and a
 * block whose placeholders are not all filled is never chosen. So a block cannot reveal more than
 * the logic allows.
 */
export const PLACEHOLDERS = {
  Anrede: "wie die Person den Ermittler anspricht (kann leer sein, dann fällt es weg)",
  Opfer: "Name des Opfers, bei Herzstücken der Name des Herzstücks",
  Besitzer: "bei Herzstück-Fällen: wem es gehörte",
  Tat: "was passiert ist, mit Artikel: „der Mord“, „das Verschwinden“, „der Diebstahl“",
  Zeit: "Tatzeit in der Sprechweise der Person: „gegen elf“ oder „23:04“",
  Ort: "wo die Person zur Tatzeit war oder zu sein behauptet",
  Zeuge: "wer das bestätigen soll",
  Verdaechtiger: "wen die Person beschuldigt",
  Person: "über wen gefragt wird (about_person)",
  Herzstueck: "das Herzstück der sprechenden Person",
  Druckmittel: "womit der Ermittler Druck macht: „was {Zeuge} über dich erzählt“",
} as const;
export type Placeholder = keyof typeof PLACEHOLDERS;

/** Style tags; a villager's voice rules can forbid any of them. */
export const TAGS = {
  sitting: "bietet einen Platz an oder setzt sich",
  food: "Essen oder Trinken",
  drink: "Alkohol",
  religious: "Gott, Kirche, Gebet",
  moor: "das Moor als Wesen",
  occult: "Flüche, Zeichen, Geister",
  crude: "derb, Fäkal- oder Körpersprache",
  flirt: "anzüglich, neckend, flirtend (nur Erwachsene)",
  threat: "offene Drohung",
  violence: "beschreibt Gewalt (nie gegen Kinder)",
  laugh: "lacht an falscher Stelle",
  money: "Geld, Preise, Handel",
  gossip: "Gerücht über Dritte",
  child: "kindlicher Ton, nur für Sprecher unter 16",
  old: "Ton alter Leute, nur für Sprecher über 70",
} as const;
export type Tag = keyof typeof TAGS;

const PLACEHOLDER_RE = /\{([^{}\s]+)\}/g;

export const BlockSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9][a-z0-9._-]{2,95}$/, "id: Kleinbuchstaben, Ziffern, . _ -, 3 bis 96 Zeichen"),
  occasion: z.enum(OCCASIONS),
  /** "*" fits every feeling. */
  feeling: z.union([z.enum(FEELINGS), z.literal("*")]),
  /** Question occasions: one of STANCES or "*". pressured: one of PRESSURE_RESPONSES or "*". Else "*". */
  stance: z.union([z.enum(STANCES), z.enum(PRESSURE_RESPONSES), z.literal("*")]),
  text: z.string().min(2).max(320),
  /** Only for speakers with one of these temperaments; missing = all. */
  temperament: z.array(z.enum(TEMPERAMENTS)).min(1).optional(),
  /** Only when the victim is of this kind; missing = all. */
  victimKind: z.array(z.enum(VICTIM_KINDS)).min(1).optional(),
  /** Only when the victim is grammatically this (for pronouns): "f", "m", "n", "pl" (two victims, "die neun Stricke"). */
  victimForm: z.array(z.enum(GENERA)).min(1).optional(),
  tags: z.array(z.enum(Object.keys(TAGS) as [Tag, ...Tag[]])).default([]),
  /** Signature lines only: this line belongs to one of the speaker's secrets (secret_exposed, own_secret, pressured). */
  secret: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,63}$/).optional(),
  /** Signature line (Signatursatz): only this villager says it, and prefers it over the shared bank. */
  villager: z.string().regex(/^villager:[a-z0-9][a-z0-9_-]{0,63}$/).optional(),
  /** about_person only: whether the line speaks warmly, coldly or neutrally of {Person}; missing = fits any. */
  toward: z.enum(TOWARDS).optional(),
  /** Relative weight when several blocks fit; default 1. */
  weight: z.number().positive().max(10).default(1),
});
export type Block = z.output<typeof BlockSchema>;

export const placeholdersOf = (text: string): string[] => [...text.matchAll(PLACEHOLDER_RE)].map((m) => m[1]!);

/** A loaded, indexed bank. Lookup by occasion is enough: a run asks a few hundred times. */
export type Bank = {
  readonly blocks: readonly Block[];
  readonly byOccasion: ReadonlyMap<Occasion, readonly Block[]>;
  /** `occasion|feeling` -> blocks of exactly that feeling plus the "*" blocks of the occasion. */
  readonly byCell: ReadonlyMap<string, readonly Block[]>;
  /** `occasion|villager:slug` -> that villager's signature lines for the occasion. */
  readonly byVillager: ReadonlyMap<string, readonly Block[]>;
};

export function makeBank(blocks: readonly Block[]): Bank {
  const byOccasion = new Map<Occasion, Block[]>();
  const byCell = new Map<string, Block[]>();
  const byVillager = new Map<string, Block[]>();
  const push = (m: Map<string, Block[]>, k: string, b: Block) => {
    const list = m.get(k);
    if (list === undefined) m.set(k, [b]);
    else list.push(b);
  };
  for (const b of blocks) {
    push(byOccasion as Map<string, Block[]>, b.occasion, b);
    if (b.villager !== undefined) push(byVillager, `${b.occasion}|${b.villager}`, b);
  }
  // Zellen in Bankreihenfolge, damit die Auswahl mit demselben Zufall dieselbe bleibt.
  for (const [occasion, list] of byOccasion) {
    for (const f of FEELINGS) byCell.set(`${occasion}|${f}`, list.filter((b) => b.feeling === f || b.feeling === "*"));
  }
  return { blocks, byOccasion, byCell, byVillager };
}

const BY_ID = new WeakMap<Bank, Map<string, Block>>();
/** A block of the bank by its id (index built on first use). */
export function blockById(bank: Bank, id: string): Block | null {
  let m = BY_ID.get(bank);
  if (m === undefined) {
    m = new Map(bank.blocks.map((b) => [b.id, b]));
    BY_ID.set(bank, m);
  }
  return m.get(id) ?? null;
}

export type ParseIssue = { readonly file: string; readonly line: number; readonly text: string };

/** Parses one JSONL file. Empty lines and lines starting with // are skipped. */
export function parseBlockFile(file: string, content: string): { blocks: Block[]; issues: ParseIssue[] } {
  const blocks: Block[] = [];
  const issues: ParseIssue[] = [];
  content.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (line === "" || line.startsWith("//")) return;
    let json: unknown;
    try {
      json = JSON.parse(line);
    } catch {
      issues.push({ file, line: i + 1, text: "kein gültiges JSON" });
      return;
    }
    const parsed = BlockSchema.safeParse(json);
    if (!parsed.success) {
      issues.push({ file, line: i + 1, text: parsed.error.issues.map((x) => `${x.path.join(".") || "Block"}: ${x.message}`).join("; ") });
      return;
    }
    blocks.push(parsed.data);
  });
  return { blocks, issues };
}
