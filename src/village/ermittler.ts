import { readFileSync } from "node:fs";
import { z } from "zod";
import { TEMPERAMENTS, type Temperament, type Villager } from "./register.ts";
import { FEELINGS, type Block, type Feeling, type Occasion, type Stance } from "./voice/blocks.ts";
import { replaceWords, tidy } from "./voice/voice.ts";

// Der Ermittler redet mit (Seb 2026-12-18): nicht eine trockene Zeile je Frage, sondern mehrere
// Einstiege mit Ton, Fragen in der Tonlage, die zum Gegenüber passt, und Einwürfe, mit denen man auf
// den Ton der Person eingeht (trösten, kontern, zurückflirten, mitbeten …). Ob ein Ton ankommt,
// hängt an der Person: an ihrem Temperament und an dem, was sie gerade fühlt. Die Leute sind in
// jedem Run dieselben, also lernt man sie kennen.
//
// Die Texte stehen in content/stimmen/ermittler/zeilen.json (GPT Work erweitert sie, Auftrag 10).

export const OPEN_TONES = ["amtlich", "freundlich", "mitfuehlend", "locker", "schroff"] as const;
export type OpenTone = (typeof OPEN_TONES)[number];

export const REMARK_TONES = ["beileid", "beruhigen", "kontern", "gelassen", "flirten", "abblitzen", "fromm", "mitlachen", "mitspielen", "dazusetzen", "danken", "zureden", "erzaehlen"] as const;
export type RemarkTone = (typeof REMARK_TONES)[number];

/** Tonlage einer Frage; die Engine wählt sie nach dem Gefühl des Gegenübers. */
export const REGISTERS = ["sachlich", "sanft", "fest", "locker"] as const;
export type Register = (typeof REGISTERS)[number];

export type Outcome = "gut" | "egal" | "schlecht";

