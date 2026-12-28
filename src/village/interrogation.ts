import type { Cast } from "./casting.ts";
import { genusOf, prng, type Genus, type VillageState, type Villager } from "./register.ts";
import { canGiveIn, closeness, DODGES, opinionOf, react, rephrase, say, victimAlive, victimOf, type Answer, type Reaction, type ReactionContext } from "./reaction.ts";
import { hourText } from "./clock.ts";
import { MOOR_EDGE, TAVERN } from "./moor.ts";
import { confirmOf, contradicts, HOME, nightOf, offHour, sawOf, SPOTS, type Night, type Testimony } from "./nacht.ts";
import { inVoice, investigatorLines, namesTrade, OPEN_TONES, openOutcome, pickLine, pickLine as pickShared, questionLine, reactionPool, registerFor, REMARK_TONES, remarkOutcome, remarksFor, type OpenTone, type Outcome, type RemarkTone } from "./ermittler.ts";
import { blockById, type Bank, type Occasion, type Transition } from "./voice/blocks.ts";
import { akin, canTell, feudBetween } from "./dorfwissen.ts";
import { nameAs, tidy, unstrange } from "./voice/voice.ts";

// Verhör (interrogation): the player questions the people of one case. Two rules from Seb:
// pressure is only possible with leverage, and leverage only comes from others (an accusation, a
// secret someone knows, an alibi that does not hold). Every person has a patience meter; each
// question costs one point, pressure costs more, and wrong pressure costs most. At zero the person
// is done with the investigator for this case.
//
// The state is rebuilt by replaying a list of actions, so the tester needs no server memory.

export type LeverageKind = "accusation" | "secret" | "alibi" | "lie";
export type Leverage = {
  readonly id: number;
  readonly against: string;
  /** Who gave it to the investigator. */
  readonly from: string;
  readonly kind: LeverageKind;
  readonly text: string;
  /** Whether it is true. The player does not see this. */
  readonly true: boolean;
  readonly secretId?: string;
  /** An accusation the person really believed (stance truth): a wrong one is a mistake, not a lie. */
  readonly honest?: boolean;
  /** kind alibi: what the witness said about the night, and what the person had claimed. */
  readonly night?: { readonly claim: string; readonly t: Testimony };
};

/** `about`: for about_person, whom the question is about (missing = whoever the person names on their own). */
export type Action =
  | { readonly kind: "ask"; readonly who: string; readonly occasion: Occasion; readonly about?: string; /** greeting only: the tone the investigator opens in (missing = amtlich). */ readonly tone?: OpenTone }
  /** Answer the person's tone with a remark of your own: comfort, counter, flirt back, pray along … */
  | { readonly kind: "remark"; readonly who: string; readonly tone: RemarkTone }
  | { readonly kind: "press"; readonly who: string; readonly leverage: number }
  /** Answer the person's counter-question: honestly, firmly ("Ich stelle hier die Fragen") or wave it off. */
  | { readonly kind: "reply"; readonly who: string; readonly how: ReplyHow }
  /** About the night: „Wen hast du gesehen?“, or with `about` „X sagt, er war dort. Stimmt das?“ (once X has said where he was). */
  | { readonly kind: "witness"; readonly who: string; readonly about?: string }
  /** End the talk for now: the investigator takes his leave, the person answers. Costs nothing; one can come back. */
  | { readonly kind: "farewell"; readonly who: string };

export const REPLIES = ["ehrlich", "bestimmt", "abwinken"] as const;
export type ReplyHow = (typeof REPLIES)[number];
/** What the investigator says, and what the button promises. */
export const REPLY_DE: Readonly<Record<ReplyHow, { readonly label: string; readonly say: string }>> = {
  ehrlich: { label: "Ehrlich antworten (+1 Geduld)", say: "Ich frag, weil ich wissen will, was passiert ist. Mehr steckt nicht dahinter." },
  bestimmt: { label: "„Ich stelle hier die Fragen.“ (−1 Geduld)", say: "Ich stelle hier die Fragen." },
  abwinken: { label: "Abwinken", say: "Lassen wir das." },
};

/**
 * `answer`: the answer that was given, with the block it was said in (asking again picks a new one).
 * `closing`: the line the person ends the conversation with when patience runs out; a line of its
 * own, never glued to the answer.
 */
export type LogEntry = {
  readonly action: Action;
  readonly who: string;
  readonly text: string;
  readonly effects: readonly string[];
  readonly answer?: Answer;
  readonly closing?: string;
  /** What the investigator said: his opening, his question in the register that fits the person, his remark. */
  readonly said?: string;
  /** How an opening tone or a remark landed. */
  readonly outcome?: Outcome;
  /** People the person named as seen in the night. */
  readonly named?: readonly string[];
};

/** How often a well-placed remark wins patience back from one person in one case. */
export const REMARK_BONUS_MAX = 2;

/** Answer and closing line as one text, for views that show a talk as plain lines. */
export function fullText(e: { readonly text: string; readonly closing?: string | undefined }): string {
  return e.closing === undefined ? e.text : `${e.text} ${e.closing}`;
}

export type InterrogationState = {
  readonly cast: Cast;
  readonly village: VillageState;
  readonly reactions: ReadonlyMap<string, Reaction>;
  readonly patience: Map<string, number>;
  readonly maxPatience: Map<string, number>;
  readonly leverage: Leverage[];
  readonly usedLeverage: Set<number>;
  readonly exposed: Set<string>;
  readonly asked: Set<string>;
  readonly closed: Set<string>;
  readonly confessed: Set<string>;
  readonly log: LogEntry[];
  /** Answers to "Was hältst du von X?" about people the person would not name on their own, `who|about`. */
  readonly opinions: Map<string, Answer>;
  /** The latest answer per question key once a person gave in on asking again (Nachhaken). */
  readonly given: Map<string, Answer>;
  /** Per person: their last answer was a counter-question the investigator can still reply to. */
  readonly pending: Map<string, { readonly key: string; readonly answer: Answer }>;
  /** Per person: the line they said last, as long as the investigator may still answer its tone with a remark. */
  readonly remarkable: Map<string, { readonly blockId: string | null; readonly feeling: Answer["feeling"]; readonly stance: Answer["stance"]; readonly text?: string }>;
  /** Per person: how many remarks already won patience back. */
  readonly remarkBonus: Map<string, number>;
  /** Lines the investigator already said in this case, so he does not repeat himself. */
  readonly saidLines: Set<string>;
  /**
   * `who|id`: this person has already said that name in the case (as suspect, witness, in a mention or
   * anywhere in a line). Whoever said a name cannot pretend not to know who that is.
   */
  readonly spoken: Set<string>;
  /** People the investigator already talked to in an earlier case of the run (latest meeting). */
  readonly met: ReadonlyMap<string, Met>;
  /** Verdicts of earlier cases of the run: whom Brack accused, whether they were convicted and hanged. */
  readonly verdicts: readonly PastVerdict[];
  /** The investigator is wounded (set by the investigation); the first person he greets notices it. */
  wounded: boolean;
  /** Someone avenging a verdict tells the village what Brack did (set by the investigation); the first person he greets has heard it. */
  gossip: string | undefined;
  /** Who ambushed the investigator before this case and is part of it (set by the investigation). */
  attacker: string | undefined;
  /** Victims killed in earlier cases of the run. */
  readonly mourned: readonly string[];
  /** Found dead during this case (the culprit struck again; set by the investigation). Nobody is asked about them as if alive. */
  readonly slain: Set<string>;
  /** Who found the victim or reported them missing, as the report says (set by the investigation). */
  finder: string | undefined;
  /** Not the first case of the run: Brack is no longer new in Hagsend. */
  readonly laterCase: boolean;
  /** Who first sent the investigator to this person in this case (a mention: „Red mal mit X“). */
  readonly referred: Map<string, string>;
  /** Where everyone was that night and who saw whom (nacht.ts). */
  readonly night: Night;
  /** People who told Brack where they were. */
  readonly placed: Set<string>;
  /** What witnesses told Brack about other people's night. */
  readonly testimonies: { readonly from: string; readonly about: string; readonly t: Testimony }[];
  /** People who told Brack that an hour of the night is missing (moor.ts). */
  readonly gaps: Set<string>;
  /** Leverage whose source has forgotten saying it: nobody repeats it before a court. */
  readonly forgotten: Set<number>;
  readonly ctx: ReactionContext;
  readonly rng: () => number;
};

/**
 * A talk from an earlier case of the run: whom it was about (`opfer`, human victims only), whether the
 * person was the victim, how it ended, and the person's lines then (`used`, keys of the repeat lock), so
 * they do not say the same sentences again and Brack does not introduce himself twice.
 */
export type Met = { readonly id: string; readonly opfer?: string; readonly wasVictim: boolean; readonly ended: "gut" | "zu" | "vorgehalten"; readonly used: readonly string[]; /** Their accusation, held against someone, proved wrong. */ readonly misled?: boolean; /** Their accusation, held against someone, brought a confession. */ readonly helped?: boolean };

/** How often Brack opens with who sent him, when someone did. */
export const REFERRAL_GREETING = 0.5;

/** Opening lines that only fit the first days in the village. */
const NEW_HERE = /neu in Hagsend|neu hier|noch schlecht aus|gerade angekommen|erst angekommen|\bFremde[nr]?\b|in der Kutsche|Bis man mich hier kennt|fremd hier/i;

/**
 * How the speaker names someone in a line of the engine: by first name when they share a surname or
 * someone else in the case does („Über manches bei Eldred red ich lieber nicht.“ from Frank about Eliza Eldred),
 * else as the speaker usually names people. The same rule as for the bank facts (reaction.ts).
 */
function callIn(s: InterrogationState, v: Villager, other: Villager): string {
  const last = (n: string) => n.split(/\s+/).at(-1);
  const shared = last(other.name) === last(v.name) || s.cast.participants.some((p) => p.id !== other.id && last(person(s, p.id).name) === last(other.name));
  return shared ? other.name.split(/\s+/)[0]! : nameAs(v, other.name);
}

/** Someone this person was close to (family, love, loyalty) who was killed in an earlier case of the run. */
export function mournedTie(s: InterrogationState, who: string): string | undefined {
  const v = person(s, who);
  for (const id of [...s.mourned, ...s.slain].reverse()) {
    if (id === who || !v.bonds.some((b) => b.to === id && (b.kind === "family" || b.kind === "love" || b.kind === "loyalty") && b.strength >= 3)) continue;
    const other = s.village.villagers.find((x) => x.id === id);
    if (other !== undefined) return id;
  }
  return undefined;
}

/** Brack's greeting and remark lines said in this case, to carry into the next (only whole pool lines). */
/** The goodbyes people say back („Gut. Ich mach dann mal weiter.“, „Merk dir den Namen.“): not the same twice in a run. */
function farewellPools(all: ReturnType<typeof investigatorLines>): string[] {
  const a = all.abschied;
  if (a === undefined) return [];
  return [...Object.values(a.antwort ?? {}).flat(), ...(a.knapp ?? []), ...(a.nachVerdacht ?? []), ...(a.nachAusweichen ?? []), ...(a.nachFalschemVorhalt ?? [])];
}

/** Lines about the night that would be heard several times in one run. */
const NIGHT_POOLS = ["frage", "pruefen", "dort", "draussen", "niemandHeim", "vage", "weissNicht", "weissNichtHeim", "grund"] as const;

export function brackLines(s: InterrogationState): string[] {
  const all = investigatorLines();
  // Auch die Ortsfarben („Hab noch Strümpfe gestopft, bis die Kerze aus war.“) und die Farben zu Verdacht und Meinung
  // („Frag mich nicht warum. Mein Bauch sagt’s.“): sonst sagten sie im selben Lauf drei Leute.
  const pools = new Set([...Object.values(all.einstiege).flatMap((x) => x.saetze), ...Object.values(all.einwuerfe).flatMap((x) => x.saetze), ...Object.values(all.farbe?.ort ?? {}).flat(), ...Object.values(all.farbe?.verdacht ?? {}).flat(), ...Object.values(all.farbe?.meinung ?? {}).flat(), ...Object.values(all.wissen ?? {}).flat(), ...farewellPools(all), ...NIGHT_POOLS.flatMap((k) => all.nacht[k])]);
  // Die Hinweissätze („Red mal mit … Da erfährst du vielleicht mehr als bei mir.“) auch: als eigene Schlüssel für den Lauf.
  return [...s.saidLines].flatMap((x) => (pools.has(x) ? [x] : /^(erwaehnung|abschied)\|\d+$|^wissen\|/.test(x) ? [`lauf:${x}`] : []));
}

/** An accusation of an earlier case of the run and how it ended. */
export type PastVerdict = { readonly id: string; readonly convicted: boolean; readonly hanged: boolean };

/** Questions the investigator can ask. */
export const QUESTIONS: readonly Occasion[] = ["whereabouts", "about_victim", "suspicion", "about_person", "own_secret"];

/** Patience cost of an action. */
export const COST = { ask: 1, press: 1, wrongPress: 3, repeat: 1 } as const;

export function startInterrogation(village: VillageState, cast: Cast, bank: Bank, opts: { investigatorSurname?: string; met?: readonly Met[]; verdicts?: readonly PastVerdict[]; mourned?: readonly string[]; brackSaid?: readonly string[]; laterCase?: boolean } = {}): InterrogationState {
  // Wen Brack schon kennt, der sagt nicht dieselben Sätze wie im letzten Fall („In Wachs krieg ich aus dem Kopf
  // grad noch die Ohren hin.“ zweimal, Lauf-Mitschriften 12-22).
  const met = new Map((opts.met ?? []).filter((m) => cast.participants.some((p) => p.id === m.id)).map((m) => [m.id, m] as const));
  const told = (k: string) => /^(rumour|feud|tie|farbe|said)\|/.test(k);
  const ctx: ReactionContext = { village, cast, bank, used: new Set([...met.values()].flatMap((m) => m.used.filter((k) => !told(k)))), allAnswers: true, investigatorSurname: opts.investigatorSurname, laterCase: opts.laterCase ?? false };
  const reactions = new Map<string, Reaction>();
  const patience = new Map<string, number>();
  for (const p of cast.participants) {
    const r = react(ctx, p.id);
    if (r.answers.length === 0) continue; // tot oder verschwunden
    reactions.set(p.id, r);
    patience.set(p.id, r.patience);
  }
  return {
    cast,
    village,
    reactions,
    patience,
    maxPatience: new Map(patience),
    leverage: [],
    usedLeverage: new Set(),
    exposed: new Set(),
    asked: new Set(),
    closed: new Set(),
    confessed: new Set(),
    log: [],
    opinions: new Map(),
    given: new Map(),
    pending: new Map(),
    remarkable: new Map(),
    remarkBonus: new Map(),
    // Bracks Einstiege und Einwürfe aus früheren Fällen: dieselben Witze nicht in jedem Fall („weil ich so gern fremde Leute aufhalte“).
    saidLines: new Set([...(opts.brackSaid ?? []), ...[...met.values()].flatMap((m) => m.used.filter(told).map((k) => (k.startsWith("said|") ? k.slice(5) : k)))]),
    spoken: new Set(),
    met,
    verdicts: opts.verdicts ?? [],
    wounded: false,
    gossip: undefined,
    attacker: undefined,
    // Auch wer gerade im Fall einen Angehörigen verloren hat, bekommt Bracks Beileid: Seth Sherratt wurde nach dem Tod
    // seines Vaters mit einem Witz über den Pfarrer begrüßt (Seed 3304, Fall 4).
    mourned: [...(opts.mourned ?? []), ...(victimAlive(cast) || cast.target !== null ? [] : cast.participants.filter((p) => p.role === "victim").map((p) => p.id))],
    slain: new Set(),
    finder: undefined,
    laterCase: opts.laterCase ?? false,
    referred: new Map(),
    night: nightOf(village, cast),
    placed: new Set(),
    testimonies: [],
    gaps: new Set(),
    forgotten: new Set(),
    ctx,
    rng: prng(cast.seed ^ 0x7e57),
  };
}

const person = (s: InterrogationState, id: string): Villager => s.village.villagers.find((v) => v.id === id)!;
const isCulprit = (s: InterrogationState, id: string) => s.cast.participants.some((p) => p.id === id && p.role === "culprit");

function addLeverage(s: InterrogationState, l: Omit<Leverage, "id">, effects: string[]): void {
  const dup = s.leverage.find((x) => x.against === l.against && x.kind === l.kind && x.from === l.from && x.secretId === l.secretId);
  if (dup !== undefined) return;
  const lev = { ...l, id: s.leverage.length + 1 };
  s.leverage.push(lev);
  effects.push(`Druckmittel gegen ${person(s, l.against).name}: ${l.text}`);
}

/** Spend patience; at zero the person closes the conversation with a line of their own. */
function spend(s: InterrogationState, who: string, cost: number, effects: string[]): string | null {
  const left = (s.patience.get(who) ?? 0) - cost;
  s.patience.set(who, Math.max(0, left));
  if (left > 0) return null;
  s.closed.add(who);
  // Nachhaken geht jetzt nicht mehr, also wird es auch nicht mehr empfohlen.
  effects.forEach((x, i) => (effects[i] = x.replace(/ Nachhaken lohnt sich vielleicht\.$/, "")));
  effects.push(`${person(s, who).name} redet in diesem Fall nicht mehr mit dir.`);
  const r = s.reactions.get(who)!;
  return say(s.ctx, r.villager, "out_of_patience", null, r.feeling, r.base, victimOf(s.village, s.cast), s.rng).text;
}

function answerOf(s: InterrogationState, who: string, occasion: Occasion): Answer | undefined {
  return s.given.get(`${who}|${occasion}`) ?? s.reactions.get(who)?.answers.find((a) => a.occasion === occasion);
}

/** Small deterministic stream for one moment, so new lines do not shift the dice of later pressure. */
function momentRng(s: InterrogationState, ...parts: string[]): () => number {
  let h = 2166136261 ^ s.cast.seed;
  for (const c of [...parts, String(s.log.length)].join("|")) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return prng(h >>> 0);
}

/** The people one can ask this person about: everyone else in the case who is not a victim. */
export function aboutTargets(s: InterrogationState, who: string): string[] {
  // Wer im Fall tot aufgefunden wurde, ist kein „Wie denkst du über Kenelm Gorell?“ mehr (Blindtest Seed 131042).
  return s.cast.participants.filter((p) => p.id !== who && p.role !== "victim" && !s.slain.has(p.id)).map((p) => p.id);
}

