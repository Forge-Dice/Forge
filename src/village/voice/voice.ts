import type { Genus, Villager } from "../register.ts";
import { FEELINGS, placeholdersOf, QUESTION_OCCASIONS, TRANSITIONS, type Bank, type Block, type Feeling, type Occasion, type Placeholder, type Toward, type VictimKind } from "./blocks.ts";

// Stimmfilter (voice filter): picks a text block that fits the moment and the speaker, fills it
// with the released facts and puts the speaker's voice on it. Deterministic for a given rng.

export type Facts = Partial<Record<Placeholder, string>>;

export type BlockQuery = {
  readonly occasion: Occasion;
  readonly feeling: Feeling;
  /** A stance, a pressure response, or "*" for occasions without one. */
  readonly stance: string;
  readonly victimKind: VictimKind;
  /** Grammatical form of the victim; null when unknown (then blocks with a form filter are skipped). */
  readonly victimForm: Genus | null;
  /** The secret this moment is about (exposed or asked about), if any. */
  readonly secret?: string | undefined;
  /** about_person: how the speaker means to speak of the person. */
  readonly toward?: Toward | undefined;
  /** Only lines that end in a question (a counter-question the investigator can answer). */
  readonly question?: boolean | undefined;
  /** The human victim is alive (theft, curse): lines that speak of them as dead are left out. */
  readonly alive?: boolean | undefined;
};

/** Words that make a line about the victim speak of a dead person. */
export const DEATH_WORDS = /\b(tot|tote[nmrs]?|gestorben|starb|sterben|Grab|Gräber|begraben|Beerdigung|beerdig\w*|Leiche\w*|Sarg|selig\w*|ermordet|umgebracht|Mord\w*|verstorben\w*|Totenwache|Trauer\w*|unter der Erde|ruht|ruhe in Frieden|vermiss\w*|hat gelebt|lebte|war ein|war eine|war mal|nie wieder|Tod|ist jetzt beim|Platz im Himmel|im Himmel (?:besser|säße|wehtun)|würd’s im Himmel|nicht mehr da sind)\b/i;

/** If no block fits a feeling, the engine tries these neighbours before giving up. */
const NEIGHBOURS: Readonly<Record<Feeling, readonly Feeling[]>> = {
  grief: ["anger", "indifference"],
  anger: ["grief", "glee"],
  glee: ["anger", "indifference"],
  relief: ["glee", "indifference"],
  fear: ["indifference", "anger"],
  greed: ["glee", "indifference"],
  indifference: ["glee", "fear"],
  madness: ["fear", "glee"],
};

/** Name of another person as this speaker says it. */
export function nameAs(speaker: Villager, name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return name;
  if (speaker.voiceRules.nameStyle === "surname") return parts[parts.length - 1]!;
  if (speaker.voiceRules.nameStyle === "firstname") return parts[0]!;
  return name;
}