const lines = z.array(z.string().min(2).max(240)).min(1);
/** `kurz`: the bare question, for asking again behind „Das reicht mir nicht.“ */
const byRegister = z.strictObject({ sachlich: lines, sanft: lines, fest: lines, locker: lines, kurz: lines });
const byTone = z.partialRecord(z.enum(OPEN_TONES), lines);
const LinesSchema = z.strictObject({
  einstiege: z.record(z.enum(OPEN_TONES), z.strictObject({ label: z.string(), saetze: lines })),
  /**
   * `egal` (Auftrag 13): the person takes the tone in without warming or cooling, a short line before the greeting.
   * `temperament`: the same per temperament; preferred over the general lists when there are lines.
   */
  einstiegAntwort: z.strictObject({
    gut: byTone,
    schlecht: byTone,
    egal: byTone.optional(),
    temperament: z.partialRecord(z.enum(TEMPERAMENTS), z.strictObject({ gut: byTone.optional(), egal: byTone.optional(), schlecht: byTone.optional() })).optional(),
  }),
  fragen: z.strictObject({ whereabouts: byRegister, whereabouts_opfer: byRegister.optional(), about_victim: byRegister, suspicion: byRegister, about_person: byRegister, about_person_offen: byRegister, own_secret: byRegister, heartpiece_lost: byRegister }),
  nachfragen: lines,
  gegenfrage: z.strictObject({ ehrlich: lines, bestimmt: lines, abwinken: lines }),
  /** What the person says when the investigator answered their counter-question and they still will not answer. */
  gegenfrageBleibtZu: lines,
  /**
   * Honest answers to a counter-question by the question it came from, so Brack answers what was asked
   * (Gesprächsnotiz 4: „Was schätzt du an Lunt?“ → a speech about his motives). `selbst`: the person turned
   * the same question on him („Wo warst du denn?“), he answers for himself. Placeholder {Person}.
   */
  /** Honest answer to a counter-question about Brack himself that is not the question turned round („Hast du Freunde?“). */
  gegenfrageSelbst: lines.optional(),
  /** Brack to a counter-question asking who else knows („Wer redet am meisten über Melling?“). */
  gegenfrageWer: lines.optional(),
  /**
   * Honest answers by what the counter-question is after (reward, consequences, suspicion …), keyed like
   * `COUNTER_KINDS` in interrogation.ts. Placeholders {Besitzer} only under `besitzer`, {Person} only under `person`.
   */
  gegenfrageAuf: z.record(z.string(), lines).optional(),
  /** The person's answer to „Was verschweigst du?“ once the secret behind their standing lie is out. */
  geheimnisBekannt: lines.optional(),
  /** A hint the person adds to an honest opinion when they know a secret of that person ({Name}), so the leverage is heard. */
  andeutung: lines.optional(),
  /** The same hint once the answer has named the person twice already ({Er}/{er}: their pronoun). */
  andeutungOhneName: lines.optional(),
  /**
   * Meeting someone again in a later case of the run. Brack: a lead (`bekannt`, `bezug` with {Opfer} of the
   * earlier case, `zu` when they shut him out, `vorgehalten` when he pressed them, `opfer` when they were the
   * victim) and a sentence in his tone instead of introducing himself again. `antwort`: the person's reaction
   * by how the tone lands, `zu` after a talk that ended with a shut door or with a grudge.
   */
  /**
   * After a verdict in an earlier case: the person Brack accused (`selbst` acquitted, `selbstVerurteilt`) or
   * someone close to the convicted ({Name}: `galgen` hanged, `fort` locked up or banished). Brack's lead and the
   * person's first words before the greeting.
   */
  /** Brack's first sentence to someone another person sent him to in this case ({Name}: who mentioned them). */
  verweisGruss: lines.optional(),
  /** The person's answer when Brack said who sent him, by how they stand to that person ({Name}). */
  verweisAntwort: z.strictObject({ warm: lines, kalt: lines, neutral: lines }).optional(),
  /** After Brack was wounded (an ambush), the first person he greets in the case notices it, by how the tone lands. */
  verletzt: z.strictObject({ gut: lines, egal: lines, schlecht: lines }).optional(),
  /** Brack greets the person who ambushed him the night before, and what they answer. */
  ueberfall: z.strictObject({ brack: lines, antwort: lines }).optional(),
  /** Someone close to a victim of an earlier case: Brack's condolence and the answer by outcome ({Name}: the dead). */
  /** The question about the victim to whoever found them (tot) or reported them missing (weg). */
  finder: z.strictObject({ tot: lines, weg: lines, ausweichenTot: lines.optional(), ausweichenWeg: lines.optional() }).optional(),
  /** `frage`: the question about the victim to someone who just lost them in this case. */
  trauer: z.strictObject({ brack: lines, antwort: z.strictObject({ gut: lines, egal: lines, schlecht: lines }), frage: lines.optional(), ausweichen: lines.optional() }).optional(),
  /** The first person greeted has heard what an avenger tells about Brack ({Name}: the avenger). */
  gerede: z.strictObject({ gut: lines, egal: lines, schlecht: lines }).optional(),
  urteil: z
    .strictObject({
      brack: z.strictObject({ selbst: lines, selbstVerurteilt: lines, galgen: lines, fort: lines }),
      antwort: z.strictObject({ selbst: lines, selbstVerurteilt: lines, galgen: lines, fort: lines }),
    })
    .optional(),
  wiedersehen: z
    .strictObject({
      bekannt: lines,
      bezug: lines,
      zu: lines,
      vorgehalten: lines,
      opfer: lines,
      /** Met before, and now the victim of this case. */
      jetztOpfer: lines.optional(),
      /** Met before, and their accusation then proved wrong when Brack held it against someone. */
      irregefuehrt: lines.optional(),
      /** Met before, and their accusation then brought a confession. */
      geholfen: lines.optional(),
      einstiege: byTone,
      /** versoehnt: the talk ended badly last time, and Brack's tone wins the person over now. */
      antwort: z.strictObject({ gut: lines, egal: lines, schlecht: lines, zu: lines, versoehnt: lines.optional(), irregefuehrt: lines.optional() }),
    })
    .optional(),
  gegenfrageZu: z.partialRecord(z.enum(["whereabouts", "about_victim", "about_person", "own_secret"]), z.strictObject({ ehrlich: lines, selbst: lines.optional() })).optional(),
  druck: lines,
  /**
   * What the person says first when a leverage is held against them, before their pressure line: it
   * names who said it and answers it (false accusation: outrage; true: denies, rages, gives in or wants
   * out, by pressureResponse). Placeholder {Zeuge}. Without it press answers read as unrelated to the accusation.
   */
  /**
   * Short pick-ups the investigator puts before his next question, so he answers what was just said
   * instead of reading the next question off a list: `ort` ({Ort}), `verdacht` ({Name}), `meinung`
   * (after an opinion), `ausweichen` (after a dodge). Seb 2026-12-19: talks read like a questionnaire.
   */
  bruecken: z
    .strictObject({ ort: lines, verdacht: lines, verdachtNachfrage: lines, meinung: lines, ausweichen: lines, verweis: lines.optional(), verweisBekannt: lines.optional(), ortSpezial: z.record(z.string(), lines).optional(), ortWieder: lines.optional(), ortMehrmals: lines.optional(), verdachtWieder: lines.optional(), verdachtMehrmals: lines.optional(), verdachtWiderlegt: lines.optional(), zeugePasst: lines.optional(), zeugeWiderspricht: lines.optional(), druckFalsch: lines.optional(), druckGelogen: lines.optional(), druckBleibt: lines.optional(), druckRaus: lines.optional(), grund: z.record(z.string(), lines).optional() })
    .optional(),
  /**
   * Person lines that colour an answer with what it is about: `ort` per place (key as the engine says it,
   * „bei“ for „bei X“), `verdacht` and `meinung` per relation to the named person ({Name}).
   */
  farbe: z.strictObject({ ort: z.record(z.string(), lines), verdacht: z.record(z.string(), lines), meinung: z.record(z.string(), lines), fehdeOpfer: lines.optional() }).optional(),
  /** Leads into what the village knows (dorfwissen.ts): a feud of the victim ({Opfer}, {Gegner}, ends on {Gegner}), the owner of the lost piece, a thought of the dead, the reason for a suspicion, what seems odd about the suspect ({er}, {ihn}, {ihm}), a tone before a fact about {Name}. */
  wissen: z.strictObject({
    fehde: lines, besitzer: lines, fort: lines, grund: lines, seltsam: lines,
    /** Every odd fact about the suspect was already told in this case ({Name}, {ihn}). */
    bekannt: lines,
    /** The person has no reason to name and says so ({Name}, {Er}). */
    gefuehl: lines,
    warm: lines, cold: lines,
  }).optional(),
  /**
   * After a tone reaction (gut/schlecht) the person hands the talk over in one short sentence that shows
   * how they feel („Aber bitte sprich leise.“), by shown feeling. Replaces the old stack of tone
   * reaction, whole greeting block and names in one bubble (Seb 2026-12-21: greetings short and clear).
   */
  einladung: z.partialRecord(z.enum(FEELINGS), z.strictObject({ gut: lines, schlecht: lines })).optional(),
  /** Before the first question about the secret: a lead („Mir ist was zu Ohren gekommen.“) and the ask after the rumour. */
  geruecht: z.strictObject({ einleitung: lines, nachfrage: lines, hinweis: lines.optional(), wieder: lines.optional(), ausweichen: z.partialRecord(z.enum(FEELINGS), lines).optional(), abwiegeln: lines.optional() }).optional(),
  /**
   * Leaving the talk (Gesprächsnotiz: talks just stopped): Brack's line by register, the person's answer by
   * feeling, `knapp` from someone whose patience is nearly gone.
   */
  /**
   * Farewell. `nachVerdacht` ({Name}: whom the person accused in this talk), `nachAusweichen` (dodged twice or more),
   * `nachFalschemVorhalt` (Brack pressed them with something wrong): the person's goodbye picks up the talk.
   */
  abschied: z
    .strictObject({
      saetze: z.strictObject({ sachlich: lines, sanft: lines, fest: lines, locker: lines }),
      antwort: z.partialRecord(z.enum(FEELINGS), lines),
      knapp: lines,
      nachVerdacht: lines.optional(),
      nachAusweichen: lines.optional(),
      nachFalschemVorhalt: lines.optional(),
      /** After a confession: Brack's goodbye and the culprit's answer. */
      gestaendnis: z.strictObject({ brack: lines, antwort: lines }).optional(),
    })
    .optional(),
  /**
   * The night of the crime (nacht.ts): Brack's questions „Wen hast du gesehen?“ (`frage`) and „X sagt, er war dort.
   * Stimmt das?“ (`pruefen`), the answers, and how he holds a broken alibi against someone (`vorhalt`).
   * Placeholders: {Name}, {Namen}, {war}, {er}/{Er}, {ihn}/{Ihn}, {Ort} (own place or the claim), {Dort}, {Zeit}, {Zeuge}.
   */
  nacht: z.strictObject({
    frage: lines, frageWieder: lines, pruefen: lines, pruefenWieder: lines,
    dort: lines, beiIhm: lines, beiMir: lines, draussen: lines, niemandHeim: lines, niemandOrt: lines, vage: lines, ausweichen: lines, nachgeben: lines, schonGesagt: lines,
    ja: lines, jaBei: lines, jaBeiMir: lines, neinDa: lines, neinDraussen: lines, vielleichtDraussen: lines, neinWoanders: lines, neinBeiIhm: lines, neinBeiMir: lines, weissNicht: lines, weissNichtHeim: lines, licht: lines, freund: lines, grund: lines,
    /** The lost hour (moor.ts): lines of those who drank the watered gin; and how one recognises people at the moor, where nobody calls a name. */
    luecke: lines, lueckePruefen: lines, dortMoor: lines,
    vorhalt: z.strictObject({ da: lines, draussen: lines, woanders: lines, beiMir: lines }),
  }),
  vorhaltAntwort: z.partialRecord(z.enum(["accusation", "secret", "alibi", "lie"]), z.partialRecord(z.enum(["falsch", "leugnen", "wut", "einknicken", "flucht", "ablenken"]), lines)).optional(),
  einwuerfe: z.record(
    z.enum(REMARK_TONES),
    z.strictObject({
      label: z.string(),
      saetze: lines,
      gut: lines,
      egal: lines,
      schlecht: lines,
      /** Auftrag 13: reactions in the way a temperament reacts; preferred over the general ones when there are lines. */
      temperament: z.partialRecord(z.enum(TEMPERAMENTS), z.strictObject({ gut: lines.optional(), egal: lines.optional(), schlecht: lines.optional() })).optional(),
      /**
       * Reactions to one particular sentence of Brack (key = the sentence in `saetze`), so the person answers what he
       * said („Dein Vater war Schmied?“) instead of „Aha.“. Preferred when there are lines for the outcome.
       */
      antworten: z.record(z.string(), z.strictObject({ gut: lines.optional(), egal: lines.optional(), schlecht: lines.optional() })).optional(),
    }).refine((x) => Object.keys(x.antworten ?? {}).every((k) => x.saetze.includes(k)), { message: "antworten: jeder Schlüssel muss ein Satz aus saetze sein" }),
  ),
});
export type InvestigatorLines = z.output<typeof LinesSchema>;