function ask(s: InterrogationState, who: string, occasion: Occasion, aboutId?: string, tone?: OpenTone): LogEntry {
  const action: Action = aboutId !== undefined ? { kind: "ask", who, occasion, about: aboutId } : tone !== undefined && occasion === "greeting" ? { kind: "ask", who, occasion, tone } : { kind: "ask", who, occasion };
  const v = person(s, who);
  const effects: string[] = [];
  if (s.closed.has(who)) return { action, who, text: "(schweigt)", effects: [`${v.name} redet nicht mehr mit dir.`] };
  let a = answerOf(s, who, occasion);
  let key = `${who}|${occasion}`;
  // „Was hältst du von X?“: über jemand anderen als den, den die Person selbst nennen würde.
  if (occasion === "about_person" && aboutId !== undefined && a?.about?.person !== aboutId) {
    if (!aboutTargets(s, who).includes(aboutId)) return { action, who, text: "(über diese Person kann sie dir nichts sagen)", effects };
    const r = s.reactions.get(who);
    const okey = `${who}|${aboutId}`;
    let o = s.opinions.get(okey);
    if (o === undefined && r !== undefined) {
      o = opinionOf(s.ctx, r, aboutId, momentRng(s, "meinung", who, aboutId)) ?? undefined;
      if (o !== undefined) s.opinions.set(okey, o);
    }
    a = o;
  }
  if (occasion === "about_person" && a !== undefined) a = afterAccusation(s, who, a);
  if (occasion === "about_person") key = `${who}|about_person|${aboutId ?? a?.about?.person ?? ""}`;
  if (a === undefined) return { action, who, text: "(dazu kommt nichts)", effects };
  // Wer den Namen selbst schon gesagt hat, oder wer zur Familie gehört, kann nicht so tun, als kenne er die
  // Person nicht („Ich vermute, Lawrence war’s.“ → „Lawrence? Ich bring die Namen durcheinander.“).
  const feignTarget = occasion === "about_person" ? (aboutId ?? a.about?.person) : occasion === "about_victim" ? s.cast.participants.find((p) => p.role === "victim")?.id : undefined;
  if (a.stance === "feign" && feignTarget !== undefined && !s.asked.has(key) && knowsByName(s, who, feignTarget)) {
    a = rephrase(s.ctx, v, a, momentRng(s, "kennt", key), canGiveIn(s.ctx, who, a) ? "truth" : "evade");
    s.given.set(key, a);
  }
  const repeat = s.asked.has(key);
  s.asked.add(key);
  s.asked.add(`${who}|${occasion}`);
  // Die Begrüßung kostet keine Geduld und liefert nichts; wer schon begrüßt ist, nickt nur.
  if (occasion === "greeting") {
    // Nur was die Person sagt: „Newton Ormiston sieht dich wieder an. „Noch was?““ stand als Rede in ihrer Blase (Blindtest Seed 131042).
    if (repeat) return { action, who, text: pickLine(AGAIN_REPLIES, momentRng(s, "weiterreden", who, String(s.log.length)), s.saidLines), effects, answer: a };
    const greeted = open(s, who, tone ?? "amtlich", a, effects);
    noteSpoken(s, who, { ...a, text: greeted.text });
    // Steht die Begrüßung aus der Textbank nicht mehr in der Blase (Wiedersehen: „Ach, du. Was ist diesmal passiert?“),
    // bieten ihre Tags keine Einwürfe an: sonst kam „Der Herr hat Geduld mit uns.“ (Seed 4204, Fall 5).
    const shown = greeted.text.includes(a.text.split(/(?<=[.!?…])\s+/)[0]!.trim());
    return { action, who, effects, answer: shown ? a : { ...a, blockId: null }, ...greeted };
  }

  // Ist das Geheimnis hinter der Standardlüge schon heraus, lügt die Person nicht weiter darüber
  // („Aufgeflogen: Verkauft Beichten …“ → „Ich trage keine Beichte aus der Kirche.“).
  if (occasion === "own_secret" && secretOut(s, who)) {
    const lines = investigatorLines().geheimnisBekannt ?? ["Das weißt du doch schon."];
    const text = inVoice(pickLine(lines, momentRng(s, "bekannt", who), s.saidLines, namesTrade(v)), v, s.ctx.investigatorSurname ?? "Brack", false);
    const said: Answer = { ...a, stance: "truth", truthful: true, blockId: "ermittler.geheimnis-bekannt", text };
    const closing = spend(s, who, COST.ask, effects);
    return { action, who, text, effects, answer: said, ...(closing !== null ? { closing } : {}) };
  }
  if (repeat) a = s.given.get(key) ?? a;
  // Druckmittel aus der Antwort.
  const levBefore = s.leverage.length;
  if (!repeat) noteSpoken(s, who, a);
  if (!repeat) leverageFrom(s, who, occasion, a, effects);
  // Ein Druckmittel aus einer Meinung muss man hören: sonst stand „deutet an, dass X etwas verbirgt“ im Buch,
  // obwohl die Person nur „Ich find Frank ganz nett.“ gesagt hatte (Gesprächsnotiz 1, Daniel/Frank).
  const hinted = s.leverage.slice(levBefore).find((l) => l.kind === "secret" && l.from === who);
  // Nachhaken: dieselbe Aussage, andere Worte aus der Textbank. Wer nur ausgewichen ist und nichts
  // zu verbergen hat, gibt nach und sagt jetzt, was er weiß.
  let said = a;
  if (repeat) {
    const giveIn = canGiveIn(s.ctx, who, a);
    const rng = momentRng(s, "nochmal", key);
    said = rephrase(s.ctx, v, a, rng, giveIn ? "truth" : undefined);
    if (said.blockId === "standardluege") said = { ...said, text: withoutStockOpener(said.text) };
    // Wer noch einmal gefragt wird, erzählt etwas Neues über das Opfer oder den Menschen, statt dieselbe Leere zu wiederholen.
    if (occasion === "about_victim" || occasion === "about_person") said = villageLine(s, who, v, said, rng, true) ?? said;
    // Ein Auftakt verbindet die zweite Antwort mit der ersten, und er muss zu dem passen, was folgt:
    // wer nachgibt, lenkt ein („Na schön.“); wer wieder ausweicht, wehrt ab („Du lässt nicht locker.“);
    // wer zu einer Meinung noch etwas sagt, legt nach („Was willst du noch hören?“); nur wer dieselbe
    // Aussage wiederholt (Ort, Name, Standardlüge), sagt „Hab ich doch gesagt.“
    const kind: Transition =
      giveIn && said.stance === "truth" ? "einlenken" : said.stance !== null && DODGES.includes(said.stance) ? "abwehren" : occasion === "about_victim" || occasion === "about_person" ? "nachlegen" : "nachhaken";
    said = { ...said, text: `${transition(s, who, kind, rng, said.feeling)} ${said.text}` };
    if (giveIn && said.stance === "truth") {
      s.given.set(key, said);
      effects.push(`${v.name} gibt nach und antwortet doch.`);
      leverageFrom(s, who, occasion, said, effects);
    }
  } else if (occasion === "own_secret" && said.blockId === "standardluege" && (v.standingLie.answers?.length ?? 0) === 0) {
    // Die Standardlüge ist eine Behauptung, keine Antwort auf „Was verschweigst du?“. Erst abstreiten,
    // dann die Behauptung, sonst steht sie da wie ein Rätsel (Seb 2026-12-19: „schwammig“).
    const lead = DENIALS[Math.floor(momentRng(s, "abstreiten", key)() * DENIALS.length)]!;
    said = { ...said, text: `${lead} ${said.text}` };
  } else if (occasion === "own_secret" && said.blockId === "standardluege") {
    said = { ...said, text: freshOpener(s, v, said.text, key) };
  } else if (occasion === "own_secret" && said.stance === "truth") {
    // Ein Geheimnis kommt nicht aus dem Nichts: erst ein Satz, der nachgibt, dann das Geheimnis.
    said = { ...said, text: `${transition(s, who, "einlenken", momentRng(s, "geheimnis", key), said.feeling)} ${said.text}` };
  } else if (a.stance !== null && DODGE_NOTE[a.stance] !== undefined) {
    const note = occasion === "suspicion" && a.stance === "deflect" ? "schickt dich weiter, statt jemanden zu beschuldigen." : DODGE_NOTE[a.stance];
    effects.push(`${v.name} ${note}${canGiveIn(s.ctx, who, a) ? " Nachhaken lohnt sich vielleicht." : ""}`);
    if (occasion === "own_secret" && a.stance === "evade") said = { ...said, text: dodgeSecret(s, v, said, key) };
  }
  if (!repeat) said = nightReason(s, who, said, effects) ?? withColour(s, who, said);
  if (occasion === "about_victim") {
    const before = said.text;
    said = finderDodge(s, who, v, griefDodge(s, who, v, said));
    // Wer mit seiner Trauer oder dem Fund ausweicht, stellt sich nicht unwissend und fragt nichts zurück: die Notiz sagt „weicht aus“.
    if (said.text !== before && (said.stance === "feign" || said.stance === "deflect")) {
      const old = DODGE_NOTE[said.stance]!;
      said = { ...said, stance: "evade" };
      const i = effects.findIndex((x) => x.startsWith(`${v.name} ${old}`));
      if (i >= 0) effects[i] = effects[i]!.replace(old, DODGE_NOTE.evade!);
    }
  }
  if (hinted !== undefined) said = { ...said, text: `${said.text} ${hintLine(s, who, hinted.against, said.text)}` };
  said = { ...said, text: onceInFull(s, said.text) };
  if (!repeat && occasion === "about_victim") said = { ...said, text: echoOnce(s, said) };
  noteSpoken(s, who, said);
  const closing = spend(s, who, repeat ? COST.repeat : COST.ask, effects);
  if (closing === null && said.stance === "deflect" && occasion !== "suspicion") s.pending.set(who, { key, answer: said });
  return { action, who, text: said.text, effects, answer: said, ...(closing !== null ? { closing } : {}) };
}

const NAME_SLOT = /\{Name\}(?:(s)(?!\p{L}))?/gu;
/** „{Name}s Damm“ with a name on s, x, z or sch: „Hamish’ Damm“, not „Hamishs Damm“ (Seed 966); sch is covered by sh. */
function withGenitive(name: string, gen: string | undefined): string {
  if (gen === undefined || gen === "") return name;
  return /(s|ß|x|z|sh|ce)$/.test(name) ? `${name}’` : `${name}s`;
}

/**
 * Many answers about the victim open with the echo „Der Rußballen mit dem Ledergriff?“; asked in turn,
 * three people of one case opened with the same words (Seed 38). The first one keeps the echo, after
 * that it is dropped when the rest of the line stands on its own.
 */
function echoOnce(s: InterrogationState, a: Answer): string {
  const victim = a.facts?.Opfer;
  if (victim === undefined || victim === "") return a.text;
  // Am Satzanfang groß: „die Nische unter dem Wehr“ → „Die Nische unter dem Wehr?“
  const echo = `${victim.charAt(0).toUpperCase()}${victim.slice(1)}? `;
  if (!a.text.startsWith(echo)) return a.text;
  if (!s.saidLines.has("echo|opfer")) {
    s.saidLines.add("echo|opfer");
    return a.text;
  }
  const rest = a.text.slice(echo.length).trim();
  if (rest.length < 12 || !/^\p{Lu}/u.test(rest)) return a.text;
  return rest;
}

/**
 * A full name once per answer, then the first name: „Meinen besten Egel würd ich für Jonathan Laverick nicht
 * aufwecken. Jonathan Laverick hat den Stempel festgeleimt. … Jonathan Laverick hat auch so eine Geschichte“
 * (Seed 937, bank line + feud + hint each with the full name). Kept when two people of the case share the first name.
 */
function onceInFull(s: InterrogationState, text: string): string {
  const people = s.cast.participants.map((p) => person(s, p.id));
  let out = text;
  for (const p of people) {
    const first = p.name.split(/\s+/)[0]!;
    if (first === p.name || people.some((o) => o.id !== p.id && o.name.split(/\s+/)[0] === first)) continue;
    const at = out.indexOf(p.name);
    if (at < 0) continue;
    const head = out.slice(0, at + p.name.length);
    out = head + out.slice(head.length).split(p.name).join(first);
  }
  return out;
}

/**
 * A general bank line that dodges the question about one's own secret jumps to some other topic
 * („Gin! Schnell, bevor mir das Glas fällt!“). Without a word that waves the question away first,
 * it reads like a riddle; with one („Ach, lass das Gerede.“) the change of topic is plainly a dodge.
 * Figur lines are written for the question and stay as they are.
 */
