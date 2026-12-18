import type { Cast } from "./casting.ts";
import { prng, type VillageState, type Villager } from "./register.ts";
import { canGiveIn, opinionOf, react, rephrase, say, victimOf, type Answer, type Reaction, type ReactionContext } from "./reaction.ts";
import type { Bank, Occasion } from "./voice/blocks.ts";
import { nameAs } from "./voice/voice.ts";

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
};

/** `about`: for about_person, whom the question is about (missing = whoever the person names on their own). */
export type Action =
  | { readonly kind: "ask"; readonly who: string; readonly occasion: Occasion; readonly about?: string }
  | { readonly kind: "press"; readonly who: string; readonly leverage: number }
  /** Answer the person's counter-question: honestly, firmly ("Ich stelle hier die Fragen") or wave it off. */
  | { readonly kind: "reply"; readonly who: string; readonly how: ReplyHow };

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
export type LogEntry = { readonly action: Action; readonly who: string; readonly text: string; readonly effects: readonly string[]; readonly answer?: Answer; readonly closing?: string };

/** Answer and closing line as one text, for views that show a talk as plain lines. */
export function fullText(e: { readonly text: string; readonly closing?: string | undefined }): string {
  return e.closing === undefined ? e.text : `${e.text} ${e.closing}`;
}

export type InterrogationState = {
  readonly cast: Cast;
  readonly village: VillageState;
  readonly reactions: ReadonlyMap<string, Reaction>;
  readonly patience: Map<string, number>;
  readonly maxPatience: ReadonlyMap<string, number>;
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
  readonly ctx: ReactionContext;
  readonly rng: () => number;
};

/** Questions the investigator can ask. */
export const QUESTIONS: readonly Occasion[] = ["whereabouts", "about_victim", "suspicion", "about_person", "own_secret"];

/** Patience cost of an action. */
export const COST = { ask: 1, press: 1, wrongPress: 3, repeat: 1 } as const;

export function startInterrogation(village: VillageState, cast: Cast, bank: Bank, opts: { investigatorSurname?: string } = {}): InterrogationState {
  const ctx: ReactionContext = { village, cast, bank, used: new Set(), allAnswers: true, investigatorSurname: opts.investigatorSurname };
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
  return s.cast.participants.filter((p) => p.id !== who && p.role !== "victim").map((p) => p.id);
}

function ask(s: InterrogationState, who: string, occasion: Occasion, aboutId?: string): LogEntry {
  const action: Action = aboutId === undefined ? { kind: "ask", who, occasion } : { kind: "ask", who, occasion, about: aboutId };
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
  if (occasion === "about_person") key = `${who}|about_person|${aboutId ?? a?.about?.person ?? ""}`;
  if (a === undefined) return { action, who, text: "(dazu kommt nichts)", effects };
  const repeat = s.asked.has(key);
  s.asked.add(key);
  s.asked.add(`${who}|${occasion}`);
  // Die Begrüßung kostet keine Geduld und liefert nichts; wer schon begrüßt ist, nickt nur.
  if (occasion === "greeting") return { action, who, text: repeat ? `${v.name} sieht dich wieder an. „Noch was?“` : a.text, effects, answer: a };

  if (repeat) a = s.given.get(key) ?? a;
  // Druckmittel aus der Antwort.
  if (!repeat) leverageFrom(s, who, occasion, a, effects);
  // Nachhaken: dieselbe Aussage, andere Worte aus der Textbank. Wer nur ausgewichen ist und nichts
  // zu verbergen hat, gibt nach und sagt jetzt, was er weiß.
  let said = a;
  if (repeat) {
    const giveIn = canGiveIn(s.ctx, who, a);
    const rng = momentRng(s, "nochmal", key);
    said = rephrase(s.ctx, v, a, rng, giveIn ? "truth" : undefined);
    // Ein Auftakt verbindet die zweite Antwort mit der ersten: „Hab ich doch gesagt.“ oder „Na schön.“
    said = { ...said, text: `${transition(s, who, giveIn && said.stance === "truth" ? "einlenken" : "nachhaken", rng)} ${said.text}` };
    if (giveIn && said.stance === "truth") {
      s.given.set(key, said);
      effects.push(`${v.name} gibt nach und antwortet doch.`);
      leverageFrom(s, who, occasion, said, effects);
    }
  } else if (a.stance !== null && DODGE_NOTE[a.stance] !== undefined) {
    effects.push(`${v.name} ${DODGE_NOTE[a.stance]}${canGiveIn(s.ctx, who, a) ? " Nachhaken lohnt sich vielleicht." : ""}`);
  }
  const closing = spend(s, who, repeat ? COST.repeat : COST.ask, effects);
  if (closing === null && said.stance === "deflect" && occasion !== "suspicion") s.pending.set(who, { key, answer: said });
  return { action, who, text: said.text, effects, answer: said, ...(closing !== null ? { closing } : {}) };
}