export const LINES_FILE = new URL("../../content/stimmen/ermittler/zeilen.json", import.meta.url);

/** Parses the investigator's lines; throws with a readable message when the file is broken. */
export function parseInvestigatorLines(raw: string): InvestigatorLines {
  return LinesSchema.parse(JSON.parse(raw));
}

let cached: InvestigatorLines | null = null;
export function investigatorLines(): InvestigatorLines {
  cached ??= parseInvestigatorLines(readFileSync(LINES_FILE, "utf8"));
  return cached;
}

/** Share of picks from the temperament's own reactions when it has some (the rest stays general for variety). */
export const TEMPERAMENT_SHARE = 0.75;

/** The reaction lines for this outcome: the temperament's own when there are any (mostly), else the general ones. */
export function reactionPool(general: readonly string[] | undefined, own: readonly string[] | undefined, rng: () => number): readonly string[] | undefined {
  if (own === undefined || own.length === 0) return general;
  if (general === undefined || general.length === 0) return own;
  return rng() < TEMPERAMENT_SHARE ? own : general;
}

/** Picks a line; with `said` (what the investigator already said in this case) one he has not used yet. */
function pick(list: readonly string[], rng: () => number, said?: Set<string>, avoid?: (line: string) => boolean): string {
  const usable = avoid === undefined ? list : list.filter((x) => !avoid(x));
  const base = usable.length > 0 ? usable : list;
  // Auch kein Satz, der schon in einer anderen Zeile gesagt wurde: „Danke für die Auskunft. Hier muss ich oft lange
  // fragen.“ und später „Mehr brauch ich im Moment nicht. Danke für die Auskunft.“ (Lauf-Mitschriften 12-22).
  const fresh = said === undefined ? base : base.filter((x) => !said.has(x) && !sentencesOf(x).some((t) => said.has(`satz|${t}`)));
  const pool = fresh.length > 0 ? fresh : base;
  const line = pool[Math.floor(rng() * pool.length)]!;
  if (said !== undefined) {
    said.add(line);
    for (const t of sentencesOf(line)) said.add(`satz|${t}`);
  }
  return line;
}