const HOURS = ["Mitternacht", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"];
/** A time of day (minutes since midnight) as this speaker says it. */
export function timeAs(speaker: Villager, minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  // Auch wer nach Fahrplan redet, rundet auf die Viertelstunde: „0:47“ klang wie aus einem Protokoll.
  if (speaker.voiceRules.timeStyle === "timetable") {
    const q = Math.round((h * 60 + m) / 15) * 15;
    return `${Math.floor(q / 60) % 24}:${String(q % 60).padStart(2, "0")}`;
  }
  const hour = h % 12 === 0 ? (h === 0 ? "Mitternacht" : "zwölf") : HOURS[h % 12]!;
  if (m < 10) return hour === "Mitternacht" ? "um Mitternacht" : `gegen ${hour}`;
  if (m < 40) return hour === "Mitternacht" ? "kurz nach Mitternacht" : `kurz nach ${hour}`;
  const next = (h + 1) % 12 === 0 ? (h + 1 === 24 ? "Mitternacht" : "zwölf") : HOURS[(h + 1) % 12]!;
  return `kurz vor ${next}`;
}

const TRADE_WORDS = new Map<string, RegExp>();
/**
 * Whether a line talks about the speaker's own trade as about someone else: the priest said
 * „Beten? Dafür hab ich einen Pfarrer“ (Seed 901). Only the first word of the trade counts
 * („Gepäckträger im Ruhestand“), with or without a feminine or plural ending.
 */
export function namesTrade(v: Pick<Villager, "trade">): (line: string) => boolean {
  const word = v.trade.split(/\s+/)[0] ?? "";
  if (word.length < 4) return () => false;
  let re = TRADE_WORDS.get(word);
  if (re === undefined) {
    const stem = word.replace(/in$/, "");
    re = new RegExp(`(?<!\\p{L})${stem}(in|innen|s|n)?(?!\\p{L})`, "u");
    TRADE_WORDS.set(word, re);
  }
  const test = re;
  return (line) => test.test(line);
}

const QUESTIONS: readonly string[] = QUESTION_OCCASIONS;

/**
 * Whether a line addresses the investigator with „Sie“. The investigator says „du“ to everyone and
 * the bank answers in kind, so such a line would switch between Sie and du in one talk.
 * Only forms mid-sentence count (at the start of a sentence „Sie“ and „Ihnen“ may mean she or them).
 */
export function formalAddress(text: string, signature = false): boolean {
  // Signatursätze reden fast nie über eine „sie“ am Satzanfang; dort zählt jedes „Sie“ und „Ihnen“.
  if (signature && /(^|[.!?…:„"]\s*)(Sie|Ihnen)\s+\p{Ll}/u.test(text)) return true;
  return /[^.!?…:„"\s]\s+(Sie|Ihnen|Ihr|Ihre|Ihren|Ihrem|Ihrer|Ihres)\b/.test(text);
}

/** Text checks per block, worked out once: the bank has 160 000 blocks and fits runs on every pick. */
const SHAPES = new WeakMap<Block, { readonly formal: boolean; readonly question: boolean; readonly head: string }>();
function shapeOf(b: Block): { readonly formal: boolean; readonly question: boolean; readonly head: string } {
  let s = SHAPES.get(b);
  if (s === undefined) {
    // Ohne Echo vorweg („{Opfer}? Hat mir nie viel bedeutet.“): das Echo fällt beim Zweiten ohnehin weg.
    const first = b.text.replace(/^\{(Opfer|Person|Verdaechtiger)\}\?\s+/, "").match(/^[^.!?…]+[.!?…]+/)?.[0] ?? "";
    s = { formal: formalAddress(b.text, b.villager !== undefined), question: /\?[“”"»!]*\s*$/.test(b.text), head: first.length >= 18 && !first.includes("{") ? first : "" };
    SHAPES.set(b, s);
  }
  return s;
}
/** Two people of a case should not open with the same sentence from two different blocks („Hat mir nie viel bedeutet.“). */
const headUsed = (b: Block, used: Set<string>) => {
  const h = shapeOf(b).head;
  return h !== "" && used.has(`head|${h}`);
};

/** A speaker naming themselves with a gendered article („bin ich die Nächste“, „ich bin der Einzige“). */
const SELF_FEMININE = /\b(bin ich|ich bin|war ich|wär ich)\s+(?:\p{Ll}+\s+){0,2}die\s+(Nächste|Erste|Letzte|Einzige|Falsche|Richtige|Dumme|Blöde)\b/u;
const SELF_MASCULINE = /\b(bin ich|ich bin|war ich|wär ich)\s+(?:\p{Ll}+\s+){0,2}der\s+(Nächste|Erste|Letzte|Einzige|Falsche|Richtige|Dumme|Blöde)\b/u;

function fits(b: Block, q: BlockQuery, speaker: Villager, facts: Facts, feeling: Feeling): boolean {
  if (b.feeling !== "*" && b.feeling !== feeling) return false;
  if (b.stance !== "*" && b.stance !== q.stance) return false;
  // Ein Satz für jede Haltung weicht in Wahrheit aus: auf eine Frage zählt er nie als Wahrheit oder Lüge.
  if (b.stance === "*" && QUESTIONS.includes(q.occasion) && (q.stance === "truth" || q.stance === "lie")) return false;
  if (b.toward !== undefined && q.toward !== undefined && b.toward !== q.toward) return false;
  const shape = shapeOf(b);
  if (shape.formal) return false;
  if (q.question === true && !shape.question) return false;
  if (b.villager !== undefined && b.villager !== speaker.id) return false;
  // „Wenn ich darüber red, bin ich die Nächste.“ sagt kein Mann, „Bin ich der Einzige?“ keine Frau.
  if ((speaker.sex === "m" ? SELF_FEMININE : SELF_MASCULINE).test(b.text)) return false;
  if (b.temperament !== undefined && !b.temperament.includes(speaker.temperament)) return false;
  if (b.victimKind !== undefined && !b.victimKind.includes(q.victimKind)) return false;
  if (q.alive === true && q.occasion === "about_victim" && DEATH_WORDS.test(b.text)) return false;
  if (b.victimForm !== undefined && (q.victimForm === null || !b.victimForm.includes(q.victimForm))) return false;
  if (b.secret !== undefined && b.secret !== q.secret) return false;
  if (b.tags.some((t) => speaker.voiceRules.forbiddenTags.includes(t))) return false;
  if (b.tags.includes("child") && speaker.age >= 16) return false;
  if (b.tags.includes("old") && speaker.age <= 70) return false;
  if (b.tags.includes("flirt") && speaker.age < 18) return false;
  for (const p of placeholdersOf(b.text)) if (p !== "Anrede" && (facts[p as Placeholder] ?? "") === "") return false;
  // Ein allgemeiner Satz über „den Pfarrer“ passt nicht in den Mund des Pfarrers (Seed 901).
  if (b.villager === undefined && namesTrade(speaker)(b.text)) return false;
  return true;
}

function weightedPick(rng: () => number, items: readonly (readonly [Block, number])[]): Block {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [b, w] of items) {
    r -= w;
    if (r < 0) return b;
  }
  return items[items.length - 1]![0];
}

/**
 * Picks a block: signature lines of the speaker first (70 %), exact feeling and stance over "*",
 * never a block this speaker already used in the run (used), neighbouring feelings as fallback.
 */
export function pickBlock(bank: Bank, q: BlockQuery, speaker: Villager, facts: Facts, used: Set<string>, rng: () => number): Block | null {
  const near = [q.feeling, ...NEIGHBOURS[q.feeling]];
  const cell = (feeling: Feeling) => bank.byCell.get(`${q.occasion}|${feeling}`) ?? [];
  const take = (from: readonly Block[], feeling: Feeling) => {
    const b = weightedPick(rng, from.map((x) => [x, x.weight * (x.feeling === feeling ? 3 : 1) * (x.stance === q.stance ? 2 : 1) * (q.toward !== undefined && x.toward === q.toward ? 3 : 1)] as const));
    used.add(`${speaker.id}|${b.id}`);
    used.add(`*|${b.id}`);
    if (shapeOf(b).head !== "") used.add(`head|${shapeOf(b).head}`);
    return b;
  };
  // Erst die eigene Stimme: ein Signatursatz der Person zum selben oder einem benachbarten Gefühl,
  // meistens vor einem allgemeinen Baustein. So klingt ein Verhör nach der Person, nicht nach der Bank.
  const ownPool = bank.byVillager.get(`${q.occasion}|${speaker.id}`) ?? [];
  const dodge = QUESTIONS.includes(q.occasion) && q.stance !== null && DODGE_STANCES.includes(q.stance);
  const ownShare = dodge ? OWN_VOICE_DODGE : q.occasion === "greeting" ? OWN_VOICE_GREETING : OWN_VOICE;
  // Nur im eigenen Gefühl: ein Signatursatz aus dem Nachbargefühl gewann sonst gegen eine passende allgemeine Zeile,
  // und ein Gleichgültiger sagte „Halt mir die Hand, mein Herz“ (jeder fünfte Signatursatz, Gesprächsnotiz 3, Silas).
  // Fliegt ein Geheimnis auf, sagt die Person es mit dem Satz, der für genau dieses Geheimnis geschrieben ist
  // („Der Müller kauft mir die Beichten ab.“), nicht mit einem allgemeinen („Zieh den Strich für mich.“), der
  // offenlässt, was sie gerade zugibt.
  if (q.secret !== undefined) {
    const exact = ownPool.filter((b) => b.secret === q.secret && fits(b, q, speaker, facts, q.feeling));
    if (exact.length > 0) return take(exact, q.feeling);
  }
  if (ownPool.length > 0 && rng() < ownShare) {
    const own = ownPool.filter((b) => fits(b, q, speaker, facts, q.feeling) && !used.has(`${speaker.id}|${b.id}`));
    if (own.length > 0) return take(own, q.feeling);
  }
  for (const allowUsed of [false, true]) {
    for (const feeling of [...near, ...FEELINGS.filter((f) => f !== q.feeling && !NEIGHBOURS[q.feeling].includes(f))]) {
      // Erst Sätze, die in diesem Fall noch niemand gesagt hat: zwei Leute sollen nicht dieselbe Formel benutzen.
      const fitting = cell(feeling).filter((b) => fits(b, q, speaker, facts, feeling) && (allowUsed || (!used.has(`${speaker.id}|${b.id}`) && !used.has(`*|${b.id}`) && !headUsed(b, used))));
      if (fitting.length === 0) continue;
      const own = fitting.filter((b) => b.villager === speaker.id);
      return take(own.length > 0 && rng() < (dodge ? OWN_VOICE_DODGE : 0.7) ? own : fitting, feeling);
    }
  }
  return null;
}

/**
 * How often a fitting signature line wins over the general bank. Was 0.9; with only one or two
 * lines per question that made a person say the same sentence in every run (Seb 2026-12-18).
 */
export const OWN_VOICE = 0.5;

/**
 * Signature lines on a dodge were mostly non-sequiturs about things nobody had mentioned
 * ("Gib mir den Schlüssel wieder", "Wring lieber zwei Laken aus"): a dodged question then reads as
 * nonsense. Bank dodges say plainly that the person won't answer (Seb 2026-12-19: "Make it better").
 */
export const OWN_VOICE_DODGE = 0.12;
/** Greetings: signature greetings are often cryptic; still the person's voice now and then. */
export const OWN_VOICE_GREETING = 0.3;
const DODGE_STANCES: readonly string[] = ["evade", "refuse", "deflect", "feign"];

const NO_AFFIX: readonly string[] = ["greeting", "pressured", "secret_exposed", "out_of_patience"];

/** Upper bound for a speaker's prefix/suffix chance. */
export const AFFIX_MAX = 0.15;

/** How often one person says the same prefix or suffix in one case (2 read as an echo: „Hör zu, du.“ twice in a row). */
export const AFFIX_REPEATS = 1;

/**
 * Fills a block and puts the voice on it: address, word swaps, prefix or suffix, clean-up.
 * `used` (the case's repeat lock) keeps a tic from coming back in every other line.
 */
/** Singular verb → plural, for the verbs bank lines put right after a sentence-initial {Opfer}. */
const PLURAL_VERB: Readonly<Record<string, string>> = {
  war: "waren", ist: "sind", hat: "haben", hatte: "hatten", konnte: "konnten", wollte: "wollten", sollte: "sollten",
  musste: "mussten", wusste: "wussten", kam: "kamen", ging: "gingen", muss: "müssen", kann: "können", will: "wollen",
  soll: "sollen", weiß: "wissen", wird: "werden", wurde: "wurden", lag: "lagen", liegt: "liegen", sah: "sahen",
  hätte: "hätten", wäre: "wären", mochte: "mochten", mag: "mögen", schuldet: "schulden", sagt: "sagen", lebt: "leben",
  darf: "dürfen", durfte: "durften", gehört: "gehören", gehörte: "gehörten", hielt: "hielten", stand: "standen",
  steht: "stehen", geht: "gehen", kommt: "kommen", macht: "machen", machte: "machten", redet: "reden", redete: "redeten",
  passt: "passen", passte: "passten", schien: "schienen", scheint: "scheinen", gab: "gaben", gibt: "geben",
  tat: "taten", tut: "tun", lachte: "lachten", lacht: "lachen", sprach: "sprachen", spricht: "sprechen",
};
/**
 * Two victims, and the bank line says „{Opfer} war mir manchmal zu viel“: „Noah und Peregrine war …“.
 * Only where {Opfer} opens a sentence (or follows „Auch“, „Nur“ …) and is the subject; „Mit {Opfer} hatte ich …“ keeps its verb.
 */
export function pluralVictimVerb(text: string): string {
  return text.replace(/(^|[.!?…]\s+|[„"»]\s*)((?:Auch|Und|Nur|Selbst|Sogar|Ja|Na ja,|Tja,) )?\{Opfer\} (\p{Ll}+)(?!\p{L})/gu, (all, start: string, lead: string | undefined, verb: string) => {
    const pl = PLURAL_VERB[verb];
    return pl === undefined ? all : `${start}${lead ?? ""}{Opfer} ${pl}`;
  });
}

/**
 * A person's word swaps („Gott“ → „der Gärtner“, „Geld“ → „Wechselgeld“), on whole words only: as plain
 * text replacement „Herrgott“ became „Herrder Gärtner“, „Gottlob“ „der Gärtnerlob“, „Wechselgeld“
 * „WechselWechselgeld“ and „Ohren“ „Knieen“. Not after a preposition either, where the swap would need
 * another case („vor der Gärtner“).
 */
export function replaceWords(text: string, rules: readonly { readonly from: string; readonly to: string }[]): string {
  let t = text;
  for (const r of rules) {
    const esc = r.from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    t = t.replace(new RegExp(`(?<!\\p{L})(${esc})(?!\\p{L})`, "gu"), (all, _w: string, at: number, whole: string) => {
      const before = whole.slice(0, at);
      if (/(?<!\p{L})(bei|vor|mit|zu|von|für|um|gegen|ohne|an|auf|aus|nach|seit|über|unter|zum|beim|vom)\s+$/iu.test(before)) return all;
      // Am Satzanfang groß: „Gott ist mein Zeuge“ → „Der Gärtner ist mein Zeuge“.
      const start = /(^|[.!?…:„"»]\s*)$/.test(before);
      return start ? r.to.charAt(0).toUpperCase() + r.to.slice(1) : r.to;
    });
  }
  return t;
}

/**
 * Ab dem zweiten Fall ist der Ermittler im Dorf kein Fremder mehr: die Anrede „Fremder“ fällt weg
 * („Genug, Fremder. Geh jetzt.“ → „Genug. Geh jetzt.“). Ob noch ein „Fremder“ übrig bleibt, sagt STRANGER_WORD.
 */
export function unstrange(text: string): string {
  // Auch „Ankömmling“ und „Durchreisender“ (voiceRules.address): ab dem zweiten Fall ist Brack keiner mehr.
  const w = "(?:Fremde[r]?|Fremdling|(?:Neu)?[Aa]nkömmling|Durchreisende[r]?)";
  return text
    .replace(new RegExp(`,\\s*${w}(?=\\s*[.!?…,])`, "g"), "")
    .replace(new RegExp(`(^|[.!?…]\\s+)${w},\\s*(\\p{Ll})`, "gu"), (_, pre: string, c: string) => `${pre}${c.toUpperCase()}`);
}
export const STRANGER_WORD = /\bFremde[nr]?\b|\bFremdling|\b(?:Neu)?[Aa]nkömmling|\bDurchreisende[r]?\b/;

export function renderBlock(b: Block, speaker: Villager, facts: Facts, rng: () => number, investigatorSurname: string, used?: Set<string>): string {
  const address = speaker.voiceRules.address.replaceAll("{Nachname}", investigatorSurname);
  let t = (facts.Opfer ?? "").includes(" und ") ? pluralVictimVerb(b.text) : b.text;
  if (address === "") t = t.replace(/,?\s*\{Anrede\}\s*,?/g, " ");
  t = t.replace(/\{([A-Za-z]+)\}/g, (_, p: string) => (p === "Anrede" ? address : (facts[p as Placeholder] ?? "")));
  t = replaceWords(t, speaker.voiceRules.replace);
  // Signatursätze sind schon in der Stimme geschrieben und bekommen keine Zusätze.
  // Not behind a question (it has to stay the last thing said), and at most every sixth line: a tic
  // glued onto every fourth answer made talks read random (Seb 2026-12-18).
  // An opener (nachhaken, einlenken …) is glued in front of an answer that may carry the tic itself:
  // with both, people said „Aufgepasst. Dasselbe wie vorhin: Aufgepasst. …“.
  // Auch nicht in Begrüßung und Druckzeilen: dort steht schon eine Reaktion auf den Ton oder den Vorhalt
  // davor, und ein Tic dazwischen („Ausgerechnet Lemuel? … Ganz sachte. Gott soll mich strafen“) zerreißt sie.
  const opener = (TRANSITIONS as readonly string[]).includes(b.occasion) || NO_AFFIX.includes(b.occasion);
  if (b.villager === undefined && !opener && !/\?\s*$/.test(t) && rng() < Math.min(speaker.voiceRules.affixChance, AFFIX_MAX)) {
    const { prefixes, suffixes } = speaker.voiceRules;
    // Vor einer Antwort auf eine Frage kein Tic: „Pass bloß auf! Ich halt Tabitha für schuldig.“ klang, als drohe
    // die Person; hinten angehängt stört er die Antwort nicht (Seb 2026-12-19: „nicht einwandfrei“).
    const answer = QUESTIONS.includes(b.occasion);
    // Ein Ausweichen mit Tic („Bin zu blöd dafür. Und merk’s dir!“) widerspricht sich: dann gar keiner.
    const dodge = answer && ["evade", "refuse", "deflect", "feign"].includes(b.stance);
    const usePrefix = !answer && prefixes.length > 0 && (suffixes.length === 0 || rng() < 0.5);
    const affix = usePrefix ? prefixes[Math.floor(rng() * prefixes.length)]! : suffixes.length > 0 ? suffixes[Math.floor(rng() * suffixes.length)]! : "";
    let said = 0;
    while (used?.has(`affix|${speaker.id}|${affix}|${said}`) === true) said++;
    if (affix !== "" && !dodge && said < AFFIX_REPEATS) {
      used?.add(`affix|${speaker.id}|${affix}|${said}`);
      t = usePrefix ? `${affix} ${t}` : `${t} ${affix}`;
    }
  }
  return tidy(t);
}

export function tidy(t: string): string {
  let s = t
    .replace(/\s+/g, " ")
    .replace(/\s+([.,!?;:…])/g, "$1")
    .replace(/,([.!?])/g, "$1")
    .replace(/([.!?])\s*,/g, "$1")
    .replace(/^[\s,]+/, "")
    .trim();
  // Satzanfang groß, auch nach Anführungszeichen.
  s = s.replace(/^([„"]?)(\p{Ll})/u, (_, q: string, c: string) => q + c.toUpperCase());
  s = s.replace(/([.!?]\s+[„"]?)(\p{Ll})/gu, (_, a: string, c: string) => a + c.toUpperCase());
  return s;
}