/** Built-in openers while the bank has no lines for these moments yet (content/stimmen/nachhaken, einlenken). */
const FALLBACK: Readonly<Record<"nachhaken" | "einlenken", readonly string[]>> = {
  nachhaken: ["Hab ich doch gesagt.", "Noch mal, für dich:", "Das wird nicht anders, wenn du’s zweimal fragst.", "Wie gesagt."],
  einlenken: ["Na schön.", "Hm. Wenn das so ist.", "Gut. Dann sag ich’s dir.", "Schon gut, schon gut."],
};

/** An opener in the person's voice that ties the answer to what came before. */
function transition(s: InterrogationState, who: string, kind: "nachhaken" | "einlenken", rng: () => number): string {
  const r = s.reactions.get(who);
  if (r !== undefined) {
    const line = say(s.ctx, r.villager, kind, null, r.feeling, r.base, victimOf(s.village, s.cast), rng);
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
  const answer = rephrase(s.ctx, v, a, rng, to);
  // Ein kurzes Einlenken vorweg, damit man hört, dass die Person auf deine Antwort reagiert.
  const said = { ...answer, text: `${transition(s, who, "einlenken", rng)} ${answer.text}` };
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

/** Leverage from what one answer says: an accusation, a hinted secret, an alibi that does not hold. */
function leverageFrom(s: InterrogationState, who: string, occasion: Occasion, a: Answer, effects: string[]): void {
  if (a.about === undefined) return;
  const v = person(s, who);
  const about = a.about;
  if (occasion === "suspicion" && about.suspect !== undefined && a.stance !== "evade" && a.stance !== "refuse" && a.stance !== "feign") {
    addLeverage(s, { against: about.suspect, from: who, kind: "accusation", text: `${v.name} beschuldigt ${person(s, about.suspect).name}.`, true: isCulprit(s, about.suspect) }, effects);
  }
  if (occasion === "about_person" && about.person !== undefined && a.stance === "truth") {
    const target = person(s, about.person);
    const secret = target.secrets.find((x) => !x.exposed && !s.exposed.has(`${target.id}#${x.id}`) && (x.knownBy as readonly string[]).includes(who));
    if (secret !== undefined) {
      addLeverage(s, { against: target.id, from: who, kind: "secret", text: `${v.name} deutet an, was ${target.name} verbirgt: ${secret.text}`, true: true, secretId: secret.id }, effects);
    }
  }
  if (occasion === "whereabouts") checkAlibis(s, effects);
}

/** An alibi breaks when the named witness says something else about the same evening. */
function checkAlibis(s: InterrogationState, effects: string[]): void {
  for (const [who] of s.reactions) {
    if (!s.asked.has(`${who}|whereabouts`)) continue;
    const a = answerOf(s, who, "whereabouts");
    const witness = a?.about?.witness;
    if (a === undefined || witness === undefined || a.truthful !== false) continue;
    if (!s.asked.has(`${witness}|whereabouts`)) continue;
    const w = answerOf(s, witness, "whereabouts");
    // Wer das Alibi gegenseitig mitlügt („bei dir“ – „bei mir“), widerspricht nicht.
    if (w === undefined || w.about?.place === `with:${who}` || w.about?.witness === who) continue;
    addLeverage(s, { against: who, from: witness, kind: "alibi", text: `${person(s, who).name} nennt ${person(s, witness).name} als Zeugen, aber ${person(s, witness).name} war woanders.`, true: true }, effects);
  }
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
  const facts = { Zeuge: nameAs(v, person(s, lev.from).name) };

  if (!lev.true) {
    // Falsches Druckmittel: die Person explodiert, und wer es geliefert hat, ist als Lügner entlarvt.
    const line = say(s.ctx, v, "pressured", v.temperament === "cold" || v.temperament === "sly" ? "lie_again" : "rage", "anger", facts, victim, s.rng).text;
    effects.push(`Das Druckmittel war falsch. ${person(s, lev.from).name} hat dir etwas aufgebunden.`);
    addLeverage(s, { against: lev.from, from: who, kind: "lie", text: `${person(s, lev.from).name} hat ${v.name} falsch beschuldigt.`, true: true }, effects);
    const closing = spend(s, who, COST.wrongPress, effects);
    return { action, who, text: line, effects, ...(closing !== null ? { closing } : {}) };
  }

  const response = v.pressureResponse;
  let text = say(s.ctx, v, "pressured", response, r.realFeeling, facts, victim, s.rng).text;
  const culprit = isCulprit(s, who);
  const exposeSecret = (id: string) => {
    const secret = v.secrets.find((x) => x.id === id);
    if (secret === undefined || s.exposed.has(`${who}#${id}`)) return;
    s.exposed.add(`${who}#${id}`);
    effects.push(`Aufgeflogen: ${secret.text}`);
    text += ` … ${say(s.ctx, v, "secret_exposed", null, "fear", facts, { ...victim, secret: id }, s.rng).text}`;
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
    effects.push(`${v.name} bleibt bei der Lüge. Mit einem zweiten Druckmittel bricht es vielleicht.`);
    if (s.usedLeverage.size > 0 && s.leverage.filter((l) => l.against === who && s.usedLeverage.has(l.id)).length >= 2 && lev.secretId !== undefined) exposeSecret(lev.secretId);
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

export function act(s: InterrogationState, action: Action): LogEntry {
  if (action.kind !== "reply") s.pending.delete(action.who);
  const entry = action.kind === "ask" ? ask(s, action.who, action.occasion, action.about) : action.kind === "press" ? press(s, action.who, action.leverage) : reply(s, action.who, action.how);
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
 * Actions as a compact string for a link: `a:<slug>:<occasion>`, `a:<slug>:about_person:<slug>`, `p:<slug>:<leverage>` and `q:<slug>:<reply>` (the villager
 * id without `villager:`), joined by commas. Unknown or malformed parts are dropped.
 */
export function encodeActions(actions: readonly Action[]): string {
  const slug = (id: string) => id.replace(/^villager:/, "");
  return actions.map((a) => (a.kind === "ask" ? `a:${slug(a.who)}:${a.occasion}${a.about !== undefined ? `:${slug(a.about)}` : ""}` : a.kind === "press" ? `p:${slug(a.who)}:${a.leverage}` : `q:${slug(a.who)}:${a.how}`)).join(",");
}

export function decodeActions(raw: string, max = 200): Action[] {
  const out: Action[] = [];
  for (const part of raw.split(",").slice(0, max)) {
    const m = /^([apq]):([a-z0-9-]{1,64}):([a-z_]{1,20}|[0-9]{1,4})(?::([a-z0-9-]{1,64}))?$/.exec(part);
    if (m === null) continue;
    const [, kind, slug, rest, about] = m as unknown as [string, string, string, string, string | undefined];
    const who = `villager:${slug}`;
    if (kind === "a" && about !== undefined && rest === "about_person") out.push({ kind: "ask", who, occasion: "about_person", about: `villager:${about}` });
    else if (kind === "a" && about === undefined && (rest === "greeting" || rest === "heartpiece_lost" || (QUESTIONS as readonly string[]).includes(rest))) out.push({ kind: "ask", who, occasion: rest as Occasion });
    else if (kind === "p" && /^[0-9]+$/.test(rest)) out.push({ kind: "press", who, leverage: Number(rest) });
    else if (kind === "q" && about === undefined && (REPLIES as readonly string[]).includes(rest)) out.push({ kind: "reply", who, how: rest as ReplyHow });
  }
  return out;
}