function dodgeSecret(s: InterrogationState, v: Villager, said: Answer, key: string): string {
  if (said.blockId?.startsWith("figur.") === true) return said.text;
  const leads = investigatorLines().geruecht?.ausweichen?.[said.feeling];
  if (leads === undefined || leads.length === 0) return said.text;
  const lead = inVoice(pickLine(leads, momentRng(s, "ausweichen", key), s.saidLines, namesTrade(v)), v, s.ctx.investigatorSurname ?? "Brack", false);
  // Lead and dodge together stay about as short as a greeting: the dodge keeps its first sentence and
  // only as many more as fit.
  const parts = said.text.match(/[^.!?…]+[.!?…]+[“”"»]*\s*/g)?.map((x) => x.trim()) ?? [said.text];
  let out = `${lead} ${parts[0] ?? said.text}`;
  for (const p of parts.slice(1)) {
    if (`${out} ${p}`.length > DODGE_MAX) break;
    out = `${out} ${p}`;
  }
  return out;
}
export const DODGE_MAX = 110;

/** The sentence that lets a secret show through an opinion („Nur: Bei Frank ist nicht alles so, wie es aussieht.“). */
function hintLine(s: InterrogationState, who: string, about: string, before = ""): string {
  const v = person(s, who);
  // Steht der Name schon zweimal in der Antwort, ohne ihn ein drittes Mal: „Mir ist Henry zu langatmig. Wenn Henry auf
  // der Straße ist, … An Henry hängt mehr, als man sieht.“ (Lauf-Mitschriften 12-22).
  const o = person(s, about);
  const forms = [...new Set([o.name, ...o.name.split(/\s+/)])].filter((x) => x.length > 2);
  const times = (before.match(new RegExp(`\\b(${forms.join("|")})\\b`, "g")) ?? []).length;
  const plain = investigatorLines().andeutungOhneName;
  if (times >= 2 && plain !== undefined && plain.length > 0) {
    const he = o.sex === "f" ? "sie" : "er";
    return inVoice(pickLine(plain, momentRng(s, "andeutung", who, about), s.saidLines, namesTrade(v)).replaceAll("{Er}", he[0]!.toUpperCase() + he.slice(1)).replaceAll("{er}", he), v, s.ctx.investigatorSurname ?? "Brack", false);
  }
  const lines = investigatorLines().andeutung ?? ["Aber bei {Name} ist nicht alles, wie es aussieht."];
  return inVoice(pickLine(lines, momentRng(s, "andeutung", who, about), s.saidLines, namesTrade(v)).replace(NAME_SLOT, (_, gen: string | undefined) => withGenitive(callIn(s, v, person(s, about)), gen)), v, s.ctx.investigatorSurname ?? "Brack", false);
}

/**
 * Nearly every written standing-lie answer starts with one of a dozen stock openers („Ich hab nichts zu
 * verbergen.“, „Wenn du’s genau wissen willst:“), so three people in one case said the same words. The
 * stock opener comes off; on a first ask the person waves the rumour off with a line nobody in this case
 * has said yet (zeilen.json `geruecht.abwiegeln`), asked again the repeat opener does that job.
 */
const STOCK_OPENERS: readonly string[] = [
  "Da ist nichts dran.", "Da steckt nichts dahinter.", "Das Gerede kannst du vergessen.", "Glaub nicht alles, was man hört.",
  "Mehr ist da nicht.", "Was soll da sein?", "Ich hab nichts zu verbergen.", "Wenn du’s genau wissen willst:", "Das ist schnell erzählt:",
  "Da gibt’s nicht viel zu erzählen.", "Ganz einfach:", "Das ist alles halb so wild.", "Da ist nichts weiter.",
];
function withoutStockOpener(text: string): string {
  const stock = STOCK_OPENERS.find((o) => text.startsWith(`${o} `));
  return stock === undefined ? text : text.slice(stock.length + 1);
}
function freshOpener(s: InterrogationState, v: Villager, text: string, key: string): string {
  const rest = withoutStockOpener(text);
  const pool = investigatorLines().geruecht?.abwiegeln;
  if (rest === text || pool === undefined || pool.length === 0) return text;
  const lead = inVoice(pickLine(pool, momentRng(s, "abwiegeln", key), s.saidLines, namesTrade(v)), v, s.ctx.investigatorSurname ?? "Brack", false);
  return `${lead} ${rest}`;
}

/** Whether the secret behind the person's standing lie came out in this case. */
export function secretOut(s: InterrogationState, who: string): boolean {
  return s.exposed.has(`${who}#${person(s, who).standingLie.protects}`);
}

/** Remembers whose names the person said in this line (and whom the answer is about), see `spoken`. */
function noteSpoken(s: InterrogationState, who: string, a: Answer): void {
  if (a.about?.suspect !== undefined) s.spoken.add(`${who}|${a.about.suspect}`);
  const text = a.text.toLowerCase();
  const said = (w: string) => w.length > 2 && new RegExp(`(?<!\\p{L})${w.toLowerCase()}(?!\\p{L})`, "u").test(text);
  for (const p of s.cast.participants) {
    const parts = person(s, p.id).name.split(/\s+/);
    if (p.id !== who && (said(parts[0]!) || (parts.length > 1 && said(parts.at(-1)!)))) s.spoken.add(`${who}|${p.id}`);
  }
}

/** Whether `who` cannot pretend not to know `id`: said the name already, or shares the family name. */
function knowsByName(s: InterrogationState, who: string, id: string): boolean {
  if (s.spoken.has(`${who}|${id}`)) return true;
  const last = (n: string) => n.split(/\s+/).at(-1);
  const target = s.village.villagers.find((x) => x.id === id);
  return target !== undefined && last(target.name) === last(person(s, who).name);
}

/** Before the standing lie: the person denies having a secret, then says what they claim instead. */
const DENIALS = [
  "Verschweigen? Nichts. Ich sag dir, wie es war:",
  "Da gibt’s nichts zu verschweigen. Hör zu:",
  "Nichts. Und damit du nicht weiter bohrst:",
  "Geheimnisse hab ich keine. Nur das hier:",
  "Ich? Gar nichts. Wenn du’s genau wissen willst:",
  "Was soll da sein? Das Einzige, was ich weiß:",
  "Nichts, was dich angeht. Aber bitte:",
  "Ich hab nichts zu verbergen. Schreib dir das auf:",
];

/** Built-in openers while the bank has no lines for these moments yet (content/stimmen/nachhaken, einlenken). */
const FALLBACK: Readonly<Record<Transition, readonly string[]>> = {
  nachlegen: ["Was willst du noch hören?", "Viel mehr ist da nicht.", "Wenn du’s genauer willst:"],
  abwehren: ["Du lässt nicht locker.", "Frag, so oft du willst.", "Auch beim zweiten Mal nicht."],
  nachhaken: ["Hab ich doch gesagt.", "Noch mal, für dich:", "Das wird nicht anders, wenn du’s zweimal fragst.", "Wie gesagt."],
  einlenken: ["Na schön.", "Hm. Wenn das so ist.", "Gut. Dann sag ich’s dir.", "Schon gut, schon gut."],
};

/** An opener in the person's voice that ties the answer to what came before. */
function transition(s: InterrogationState, who: string, kind: Transition, rng: () => number, feeling?: Answer["feeling"]): string {
  const r = s.reactions.get(who);
  if (r !== undefined) {
    // Im Gefühl der Antwort, die folgt: sonst zittert jemand im Auftakt und klingt im Satz danach gleichgültig.
    const line = say(s.ctx, r.villager, kind, null, feeling ?? r.feeling, r.base, victimOf(s.village, s.cast), rng);
    if (line.blockId !== null) return line.text;
  }
  const list = FALLBACK[kind];
  return list[Math.floor(rng() * list.length)]!;
}

/** Whether the person's last line is a counter-question the investigator can answer. */
export function canReply(s: InterrogationState, who: string): boolean {
  return s.pending.has(who) && !s.closed.has(who);
}

/**
 * Answer a counter-question. Honestly: the person warms up (+1 patience) and answers, or at least
 * says something if they have a reason to hide it. Firmly: costs patience, but forces a statement,
 * which from someone with something to hide is a lie. Waving it off changes nothing.
 */
function reply(s: InterrogationState, who: string, how: ReplyHow): LogEntry {
  const action: Action = { kind: "reply", who, how };
  const v = person(s, who);
  const effects: string[] = [];
  const pend = s.pending.get(who);
  if (s.closed.has(who)) return { action, who, text: "(schweigt)", effects: [`${v.name} redet nicht mehr mit dir.`] };
  if (pend === undefined) return { action, who, text: "(da ist keine Gegenfrage offen)", effects };
  s.pending.delete(who);
  if (how === "abwinken") return { action, who, text: `${v.name} lässt die Frage fallen.`, effects };
  const a = pend.answer;
  const honest = canGiveIn(s.ctx, who, a);
  const to = honest ? "truth" : how === "bestimmt" && (a.occasion === "about_person" || a.occasion === "about_victim" || a.occasion === "own_secret") ? "lie" : "evade";
  if (how === "ehrlich") {
    const max = s.maxPatience.get(who) ?? 1;
    s.patience.set(who, Math.min(max, (s.patience.get(who) ?? 0) + 1));
    effects.push(`Deine ehrliche Antwort stimmt ${v.name} milder.`);
  }
  const rng = momentRng(s, "antwort", who, how);
  // Wer trotzdem nicht antwortet, sagt das klar und als Antwort auf deinen Satz. Vorher kam hier ein
  // zweiter Ausweich-Baustein, der an nichts anschloss („Kannst du kurz halten? Mir war sein Gruß genug.“, Seb 2026-12-18).
  const given: Answer =
    to === "evade"
      ? { ...a, stance: "evade", truthful: null, blockId: "ermittler.bleibt-zu", text: inVoice(pickLine(investigatorLines().gegenfrageBleibtZu, rng, s.saidLines, namesTrade(v)), v, s.ctx.investigatorSurname ?? "Brack") }
      : rephrase(s.ctx, v, a, rng, to);
  // Auch nach einer Gegenfrage: wer X eben beschuldigt hat, findet X danach nicht „recht friedlich“ (Seed 81).
  const answer = given.occasion === "about_person" && given.stance !== "evade" ? afterAccusation(s, who, given) : given;
  // Ein kurzes Einlenken vorweg, damit man hört, dass die Person auf deine Antwort reagiert.
  const said = answer.stance === "evade" ? answer : { ...answer, text: `${transition(s, who, "einlenken", rng, answer.feeling)} ${answer.text}` };
  noteSpoken(s, who, said);
  if (said.stance === "truth") {
    s.given.set(pend.key, said);
    leverageFrom(s, who, a.occasion, said, effects);
  } else if (said.stance === "evade") effects.push(`${v.name} weicht trotzdem aus.`);
  const closing = how === "bestimmt" ? spend(s, who, COST.press, effects) : null;
  return { action, who, text: said.text, effects, answer: said, ...(closing !== null ? { closing } : {}) };
}

/** What the player sees when someone does not answer the question; a lie is never marked. */
const DODGE_NOTE: Partial<Record<string, string>> = {
  evade: "weicht der Frage aus.",
  refuse: "will dazu nichts sagen.",
  deflect: "dreht die Frage um, statt zu antworten.",
  feign: "stellt sich unwissend.",
};

/**
 * Who has just accused someone does not speak warmly of them next (nor of someone Brack said accuses them): „Für mich war’s Grimshaw. Wenn ich dran
 * denk, packt mich die Wut!“ and then „Grimshaw macht die Arbeit, die anfällt.“ (Seed 937). After an
 * accusation the opinion is at most neutral, and cold from the victim or from someone angry.
 */
function afterAccusation(s: InterrogationState, who: string, a: Answer): Answer {
  const target = a.about?.person;
  if (target === undefined || (a.stance !== "truth" && a.stance !== "lie") || a.toward === undefined) return a;
  const accused = s.leverage.some((l) => l.kind === "accusation" && l.from === who && l.against === target);
  // Ebenso umgekehrt: hat Brack der Person vorgehalten, dass der Gefragte sie beschuldigt, redet sie danach nicht warm über ihn.
  const told = s.leverage.some((l) => l.kind === "accusation" && l.from === target && l.against === who && s.usedLeverage.has(l.id));
  if (!accused && !told) return a;
  const hot = s.cast.participants.find((p) => p.id === who)?.role === "victim" || s.reactions.get(who)?.feeling === "anger" || told;
  // Wer fest beschuldigt hat, sagt danach nicht „An Gideon fällt mir wenig auf“ (Blindtest Seed 131042, Katherine).
  // Nur wer selbst sagt, es sei bloß ein Gefühl, bleibt neutral.
  const claim = [...s.log].reverse().find((e) => e.who === who && e.answer?.occasion === "suspicion" && e.answer.about?.suspect === target)?.text ?? "";
  const hedged = HEDGED.test(claim);
  const want = hot ? "cold" : a.toward === "warm" ? "neutral" : accused && !hedged ? "cold" : a.toward;
  if (want === a.toward) return a;
  return rephrase(s.ctx, person(s, who), a, momentRng(s, "vorwurf", who, target), undefined, want);
}

/** What someone says when Brack comes back to them in the same case („Ich hätte noch eine Frage.“). */
const AGAIN_REPLIES: readonly string[] = ["Noch was?", "Ja? Was gibt’s noch?", "Hm. Frag.", "Du schon wieder? Na gut.", "Was denn noch?", "Ich hör.", "Schon wieder? Dann frag."];

/** Leverage from what one answer says: an accusation, a hinted secret, an alibi that does not hold. */
function leverageFrom(s: InterrogationState, who: string, occasion: Occasion, a: Answer, effects: string[]): void {
  if (a.about === undefined) return;
  const v = person(s, who);
  const about = a.about;
  // Wer nur weiterschickt („Geh zu Theodora.“, stance deflect), beschuldigt niemanden: kein Druckmittel,
  // sonst war jeder Vorhalt daraus „falsch“ (Codex-Notiz Auftrag 11).
  if (occasion === "suspicion" && about.suspect !== undefined && a.stance !== "evade" && a.stance !== "refuse" && a.stance !== "feign" && a.stance !== "deflect") {
    addLeverage(s, { against: about.suspect, from: who, kind: "accusation", text: `${v.name} beschuldigt ${person(s, about.suspect).name}.`, true: isCulprit(s, about.suspect), ...(a.stance === "truth" ? { honest: true } : {}) }, effects);
  }
  if (occasion === "about_person" && about.person !== undefined && a.stance === "truth") {
    const target = person(s, about.person);
    const secret = target.secrets.find((x) => !x.exposed && !s.exposed.has(`${target.id}#${x.id}`) && (x.knownBy as readonly string[]).includes(who));
    if (secret !== undefined) {
      addLeverage(s, { against: target.id, from: who, kind: "secret", text: `${v.name} deutet an, dass ${target.name} etwas verbirgt.`, true: true, secretId: secret.id }, effects);
    }
  }
  if (occasion === "whereabouts") {
    if (a.stance === "truth" || a.stance === "lie") s.placed.add(who);
    checkAlibis(s, effects);
    checkNight(s, effects);
  }
}

/** An alibi breaks when the named witness says something else about the same evening. */
function checkAlibis(s: InterrogationState, effects: string[]): void {
  for (const [who] of s.reactions) {
    if (!s.asked.has(`${who}|whereabouts`)) continue;
    const a = answerOf(s, who, "whereabouts");
    const witness = a?.about?.witness;
    if (a === undefined || witness === undefined || a.truthful !== false) continue;
    // Nur ein Zeuge, dessen Namen die Person ausgesprochen hat; sonst stand er bloß intern fest (Gesprächsnotiz 1, Hosea).
    if (!s.spoken.has(`${who}|${witness}`) || !namedInClaim(s, a.text, witness)) continue;
    if (!s.asked.has(`${witness}|whereabouts`)) continue;
    const w = answerOf(s, witness, "whereabouts");
    // Wer das Alibi gegenseitig mitlügt („bei dir“ – „bei mir“), widerspricht nicht.
    if (w === undefined || w.about?.place === `with:${who}` || w.about?.witness === who || !s.placed.has(witness)) continue;
    // „Ich war bei Ada.“ und Ada war zu Hause: das passt. Ebenso, wenn beide denselben Ort nennen.
    if ((a.about?.place === `with:${witness}` && w.about?.place === HOME) || a.about?.place === w.about?.place) continue;
    addLeverage(s, { against: who, from: witness, kind: "alibi", text: `${person(s, who).name} nennt ${person(s, witness).name} als Zeugen, aber ${person(s, witness).name} will woanders gewesen sein.`, true: true }, effects);
  }
}

/** Every statement about someone whose own story Brack has heard: one that does not fit it is leverage. */
function checkNight(s: InterrogationState, effects: string[]): void {
  for (const x of s.testimonies) {
    if (!s.placed.has(x.about)) continue;
    const stay = s.night.stays.get(x.about);
    if (stay === undefined || contradicts(stay.claim, x.t) !== true) continue;
    const v = person(s, x.about);
    const w = person(s, x.from).name;
    const him = v.sex === "f" ? "sie" : "ihn";
    const claim = placeText(s, stay.claim);
    const text =
      x.t.kind === "outside" ? `${v.name} will ${claim} gewesen sein, aber ${w} hat ${him} gegen ${hourText(x.t.hour)} draußen gesehen${offHour(s.night, x.t) ? ", wenn auch nicht zur Tatzeit" : ""}.`
      : x.t.kind === "there" ? `${v.name} will ${claim} gewesen sein, aber ${w} hat ${him} ${placeText(s, x.t.place)} gesehen.`
      : stay.claim === `with:${x.from}` ? `${v.name} will bei ${w} gewesen sein, aber ${w} streitet das ab.`
      : `${v.name} will ${claim} gewesen sein, aber ${w} war dort und hat ${him} nicht gesehen.`;
    addLeverage(s, { against: x.about, from: x.from, kind: "alibi", text, true: stay.lies, night: { claim: stay.claim, t: x.t } }, effects);
  }
  // „Reynard war bei mir.“ – und eine Dritte hat Reynard in der Taverne gesehen: Damit ist auch die Geschichte des Gastgebers geplatzt.
  for (const x of s.testimonies) {
    const roof = x.t.kind === "there" && x.t.place === HOME && (s.night.housemates.get(x.from) ?? []).includes(x.about);
    if (x.t.kind !== "there" || (x.t.place !== `with:${x.from}` && !roof) || !s.placed.has(x.from)) continue;
    const seen = s.testimonies.find((y) => y.about === x.about && y.from !== x.from && y.t.kind === "there" && (SPOTS as readonly string[]).includes(y.t.place));
    if (seen === undefined || seen.t.kind !== "there") continue;
    const host = person(s, x.from);
    const guest = person(s, x.about);
    addLeverage(s, { against: x.from, from: seen.from, kind: "alibi", text: `${host.name} sagt, ${guest.name} war ${roof ? "zu Hause" : `bei ${host.sex === "f" ? "ihr" : "ihm"}`}, aber ${person(s, seen.from).name} hat ${guest.sex === "f" ? "sie" : "ihn"} ${seen.t.place} gesehen.`, true: s.night.stays.get(x.from)?.lies === true }, effects);
  }
}

/** What a witness outside the talks has said about the night (the innkeeper about a lost hour). */
export function hearNight(s: InterrogationState, told: readonly { readonly from: string; readonly about: string; readonly t: Testimony }[], effects: string[]): void {
  for (const x of told) if (!s.testimonies.some((y) => y.from === x.from && y.about === x.about && y.t.kind === x.t.kind)) s.testimonies.push(x);
  checkNight(s, effects);
}

/** A place of the night as one says it: „in der Taverne“, „bei Ada Yeo“. */
function placeText(s: InterrogationState, place: string): string {
  return place.startsWith("with:") ? `bei ${person(s, place.slice(5)).name}` : place;
}

/** Whose story one can ask this person about: everyone who told Brack where they were, unless this person has spoken about it already. */
export function witnessTargets(s: InterrogationState, who: string): string[] {
  return [...s.placed].filter((id) => id !== who && !s.slain.has(id) && !s.asked.has(`${who}|stimmt|${id}|fertig`) && !s.testimonies.some((x) => x.from === who && x.about === id));
}

/** One line of the board „Wer war wo?“: what someone claims, and who backs or breaks it. */
export type NightNote = { readonly who: string; readonly claim: string; readonly fits: readonly string[]; /** Saw light in the house: fits „zu Hause“, proves nothing. */ readonly lit: readonly string[]; readonly against: readonly { readonly from: string; readonly text: string; /** Seen at a place among people: a lie, but not at the scene. */ readonly elsewhere: boolean; /** Really breaks the claim: met on the way to the cemetery, or hours before, does not. */ readonly breaks: boolean }[] };

/** Seen in company at another place in the hour of the crime: whoever that is lied, but did not do it. */
export const seenElsewhere = (t: Testimony): boolean => t.kind === "there" && t.place !== HOME && !t.place.startsWith("with:");

/** What Brack has heard about the night so far, person by person (also people only others have spoken of). */
export function nightBoard(s: InterrogationState): NightNote[] {
  const ids = [...new Set([...s.placed, ...s.testimonies.map((x) => x.about)])];
  return ids.map((id) => {
    const claim = s.placed.has(id) ? s.night.stays.get(id)!.claim : undefined;
    const mine = s.testimonies.filter((x) => x.about === id);
    const say = (t: Testimony) => (t.kind === "outside" ? `gegen ${hourText(t.hour)} draußen gesehen${offHour(s.night, t) ? " (nicht zur Tatzeit)" : ""}` : t.kind === "there" ? `${placeText(s, t.place)} gesehen` : "dort nicht gesehen");
    return {
      who: id,
      claim: claim === undefined ? "" : placeText(s, claim),
      fits: claim === undefined ? [] : mine.filter((x) => contradicts(claim, x.t) === false && x.t.kind !== "light").map((x) => x.from),
      lit: mine.filter((x) => x.t.kind === "light").map((x) => x.from),
      against: mine.filter((x) => x.t.kind !== "light" && (claim === undefined || contradicts(claim, x.t) !== false)).map((x) => ({ from: x.from, text: say(x.t), elsewhere: seenElsewhere(x.t), breaks: claim !== undefined && contradicts(claim, x.t) === true && !offHour(s.night, x.t) })),
    };
  });
}

/** How likely someone with something to tell about the night holds back at first, by feeling. */
const NIGHT_SHY: Partial<Record<Answer["feeling"], number>> = { fear: 0.4, anger: 0.25, greed: 0.25, grief: 0.2 };
const NIGHT_SHY_ELSE = 0.15;

/** The question about the night: whom did you see, or is it true what X says. */
function witness(s: InterrogationState, who: string, about: string | undefined): LogEntry {
  const action: Action = about === undefined ? { kind: "witness", who } : { kind: "witness", who, about };
  const v = person(s, who);
  const effects: string[] = [];
  if (s.closed.has(who)) return { action, who, text: "(schweigt)", effects: [`${v.name} redet nicht mehr mit dir.`] };
  const stay = s.night.stays.get(who);
  if (stay === undefined || !s.reactions.has(who)) return { action, who, text: "(dazu kommt nichts)", effects };
  if (about !== undefined && (about === who || !s.placed.has(about))) return { action, who, text: "(von dieser Person weißt du noch nicht, wo sie gewesen sein will)", effects };
  const l = investigatorLines().nacht;
  const key = about === undefined ? `${who}|gesehen` : `${who}|stimmt|${about}`;
  const again = s.asked.has(key);
  const rng = momentRng(s, "nacht", key);
  s.asked.add(key);
  const own = placeText(s, stay.claim);
  const named: string[] = [];
  const line = (pool: readonly string[], o?: { id?: string; ids?: readonly string[]; hour?: number; ort?: string; dort?: string }) => {
    const x = o?.id === undefined ? undefined : person(s, o.id);
    const f = x?.sex === "f";
    const names = (o?.ids ?? []).map((id) => person(s, id).name).join(", ").replace(/, ([^,]*)$/, " und $1");
    for (const id of [...(o?.ids ?? []), ...(o?.id !== undefined ? [o.id] : [])]) if (!named.includes(id)) named.push(id);
    const t = pickLine(pool, rng, s.saidLines, namesTrade(v))
      .replaceAll("{Namen}", names).replaceAll("{Name}", x?.name ?? "").replaceAll("{war}", (o?.ids ?? []).length > 1 ? "waren" : "war")
      .replaceAll("{er}", f ? "sie" : "er").replaceAll("{Er}", f ? "Sie" : "Er").replaceAll("{ihn}", f ? "sie" : "ihn").replaceAll("{Ihn}", f ? "Sie" : "Ihn").replaceAll("{ihm}", f ? "ihr" : "ihm")
      .replaceAll("{Ort}", o?.ort ?? own).replaceAll("{Dort}", o?.dort ?? "").replaceAll("{Zeit}", o?.hour === undefined ? "" : hourText(o.hour).replace(/ (abends|früh)$/, ""));
    return upperStarts(inVoice(t, v, s.ctx.investigatorSurname ?? "Brack", false));
  };
  const tell = (id: string, t: Testimony) => {
    if (!s.testimonies.some((x) => x.from === who && x.about === id && x.t.kind === t.kind)) s.testimonies.push({ from: who, about: id, t });
  };
  const done = (text: string, ownPlace: boolean): LogEntry => {
    // Wer dabei sagt, wo er selbst war, hat auch das ausgesagt.
    if (ownPlace) s.placed.add(who);
    const said = onceInFull(s, text);
    noteSpoken(s, who, { text: said } as Answer);
    checkNight(s, effects);
    const closing = spend(s, who, COST.ask, effects);
    return { action, who, text: said, effects, ...(named.length > 0 ? { named } : {}), ...(closing !== null ? { closing } : {}) };
  };
  const gap = () => {
    s.asked.add(`${key}|fertig`);
    s.gaps.add(who);
    effects.push(`${v.name} fehlt eine Stunde der Nacht. Im Dorf heißt es: Wer bei Winifred Gall Gin trinkt, vergisst, was er ihr erzählt hat. Sie vergisst es nicht.`);
  };
  // Wer eben um drei noch Wolle gekämmt hat, hat um drei nicht geschlafen (Lauf 731904, Nora).
  const told = s.asked.has(`${who}|whereabouts`) ? (answerOf(s, who, "whereabouts")?.text ?? "") : "";
  const awake = told !== "" && !/bett|schlaf|schlief|kissen|decke/i.test(told);
  const athome = (pool: readonly string[]) => (awake ? pool.filter((x) => !/geschlafen/.test(x)) : pool);
  const finished = s.asked.has(`${key}|fertig`);
  if (finished) return done(line(l.schonGesagt), false);
  const lead = again ? `${line(l.nachgeben)} ` : "";
  const feeling = s.reactions.get(who)!.feeling;

  if (about === undefined && s.night.lost.has(who)) {
    gap();
    return done(line(l.luecke), true);
  }
  if (about === undefined) {
    const seen = sawOf(s.night, who).filter((x) => !s.slain.has(x.who));
    // Wer lügt, bleibt vage; wer sich nur nicht traut, klingt beim ersten Mal manchmal genauso. Erst das Nachhaken trennt die beiden.
    const spot = (SPOTS as readonly string[]).includes(stay.claim);
    const vague = seen.length === 0 && stay.lies && spot;
    if (!again && (vague || (seen.length > 0 && !stay.lies && rng() < (NIGHT_SHY[feeling] ?? NIGHT_SHY_ELSE)))) {
      effects.push(`${v.name} weicht der Frage aus. Nachhaken lohnt sich vielleicht.`);
      return done(line(spot && (vague || rng() < 0.6) ? l.vage : l.ausweichen), false);
    }
    s.asked.add(`${key}|fertig`);
    // Alle nennen, die dort waren: Wer nur zwei von dreien nennt, macht den dritten zu Unrecht verdächtig.
    const there = seen.filter((x) => x.t.kind === "there");
    const outside = seen.find((x) => x.t.kind === "outside");
    const parts: string[] = [];
    let place = false;
    if (there.length > 0) {
      for (const x of there) tell(x.who, x.t);
      place = true;
      parts.push(stay.claim.startsWith("with:") ? line(l.beiIhm, { id: there[0]!.who }) : there[0]!.t.kind === "there" && there[0]!.t.place === `with:${who}` ? line(l.beiMir, { ids: there.map((x) => x.who) }) : line(stay.claim === MOOR_EDGE && rng() < 0.6 ? l.dortMoor : l.dort, { ids: there.map((x) => x.who) }));
    }
    if (outside !== undefined && outside.t.kind === "outside") {
      tell(outside.who, outside.t);
      parts.push(line(l.draussen, { id: outside.who, hour: outside.t.hour }));
    }
    if (parts.length === 0) {
      place = !vague;
      // „Wir haben noch lange zusammengesessen“ und gleich darauf „Allein, soweit ich gesehen hab“ passt nicht (Lauf 731904, Agatha).
      if (stay.claim.startsWith("with:")) parts.push(line(l.beiIhm, { id: stay.claim.slice(5) }));
      else parts.push(line(stay.claim === HOME ? athome(l.niemandHeim) : place ? l.niemandOrt : l.vage));
    }
    return done(`${vague ? "" : lead}${parts.join(" ")}`, place);
  }

  const claim = s.night.stays.get(about)!.claim;
  const t = confirmOf(s.night, who, about);
  // Wem die Stunde fehlt, der kann keinen bestätigen, der auch dort gewesen sein will.
  if (s.night.lost.has(who) && (t !== null || claim === TAVERN)) {
    gap();
    return done(line(l.lueckePruefen, { id: about }), true);
  }
  const against = t === null ? null : contradicts(claim, t);
  // Gegen jemanden, der einem nahesteht, sagt man nicht gleich aus.
  if (against === true && !again && !stay.lies && closeness(v, person(s, about)) >= 3) {
    effects.push(`${v.name} weicht der Frage aus. Nachhaken lohnt sich vielleicht.`);
    return done(line(l.freund, { id: about }), false);
  }
  s.asked.add(`${key}|fertig`);
  const ort = placeText(s, claim);
  if (t === null) {
    if (stay.claim === claim && claim !== HOME) return done(`${lead}${line(l.vage)}`, false);
    // „Ich seh sie nicht durch die Wand“ sagt keiner, der mit ihr unter einem Dach wohnt.
    const home = claim === HOME && !(s.night.housemates.get(who) ?? []).includes(about) && rng() < 0.5;
    return done(`${lead}${home ? line(l.weissNichtHeim, { id: about }) : line(l.weissNicht, { id: about })}`, !home);
  }
  tell(about, t);
  if (t.kind === "light") effects.push(`Bei ${person(s, about).name} brannte Licht. Das passt zur Aussage, beweist sie aber nicht.`);
  else if (against === false) effects.push(`${v.name} bestätigt, was ${person(s, about).name} über die Nacht sagt.`);
  const text =
    t.kind === "light" ? line(l.licht, { id: about })
    : t.kind === "outside" ? line(against === true ? l.neinDraussen : l.vielleichtDraussen, { id: about, hour: t.hour, ort })
    : t.kind === "absent" ? (claim === `with:${who}` ? line(l.neinBeiMir, { id: about }) : line(l.neinDa, { id: about, ort }))
    : against === true && stay.claim === `with:${about}` ? line(l.neinBeiIhm, { id: about, ort })
    : against === true ? line(l.neinWoanders, { id: about, ort, dort: placeText(s, t.place) })
    : claim === `with:${who}` ? line(l.jaBeiMir, { id: about })
    : stay.claim === `with:${about}` ? line(l.jaBei, { id: about })
    : line(l.ja, { id: about, ort });
  return done(`${lead}${text}`, t.kind === "absent" ? claim !== `with:${who}` : t.kind === "there" && claim !== `with:${who}`);
}

/** A capital at the start of each sentence, after a placeholder was filled with „in der Taverne“. */
function upperStarts(t: string): string {
  return t.replace(/(^|[.!?…]\s+)(\p{Ll})/gu, (_, a: string, b: string) => `${a}${b.toUpperCase()}`);
}

function press(s: InterrogationState, who: string, leverageId: number): LogEntry {
  const action: Action = { kind: "press", who, leverage: leverageId };
  const v = person(s, who);
  const r = s.reactions.get(who);
  const effects: string[] = [];
  const lev = s.leverage.find((l) => l.id === leverageId);
  if (r === undefined || lev === undefined || lev.against !== who) return { action, who, text: "(ohne Druckmittel gibt es nichts, womit du drücken kannst)", effects: ["Druck geht nur mit einem Druckmittel gegen genau diese Person."] };
  if (s.closed.has(who)) return { action, who, text: "(schweigt)", effects: [`${v.name} redet nicht mehr mit dir.`] };
  if (s.usedLeverage.has(lev.id)) return { action, who, text: "(das hast du schon vorgehalten)", effects };
  s.usedLeverage.add(lev.id);
  const victim = victimOf(s.village, s.cast);
  const facts = { Zeuge: callIn(s, v, person(s, lev.from)) };

  // Erst ein Satz, der auf den Vorhalt antwortet und den Namen nennt; sonst klingt die Druckzeile wie
  // aus einem anderen Gespräch („Die Nachtwache hat sich selber Striche gemacht.“, Seb 2026-12-19).
  // Wer bei einer wahren Anschuldigung nur eine kleinere Sünde zugibt (unten), sagt nicht „Dann weißt du’s ja.“,
  // sondern lenkt ab: sonst las sich das Geheimnis wie das Geständnis der Tat (Seed 3043, Dorcas Blackett).
  const deflects = lev.true && lev.kind === "accusation" && lev.secretId === undefined && (v.pressureResponse === "break_down" || (v.pressureResponse === "confess" && !isCulprit(s, who))) && v.secrets.some((x) => !s.exposed.has(`${who}#${x.id}`));
  const reaktion = !lev.true ? "falsch" : deflects && investigatorLines().vorhaltAntwort?.accusation?.ablenken !== undefined ? "ablenken" : PRESS_REACTION[v.pressureResponse];
  const allLeads = investigatorLines().vorhaltAntwort?.[lev.kind]?.[reaktion] ?? investigatorLines().vorhaltAntwort?.accusation?.[reaktion];
  // „Gut, das mit Ada war nicht wahr.“ passt nur, wenn sich die Person auf Ada berufen hat.
  const leadPool = lev.night === undefined || lev.night.claim === `with:${lev.from}` ? allLeads : allLeads?.filter((x) => !/(bei|mit) \{Zeuge\}/.test(x));
  const withLead = (a: Answer) => {
    const line = a.text;
    if (leadPool === undefined || line.includes(facts.Zeuge)) return line;
    const lead = inVoice(pickLine(leadPool, momentRng(s, "vorhalt", who, String(lev.id)), s.saidLines, namesTrade(v)).replaceAll("{Zeuge}", facts.Zeuge), v, s.ctx.investigatorSurname ?? "Brack", false);
    // Nach der Antwort auf den Vorhalt höchstens noch ein Satz: eine lange Eigenheit dahinter („Halt den Muff am Rand
    // fest, ich steig auf den Ziegel. Der Feldmesser …“) verwischt, worauf die Person gerade antwortet.
    const own = a.blockId?.startsWith("figur.") === true;
    return own ? lead : `${lead} ${firstSentences(line, 30)}`;
  };

  if (!lev.true) {
    // Falsches Druckmittel: die Person explodiert, und wer es geliefert hat, ist als Lügner entlarvt.
    const line = withLead(say(s.ctx, v, "pressured", v.temperament === "cold" || v.temperament === "sly" ? "lie_again" : "rage", "anger", facts, victim, s.rng));
    // Wer ehrlich geglaubt hat, was er sagte, hat sich geirrt und nicht gelogen: dann gibt es nichts gegen ihn in der Hand.
    if (lev.honest === true) effects.push(`Das Druckmittel war falsch. ${person(s, lev.from).name} hat sich geirrt.`);
    else {
      effects.push(`Das Druckmittel war falsch. ${person(s, lev.from).name} hat dir etwas aufgebunden.`);
      addLeverage(s, { against: lev.from, from: who, kind: "lie", text: `${person(s, lev.from).name} hat ${v.name} falsch beschuldigt.`, true: true }, effects);
    }
    const closing = spend(s, who, COST.wrongPress, effects);
    return { action, who, text: line, effects, ...(closing !== null ? { closing } : {}) };
  }

  const response = v.pressureResponse;
  let text = withLead(say(s.ctx, v, "pressured", response, r.realFeeling, facts, victim, s.rng));
  const culprit = isCulprit(s, who);
  const exposeSecret = (id: string) => {
    const secret = v.secrets.find((x) => x.id === id);
    if (secret === undefined || s.exposed.has(`${who}#${id}`)) return;
    s.exposed.add(`${who}#${id}`);
    effects.push(`Aufgeflogen: ${secret.text}`);
    const exposed = say(s.ctx, v, "secret_exposed", null, "fear", facts, { ...victim, secret: id }, s.rng).text;
    text += /…$/.test(text) ? ` ${exposed}` : ` … ${exposed}`;
  };

  if (response === "confess" || response === "break_down") {
    if (lev.secretId !== undefined) exposeSecret(lev.secretId);
    else if (culprit && response === "confess") {
      s.confessed.add(who);
      effects.push(`${v.name} gesteht die Tat.`);
    } else {
      // Gesteht die kleinere Sünde, um die größere zu verstecken.
      const smaller = [...v.secrets].filter((x) => !s.exposed.has(`${who}#${x.id}`)).sort((a, b) => a.severity - b.severity)[0];
      if (smaller !== undefined) exposeSecret(smaller.id);
    }
  } else if (response === "lie_again") {
    const second = s.leverage.filter((l) => l.against === who && s.usedLeverage.has(l.id)).length >= 2;
    effects.push(`${v.name} bleibt bei der Lüge.${second ? "" : " Mit einem zweiten Druckmittel bricht es vielleicht."}`);
    if (second && lev.secretId !== undefined) exposeSecret(lev.secretId);
  } else if (response === "rage" || response === "attack") {
    effects.push(response === "attack" ? `${v.name} geht auf dich los. ${v.pressureText}` : `${v.name} tobt. ${v.pressureText}`);
    if (lev.secretId !== undefined && response === "rage") exposeSecret(lev.secretId);
    s.closed.add(who);
  } else if (response === "flee") {
    effects.push(`${v.name} flieht. ${v.pressureText}`);
    s.closed.add(who);
    if (culprit) effects.push("Wer flieht, hat etwas zu verbergen.");
  }
  const closing = s.closed.has(who) ? null : spend(s, who, COST.press, effects);
  return { action, who, text, effects, ...(closing !== null ? { closing } : {}) };
}

/** The first sentence of a line, two when the first is shorter than `min` characters. */
function firstSentences(text: string, min: number): string {
  const parts = text.match(/[^.!?…]+[.!?…]+[“”"»]*\s*/g)?.map((x) => x.trim()) ?? [text];
  let n = 1;
  while (n < parts.length && parts.slice(0, n).join(" ").length < min) n++;
  return parts.slice(0, n).join(" ");
}

export type Relation = "familie" | "liebe" | "treue" | "feind" | "misstrauen" | "schuld" | "mitwisser" | "fremd";

/** How one person stands to another, as a colour line can speak of it. */
export function relationOf(a: Villager, b: Villager): Relation {
  const kinds = new Set(a.bonds.filter((x) => x.to === b.id).map((x) => x.kind));
  if (kinds.has("feud") || a.feuds.some((f) => f.with === b.id)) return "feind";
  if (kinds.has("family")) return "familie";
  if (kinds.has("love")) return "liebe";
  if (kinds.has("loyalty") || kinds.has("owed") || a.protects.some((p) => p.who === b.id)) return "treue";
  if (kinds.has("owes")) return "schuld";
  if (kinds.has("complicity")) return "mitwisser";
  if ((a.trust.villagers[b.id] ?? 0) <= -30) return "misstrauen";
  return "fremd";
}

const WARM: readonly Relation[] = ["familie", "liebe", "treue"];
const COLD: readonly Relation[] = ["feind", "misstrauen"];

/** How often an answer with a fact gets a colour sentence that speaks of that fact. */
export const RELATED_COLOUR = 0.55;

/**
 * Colour that belongs to what was just said (Seb 2026-12-19: „too basic“ after the cut): a word about
 * the place someone names, or about how they stand to the person they accuse or describe. Instead of
 * the bank's random add-on sentence, the extra sentence now follows from the answer.
 */
/** Colour lines that say nobody else was there. */
const ALONE = /\ballein\b|\bnur ich\b|\bkeiner (mehr|da|gesehen)\b|redet einem keiner/i;

/** … or that the place was empty. */
const EMPTY = /da nachts? keiner|nachts keiner|war leer|keiner dazwischen|keiner zusieht|wer den Wirt/i;

/** Whether a line names someone of the village other than the speaker. */
function namesSomeone(s: InterrogationState, who: string, text: string): boolean {
  return s.village.villagers.some((x) => x.id !== who && x.name.split(/\s+/).some((n) => n.length > 2 && new RegExp(`\\b${n}\\b`).test(text)));
}

/** Whoever accuses someone they met outside that night says so: the accusation comes with an observation one can check. */
function nightReason(s: InterrogationState, who: string, a: Answer, effects: string[]): Answer | undefined {
  const target = a.about?.suspect;
  if (a.occasion !== "suspicion" || a.stance !== "truth" || target === undefined || a.facts === undefined || s.night.lost.has(who)) return undefined;
  const seen = sawOf(s.night, who).find((x) => x.who === target && x.t.kind === "outside")?.t;
  if (seen === undefined || seen.kind !== "outside") return undefined;
  const f = person(s, target).sex === "f";
  const v = person(s, who);
  const line = pickLine(investigatorLines().nacht.grund, momentRng(s, "grund", who), s.saidLines)
    .replaceAll("{er}", f ? "sie" : "er").replaceAll("{Er}", f ? "Sie" : "Er").replaceAll("{ihn}", f ? "sie" : "ihn").replaceAll("{Zeit}", hourText(seen.hour).replace(/ (abends|früh)$/, ""));
  // Hat die Person das schon auf die Frage nach der Nacht erzählt, steht es nicht zweimal im Notizbuch.
  if (!s.testimonies.some((x) => x.from === who && x.about === target && x.t.kind === "outside")) s.testimonies.push({ from: who, about: target, t: seen });
  checkNight(s, effects);
  return { ...a, text: `${toFact(a.text, [a.facts.Verdaechtiger])} ${inVoice(line, v, s.ctx.investigatorSurname ?? "Brack", false)}` };
}

/** Trades a colour line names as the one who saw the speaker („Der Müller hat mich gesehen, glaub ich.“). */
const VOUCHERS: readonly (readonly [RegExp, RegExp])[] = [[/\bMüller\b/, /^Müller$/], [/\bPfarrer\b/, /^Pfarrer$/], [/\bWirtin\b/, /^Wirtin\b/]];

/** Whoever is named as a witness must be there to be asked: not dead or gone, not the victim, and not the speaker. */
export function canVouch(s: InterrogationState, who: string, line: string): boolean {
  return VOUCHERS.every(([word, trade]) => {
    if (!word.test(line)) return true;
    const v = s.village.villagers.find((x) => trade.test(x.trade));
    return v !== undefined && v.id !== who && (v.status === "alive" || v.status === "cursed") && !s.slain.has(v.id) && !s.cast.participants.some((p) => p.id === v.id && p.role === "victim");
  });
}

function withColour(s: InterrogationState, who: string, a: Answer): Answer {
  const farbe = investigatorLines().farbe;
  if (farbe === undefined || a.facts === undefined) return a;
  if (a.occasion === "suspicion" && a.stance === "deflect") return villageLine(s, who, person(s, who), a, momentRng(s, "farbe", who, a.occasion)) ?? a;
  if (a.stance !== "truth" && a.stance !== "lie") return a;
  const rng = momentRng(s, "farbe", who, a.occasion);
  const v = person(s, who);
  const story = feudLine(s, who, v, a, rng) ?? tieLine(s, who, v, a, rng) ?? villageLine(s, who, v, a, rng);
  if (story !== undefined) return story;
  if (rng() >= RELATED_COLOUR) return a;
  let pool: readonly string[] | undefined;
  let colour: string | undefined;
  let name = "";
  if (a.occasion === "whereabouts") {
    const ort = a.facts.Ort ?? "";
    colour = ort.startsWith("bei ") ? "bei" : ort;
    name = ort.startsWith("bei ") ? ort.slice(4) : "";
    pool = farbe.ort[colour]?.filter((x) => canVouch(s, who, x));
    // „Allein, falls du das als Nächstes fragst.“ sagt keiner, der Besuch hatte oder dem jemand einen Besuch nachsagt.
    if ([...s.night.stays.values()].some((x) => x.claim === `with:${who}`)) pool = pool?.filter((x) => !/^Allein\b/.test(x));
  } else if (a.occasion === "suspicion" && a.about?.suspect !== undefined) {
    const rel = relationOf(v, person(s, a.about.suspect));
    // Ohne Beziehung bleibt nur „ein Gefühl“: seltener, sonst sagt das jeder Zweite.
    if (rel === "fremd" && rng() < 0.6) return a;
    // Wer eben „das ist die einzige richtige Antwort“ gesagt hat, sagt nicht „ist nur so ein Gefühl“ (Seed 3722, Sybil).
    if (rel === "fremd" && /einzig|sicher|bestimmt|ganz klar|genau|kein Zweifel|ohne Zweifel|keinen, der dagegen|wett|schwör/i.test(a.text)) return a;
    colour = rel;
    name = a.facts.Verdaechtiger ?? "";
    pool = farbe.verdacht[rel];
  } else if (a.occasion === "about_person" && a.about?.person !== undefined) {
    const rel = relationOf(v, person(s, a.about.person));
    // Die Farbe muss zur Antwort passen: wer warm redet, erzählt nichts von Feindschaft (eine Lüge dreht das um).
    if ((a.toward === "warm" && COLD.includes(rel)) || (a.toward === "cold" && WARM.includes(rel)) || rel === "fremd") return a;
    // Wer die eigene Schwester eben beschuldigt hat, sagt danach nicht „Ist Familie. Da redet man nicht schlecht.“ (Seed 72).
    if (WARM.includes(rel) && s.leverage.some((l) => l.kind === "accusation" && l.from === who && l.against === a.about!.person)) return a;
    colour = rel;
    name = a.facts.Person ?? "";
    pool = farbe.meinung[rel];
  }
  // Dieselbe Beziehung erzählt man über einen Menschen nur einmal: „Ich schulde Crowle noch was“ kam erst beim
  // Verdacht und gleich wieder bei der Meinung (Seed 966). Und kein Satz, den im Fall schon jemand gesagt hat.
  const target = a.occasion === "suspicion" ? a.about?.suspect : a.occasion === "about_person" ? a.about?.person : undefined;
  const told = target === undefined ? undefined : `farbe|${who}|${target}`;
  if (told !== undefined && s.saidLines.has(told)) return a;
  // Wer eben einen Zeugen genannt hat („Nathaniel natürlich!“), sagt danach nicht „Allein. Schreib das ruhig auf.“
  const withSomeone = a.occasion === "whereabouts" && namesSomeone(s, who, a.text);
  // An den Orten der Nacht waren auch andere: kein „Der Bahnsteig war leer.“, wenn gleich jemand sagt, wen er dort sah.
  const crowded = a.occasion === "whereabouts" && a.about?.place !== HOME;
  const fresh = pool?.filter((x) => !s.saidLines.has(x) && !((withSomeone || crowded) && ALONE.test(x)) && !(crowded && EMPTY.test(x)));
  if (fresh === undefined || fresh.length === 0) return a;
  if (told !== undefined) s.saidLines.add(told);
  pool = fresh;
  const line = inVoice(pickLine(pool, rng, s.saidLines, namesTrade(v)).replace(NAME_SLOT, (_, gen: string | undefined) => withGenitive(name, gen)), v, s.ctx.investigatorSurname ?? "Brack", false);
  // Die passende Farbe ersetzt den Zufallssatz der Bank: erst bis zur Aussage kürzen, dann anhängen.
  return { ...a, text: `${toFact(a.text, [a.facts.Ort, a.facts.Verdaechtiger, a.facts.Person])} ${line}`, colour };
}

export const FEUD_TOLD = 0.85;

/**
 * A real feud, told in the person's own words (Seb 2026-12-19: „yes“): when someone accuses or describes
 * the person they fight with, or is asked about a victim they fought with, they say what happened between
 * them. Once per pair and case; a culprit keeps quiet about a feud with the victim.
 */
function feudLine(s: InterrogationState, who: string, v: Villager, a: Answer, rng: () => number): Answer | undefined {
  if (a.facts === undefined) return undefined;
  const victims = s.cast.participants.filter((p) => p.role === "victim").map((p) => p.id);
  const targets: { id: string; name: string }[] = [];
  if (a.occasion === "suspicion" && a.about?.suspect !== undefined) targets.push({ id: a.about.suspect, name: a.facts.Verdaechtiger ?? "" });
  if (a.occasion === "about_person" && a.about?.person !== undefined && a.toward !== "warm") targets.push({ id: a.about.person, name: a.facts.Person ?? "" });
  if (a.occasion === "about_victim" && a.stance === "truth" && !isCulprit(s, who) && s.cast.target === null) {
    for (const id of victims) targets.push({ id, name: person(s, id).name.split(/\s+/)[0]! });
  }
  for (const t of targets) {
    const feud = v.feuds.find((f) => f.with === t.id && f.said !== undefined);
    const key = `feud|${who}|${t.id}`;
    if (feud === undefined || s.saidLines.has(key) || rng() >= FEUD_TOLD) continue;
    s.saidLines.add(key);
    const line = inVoice(feud.said!.replace(NAME_SLOT, (_, gen: string | undefined) => withGenitive(t.name, gen)), v, s.ctx.investigatorSurname ?? "Brack", false);
    // Übers Opfer ersetzt die Fehde die Bankantwort: „Ich hab mich nie für die Leute hier interessiert.“ und gleich
    // danach „Kezia hat die Tür meiner Mutter ausgehängt.“ widersprach sich (Seed 77). Ein kurzer Satz führt hin.
    const leads = investigatorLines().farbe?.fehdeOpfer;
    if (a.occasion === "about_victim" && leads !== undefined && leads.length > 0) {
      const lead = inVoice(pickLine(leads, rng, s.saidLines, namesTrade(v)).replace(NAME_SLOT, (_, gen: string | undefined) => withGenitive(t.name, gen)), v, s.ctx.investigatorSurname ?? "Brack", false);
      return { ...a, text: pronounsIn(`${lead} ${line}`, person(s, t.id)), colour: "feind" };
    }
    return { ...a, text: pronounsIn(`${toFact(a.text, [a.facts.Ort, a.facts.Verdaechtiger, a.facts.Person])} ${line}`, person(s, t.id)), colour: "feind" };
  }
  return undefined;
}

export const TIE_TOLD = 0.7;

/** Bond kinds whose own words fit an answer in that tone (a lie keeps the tone it pretends). */
const TIE_TONE: Record<"warm" | "cold" | "neutral", readonly string[]> = {
  // Ein gemeinsames Geheimnis wird nur angedeutet, nicht bewertet: passt zu jedem Ton (sonst kam es nie vor).
  warm: ["family", "love", "loyalty", "owed", "complicity"],
  cold: ["feud", "complicity"],
  neutral: ["owes", "owed", "complicity", "family"],
};

/**
 * Bonds and the people someone shields, told in their own words, like feuds (Auftrag 13): asked about
 * a person they shield, they shield them (protects.said); asked about kin, a lover, a debtor, they say
 * what ties them (bonds.said, in the tone of the answer); asked about a dead victim they were tied to,
 * they say it in the past tense (bonds.mourn). Once per pair and case.
 */
/**
 * „Frag Abel Ackroyd. Abel Ackroyd hat mir geholfen.“: endet der Satz davor mit dem Namen, beginnt der nächste
 * mit „Er“/„Sie“ statt mit dem Namen noch einmal.
 */
function pronounAfter(before: string, line: string, other: Villager): string {
  const parts = other.name.split(/\s+/);
  const forms = [other.name, parts[0]!, parts.at(-1)!].filter((x) => x.length > 2);
  const ends = forms.some((n) => new RegExp(`\\b${n}[.!]\\s*$`).test(before));
  return ends ? withPronoun(line, other) : line;
}

/** „Frank macht …“ → „Er macht …“, for a line right after a sentence about the same person. */
function withPronoun(line: string, other: Villager): string {
  const parts = other.name.split(/\s+/);
  for (const n of [other.name, parts[0]!, parts.at(-1)!].filter((x) => x.length > 2)) {
    const m = line.match(new RegExp(`^${n}\\s+(?=\\p{Ll})`, "u"));
    if (m !== null) return `${other.sex === "f" ? "Sie" : "Er"} ${line.slice(m[0].length)}`;
  }
  return line;
}

/** pronounAfter for each pair of neighbouring sentences of a line. */
function pronounsIn(text: string, other: Villager): string {
  const parts = text.split(/(?<=[.!?])\s+/);
  for (let i = 1; i < parts.length; i++) parts[i] = pronounAfter(parts[i - 1]!, parts[i]!, other);
  return parts.join(" ");
}

/** How often an answer comes from what the village knows, by what it is about. */
export const VILLAGE_TOLD = { piece: 0.92, victim: 0.78, neutral: 0.85, toned: 0.6, feud: 0.35, reason: 0.9, odd: 0.4 } as const;

/** People a line cannot speak of as if they were around: dead, gone or the victim of the case. */
function missingPeople(s: InterrogationState): ReadonlySet<string> {
  const out = new Set<string>(s.village.villagers.filter((x) => x.status !== "alive" && x.status !== "cursed").map((x) => x.id));
  for (const id of s.slain) out.add(id);
  if (DEAD_CRIMES.includes(s.cast.crime)) for (const p of s.cast.participants) if (p.role === "victim") out.add(p.id);
  return out;
}

/** Sentences of a feud that speak of today („Seither redet er nicht mehr“) do not fit when one of the two is dead. */
const TODAY = /(?<!\p{L})(jetzt|heute|heut|seither|seitdem|noch immer|immer noch|vergisst|jeden|jedes Mal|bis heute|will|muss|lässt)(?!\p{L})/iu;
function untilToday(line: string): string | undefined {
  const parts = line.split(/(?<=[.!?])\s+/);
  const at = parts.findIndex((x) => TODAY.test(x));
  return at === 0 ? undefined : at < 0 ? line : parts.slice(0, at).join(" ");
}

/**
 * What the village knows (dorfwissen.ts), told by someone with no tie of their own: a fact about the victim
 * or the stolen piece, a quarrel the victim had with someone in the case, a fact about the person asked for,
 * the reason behind a suspicion. It takes the place of the bank's general remark, so the answer is about what
 * was asked. No line twice in a run. `more`: asked again, always something new if there is anything.
 */
function villageLine(s: InterrogationState, who: string, v: Villager, a: Answer, rng: () => number, more = false): Answer | undefined {
  // Auch wer nur weiterschickt („Geh zu Mark.“), sagt dazu, was an dem Menschen auffällt.
  const sends = a.occasion === "suspicion" && a.stance === "deflect";
  if (a.facts === undefined || (a.stance !== "truth" && a.stance !== "lie" && !sends)) return undefined;
  const pools = investigatorLines().wissen;
  if (pools === undefined) return undefined;
  const surname = s.ctx.investigatorSurname ?? "Brack";
  const missing = missingPeople(s);
  const dead = DEAD_CRIMES.includes(s.cast.crime);
  const fresh = (line: string) => !s.saidLines.has(`wissen|${line}`) && !s.saidLines.has(`lauf:wissen|${line}`);
  const say = (line: string, name: string, other = "") => {
    s.saidLines.add(`wissen|${line}`);
    const fill = (x: string, slot: string, n: string) => x.replace(new RegExp(`\\{${slot}\\}(?:(s)(?!\\p{L}))?`, "gu"), (_, gen: string | undefined) => withGenitive(n, gen));
    return inVoice(fill(fill(line, "Name", name), "Gegner", other), v, surname, false);
  };
  const choose = (lines: readonly string[], about: Villager) => anyOf(lines.filter((x) => fresh(x) && canTell(x, v, [about], s.village.villagers, missing)), rng);
  const lead = (lines: readonly string[]) => pickLine(lines, rng, s.saidLines);
  const victims = s.cast.participants.filter((p) => p.role === "victim" && p.id !== who).map((p) => person(s, p.id));

  if (a.occasion === "about_victim" && a.stance === "truth") {
    // Ein Streit des Opfers mit jemandem im Fall: ein Hinweis, kein Beweis (auch Unschuldige haben Fehden mit dem Opfer).
    if (more || rng() < VILLAGE_TOLD.feud) {
      for (const p of s.cast.participants) {
        const x = person(s, p.id);
        if (p.role === "victim" || p.id === who || s.slain.has(p.id) || akin(v, x) || relationOf(v, x) === "treue") continue;
        for (const o of victims) {
          const feud = feudBetween(x, o);
          const line = feud === undefined ? undefined : dead ? untilToday(feud.line) : feud.line;
          if (feud === undefined || line === undefined || !fresh(feud.line) || s.saidLines.has(`fehde|${x.id}|${o.id}`) || !canTell(line, v, [x, o], s.village.villagers, missing)) continue;
          s.saidLines.add(`fehde|${x.id}|${o.id}`);
          s.saidLines.add(`wissen|${feud.line}`);
          const told = say(line, callIn(s, v, feud.name), callIn(s, v, feud.other));
          const opener = inVoice(lead(pools.fehde).replaceAll("{Opfer}", callIn(s, v, o)).replaceAll("{Gegner}", callIn(s, v, x)), v, surname, false);
          return { ...a, text: pronounsIn(`${opener} ${told}`, x) };
        }
      }
    }
    const t = s.cast.target;
    if (t !== null) {
      if (t.owner === who || (!more && rng() >= VILLAGE_TOLD.piece)) return undefined;
      const owner = person(s, t.owner);
      const line = choose(owner.heartpieces.find((h) => h.id === t.heartpiece.id)?.known ?? [], owner);
      if (line !== undefined) return { ...a, text: say(line, callIn(s, v, owner)) };
      // Über das Stück ist alles gesagt: dann über den Menschen, dem es gehört.
      const next = choose(owner.known?.now ?? [], owner);
      if (next === undefined) return undefined;
      const name = callIn(s, v, owner);
      return { ...a, text: pronounsIn(`${inVoice(lead(pools.besitzer).replaceAll("{Name}", name), v, surname, false)} ${say(next, name)}`, owner) };
    }
    if (!more && rng() >= VILLAGE_TOLD.victim) return undefined;
    for (const o of victims) {
      // Angehörige haben eigene Sätze über den Toten (bonds.mourn), keine vom Zaun.
      if (dead && akin(v, o)) continue;
      const line = choose((dead ? o.known?.gone : o.known?.now) ?? [], o);
      if (line === undefined) continue;
      const name = callIn(s, v, o);
      // „Die Teller stehen noch auf dem Tisch.“ braucht erst den Menschen, um den es geht.
      const opener = dead && !line.includes("{Name}") ? `${inVoice(lead(pools.fort).replaceAll("{Name}", name), v, surname, false)} ` : "";
      return { ...a, text: `${opener}${say(line, name)}` };
    }
    return undefined;
  }

  if (a.occasion === "about_person" && a.about?.person !== undefined && !s.saidLines.has(`tie|${who}|${a.about.person}`)) {
    const o = person(s, a.about.person);
    const name = a.facts.Person ?? callIn(s, v, o);
    const tone = a.toward ?? "neutral";
    if (missing.has(o.id) || (!more && rng() >= (tone === "neutral" ? VILLAGE_TOLD.neutral : VILLAGE_TOLD.toned))) return undefined;
    const line = choose((o.known?.now ?? []).filter((x) => x.includes("{Name}")), o);
    if (line === undefined) return undefined;
    // Wer warm oder kalt über jemanden denkt, sagt das zuerst; beim zweiten Mal weiß Brack es schon.
    const opener = tone === "neutral" || more ? "" : `${inVoice(lead(pools[tone]).replaceAll("{Name}", name), v, surname, false)} `;
    return { ...a, text: `${opener}${opener === "" ? say(line, name) : withPronoun(say(line, name), o)}` };
  }

  if (a.occasion === "suspicion" && a.about?.suspect !== undefined && s.cast.participants.some((p) => p.id === a.about!.suspect && p.role !== "victim")) {
    const x = person(s, a.about.suspect);
    for (const o of victims) {
      const feud = feudBetween(x, o);
      const line = feud === undefined ? undefined : dead ? untilToday(feud.line) : feud.line;
      if (feud === undefined || line === undefined || !fresh(feud.line) || !canTell(line, v, [x, o], s.village.villagers, missing) || rng() >= VILLAGE_TOLD.reason) continue;
      s.saidLines.add(`fehde|${x.id}|${o.id}`);
      s.saidLines.add(`wissen|${feud.line}`);
      const nameOf = (p: Villager) => (p.id === x.id ? (a.facts!.Verdaechtiger ?? callIn(s, v, p)) : callIn(s, v, p));
      return { ...a, text: `${sends ? a.text : toFact(a.text, [a.facts.Verdaechtiger])} ${lead(pools.grund)} ${say(line, nameOf(feud.name), nameOf(feud.other))}` };
    }
    // Ohne Streit bleibt, was einem an dem Menschen seltsam vorkommt (known.odd): ein schwacher Grund, aber
    // jeder Verdacht hat einen (Seb 2026-12-28: „fertig machen“, vorher blieb etwa jeder dritte ohne).
    const odd = choose(x.known?.odd ?? [], x);
    const rel = relationOf(v, x);
    const name = a.facts.Verdaechtiger ?? callIn(s, v, x);
    const f = x.sex === "f";
    if (odd === undefined) {
      // Alles schon erzählt: dann verweist er auf die anderen; sonst sagt er offen, dass er nur ein Gefühl hat.
      const heard = (x.known?.odd ?? []).some((l) => s.saidLines.has(`wissen|${l}`));
      const reason = lead(heard ? pools.bekannt : pools.gefuehl).replaceAll("{Name}", name).replaceAll("{Er}", f ? "Sie" : "Er").replaceAll("{ihn}", f ? "sie" : "ihn");
      return { ...a, text: `${sends ? a.text : toFact(a.text, [a.facts.Verdaechtiger])} ${inVoice(reason, v, surname, false)}` };
    }
    let opener = "";
    // Wer dem Beschuldigten nahesteht oder ihm etwas schuldet, sagt das zuerst.
    const told = `farbe|${who}|${x.id}`;
    const ties = sends || rel === "fremd" || s.saidLines.has(told) ? undefined : investigatorLines().farbe?.verdacht[rel]?.filter((l) => !s.saidLines.has(l));
    if (ties !== undefined && ties.length > 0) {
      s.saidLines.add(told);
      opener = `${inVoice(lead(ties).replaceAll("{Name}", name), v, surname, false)} `;
    } else if (!sends && rng() < VILLAGE_TOLD.odd) {
      opener = `${lead(pools.seltsam).replaceAll("{er}", f ? "sie" : "er").replaceAll("{ihn}", f ? "sie" : "ihn")} `;
    }
    return { ...a, text: `${sends ? a.text : toFact(a.text, [a.facts.Verdaechtiger])} ${opener}${say(odd, name)}` };
  }
  return undefined;
}

function tieLine(s: InterrogationState, who: string, v: Villager, a: Answer, rng: () => number): Answer | undefined {
  if (a.facts === undefined) return undefined;
  let line: string | undefined;
  let other: string | undefined;
  let name = "";
  if (a.occasion === "about_person" && a.about?.person !== undefined) {
    other = a.about.person;
    name = a.facts.Person ?? "";
    const shield = v.protects.find((p) => p.who === other && p.said !== undefined);
    const tone = a.toward ?? "neutral";
    // Nach einer eigenen Beschuldigung nichts Schützendes und keine Familienwärme über den Beschuldigten, auch kein
    // „Marl und ich springen heimlich füreinander ein.“ nach „Marl. Wir haben unsere Geschichten.“ (Seed 4111, Fall 3).
    const accused = s.leverage.some((l) => l.kind === "accusation" && l.from === who && l.against === other);
    const bond = anyOf(v.bonds.filter((b) => b.to === other && b.said !== undefined && TIE_TONE[tone].includes(b.kind) && !(accused && ["family", "love", "loyalty", "complicity"].includes(b.kind))), rng);
    // Wer kalt über jemanden redet („Von Marl nehm ich nicht mal einen Apfel.“), stellt sich nicht im selben Atemzug
    // schützend vor ihn („Dem armen Marl hängt man hier jeden Dreck an.“, Seed 4404, Fall 4).
    line = (accused || tone === "cold" ? undefined : shield?.said) ?? bond?.said;
  } else if (a.occasion === "whereabouts" && a.stance === "truth" && a.about?.witness !== undefined) {
    // Wer einen Zeugen nennt, mit dem er verbunden ist, sagt, was die beiden verbindet („Frag Beatrice, meine Frau …“).
    other = a.about.witness;
    name = a.facts.Zeuge ?? "";
    const bond = anyOf(v.bonds.filter((b) => b.to === other && b.said !== undefined && b.kind !== "feud" && b.kind !== "complicity"), rng);
    line = bond?.said;
    // Nennt die Antwort den Zeugen nicht, nennt ihn die Person selbst: sonst kommt die Bindung aus dem Nichts.
    if (line !== undefined && name.length > 2 && !a.text.includes(name)) line = `Frag {Name}. ${line}`;
  } else if (a.occasion === "about_victim" && a.stance === "truth" && s.cast.target === null) {
    const dead = DEAD_CRIMES.includes(s.cast.crime);
    for (const p of s.cast.participants.filter((x) => x.role === "victim")) {
      const bond = anyOf(v.bonds.filter((b) => b.to === p.id && (dead ? b.mourn : b.said) !== undefined && b.kind !== "complicity"), rng);
      if (bond === undefined) continue;
      other = p.id;
      name = person(s, p.id).name.split(/\s+/)[0]!;
      line = dead ? bond.mourn : bond.said;
      break;
    }
  }
  if (line === undefined || other === undefined) return undefined;
  const key = `tie|${who}|${other}`;
  if (s.saidLines.has(key) || rng() >= TIE_TOLD) return undefined;
  s.saidLines.add(key);
  const said = inVoice(line.replace(NAME_SLOT, (_, gen: string | undefined) => withGenitive(name, gen)), v, s.ctx.investigatorSurname ?? "Brack", false);
  // Übers Opfer steht die Bindung für sich: hinter „Ich kannte Clara kaum.“ widerspräche „Clara war meine Schwester.“
  if (a.occasion === "about_victim") return { ...a, text: said, colour: relationOf(v, person(s, other)) };
  const fact = toFact(a.text, [a.facts.Ort, a.facts.Verdaechtiger, a.facts.Person, a.facts.Zeuge]);
  return { ...a, text: pronounsIn(`${fact} ${said}`, person(s, other)), colour: relationOf(v, person(s, other)) };
}

/**
 * Weicht jemand der Frage nach einem getöteten Angehörigen aus, dann nicht mit „Gut, dass ich damit nichts zu tun hab.“
 * (Blindtest Seed 131042, der Vater des Opfers): erst mit seinem Satz über den Toten (bonds.mourn), danach mit trauer.ausweichen.
 */
function griefDodge(s: InterrogationState, who: string, v: Villager, a: Answer): Answer {
  if (a.stance === null || !DODGES.includes(a.stance) || s.cast.target !== null || !DEAD_CRIMES.includes(s.cast.crime)) return a;
  for (const p of s.cast.participants.filter((x) => x.role === "victim")) {
    const bond = v.bonds.find((b) => b.to === p.id && ["family", "love", "loyalty"].includes(b.kind) && b.strength >= 3);
    if (bond === undefined) continue;
    const name = person(s, p.id).name.split(/\s+/)[0]!;
    const key = `tie|${who}|${p.id}`;
    const pool = investigatorLines().trauer?.ausweichen;
    const rng = momentRng(s, "trauerAusweichen", who, p.id);
    const line = bond.mourn !== undefined && !s.saidLines.has(key) ? bond.mourn : pool !== undefined ? pickLine(pool, rng, s.saidLines) : undefined;
    if (line === undefined) return a;
    s.saidLines.add(key);
    // Ohne die Bank-Zeile auch ohne ihre Tags: die boten sonst Einwürfe zu einem Satz an, der nicht gesagt wurde.
    return { ...a, blockId: null, text: inVoice(line.replace(NAME_SLOT, (_, gen: string | undefined) => withGenitive(name, gen)), v, s.ctx.investigatorSurname ?? "Brack", false) };
  }
  return a;
}

/** Wer den Toten gefunden hat, stellt sich nicht unwissend („Was soll ich wissen?“ auf „Du hast Sally gefunden.“). */
function finderDodge(s: InterrogationState, who: string, v: Villager, a: Answer): Answer {
  const f = investigatorLines().finder;
  if (who !== s.finder || f === undefined || a.stance === null || !DODGES.includes(a.stance) || s.saidLines.has(`tie|${who}|finder`) || !s.saidLines.has("finder|gefragt")) return a;
  const pool = s.cast.crime === "murder" ? f.ausweichenTot : f.ausweichenWeg;
  if (pool === undefined) return a;
  s.saidLines.add(`tie|${who}|finder`);
  const name = s.cast.participants.filter((p) => p.role === "victim").map((p) => person(s, p.id).name.split(/\s+/)[0]!).join(" und ");
  const line = pickLine(pool.filter((x) => !(name.includes(" und ") && /\bfehlt\b/.test(x))), momentRng(s, "finder", who), s.saidLines).replaceAll("{Name}", name);
  return { ...a, blockId: null, text: inVoice(line, v, s.ctx.investigatorSurname ?? "Brack", false) };
}

/** One of several bonds to the same person (a sister who is also a creditor), so none stays hidden. */
function anyOf<T>(list: readonly T[], rng: () => number): T | undefined {
  return list.length === 0 ? undefined : list[Math.floor(rng() * list.length)];
}

/** Crimes after which the victim is dead (a theft or curse leaves them alive). */
const DEAD_CRIMES: readonly string[] = ["murder", "disappearance"];

/** A line cut after the sentence that carries one of the facts (unchanged when none is found). */
function toFact(text: string, facts: readonly (string | undefined)[]): string {
  const parts = text.match(/[^.!?…]+[.!?…]+[“”"»]*\s*/g)?.map((x) => x.trim()) ?? [text];
  const values = facts.filter((x): x is string => x !== undefined && x.length > 2);
  // Bis zum letzten Satz mit einer Aussage: „Frag Gideon. Ich war zu Hause.“ verlor sonst den Ort.
  let at = -1;
  parts.forEach((x, i) => {
    if (values.some((f) => x.toLowerCase().includes(f.toLowerCase()))) at = i;
  });
  if (at < 0) return text;
  let n = at + 1;
  while (n < parts.length && /\?[“”"»]*$/.test(parts[n - 1]!)) n++;
  return parts.slice(0, n).join(" ");
}

/** Which lead lines answer a true leverage, by how the person reacts to pressure. */
const PRESS_REACTION = { confess: "einknicken", break_down: "einknicken", lie_again: "leugnen", rage: "wut", attack: "wut", flee: "flucht" } as const;

/**
 * The investigator opens the talk in a tone. Whether it lands hangs on the person (temperament and
 * feeling): a fitting tone wins one question more, a wrong one costs one. Amtlich is always safe.
 */
function open(s: InterrogationState, who: string, tone: OpenTone, greeting: Answer, effects: string[]): { text: string; outcome: Outcome } {
  const r = s.reactions.get(who)!;
  const v = r.villager;
  const outcome = openOutcome(tone, v.temperament, r.feeling);
  const all = investigatorLines();
  const lines = all.einstiegAntwort;
  const rng = momentRng(s, "einstieg", who);
  // Wiedersehen: die Person erkennt Brack („Du schon wieder.“), nach einer zugeschlagenen Tür kühl.
  const m = s.met.get(who);
  const w = all.wiedersehen;
  const tie = verdictTie(s, who);
  const pool = s.saidLines.has(`ueberfall|${who}`) && all.ueberfall !== undefined ? all.ueberfall.antwort : tie !== undefined && all.urteil !== undefined ? all.urteil.antwort[tie.kind].map((x) => x.replaceAll("{Name}", tie.name)) : m !== undefined && w !== undefined ? (m.ended === "zu" && outcome !== "gut" ? w.antwort.zu : m.ended !== "gut" && outcome === "gut" && w.antwort.versoehnt !== undefined ? w.antwort.versoehnt : m.ended === "gut" && m.misled === true && !m.wasVictim && w.antwort.irregefuehrt !== undefined && !s.cast.participants.some((p) => p.id === who && p.role === "victim") ? w.antwort.irregefuehrt : w.antwort[outcome]) : reactionPool(lines[outcome]?.[tone], lines.temperament?.[v.temperament]?.[outcome]?.[tone], rng);
  // Auf Bracks Beileid antwortet die Person darauf, nicht auf seinen Ton.
  const lost = s.saidLines.has(`trauer|${who}`) ? mournedTie(s, who) : undefined;
  // Wer gerade erst jemanden verloren hat, sagt nicht „Das Leben geht weiter, sagen sie.“
  const fresh = lost !== undefined && s.cast.participants.some((p) => p.id === lost && p.role === "victim");
  const grief = lost === undefined ? undefined : all.trauer?.antwort[outcome].filter((x) => !(fresh && /geht weiter/.test(x))).map((x) => x.replaceAll("{Name}", callIn(s, v, person(s, lost))));
  // „Du gefällst mir schon besser als die meisten Fremden.“ nur im ersten Fall (Seed 3743).
  const leadPool = (grief ?? pool)?.filter((x) => !s.laterCase || !NEW_HERE.test(x));
  let lead = (grief ?? pool) === undefined ? "" : inVoice(pickLine(leadPool !== undefined && leadPool.length > 0 ? leadPool : (grief ?? pool)!, rng, s.saidLines, namesTrade(v)), v, s.ctx.investigatorSurname ?? "Brack", false);
  // Hat Brack gesagt, wer ihn schickt, antwortet die Person manchmal darauf, je nachdem, wie sie zu dem steht.
  const from = s.referred.get(who);
  const va = all.verweisAntwort;
  if (from !== undefined && va !== undefined && s.saidLines.has(`verweis|${who}|${from}`) && rng() < 0.6) {
    const rel = relationOf(v, person(s, from));
    const other = callIn(s, v, person(s, from));
    const replyTo = (WARM.includes(rel) ? va.warm : COLD.includes(rel) ? va.kalt : va.neutral).map((x) => x.replaceAll("{Name}", other));
    lead = inVoice(pickLine(replyTo, rng, s.saidLines, namesTrade(v)), v, s.ctx.investigatorSurname ?? "Brack", false);
  }
  // Ist Brack verletzt, sieht man es ihm an: der Erste, den er in diesem Fall begrüßt, sagt etwas dazu.
  let seenHurt: string | undefined;
  const hurt = all.verletzt?.[outcome];
  // Nach einem Urteil oder beim Wiedersehen antwortet die Person darauf; die Verletzung sieht dann der Nächste.
  if (s.wounded && hurt !== undefined && grief === undefined && tie === undefined && m === undefined && who !== s.attacker && !s.saidLines.has("verletzt|gesehen") && r.feeling !== "madness") {
    s.saidLines.add("verletzt|gesehen");
    const seen = inVoice(pickLine(hurt, rng, s.saidLines, namesTrade(v)), v, s.ctx.investigatorSurname ?? "Brack", false);
    seenHurt = seen;
    // Statt der Reaktion auf den Ton: drei Dinge in einer Blase („Dich hat’s erwischt. Ich hol dir ein Tuch. So einen
    // hab ich lang nicht gehabt. Komm rein.“) waren zu viel; der Satz zur Verletzung zeigt schon, wie der Ton ankam.
    lead = seen;
  }
  // Erzählt jemand im Dorf herum, was Brack getan hat, hat der Erste, den er begrüßt, davon gehört; nicht beim
  // Wiedersehen oder nach einem Urteil, da steht schon etwas Eigenes zwischen beiden.
  const talk = all.gerede?.[outcome];
  // Hat der Erste schon zur Verletzung etwas gesagt, hat der Nächste vom Gerede gehört.
  if (s.gossip !== undefined && talk !== undefined && lead !== seenHurt && !s.saidLines.has("gerede|gehoert") && m === undefined && tie === undefined && grief === undefined && r.feeling !== "madness" && s.gossip !== who) {
    s.saidLines.add("gerede|gehoert");
    // Der Rächer ist meist nicht im Fall; „Jopling erzählt’s jedem“ ließ offen, welche der vier Joplings (Seed 3401).
    const g = person(s, s.gossip);
    const kin = s.village.villagers.some((x) => x.id !== g.id && x.name.split(/\s+/).at(-1) === g.name.split(/\s+/).at(-1));
    lead = inVoice(pickLine(talk, rng, s.saidLines, namesTrade(v)).replaceAll("{Name}", kin ? g.name : callIn(s, v, g)), v, s.ctx.investigatorSurname ?? "Brack", false);
  }
  const left = s.patience.get(who) ?? 0;
  if (outcome === "gut") {
    s.patience.set(who, left + 1);
    s.maxPatience.set(who, (s.maxPatience.get(who) ?? left) + 1);
    effects.push(`Dein Ton kommt bei ${v.name} gut an (+1 Geduld).`);
  } else if (outcome === "schlecht") {
    s.patience.set(who, Math.max(1, left - 1));
    effects.push(`Dein Ton kommt bei ${v.name} schlecht an (−1 Geduld).`);
  }
  return { text: greetingText(s, v, lead, outcome, greeting, rng), outcome };
}

/** After a warm tone reaction, how often the person's own short greeting follows instead of a hand-over line. */
export const OWN_AFTER_LEAD = 0.4;
/** Only greetings written in these feelings may follow a warm reaction („Steig ein oder geh vom Tritt!“ after „Mit dir trau ich mich zu reden.“ did not). */
const WARM_GREETING: readonly string[] = ["relief", "glee", "indifference", "*"];

/**
 * What the person says first, short and clear (Seb 2026-12-21: greetings were three things in one
 * bubble, tone reaction + quirky greeting block + names). Either the reaction to the tone and one short
 * hand-over line that shows the feeling („Gut, ich hab’s auch lieber geradeheraus. Aber bitte sprich
 * leise.“), or, without a reaction, the greeting alone (cut to GREETING_MAX in reaction.ts).
 */
function greetingText(s: InterrogationState, v: Villager, lead: string, outcome: Outcome, greeting: Answer, rng: () => number): string {
  if (lead === "") return greeting.text;
  const text = greetingBody(s, v, lead, outcome, greeting, rng);
  // „Komm rein. Komm rein und mach die Tür zu.“: ein Satz des Anfangs, mit dem der nächste wieder beginnt, fällt weg.
  const parts = text.split(/(?<=[.!?…])\s+/);
  const bare = (x: string) => x.toLowerCase().replace(/[.!?…,“”"»]/g, "").trim();
  return parts.filter((x, i) => i + 1 >= parts.length || bare(x).length < 4 || !bare(parts[i + 1]!).startsWith(bare(x))).join(" ");
}

function greetingBody(s: InterrogationState, v: Villager, lead: string, outcome: Outcome, greeting: Answer, rng: () => number): string {
  // Wer schon mit einer Frage reagiert („Was willst du?“), sagt danach nichts mehr: die Frage muss am Ende stehen.
  if (/\?[“”"»]*$/.test(lead)) return lead;
  // Nach einem guten Anfang darf die eigene Begrüßung folgen, wenn sie ein kurzer Satz ist; nach einem
  // schlechten nie: „Langsam. Ich lass mich nicht herumkommandieren. Setz dich ruhig, lieber Besuch.“
  const own = greeting.text.match(/^[^.!?…]+[.!?…]+[“”"»]*/)?.[0]?.trim();
  const ownFeeling = greeting.blockId === null ? undefined : blockById(s.ctx.bank, greeting.blockId)?.feeling;
  if (outcome === "gut" && own !== undefined && own.length <= 60 && WARM_GREETING.includes(ownFeeling ?? "") && rng() < OWN_AFTER_LEAD) return `${lead} ${own}`;
  const hand = outcome === "gut" || outcome === "schlecht" ? investigatorLines().einladung?.[greeting.feeling]?.[outcome] : undefined;
  if (hand === undefined || hand.length === 0) return lead;
  return `${lead} ${inVoice(pickLine(hand, rng, s.saidLines, namesTrade(v)), v, s.ctx.investigatorSurname ?? "Brack", false)}`;
}

/** The remarks the investigator can make right now to this person (empty when the moment has passed). */
export function remarkOptions(s: InterrogationState, who: string): RemarkTone[] {
  const last = s.remarkable.get(who);
  const r = s.reactions.get(who);
  if (last === undefined || r === undefined || s.closed.has(who)) return [];
  // Jeden Einwurf nur einmal je Person: „Etwas von dir erzählen“ passte immer und kam bis zu viermal
  // in einem Gespräch (Codex-Notiz Auftrag 11).
  const used = new Set(s.log.filter((e) => e.who === who && e.action.kind === "remark").map((e) => (e.action as { tone: RemarkTone }).tone));
  return remarksFor(last.blockId === null ? null : blockById(s.ctx.bank, last.blockId), last.feeling, r.villager, last.stance, last.text).filter((t) => !used.has(t));
}

/**
 * A remark answers the tone of the person's last line. It costs no patience; a fitting one wins a
 * point back (at most REMARK_BONUS_MAX times per person), a wrong one costs a point.
 */
function remark(s: InterrogationState, who: string, tone: RemarkTone, said = ""): LogEntry {
  const action: Action = { kind: "remark", who, tone };
  const v = person(s, who);
  const effects: string[] = [];
  if (s.closed.has(who)) return { action, who, text: "(schweigt)", effects: [`${v.name} redet nicht mehr mit dir.`] };
  if (!remarkOptions(s, who).includes(tone)) return { action, who, text: "(dafür ist der Augenblick vorbei)", effects };
  const r = s.reactions.get(who)!;
  // Der Einwurf antwortet auf die Zeile: zählt das Gefühl, in dem sie gesagt wurde (bei Tätern rutscht das echte durch).
  const felt = remarkOutcome(tone, v.temperament, s.remarkable.get(who)?.feeling ?? r.feeling);
  // Wer im Kirchendienst steht, weist ein frommes Wort nicht zurück: der Pfarrer sagte „Fromm tun kann ich auch. Lass das.“
  const outcome: Outcome = tone === "fromm" && felt === "schlecht" && CHURCH.test(v.trade) ? "egal" : felt;
  s.remarkable.delete(who);
  const lines = investigatorLines().einwuerfe[tone];
  const rng = momentRng(s, "einwurf", who, tone);
  // Auf genau diesen Satz, wenn es dafür Antworten gibt: „Mein Vater hat mich aus der Schmiede gescheucht.“ → „Dein Vater war Schmied?“
  const own = lines.antworten?.[said]?.[outcome];
  const drawn = own !== undefined && rng() < 0.8 ? own : (reactionPool(lines[outcome], lines.temperament?.[v.temperament]?.[outcome], rng) ?? lines[outcome]);
  // Ab dem zweiten Fall ist Brack kein Fremder mehr: „Fromme Worte von einem Fremden.“ (Seed 3722, Fall 4).
  const kept = s.laterCase ? drawn.filter((x) => !NEW_HERE.test(x)) : drawn;
  const pool = kept.length > 0 ? kept : drawn;
  const text = inVoice(pickLine(pool, rng, s.saidLines, namesTrade(v)), v, s.ctx.investigatorSurname ?? "Brack");
  let closing: string | null = null;
  if (outcome === "gut") {
    const won = s.remarkBonus.get(who) ?? 0;
    const left = s.patience.get(who) ?? 0;
    const max = s.maxPatience.get(who) ?? left;
    if (won < REMARK_BONUS_MAX && left < max) {
      s.remarkBonus.set(who, won + 1);
      s.patience.set(who, left + 1);
      effects.push(`Das kommt bei ${v.name} gut an (+1 Geduld).`);
    } else effects.push(`Das kommt bei ${v.name} gut an.`);
  } else if (outcome === "schlecht") {
    effects.push(`Das kommt bei ${v.name} schlecht an (−1 Geduld).`);
    closing = spend(s, who, 1, effects);
  }
  return { action, who, text, effects, outcome, ...(closing !== null ? { closing } : {}) };
}

/** Whether the investigator can take his leave now: he has talked with the person since the last goodbye. */
export function canFarewell(s: InterrogationState, who: string): boolean {
  if (s.closed.has(who) || !s.reactions.has(who)) return false;
  const last = [...s.log].reverse().find((e) => e.who === who);
  return last !== undefined && last.action.kind !== "farewell";
}

/**
 * Taking leave: Brack ends the talk for now and the person answers in their feeling, curtly when their
 * patience is nearly gone. Costs no patience; asking again later is a new start („Ich hätte noch eine Frage.“).
 */
function farewell(s: InterrogationState, who: string): LogEntry {
  const action: Action = { kind: "farewell", who };
  const v = person(s, who);
  if (s.closed.has(who)) return { action, who, text: "(schweigt)", effects: [`${v.name} redet nicht mehr mit dir.`] };
  if (!canFarewell(s, who)) return { action, who, text: "(ihr habt euch schon verabschiedet)", effects: [] };
  const r = s.reactions.get(who)!;
  const lines = investigatorLines().abschied;
  const rng = momentRng(s, "abschied", who);
  // Wer Angst hat oder trauert, sagt mit wenig Geduld nicht „Wurde auch Zeit.“, sondern bleibt bei den eigenen Sätzen (Seed 4111, Fall 5).
  const curt = (s.patience.get(who) ?? 0) <= 1 && !["fear", "grief"].includes(r.feeling);
  const owned = s.confessed.has(who) ? lines?.gestaendnis?.antwort : undefined;
  const drawn = owned ?? (lines === undefined ? ["Ja. Bis dann."] : curt ? lines.knapp : (lines.antwort[r.feeling] ?? lines.knapp));
  // Wem Brack eben eine Beschuldigung vorgehalten hat, der dankt ihm zum Abschied nicht („Danke. Du warst freundlich.“, Seed 3905).
  const pressed = s.log.some((e) => e.who === who && e.action.kind === "press");
  const cool = pressed && owned === undefined ? drawn.filter((x) => !/Danke|freundlich|gedrängelt|zugehört|lieb von dir|Gern geschehen/i.test(x)) : drawn;
  const pool = cool.length > 0 ? cool : drawn;
  s.remarkable.delete(who);
  const bye = inVoice(pickLine(pool, rng, s.saidLines, namesTrade(v)), v, s.ctx.investigatorSurname ?? "Brack", false);
  // Der Abschied greift das Gespräch auf: wen die Person beschuldigt hat, dass sie ausgewichen ist, ein falscher Vorhalt.
  const back = curt || lines === undefined || owned !== undefined ? undefined : farewellBack(s, who, lines, rng);
  return { action, who, text: back === undefined ? bye : `${bye} ${back}`, effects: [] };
}

/** An accusation said with a hedge: „Ist nur so ein Gefühl.“, „Ich kenn Theodora ja kaum.“ */
const HEDGED = /Gefühl|kaum|weiß nicht|vielleicht|glaub ich|nur so\b|frag mich/i;

/** Farewell reminders that insist on the name: not after a hedged accusation. */
const INSIST = /Merk dir den Namen|würd ich anfangen|was ich von \{Name\} halte/;

/** How often the goodbye picks up the talk when there is something to pick up. */
export const FAREWELL_BACK = 0.5;

/** Farewell hints that send Brack to someone he has not seen yet. */
const GO_THERE = /\bgehst\b|\banfangen\b|\bfrag mal\b|\bwenn du rumfragst\b/i;

function farewellBack(s: InterrogationState, who: string, lines: NonNullable<ReturnType<typeof investigatorLines>["abschied"]>, rng: () => number): string | undefined {
  if (rng() >= FAREWELL_BACK) return undefined;
  const v = person(s, who);
  const mine = s.log.filter((e) => e.who === who);
  const say = (pool: readonly string[] | undefined, name = "") => (pool === undefined || pool.length === 0 ? undefined : inVoice(pickLine(pool, rng, s.saidLines, namesTrade(v)).replaceAll("{Name}", name), v, s.ctx.investigatorSurname ?? "Brack", false));
  if (mine.some((e) => e.effects.some((f) => f.includes("Druckmittel war falsch")))) return say(lines.nachFalschemVorhalt);
  const accusing = [...mine].reverse().find((e) => e.answer?.occasion === "suspicion" && (e.answer.stance === "truth" || e.answer.stance === "lie") && e.answer.about?.suspect !== undefined);
  const accused = accusing?.answer?.about?.suspect;
  // „Vielleicht tu ich da wem unrecht.“ und zum Abschied „Theodora Yeo. Merk dir den Namen.“ passt nicht zusammen (Seed 4203, Fall 2).
  const hedge = HEDGED.test(accusing?.text ?? "");
  // Wie die Person sonst redet: wer „Upton“ sagt, sagt nicht beim Abschied „Theophilus“.
  // Mit wem Brack schon geredet hat, zu dem schickt man ihn nicht mehr hin: kein „Wenn du zu Unity gehst …“,
  // wenn Unity die Erste war (Seed 3080).
  const met = accused !== undefined && s.log.some((e) => e.who === accused);
  // Hat Brack den Namen schon vorgehalten und war nichts dran, kein „Tilly. Merk dir den Namen.“ zum Abschied (Seed 4109, Fall 5).
  const cleared = accused !== undefined && s.log.some((e) => e.who === accused && e.action.kind === "press" && e.effects.some((f) => f.includes("Druckmittel war falsch")));
  if (accused !== undefined && !cleared) return say(lines.nachVerdacht?.filter((x) => !(met && GO_THERE.test(x)) && !(hedge && INSIST.test(x))), callIn(s, v, person(s, accused)));
  const dodges = mine.filter((e) => e.answer !== undefined && ["evade", "refuse", "feign", "deflect"].includes(e.answer.stance ?? "")).length;
  // „Du hast deine Antworten. Mehr gibt’s nicht.“ ist trotzig: das sagt keiner, der Angst hat oder trauert (Seed 3085, Fanny als Opfer).
  const feeling = s.reactions.get(who)?.feeling;
  if (dodges >= 2 && feeling !== "fear" && feeling !== "grief") return say(lines.nachAusweichen);
  return undefined;
}

/**
 * A heartpiece as the object of a question („Was weißt du über …?“): with its article in the accusative,
 * animals get one too („Taube Beileid“ → „die Taube Beileid“, not „was sagt dir „Taube Beileid““).
 */
export function heartpieceAccusative(h: { readonly name: string; readonly genus?: Genus | undefined }): string {
  const words = h.name.trim().split(/\s+/);
  const art = words[0]!.toLowerCase();
  const hasArticle = art === "der" || art === "die" || art === "das";
  const rest = hasArticle ? words.slice(1) : words;
  const g = genusOf(h);
  if (g === "m") {
    // „der weiße Strich“ → „den weißen Strich“: Adjektive vor dem Nomen bekommen ein -n.
    let noun = false;
    const out = rest.map((w) => {
      if (noun || /^\p{Lu}/u.test(w)) {
        noun = true;
        return w;
      }
      return w.endsWith("e") ? `${w}n` : w;
    });
    return `den ${out.join(" ")}`;
  }
  if (g === null) return h.name;
  return `${g === "n" ? "das" : "die"} ${rest.join(" ")}`;
}

/** The victim as the investigator names it: the people, or the heartpiece. */
function victimName(s: InterrogationState): string {
  if (s.cast.target !== null) return heartpieceAccusative(s.cast.target.heartpiece);
  const names = s.cast.participants.filter((p) => p.role === "victim").map((p) => person(s, p.id).name);
  if (names.length === 0) return "das Opfer";
  // „Lydia und Lawrence Jopling“ statt „Lydia Jopling und Lawrence Jopling“.
  const last = names.map((n) => n.split(/\s+/).at(-1));
  if (names.length > 1 && last.every((x) => x === last[0])) return `${names.map((n) => n.split(/\s+/).slice(0, -1).join(" ")).join(" und ")} ${last[0]}`;
  return names.join(" und ");
}

/** What the investigator says for this action; worked out before the action changes the state. */
/**
 * Brack meets someone again: he does not introduce himself („Brack, der Fremde mit den vielen Fragen“) but
 * says how they know each other (the earlier case, a shut door, a press) and then a line in his tone.
 */
function reunionLine(s: InterrogationState, who: string, tone: OpenTone, rng: () => number): string | undefined {
  const m = s.met.get(who);
  const w = investigatorLines().wiedersehen;
  if (m === undefined || w === undefined) return undefined;
  const avoid = namesTrade(person(s, who));
  // Wen es diesmal getroffen hat, dem sagt Brack das zuerst, nicht „Beim letzten Mal ging’s um Gideon.“
  const victimNow = s.cast.participants.some((p) => p.id === who && p.role === "victim");
  const lead = victimNow && w.jetztOpfer !== undefined
    ? pickLine(w.jetztOpfer, rng, s.saidLines, avoid)
    : m.wasVictim
    ? pickLine(w.opfer, rng, s.saidLines, avoid)
    : m.ended === "zu"
      ? pickLine(w.zu, rng, s.saidLines, avoid)
      : m.ended === "vorgehalten"
        ? pickLine(w.vorgehalten, rng, s.saidLines, avoid)
        : m.misled === true && w.irregefuehrt !== undefined
          ? pickLine(w.irregefuehrt, rng, s.saidLines, avoid)
        : m.helped === true && w.geholfen !== undefined
          ? pickLine(w.geholfen, rng, s.saidLines, avoid)
        : m.opfer !== undefined && rng() < 0.6
          ? pickLine(w.bezug, rng, s.saidLines, avoid).replaceAll("{Opfer}", m.opfer)
          : pickLine(w.bekannt, rng, s.saidLines, avoid);
  // Nach einer zugeschlagenen Tür, einem Vorhalt oder beim Opfer steht der erste Satz für sich: „Wir sind nicht gut
  // auseinandergegangen. Ich freu mich, dass du da bist.“ las sich wie zwei Leute.
  const toneLines = w.einstiege[tone];
  if (toneLines === undefined || m.wasVictim || victimNow || m.ended !== "gut" || (m.misled === true && w.irregefuehrt !== undefined)) return lead;
  return `${lead} ${pickLine(toneLines, rng, s.saidLines, avoid)}`;
}

/** A line, each sentence and each pair of neighbouring sentences: the shapes a pool line can have. */
function sentenceRuns(text: string): string[] {
  const parts = text.split(/(?<=[.!?…][“”"»]?)\s+/).filter((x) => x.length > 0);
  return [text, ...parts, ...parts.slice(1).map((x, i) => `${parts[i]} ${x}`)];
}

/**
 * How an earlier verdict stands between Brack and this person: they were the accused (acquitted or
 * convicted), or someone close to them (family, love, loyalty, or whom they protect) was convicted.
 */
export function verdictTie(s: InterrogationState, who: string): { readonly kind: "selbst" | "selbstVerurteilt" | "galgen" | "fort"; readonly name: string } | undefined {
  const own = [...s.verdicts].reverse().find((x) => x.id === who);
  if (own !== undefined) return { kind: own.convicted ? "selbstVerurteilt" : "selbst", name: "" };
  const v = person(s, who);
  for (const x of [...s.verdicts].reverse()) {
    if (!x.convicted) continue;
    const close = v.bonds.some((b) => b.to === x.id && (b.kind === "family" || b.kind === "love" || b.kind === "loyalty") && b.strength >= 3) || v.protects.some((p) => p.who === x.id);
    const other = s.village.villagers.find((y) => y.id === x.id);
    if (close && other !== undefined) return { kind: x.hanged ? "galgen" : "fort", name: other.name.split(/\s+/)[0]! };
  }
  return undefined;
}

/** What this case leaves for the next one: everyone Brack talked to, with how it ended and what they said. */
export function metRecords(s: InterrogationState): Met[] {
  const talked = new Set(s.log.map((e) => e.who));
  const victims = s.cast.participants.filter((p) => p.role === "victim");
  // Mit vollem Namen: im neuen Fall weiß sonst keiner, wer „Laverick“ war.
  const opfer = s.cast.target === null && victims.length > 0 ? victims.map((p) => person(s, p.id).name).join(" und ") : undefined;
  return [...talked].map((id) => ({
    id,
    ...(opfer !== undefined ? { opfer } : {}),
    wasVictim: victims.some((p) => p.id === id),
    // Hat Brack jemandem die Beschuldigung dieser Person vorgehalten, und sie war falsch, weiß er das beim nächsten Mal.
    ...(s.leverage.some((l) => l.kind === "accusation" && l.from === id && s.confessed.has(l.against) && s.usedLeverage.has(l.id)) ? { helped: true } : {}),
    ...(s.log.some((e) => e.action.kind === "press" && e.effects.some((f) => f.includes("Druckmittel war falsch")) && s.leverage.some((l) => l.id === (e.action as { leverage: number }).leverage && l.kind === "accusation" && l.from === id)) ? { misled: true } : {}),
    ended: s.closed.has(id) ? "zu" : s.log.some((e) => e.who === id && e.action.kind === "press") ? "vorgehalten" : "gut",
    // Was die Person erzählt hat (Fehde, Bindung, Beziehung) und das Gerücht, das Brack ihr schon vorgehalten hat,
    // ist im nächsten Fall keine Neuigkeit; die Standardlüge kommt dann mit dem anderen Anfang.
    used: [
      ...[...s.ctx.used].filter((k) => k.startsWith(`${id}|`)),
      ...[...s.saidLines].filter((k) => k === `rumour|${id}` || k.startsWith(`feud|${id}|`) || k.startsWith(`tie|${id}|`) || k.startsWith(`farbe|${id}|`)),
      ...s.log.filter((e) => e.who === id && e.answer?.blockId === "standardluege").map((e) => `luege|${id}|${e.text}`),
      // Reaktionen aus Bracks Zeilen-Datei („Na schön. Du bist ja die Ruhe selbst.“) sagt dieselbe Person nicht noch einmal.
      ...s.log.filter((e) => e.who === id).flatMap((e) => sentenceRuns(fullText(e))).map((x) => `said|${x}`),
    ],
  }));
}

function investigatorSays(s: InterrogationState, action: Action): string {
  const all = investigatorLines();
  const rng = momentRng(s, "ermittler", action.who, action.kind);
  // Brack sagt dem Pfarrer nicht „Steh nicht da wie ein Pfarrer“.
  const avoid = namesTrade(person(s, action.who));
  if (action.kind === "press") {
    const lev = s.leverage.find((l) => l.id === action.leverage);
    return `${pickLine(all.druck, rng, s.saidLines, avoid)} ${lev === undefined ? "" : toFace(s, lev)}`.trim();
  }
  if (action.kind === "reply") return replyLine(s, action.who, action.how, rng);
  if (action.kind === "witness") {
    const again = s.asked.has(action.about === undefined ? `${action.who}|gesehen` : `${action.who}|stimmt|${action.about}`);
    if (action.about === undefined) {
      const bridge = again ? "" : bridgeFor(s, action.who, undefined, momentRng(s, "bruecke", action.who));
      const q = pickLine(again ? all.nacht.frageWieder : all.nacht.frage, rng, s.saidLines, avoid);
      return bridge === "" ? q : `${bridge} ${q}`;
    }
    const x = person(s, action.about);
    const claim = s.night.stays.get(action.about)?.claim ?? HOME;
    const f = x.sex === "f";
    // „Hast du ihn da gesehen?“ fragt man nicht, wenn er im eigenen Bett gelegen haben will.
    const pruefen = claim === HOME ? all.nacht.pruefen.filter((l) => !l.includes("da gesehen")) : all.nacht.pruefen;
    return upperStarts(pickLine(again ? all.nacht.pruefenWieder : pruefen, rng, s.saidLines, avoid)
      .replaceAll("{Name}", x.name).replaceAll("{er}", f ? "sie" : "er").replaceAll("{Er}", f ? "Sie" : "Er").replaceAll("{ihn}", f ? "sie" : "ihn").replaceAll("{Ort}", claim === `with:${action.who}` ? "bei dir" : placeText(s, claim)));
  }
  if (action.kind === "remark") {
    const said = all.einwuerfe[action.tone].saetze;
    const fresh = s.laterCase ? said.filter((x) => !NEW_HERE.test(x)) : said;
    return pickLine(fresh.length > 0 ? fresh : said, rng, s.saidLines, avoid);
  }
  if (action.kind === "farewell") {
    if (s.closed.has(action.who) || !canFarewell(s, action.who)) return "";
    const lines = all.abschied?.saetze;
    // Dem Opfer sagt Brack nicht „Aber ich behalt dich im Auge.“: statt fest dann sachlich.
    const reg = registerFor(s.reactions.get(action.who)?.feeling ?? "indifference", rng);
    const victim = s.cast.participants.some((p) => p.id === action.who && p.role === "victim");
    // Wer gestanden hat, dem sagt Brack nicht „Bis bald.“ oder „Ich bin nicht schwer zu finden.“
    const owned = s.confessed.has(action.who) ? all.abschied?.gestaendnis?.brack : undefined;
    const bye = owned !== undefined ? pickLine(owned, rng, s.saidLines, avoid) : lines === undefined ? "Gut, das war’s fürs Erste." : pickLine(lines[victim && reg === "fest" ? "sachlich" : reg], rng, s.saidLines, avoid);
    const after = pressBridge(s, action.who, rng);
    // Kein „Gut. … Gut. Mehr will ich nicht.“: der Abschied verliert sein eigenes „Gut.“ hinter der Folgerung.
    const rest = bye.replace(/^(Gut|Schön|Na schön|Na gut|Also gut|Danke|Na also|Schon gut|Fein|So)[.,!]\s+/, "");
    return after === "" ? bye : `${after} ${rest.charAt(0).toUpperCase()}${rest.slice(1)}`;
  }
  if (action.occasion === "greeting") {
    if (s.asked.has(`${action.who}|greeting`)) return "Ich hätte noch eine Frage.";
    // Nach einem Urteil steht das zwischen beiden, vor jedem Wiedersehen: „Ich weiß, was das Urteil über Kate für dich bedeutet.“
    // Wer ihm letzte Nacht aufgelauert hat, dem sagt Brack das zuerst (Seed 3743, Clement Ackroyd).
    const uf = all.ueberfall;
    if (action.who === s.attacker && uf !== undefined) {
      s.saidLines.add(`ueberfall|${action.who}`);
      return pickLine(uf.brack, rng, s.saidLines, avoid);
    }
    const tie = verdictTie(s, action.who);
    const u = all.urteil;
    if (tie !== undefined && u !== undefined) return pickLine(u.brack[tie.kind], rng, s.saidLines, avoid).replaceAll("{Name}", tie.name);
    const again = reunionLine(s, action.who, action.tone ?? "amtlich", rng);
    // Wer im Lauf jemanden verloren hat, dem sagt Brack zuerst sein Beileid: „Das mit Martha tut mir leid.“
    const lost = again === undefined ? mournedTie(s, action.who) : undefined;
    const tr = all.trauer;
    if (lost !== undefined && tr !== undefined) {
      s.saidLines.add(`trauer|${action.who}`);
      // Wer nur verschwunden ist, ist nicht tot: kein „Mein Beileid wegen Fanny.“ (Seed 4405, Fall 4).
      const missing = s.cast.crime === "disappearance" && s.cast.participants.some((p) => p.id === lost && p.role === "victim");
      const said = missing ? tr.brack.filter((x) => !/Beileid|verloren/.test(x)) : tr.brack;
      const condolence = pickLine(said.length > 0 ? said : tr.brack, rng, s.saidLines, avoid).replaceAll("{Name}", callIn(s, person(s, action.who), person(s, lost)));
      // Kein Witz und keine Drohung hinter dem Beileid („Wenn Fragen hier Zoll kosten, bin ich vor Abend blank.“).
      if (action.tone === "locker" || action.tone === "schroff") return condolence;
      const intro = all.einstiege[action.tone ?? "amtlich"].saetze.filter((x) => !NEW_HERE.test(x));
      return `${condolence} ${pickLine(intro, rng, s.saidLines, avoid)}`;
    }
    // Wen jemand aus dem Fall genannt hat, dem sagt Brack, woher er kommt: so hängt das Gespräch am vorigen.
    const from = s.referred.get(action.who);
    const ref = all.verweisGruss;
    if (again === undefined && from !== undefined && ref !== undefined && rng() < REFERRAL_GREETING) {
      const lead = pickLine(ref, rng, s.saidLines, avoid).replaceAll("{Name}", person(s, from).name);
      s.saidLines.add(`verweis|${action.who}|${from}`);
      // Kein „X hat mich zu dir geschickt. Der Kreisrichter hat mich hergeschickt …“, kein „Da ist dein Name gefallen. Brack ist mein Name.“
      const echo = (x: string) => (/geschickt/.test(lead) && /geschickt/.test(x)) || (/\bName/.test(lead) && /\bName/.test(x));
      const intro = all.einstiege[action.tone ?? "amtlich"].saetze.filter((x) => (!s.laterCase || !NEW_HERE.test(x)) && !echo(x));
      return `${lead} ${pickLine(intro, rng, s.saidLines, avoid)}`;
    }
    // Ab dem zweiten Fall ist Brack nicht mehr „neu in Hagsend“.
    const intro = all.einstiege[action.tone ?? "amtlich"].saetze;
    const fresh = s.laterCase ? intro.filter((x) => !NEW_HERE.test(x)) : intro;
    return again ?? pickLine(fresh.length > 0 ? fresh : intro, rng, s.saidLines, avoid);
  }
  const r = s.reactions.get(action.who);
  const about = action.about;
  const key = action.occasion === "about_person" ? `${action.who}|about_person|${action.about ?? answerOf(s, action.who, "about_person")?.about?.person ?? ""}` : `${action.who}|${action.occasion}`;
  const again = s.asked.has(key);
  const bridge = again ? "" : bridgeFor(s, action.who, about, momentRng(s, "bruecke", action.who));
  // Nach dem Geheimnis fragt Brack beim ersten Mal mit dem, was im Dorf geredet wird: sonst hat die Antwort
  // („An der Glocke war ich nicht.“) kein Thema, das der Spieler kennt (Seb 2026-12-19: Chatverläufe prüfen).
  const rumour = person(s, action.who).standingLie.rumour;
  const g = all.geruecht;
  // Hat Brack das Gerede schon in einem früheren Fall vorgetragen, sagt er es noch einmal, mit „Letztes Mal …“: sonst
  // kam auf „Was erzählt man sich über dich?“ ein „Er ist mit dem Geld in den Zug gestiegen.“ ohne Bezug (Seed 4401, Fall 5).
  const told = s.met.get(action.who)?.used.some((k) => k.endsWith(`rumour|${action.who}`)) === true && !s.saidLines.has(`rumour-wieder|${action.who}`);
  if (action.occasion === "own_secret" && !again && rumour !== undefined && g?.wieder !== undefined && told && !secretOut(s, action.who)) {
    s.saidLines.add(`rumour-wieder|${action.who}`);
    const ask = g.nachfrage.filter((x) => !(/\bLeute\b/.test(rumour) && /\bLeute\b/.test(x)) && !(/\bwahr\b/i.test(rumour) && /\bwahr\b/i.test(x)));
    return `${bridge === "" ? "" : `${bridge} `}${pickLine(g.wieder, rng, s.saidLines, avoid)} ${rumour} ${pickLine(ask.length > 0 ? ask : g.nachfrage, rng, s.saidLines, avoid)}`;
  }
  if (action.occasion === "own_secret" && !again && rumour !== undefined && g !== undefined && !s.saidLines.has(`rumour|${action.who}`) && !secretOut(s, action.who)) {
    s.saidLines.add(`rumour|${action.who}`);
    const heard = /heißt es|man sagt|sagen die|erzählt sich|reden|sagt man|fragen sich|sagen manche/i.test(rumour);
    // Hat schon jemand angedeutet, dass die Person etwas verbirgt, sagt Brack, woher er kommt: so hängt die
    // Andeutung aus dem einen Gespräch am Gerücht im nächsten.
    const hint = s.leverage.find((l) => l.kind === "secret" && l.against === action.who && l.from !== action.who);
    const lead =
      hint !== undefined && g.hinweis !== undefined && g.hinweis.length > 0
        ? `${pickLine(g.hinweis, rng, s.saidLines, avoid).replaceAll("{Zeuge}", person(s, hint.from).name)} `
        : heard
          ? ""
          : `${pickLine(g.einleitung, rng, s.saidLines, avoid)} `;
    // „Über dich reden die Leute. … Und? Lügen die Leute?“: die Nachfrage wiederholt kein Wort der Einleitung.
    const ask = g.nachfrage.filter((x) => !(/\bLeute\b/.test(lead + rumour) && /\bLeute\b/.test(x)) && !(/\bwahr\b/i.test(lead + rumour) && /\bwahr\b/i.test(x)));
    return `${bridge === "" ? "" : `${bridge} `}${lead}${rumour} ${pickLine(ask.length > 0 ? ask : g.nachfrage, rng, s.saidLines, avoid)}`;
  }
  const isVictim = s.cast.participants.some((p) => p.id === action.who && p.role === "victim");
  // Wer gerade erst den Vater verloren hat, wird nicht gefragt „Was hast du über William Sherratt gehört?“ (Seed 3304).
  const lost = action.occasion === "about_victim" && s.saidLines.has(`trauer|${action.who}`) ? mournedTie(s, action.who) : undefined;
  const tf = all.trauer?.frage;
  if (lost !== undefined && tf !== undefined && s.cast.participants.some((p) => p.id === lost && p.role === "victim")) {
    const q = pickLine(tf, rng, s.saidLines, avoid).replaceAll("{Name}", callIn(s, person(s, action.who), person(s, lost)));
    return bridge === "" ? q : `${bridge} ${q}`;
  }
  // Wer laut Meldung die Leiche gefunden hat, wird danach gefragt (Blindtest Seed 131042, Titus).
  const fd = all.finder;
  if (action.occasion === "about_victim" && !again && action.who === s.finder && fd !== undefined && s.cast.target === null && DEAD_CRIMES.includes(s.cast.crime) && !s.saidLines.has("finder|gefragt")) {
    s.saidLines.add("finder|gefragt");
    const q = pickLine((s.cast.crime === "murder" ? fd.tot : fd.weg).filter((x) => !(/\bfehlt\b/.test(x) && s.cast.participants.filter((p) => p.role === "victim").length > 1)), rng, s.saidLines, avoid).replaceAll("{Opfer}", victimName(s));
    return bridge === "" ? q : `${bridge} ${q}`;
  }
  const ask = () => questionLine(action.occasion, r?.feeling ?? "indifference", { Opfer: victimName(s), Person: about === undefined ? undefined : person(s, about).name, opfer: isVictim }, again, rng, s.saidLines);
  let q = ask();
  // Nach „Bleiben wir bei Kilvert.“ nicht noch „Jetzt zu Leonard Kilvert.“ (Seed 4108, Fall 5), nach „Oswin, sagst du.“
  // nicht „Oswin Gedge. Was ist das für ein Mensch?“: die Brücke hat den Namen schon.
  for (let i = 0; i < 6 && bridge !== "" && about !== undefined && (OVER_TO.test(q) || q.startsWith(`${person(s, about).name}.`)) && person(s, about).name.split(/\s+/).some((w) => bridge.includes(w)); i++) q = ask();
  return bridge === "" ? q : `${bridge} ${q}`;
}

/** Question openers that turn to a person, needless after a bridge that already named them. */
const OVER_TO = /^(Jetzt zu|Und|Noch mal zu|Zurück zu) [^.?!]*[.?!]/;

/** The same question turned on the investigator: „Wo warst du denn?“, „Was verschweigst du?“. */
const TURNED: Partial<Record<Occasion, RegExp>> = {
  whereabouts: /\bwo (warst|bist|hast|steckst) (denn )?du\b|wo sucht man dich|wo du (selber |selbst )?warst|und du\?/i,
  about_person: /\b(hältst|meinst|denkst|findest|glaubst|schätzt) du (denn |selber |selbst )*(was |viel )?(von|über|an)\b|\bwas (meinst|denkst|glaubst) du (denn |selber |selbst )|in deinen augen|\bwürdest du\b|\bund du\?/i,
  about_victim: /\berzähl mir zuerst\b|\bweißt du (denn |selber |selbst )*(schon )?(über|von)\b|\b(hältst|meinst|denkst|glaubst) du (denn |selber |selbst )|\bwürdest du\b|\bund du\?/i,
  own_secret: /\b(verschweigst|verbirgst|versteckst|verheimlichst) du\b|deine (eigenen )?(geheimnisse|sünden)|hast du (denn )?(nichts )?zu verbergen|und du\?/i,
};

/**
 * What a counter-question is after, first match wins; „Weil ich jeden frag …“ only fits a why. Keys are
 * those of zeilen.json `gegenfrageAuf`.
 */
export const COUNTER_KINDS: readonly (readonly [string, RegExp])[] = [
  ["nacht", /\bwelche nacht\b/i],
  ["glaubt", /\bkeiner glaubt\b|\bmein wort\b/i],
  ["deswegen", /\bdeswegen\b/i],
  ["spuk", /\bmoor\b|\bflüster|\bohne schatten\b|\bhörst du\b|\bin der nacht auch gerufen\b|\bgewinkt\b|\bmeinen füßen\b/i],
  ["lohn", /\bkrieg ich\b|\bwert\b|\bzahl(st|t)\b|\bbelohnung\b|\bwas angeboten\b/i],
  ["schwer", /\bausgerechnet heute\b|\bmorgen fragen\b|\bhilft es\b|\bversprichst\b|\ban die nacht denken\b|\bnoch eine rolle\b|\bverhindern können\b|\bschon gefragt worden\b|\bjetzt wichtig\b/i],
  ["angst", /\bmir auch passieren\b|\bnoch im dorf\b|\bangst haben\b|\bjeder zuhört\b/i],
  ["fertig", /\bin ruhe\b|\baus dem schneider\b|\bbald vorbei\b|\bbin ich fertig\b|^nur\b|\bnicht nach mir\b|\bwie oft soll\b/i],
  ["klatsch", /\boder die (wahrheit|gute)\b|\bdas gerede oder\b|\bdarf ich ehrlich\b|\boder mit wem\b/i],
  ["folge", /\bwas dann\b|\bwas machst du\b|\bwas willst du mit\b|\bdavon\?|\berfährt davon\b|\bschreibst du\b|\bdein buch\b/i],
  ["verdacht", /\bverdächtig(st)?\b|\bin verdacht\b|\bwas damit zu tun\b|\bgewesen\?|\bangestellt\b|\bpassiert( ist)?\?|\bjemand von hier\b|\bwas glaubst du\b|\bdass ich das war\b/i],
  ["person", /^hat .*\b(über mich|zu mir geschickt|nach mir)\b|\bschon selber geredet\b|\bdass du hier bist\b|\bnicht selber\b|\bauch so blöd\b/i],
  ["besitzer", /\b(sagt denn|geschickt|geredet)\b.*\?|\bnicht einfach\b|\bkennst du .* überhaupt\b/i],
  ["andere", /\bdie anderen\b|\bsonst noch\b|\bwer hat (dir|was)\b|\bhat (mich )?jemand\b|\bnach mir\b|\büber mich\b|\bzu mir geschickt\b|\bdas ganze dorf\b/i],
  ["wichtig", /\bwichtig\b|^muss (ich|mich)\b|\breicht (es|mein)\b|\bkümmern\b|\bmerkt sich\b/i],
];

/**
 * What Brack says to a counter-question: honestly, to what was asked (about the person, the night, the
 * secret, or for himself when the question was turned on him); firmly or waving it off, in general lines.
 */
function replyLine(s: InterrogationState, who: string, how: ReplyHow, rng: () => number): string {
  // Ab dem zweiten Fall sagt Brack nicht mehr „Ich bin fremd hier.“
  const known = (l: string) => s.laterCase && NEW_HERE.test(l);
  const pickLine = (list: readonly string[], r: () => number, said?: Set<string>) => pickShared(list, r, said, known);
  const all = investigatorLines();
  const pend = s.pending.get(who);
  const occasion = pend?.answer.occasion;
  const zu = how === "ehrlich" && occasion !== undefined ? all.gegenfrageZu?.[occasion as "whereabouts"] : undefined;
  if (pend === undefined || zu === undefined) return pickLine(all.gegenfrage[how], rng, s.saidLines);
  const text = pend.answer.text;
  const turned = zu.selbst !== undefined && TURNED[occasion!]?.test(text) === true;
  const target = pend.answer.about?.person;
  const name = target === undefined ? undefined : person(s, target).name;
  // Eine Frage an ihn selbst, die nicht nach dem Grund fragt und nicht vom Thema redet („Hast du Freunde?“,
  // „Wie viel Nebel trinkt deine Zunge?“): darauf antwortet er kurz für sich und gibt zurück.
  const motive = /\b(warum|wieso|weshalb|wozu|was (interessiert|kümmert|geht) dich|was willst du)\b/i.test(text);
  const topic = name !== undefined && name.split(/\s+/).some((w) => w.length > 2 && text.includes(w));
  const personal = /\b(du|dir|dich|dein\w*)\b/i.test(text);
  const owner = pend.answer.facts?.Besitzer;
  if (!turned && all.gegenfrageAuf !== undefined) {
    const kind = COUNTER_KINDS.find(([k, re]) => re.test(text) && (k !== "besitzer" || (owner !== undefined && owner !== "" && text.includes(owner))) && (k !== "person" || topic))?.[0];
    const fitting = kind === undefined ? undefined : all.gegenfrageAuf[kind];
    if (fitting !== undefined) return tidy(pickLine(fitting, rng, s.saidLines).replaceAll("{Besitzer}", owner ?? "").replaceAll("{Person}", name ?? ""));
  }
  if (!turned && !motive && !topic && personal && all.gegenfrageSelbst !== undefined) return pickLine(all.gegenfrageSelbst, rng, s.saidLines);
  // „Wer redet am meisten über Melling?“ fragt nach anderen Leuten, nicht nach Bracks Meinung: vorher kam
  // „Ich hab mir über Reginald Melling noch kein Urteil gebildet.“
  if (!turned && /(^|[.!?]\s+|,\s*)wer (redet|weiß|kennt|sagt|hat|war|erzählt|kann)\b[^?]*\?/i.test(text) && all.gegenfrageWer !== undefined) return pickLine(all.gegenfrageWer, rng, s.saidLines);
  const pool = (turned ? zu.selbst! : zu.ehrlich).filter((l) => name !== undefined || !l.includes("{Person}"));
  if (pool.length === 0) return pickLine(all.gegenfrage[how], rng, s.saidLines);
  return tidy(pickLine(pool, rng, s.saidLines).replaceAll("{Person}", name ?? ""));
}

/**
 * What the investigator picks up from the person's last answer before he asks the next thing: the place
 * („Zu Hause also.“), the name („Bleiben wir bei Amelia.“), a dodge („Gut, dann was anderes.“). Without
 * it every question came fresh off a list and the talk read like a questionnaire (Seb 2026-12-19).
 */
/**
 * Whether someone earlier in the case named `who` as their witness, and whether what `who` now says fits:
 * a contradiction is the alibi leverage, a fit is `who` naming them back (with them or as witness).
 */
/** Whether a whereabouts answer names this person in the claim itself, not only in an appended „Frag auch …“. */
function namedInClaim(s: InterrogationState, text: string, id: string): boolean {
  const parts = person(s, id).name.split(/\s+/).filter((x) => x.length > 2);
  const claim = text.replace(/(Frag auch|Wenn du schon fragst|Red mal mit|Hast du schon mit|Geh danach zu|Schau auch bei|Ich an deiner Stelle|Wenn du was hören willst|Wenn einer was weiß|Mehr als ich wissen)[^.!?]*[.!?]?.*$/s, "");
  return parts.some((x) => new RegExp(`\\b${x}\\b`).test(claim));
}

function zeugeFuer(s: InterrogationState, who: string, a: Answer): { readonly by: string; readonly fits: boolean } | undefined {
  for (const e of s.log) {
    const c = e.who;
    if (c === who || e.answer?.occasion !== "whereabouts" || e.answer.about?.witness !== who || !s.spoken.has(`${c}|${who}`)) continue;
    // Der Zeuge muss in der Ortsangabe selbst stehen, nicht nur im angehängten „Frag auch Joseph Lunt.“ (Seed 3203).
    if (!namedInClaim(s, e.answer.text, who)) continue;
    if (s.leverage.some((l) => l.kind === "alibi" && l.against === c && l.from === who)) return { by: c, fits: false };
    if (a.about?.place === `with:${c}` || a.about?.witness === c) return { by: c, fits: true };
  }
  return undefined;
}

/** After a press: what follows from it („Dann hat sich Ada wohl geirrt.“), instead of going straight on. */
function pressBridge(s: InterrogationState, who: string, rng: () => number): string {
  const b = investigatorLines().bruecken;
  const last = [...s.log].reverse().find((e) => e.who === who);
  if (b === undefined || last === undefined || last.action.kind !== "press") return "";
  const id = last.action.leverage;
  const lev = s.leverage.find((l) => l.id === id);
  if (lev === undefined || !s.usedLeverage.has(lev.id)) return "";
  const fx = last.effects.join(" ");
  // Hat der Zeuge gelogen („hat dir etwas aufgebunden“), sagt Brack nicht „Dann hat er sich wohl geirrt“ (Seed 3722).
  const lied = /aufgebunden/.test(fx);
  const pool = !lev.true ? (lied && b.druckGelogen !== undefined ? b.druckGelogen : lied ? b.druckFalsch?.filter((x) => !/geirrt/.test(x)) : b.druckFalsch) : /bleibt bei der Lüge/.test(fx) ? b.druckBleibt : /Aufgeflogen|gesteht/.test(fx) ? b.druckRaus : undefined;
  if (pool === undefined || pool.length === 0) return "";
  return tidy(pickLine(pool, rng, s.saidLines).replaceAll("{Zeuge}", person(s, lev.from).name));
}

const CHURCH = /Pfarrer|Küster|Kirchen|Glöckner|Kloster|Chor|Organist|Mesner/;

const HOME_PLACES: readonly string[] = ["zu Hause", "im Bett", "daheim"];
function bridgeFor(s: InterrogationState, who: string, about: string | undefined, rng: () => number): string {
  const b = investigatorLines().bruecken;
  const last = [...s.log].reverse().find((e) => e.who === who);
  const afterPress = pressBridge(s, who, rng);
  if (afterPress !== "") return afterPress;
  // Nach einem Einwurf nimmt Brack nichts mehr auf, außer dass ein genannter Zeuge passt oder nicht: das ist
  // eine Auskunft und ging sonst verloren (Seed 4306, Fall 2: Marl nennt Seth, Seth sagt „Taverne“, dann ein Einwurf).
  if (b !== undefined && last?.action.kind === "remark") {
    const q = [...s.log].reverse().find((e) => e.who === who && e.action.kind !== "remark")?.answer;
    const claim = q?.occasion === "whereabouts" && q.facts?.Ort !== undefined ? zeugeFuer(s, who, q) : undefined;
    const pool = claim === undefined ? undefined : claim.fits ? b.zeugePasst : b.zeugeWiderspricht;
    if (claim !== undefined && pool !== undefined && pool.length > 0) return tidy(pickLine(pool, rng, s.saidLines).replaceAll("{Ort}", q!.facts!.Ort!).replaceAll("{Name}", person(s, claim.by).name));
  }
  const a = last?.answer;
  if (b === undefined || last === undefined || a === undefined || last.action.kind === "remark") return "";
  const fill = (t: string, k: string, v: string) => tidy(t.replaceAll(k, v));
  // Wer weiterschickt („Frag Yarrow.“) und nach wem Brack dann fragt, dem antwortet er nicht mit „Gut, dann was anderes.“
  if (a.occasion === "suspicion" && a.stance === "deflect" && about !== undefined && a.about?.suspect === about && a.facts?.Verdaechtiger !== undefined && b.verweis !== undefined)
  {
    // Bei wem Brack schon war, zu dem „geht er noch“ nicht (Seed 3064: „Zu Ada geh ich noch.“ nach Ada).
    const met = s.log.some((e) => e.who === about);
    return fill(pickLine(met && b.verweisBekannt !== undefined ? b.verweisBekannt : b.verweis, rng, s.saidLines), "{Name}", a.facts.Verdaechtiger);
  }
  if (a.stance !== null && DODGES.includes(a.stance)) return pickLine(b.ausweichen, rng, s.saidLines);
  if (a.occasion === "whereabouts" && a.facts?.Ort !== undefined) {
    // Mal ein Satz mit Charakter zum Ort („Auf dem Friedhof. Ruhige Zeugen hast du dir ausgesucht.“), mal ein schlichtes Aufnehmen.
    // Wer sich vorher auf diese Person als Zeugen berufen hat: Brack sagt, ob das zusammenpasst. So hängen zwei
    // Gespräche aneinander, statt dass der Widerspruch nur still im Notizbuch landet.
    const claim = zeugeFuer(s, who, a);
    if (claim !== undefined) {
      const pool = claim.fits ? b.zeugePasst : b.zeugeWiderspricht;
      if (pool !== undefined && pool.length > 0) return tidy(pickLine(pool, rng, s.saidLines).replaceAll("{Ort}", a.facts.Ort).replaceAll("{Name}", person(s, claim.by).name));
    }
    // Hat schon jemand anderes im Fall denselben Ort genannt, sagt Brack das: viermal „Zu Hause.“ hintereinander
    // las sich wie ein Fragebogen, und die beiden Sätze zu „zu Hause“ kamen dabei doppelt (Seeds 1–60).
    const ort = a.facts.Ort;
    // Zu jemandem, der trauert oder Angst hat, nicht spitz („Das wundert mich langsam nicht mehr.“).
    const soft = ["grief", "fear"].includes(s.reactions.get(who)?.feeling ?? "") || s.saidLines.has(`trauer|${who}`);
    const SPITZ = /wundert|langsam eng|Versammlung|halb Hagsend|gesehen habt|nicht mehr wie Zufall/;
    const before = s.log.find((e) => e.who !== who && e.answer?.occasion === "whereabouts" && e.answer.facts?.Ort === ort && e.answer.stance !== null && !DODGES.includes(e.answer.stance));
    // Schon zwei vorher am selben Ort: nicht wieder nur den Ersten nennen („Auch zu Hause. Wie Susannah Tredwell.“ beim Dritten).
    const all = [...new Set(s.log.filter((e) => e.who !== who && e.answer?.occasion === "whereabouts" && e.answer.facts?.Ort === ort && e.answer.stance !== null && !DODGES.includes(e.answer.stance)).map((e) => e.who))];
    // Nur Zeilen, die im Fall noch nicht fielen: sonst kam „Schon wieder zu Hause. Das haben mir …“ zweimal (Seed 3905).
    const mehrmals = b.ortMehrmals?.filter((x) => !(HOME_PLACES.includes(ort) && /gesehen habt|Versammlung/.test(x)) && !(all.length > 2 && /dritten/.test(x)) && !(soft && SPITZ.test(x)) && !s.saidLines.has(x)) ?? [];
    if (all.length >= 2 && mehrmals.length > 0 && rng() < 0.8) {
      const names = all.slice(-2).map((x) => person(s, x).name);
      return tidy(pickLine(mehrmals, rng, s.saidLines).replaceAll("{Ort}", ort).replaceAll("{Namen}", `${names[0]} und ${names[1]}`));
    }
    // Waren schon mehrere dort, nicht nur den Ersten nennen („Dasselbe hat mir Theodore erzählt“ beim Fünften).
    if (before !== undefined && all.length < 2 && b.ortWieder !== undefined && rng() < 0.8)
      // Jeder bei sich zu Hause: dann nicht „ob ihr euch gesehen habt“.
      return tidy(pickLine(b.ortWieder.filter((x) => !(HOME_PLACES.includes(ort) && /gesehen habt|halb Hagsend/.test(x)) && !(soft && SPITZ.test(x))), rng, s.saidLines).replaceAll("{Ort}", ort).replaceAll("{Name}", person(s, before.who).name));
    // Die spitzen Sätze zum Ort („Im Bett. Schön für dich.“) nicht zu jemandem, der trauert oder Angst hat, und nicht zum Opfer.
    const feeling = s.reactions.get(who)?.feeling;
    const tender = soft || s.cast.participants.some((p) => p.id === who && p.role === "victim");
    // „Dann war ganz Hagsend zu Hause, so wie’s klingt.“ erst, wenn schon jemand im Fall dasselbe gesagt hat;
    // „Das sagen hier alle.“ auch ab dem zweiten Fall (Seed 3743, Fall 4: der Erste des Falls).
    const own = tender ? undefined : b.ortSpezial?.[ort]?.filter((x) => !s.saidLines.has(x) && !(/ganz Hagsend/.test(x) && before === undefined) && !(/sagen hier alle/.test(x) && before === undefined && !s.laterCase));
    if (own !== undefined && own.length > 0 && rng() < 0.5) return pickLine(own, rng, s.saidLines);
    return fill(pickLine(b.ort, rng, s.saidLines), "{Ort}", a.facts.Ort);
  }
  // Nennt schon der Zweite denselben Namen, hört Brack das: „Noch einmal Hosea. Erst Temperance Sherratt, jetzt du.“
  if (a.occasion === "suspicion" && a.about?.suspect !== undefined && a.facts?.Verdaechtiger !== undefined && b.verdachtWieder !== undefined) {
    const earlier = s.leverage.find((l) => l.kind === "accusation" && l.against === a.about!.suspect && l.from !== who);
    // Ab dem Dritten mit demselben Namen nicht „Das ist schon das zweite Mal heute.“: beide vorher nennen.
    const named = [...new Set(s.leverage.filter((l) => l.kind === "accusation" && l.against === a.about!.suspect && l.from !== who).map((l) => l.from))];
    // War der Name schon vorgehalten und falsch, sagt Brack nicht „Da seid ihr euch ja einig“ (Seed 3401, Fall 3).
    const refuted = s.leverage.find((l) => l.kind === "accusation" && l.against === a.about!.suspect && l.from !== who && s.log.some((e) => e.action.kind === "press" && e.action.leverage === l.id && e.effects.some((f) => f.includes("Druckmittel war falsch"))));
    if (refuted !== undefined && b.verdachtWiderlegt !== undefined)
      return tidy(pickLine(b.verdachtWiderlegt, rng, s.saidLines).replaceAll("{Name}", a.facts.Verdaechtiger).replaceAll("{Zeuge}", person(s, refuted.from).name));
    const vm = b.verdachtMehrmals?.filter((x) => !s.saidLines.has(x)) ?? [];
    if (named.length >= 2 && vm.length > 0 && rng() < 0.75)
      return tidy(pickLine(vm, rng, s.saidLines).replaceAll("{Name}", a.facts.Verdaechtiger).replaceAll("{Namen}", named.slice(-2).map((x) => person(s, x).name).join(" und ")));
    const vw = b.verdachtWieder.filter((x) => !s.saidLines.has(x));
    if (earlier !== undefined && vw.length > 0 && rng() < 0.75)
      return tidy(pickLine(vw, rng, s.saidLines).replaceAll("{Name}", a.facts.Verdaechtiger).replaceAll("{Zeuge}", person(s, earlier.from).name));
  }
  if (a.occasion === "suspicion" && a.colour !== undefined && b.grund?.[a.colour] !== undefined && rng() < 0.6) return fill(pickLine(b.grund[a.colour]!, rng, s.saidLines), "{Name}", a.facts?.Verdaechtiger ?? a.facts?.Person ?? "");
  if (a.occasion === "suspicion" && a.facts?.Verdaechtiger !== undefined) {
    const followUp = about !== undefined && a.about?.suspect === about;
    return fill(pickLine(followUp ? b.verdachtNachfrage : b.verdacht, rng, s.saidLines), "{Name}", a.facts.Verdaechtiger);
  }
  if ((a.occasion === "about_person" || a.occasion === "about_victim") && rng() < 0.5) return pickLine(b.meinung, rng, s.saidLines);
  return "";
}

/**
 * A leverage as the investigator says it to the person it is against: in the second person, not as the
 * notebook line („Clement Ackroyd beschuldigt Cuthbert Marl.“ to Marl's face, Seb 2026-12-19).
 */
/** A rumour without „heißt es“ and the like, for when one person told it. */
function plainRumour(r: string): string {
  const t = r
    .replace(/^(Es heißt|Man sagt|Man erzählt sich|Im Dorf sagt man|Die Leute sagen),?\s*/i, "")
    .replace(/,\s*(heißt es|sagt man|sagen die Leute|sagen manche)([.!?])/i, "$2")
    .replace(/\s+(Oder auch nicht, sagen manche\.)$/i, "");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function toFace(s: InterrogationState, l: Leverage): string {
  const from = person(s, l.from).name;
  if (l.kind === "accusation") return `${from} sagt, du warst es.`;
  if (l.kind === "secret") {
    // Ist es das Geheimnis, das die Person mit ihrer Standardlüge deckt, sagt Brack, was erzählt wurde: sonst weiß
    // keiner, worum es geht („Bernard hat mir erzählt, was du verbirgst.“, Seb 2026-12-19).
    const v = person(s, l.against);
    const rumour = l.secretId === v.standingLie.protects ? v.standingLie.rumour : undefined;
    if (rumour !== undefined) {
      // Hat Brack das Gerücht schon vorgebracht (in diesem oder einem früheren Fall), sagt er es nicht noch einmal auf.
      if (s.saidLines.has(`rumour|${v.id}`)) return `${from} bestätigt, was man sich über dich erzählt.`;
      s.saidLines.add(`rumour|${v.id}`);
      return `${from} hat mir was über dich erzählt. ${plainRumour(rumour)}`;
    }
    return `${from} hat mir erzählt, was du verbirgst.`;
  }
  if (l.kind === "alibi" && l.night !== undefined) {
    const { claim, t } = l.night;
    const p = investigatorLines().nacht.vorhalt;
    const pool = claim === `with:${l.from}` ? p.beiMir : t.kind === "outside" ? p.draussen : t.kind === "there" ? p.woanders : p.da;
    const line = pickLine(pool, momentRng(s, "alibi", l.from), s.saidLines);
    return upperStarts(line.replaceAll("{Zeuge}", from).replaceAll("{Ort}", placeText(s, claim)).replaceAll("{Dort}", t.kind === "there" ? placeText(s, t.place) : "").replaceAll("{Zeit}", t.kind === "outside" ? hourText(t.hour).replace(/ (abends|früh)$/, "") : ""));
  }
  if (l.kind === "alibi") {
    // Haben sich zwei auf denselben Zeugen berufen, sagt Brack dem Zweiten nicht wortgleich dasselbe (Seed 3144).
    const again = s.saidLines.has(`alibi|${l.from}`);
    s.saidLines.add(`alibi|${l.from}`);
    return again ? `Auch du willst mit ${from} zusammen gewesen sein. ${from} erzählt mir was anderes.` : `Du sagst, du warst mit ${from} zusammen. ${from} war aber woanders.`;
  }
  return `${from} sagt, du hast gelogen, als du mit dem Finger gezeigt hast.`;
}

export function act(s: InterrogationState, action: Action): LogEntry {
  if (action.kind !== "reply") s.pending.delete(action.who);
  // Auch Bracks Satz nennt einen Namen nur einmal voll: „Dann steht dein Wort gegen das von Sam Vickers. Sam meint, …“
  const said = onceInFull(s, investigatorSays(s, action));
  const e = action.kind === "ask" ? ask(s, action.who, action.occasion, action.about, action.tone) : action.kind === "press" ? press(s, action.who, action.leverage) : action.kind === "remark" ? remark(s, action.who, action.tone, said) : action.kind === "witness" ? witness(s, action.who, action.about) : action.kind === "farewell" ? farewell(s, action.who) : reply(s, action.who, action.how);
  // Auf den Ton der letzten Zeile kann der Ermittler einmal eingehen; ein Einwurf selbst öffnet keinen neuen.
  if (action.kind !== "remark" && e.answer !== undefined && !s.closed.has(action.who)) s.remarkable.set(action.who, { blockId: e.answer.blockId, feeling: e.answer.feeling, stance: e.answer.stance, text: e.text });
  else s.remarkable.delete(action.who);
  // Ab dem zweiten Fall redet keiner Brack mit „Fremder“ an (Hamish Crowle: „Genug, Fremder.“, Seed 3701).
  const entry: LogEntry = { ...e, ...(s.laterCase ? { text: unstrange(e.text) } : {}), said };
  s.log.push(entry);
  return entry;
}

/** Replays a list of actions on a fresh interrogation. */
export function replay(village: VillageState, cast: Cast, bank: Bank, actions: readonly Action[]): InterrogationState {
  const s = startInterrogation(village, cast, bank);
  for (const a of actions) act(s, a);
  return s;
}

/**
 * Actions as a compact string for a link: `a:<slug>:<occasion>`, `a:<slug>:about_person:<slug>`, `a:<slug>:greeting:<tone>`, `p:<slug>:<leverage>`, `q:<slug>:<reply>`, `l:<slug>:abschied`, `j:<slug>:gesehen`, `j:<slug>:stimmt:<slug>` and `t:<slug>:<remark>` (the villager
 * id without `villager:`), joined by commas. Unknown or malformed parts are dropped.
 */
export function encodeActions(actions: readonly Action[]): string {
  const slug = (id: string) => id.replace(/^villager:/, "");
  return actions
    .map((a) =>
      a.kind === "ask"
        ? `a:${slug(a.who)}:${a.occasion}${a.about !== undefined ? `:${slug(a.about)}` : a.tone !== undefined ? `:${a.tone}` : ""}`
        : a.kind === "press"
          ? `p:${slug(a.who)}:${a.leverage}`
          : a.kind === "remark"
            ? `t:${slug(a.who)}:${a.tone}`
            : a.kind === "witness"
              ? `j:${slug(a.who)}:${a.about === undefined ? "gesehen" : `stimmt:${slug(a.about)}`}`
            : a.kind === "farewell"
              ? `l:${slug(a.who)}:abschied`
              : `q:${slug(a.who)}:${a.how}`,
    )
    .join(",");
}

export function decodeActions(raw: string, max = 200): Action[] {
  const out: Action[] = [];
  for (const part of raw.split(",").slice(0, max)) {
    const m = /^([ajlpqt]):([a-z0-9-]{1,64}):([a-z_]{1,20}|[0-9]{1,4})(?::([a-z0-9-]{1,64}))?$/.exec(part);
    if (m === null) continue;
    const [, kind, slug, rest, about] = m as unknown as [string, string, string, string, string | undefined];
    const who = `villager:${slug}`;
    if (kind === "a" && about !== undefined && rest === "about_person") out.push({ kind: "ask", who, occasion: "about_person", about: `villager:${about}` });
    else if (kind === "a" && rest === "greeting" && (OPEN_TONES as readonly string[]).includes(about ?? "")) out.push({ kind: "ask", who, occasion: "greeting", tone: about as OpenTone });
    else if (kind === "t" && about === undefined && (REMARK_TONES as readonly string[]).includes(rest)) out.push({ kind: "remark", who, tone: rest as RemarkTone });
    else if (kind === "a" && about === undefined && (rest === "greeting" || rest === "heartpiece_lost" || (QUESTIONS as readonly string[]).includes(rest))) out.push({ kind: "ask", who, occasion: rest as Occasion });
    else if (kind === "p" && /^[0-9]+$/.test(rest)) out.push({ kind: "press", who, leverage: Number(rest) });
    else if (kind === "j" && rest === "gesehen" && about === undefined) out.push({ kind: "witness", who });
    else if (kind === "j" && rest === "stimmt" && about !== undefined) out.push({ kind: "witness", who, about: `villager:${about}` });
    else if (kind === "l" && about === undefined && rest === "abschied") out.push({ kind: "farewell", who });
    else if (kind === "q" && about === undefined && (REPLIES as readonly string[]).includes(rest)) out.push({ kind: "reply", who, how: rest as ReplyHow });
  }
  return out;
}