/** The sentences of a line long enough to be noticed when they come again. */
function sentencesOf(line: string): string[] {
  return line.split(/(?<=[.!?…][“”"»]?)\s+/).filter((x) => x.length >= 15);
}

/** How an opening tone lands with this person. Amtlich is the safe one: it never helps and never hurts. */
export function openOutcome(tone: OpenTone, temperament: Temperament, feeling: Feeling): Outcome {
  if (tone === "amtlich") return "egal";
  if (tone === "freundlich") return temperament === "soft" || feeling === "relief" ? "gut" : temperament === "cold" || feeling === "anger" ? "schlecht" : "egal";
  if (tone === "mitfuehlend") return feeling === "grief" || feeling === "fear" ? "gut" : feeling === "glee" || feeling === "greed" || feeling === "relief" ? "schlecht" : "egal";
  if (tone === "locker") return feeling === "grief" || feeling === "anger" || feeling === "fear" ? "schlecht" : temperament === "sly" || temperament === "mad" || feeling === "glee" ? "gut" : "egal";
  // schroff
  return temperament === "soft" || feeling === "grief" || feeling === "fear" ? "schlecht" : temperament === "hard" || temperament === "cold" ? "gut" : "egal";
}

/** How a remark lands with this person. */
export function remarkOutcome(tone: RemarkTone, temperament: Temperament, feeling: Feeling): Outcome {
  switch (tone) {
    case "beileid":
      return feeling !== "grief" ? "schlecht" : temperament === "hard" || temperament === "cold" ? "egal" : "gut";
    case "beruhigen":
      return feeling !== "fear" ? "schlecht" : temperament === "hard" ? "schlecht" : temperament === "cold" ? "egal" : "gut";
    case "kontern":
      return temperament === "hard" || temperament === "sly" ? "gut" : temperament === "soft" || feeling === "fear" || feeling === "grief" ? "schlecht" : "egal";
    case "gelassen":
      return temperament === "soft" || temperament === "cold" ? "gut" : temperament === "hard" && feeling === "anger" ? "schlecht" : "egal";
    case "flirten":
      return temperament === "cold" ? "schlecht" : temperament === "mad" ? "egal" : "gut";
    case "abblitzen":
      return temperament === "cold" || temperament === "hard" ? "gut" : temperament === "soft" ? "schlecht" : "egal";
    case "fromm":
      return temperament === "sly" ? "schlecht" : temperament === "cold" ? "egal" : "gut";
    case "mitlachen":
      return feeling === "grief" || feeling === "fear" || feeling === "anger" ? "schlecht" : feeling === "glee" || temperament === "sly" || temperament === "mad" ? "gut" : "egal";
    case "mitspielen":
      return temperament === "mad" || feeling === "madness" ? "gut" : temperament === "cold" || temperament === "sly" ? "schlecht" : "egal";
    case "dazusetzen":
      return temperament === "cold" ? "egal" : temperament === "sly" && feeling === "greed" ? "schlecht" : "gut";
    case "danken":
      return temperament === "cold" || feeling === "anger" ? "schlecht" : temperament === "soft" || temperament === "sly" ? "gut" : "egal";
    case "zureden":
      return temperament === "cold" || temperament === "sly" ? "schlecht" : temperament === "soft" || feeling === "fear" || feeling === "grief" ? "gut" : "egal";
    case "erzaehlen":
      return feeling === "anger" || temperament === "cold" ? "schlecht" : temperament === "soft" || temperament === "sly" ? "gut" : "egal";
  }
}

/**
 * Which remarks fit the line the person just said: its tags (a flirt, a prayer, a threat, an offered
 * seat), the feeling it was said in and whether it answered the question. "Etwas von dir erzählen" always fits.
 */
export function remarksFor(block: Pick<Block, "tags"> | null, feeling: Feeling, speaker: Pick<Villager, "age">, stance: Stance | null = null, text?: string): RemarkTone[] {
  const tags = new Set<string>(block?.tags ?? []);
  const out: RemarkTone[] = [];
  if (feeling === "grief") out.push("beileid");
  if (feeling === "fear") out.push("beruhigen");
  // Kontern und beschwichtigen nur, wenn die Zeile selbst grob ist: nach einer ruhigen Erinnerung einer
  // wütenden Person („Der kalte Absatz am Graben …“) kam sonst „Jetzt bin ich dran. Ich kann auch deutlich werden.“
  const rough = tags.has("threat") || tags.has("crude") || stance === "refuse" || (feeling === "anger" && (text === undefined || /!/.test(text) || stance === "deflect"));
  if (rough && speaker.age >= 14) out.push("kontern", "gelassen");
  if (tags.has("flirt") && speaker.age >= 18) out.push("flirten", "abblitzen");
  if (tags.has("religious")) out.push("fromm");
  if (tags.has("laugh") || feeling === "glee") out.push("mitlachen");
  if (tags.has("occult") || tags.has("moor") || feeling === "madness") out.push("mitspielen");
  if (tags.has("food") || tags.has("drink") || tags.has("sitting")) out.push("dazusetzen");
  // Auf eine Aussage kann man sich bedanken, einem Ausweichen gut zureden.
  if (stance === "truth" || stance === "lie") out.push("danken");
  else if (stance !== null) out.push("zureden");
  out.push("erzaehlen");
  return out;
}

/** The register a question is asked in: mostly the one that answers the person's feeling. */
export function registerFor(feeling: Feeling, rng: () => number): Register {
  const fitting: Register = feeling === "grief" || feeling === "fear" ? "sanft" : feeling === "anger" ? "fest" : feeling === "glee" || feeling === "greed" ? "locker" : "sachlich";
  return rng() < 0.7 ? fitting : "sachlich";
}

/** `opfer`: the person asked is the (living) victim, so „Ich muss auch nach dir fragen“ does not fit. */
export type QuestionFacts = { readonly Opfer?: string | undefined; readonly Person?: string | undefined; readonly opfer?: boolean };

/** What the investigator says when he asks; `again` puts a short "Das reicht mir nicht." in front. */
export function questionLine(occasion: Occasion, feeling: Feeling, facts: QuestionFacts, again: boolean, rng: () => number, said?: Set<string>): string {
  const all = investigatorLines();
  const key = occasion === "about_person" && facts.Person === undefined ? "about_person_offen" : occasion === "whereabouts" && facts.opfer === true && all.fragen.whereabouts_opfer !== undefined ? "whereabouts_opfer" : occasion;
  const cell = (all.fragen as Readonly<Record<string, Readonly<Record<Register | "kurz", readonly string[]>>>>)[key];
  if (cell === undefined) return "";
  const fill = (t: string) => t.replaceAll("{Opfer}", facts.Opfer ?? "das Opfer").replaceAll("{Person}", facts.Person ?? "");
  const tail = (t: string) => t.match(/[^.!?…]+\?\s*$/)?.[0]?.trim() ?? t;
  if (again) {
    // Auch die kurze Nachfrage nicht wortgleich wie eine Frage vorher im Fall („Wem traust du es zu?“ zweimal).
    const short = said === undefined ? cell.kurz : cell.kurz.filter((l) => !said.has(`frage|${tail(l)}`));
    const q = pick(short.length > 0 ? short : cell.kurz, rng);
    said?.add(`frage|${tail(q)}`);
    return tidy(`${pick(all.nachfragen, rng, said)} ${fill(q)}`);
  }
  // Dieselbe Kernfrage nicht zweimal im Fall: zwölf der vierzig Ortsfragen enden auf „Wo warst du in der Nacht?“,
  // und in jedem dritten Fall fragte Brack zwei Leute wortgleich (nur der Vorspann war anders).
  const lines = cell[registerFor(feeling, rng)];
  const fresh = said === undefined ? lines : lines.filter((l) => !said.has(`frage|${tail(l)}`));
  const line = pick(fresh.length > 0 ? fresh : lines, rng, said);
  said?.add(`frage|${tail(line)}`);
  return tidy(fill(line));
}

/** A line of the person in answer to the investigator's tone, in their voice (address, word swaps). */
export function inVoice(text: string, speaker: Villager, investigatorSurname: string, withAddress = true): string {
  const address = withAddress ? speaker.voiceRules.address.replaceAll("{Nachname}", investigatorSurname) : "";
  let t = address === "" ? text.replace(/,?\s*\{Anrede\}\s*,?/g, " ") : text.replaceAll("{Anrede}", address);
  t = replaceWords(t, speaker.voiceRules.replace);
  return tidy(t);
}

export const pickLine = pick;

export { namesTrade } from "./voice/voice.ts";
