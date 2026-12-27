import { CHECK_DE, CHECK_WHAT, CHECKS } from "./checks.ts";
import { investigatorLines, OPEN_TONES } from "./ermittler.ts";
import { inWindow, type Trace } from "./evidence.ts";
import { aboutTargets, canFarewell, canReply, QUESTIONS, nightBoard, remarkOptions, REPLIES, REPLY_DE, witnessTargets } from "./interrogation.ts";
import { allTraces, callClosed, explainedBy, hourClosed, ofAge, power, priceFor, type Action, type Entry, type InvestigationState, type Reading } from "./investigation.ts";
import { callable, HOUR_PRICE, MOOR_WATER } from "./moor.ts";
import { bagName, GIFTS } from "./purse.ts";
import type { Villager } from "./register.ts";
import { caseAgainst, courtInfo, courtOf } from "./trial.ts";
import type { Occasion } from "./voice/blocks.ts";

// Angebot: was der Spieler gerade tun und sehen kann, als Daten ohne Darstellung. Fall-Tester
// (investigation-page.ts) und Weltkarte (src/welt) zeigen dasselbe Angebot, jeder auf seine Art.
// Neue Handlungen an Personen oder Spuren hier eintragen, dann erscheinen sie in beiden.

export type Offer = { readonly action: Action; readonly label: string; /** One sentence on what it does. */ readonly hint?: string };

/** The investigator's questions as button labels, and as he says them. */
export const ASK_LABEL: Readonly<Partial<Record<Occasion, string>>> = {
  whereabouts: "Wo warst du?",
  about_victim: "Über das Opfer",
  suspicion: "Wer war es?",
  about_person: "Über jemanden",
  own_secret: "Was verbirgst du?",
};
export const ASK_SAY: Readonly<Partial<Record<Occasion, string>>> = {
  greeting: "Guten Tag. Ich komme im Auftrag des Kreisrichters.",
  whereabouts: "Wo warst du, als es passiert ist?",
  about_victim: "Was weißt du über das Opfer?",
  suspicion: "Wer war es deiner Meinung nach?",
  about_person: "Und die anderen? Wer hat hier was zu verbergen?",
  own_secret: "Was verschweigst du mir?",
  heartpiece_lost: "Was ist passiert?",
};
export const WITNESS_LABEL = "Wen hast du nachts gesehen?";
export const LEVERAGE_DE = { accusation: "Beschuldigung", secret: "Geheimnis", alibi: "Alibi hält nicht", lie: "Lüge" } as const;
/** How far a talk is, at a glance. */
export const TALK_STATE_DE = { "st-new": "noch nicht gesprochen", "st-open": "redet noch", "st-done": "redet nicht mehr" } as const;
export type TalkState = keyof typeof TALK_STATE_DE;

export const personOf = (s: InvestigationState, id: string): Villager | undefined => s.village.villagers.find((v) => v.id === id);
export const nameOf = (s: InvestigationState, id: string): string => personOf(s, id)?.name ?? id;
export const sectNameOf = (s: InvestigationState, id: string): string => s.village.sects.find((x) => x.id === id)?.name ?? id;
const short = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 3)}…` : text);

/** What a payment is called ("Schilling", "Gefallen", a gift, or gossip by number). */
export const payLabel = (means: string): string => (means === "coin" ? "Schilling" : means === "favour" ? "Gefallen" : means.startsWith("gossip:") ? `Gerede #${means.slice(7)}` : bagName(means));

export const greeted = (s: InvestigationState, id: string): boolean => [...s.verhoer.asked].some((k) => k.startsWith(`${id}|`));

export type PersonView = {
  readonly person: Villager;
  /** Dead in this case, or never to be questioned (the victim of a murder). */
  readonly dead: boolean;
  /** Does not talk any more in this case. */
  readonly closed: boolean;
  /** Whom the investigator is talking to right now. */
  readonly talking: boolean;
  readonly state: TalkState;
  /** "Geduld 3/5", "hat gestanden", "tot" … */
  readonly status: string;
};

export function personView(s: InvestigationState, id: string): PersonView {
  const person = personOf(s, id)!;
  const r = s.verhoer.reactions.get(id);
  const dead = s.dead.has(id) || r === undefined;
  const closed = dead || s.verhoer.closed.has(id);
  const status = s.dead.has(id)
    ? "tot"
    : r === undefined
      ? (s.cast.participants.some((p) => p.id === id && p.role === "victim") ? "Opfer" : "nicht befragbar")
      : s.verhoer.confessed.has(id)
        ? "hat gestanden"
        : closed
          ? "redet nicht mehr"
          : `Geduld ${s.verhoer.patience.get(id) ?? 0}/${s.verhoer.maxPatience.get(id) ?? 1}`;
  return { person, dead, closed, talking: s.talkingTo === id && s.ended === null, state: closed ? "st-done" : greeted(s, id) ? "st-open" : "st-new", status };
}

/** What anyone sees who meets this person: clothes, and the animal that goes with them. */
export function looksOf(v: Villager): string {
  const animal = v.heartpieces.find((h) => h.kind === "animal");
  return `${{ poor: "ärmlich", modest: "ordentlich", rich: "teuer" }[v.wealth ?? "modest"]} gekleidet${animal === undefined ? "" : ` · hängt an einem Tier (${animal.name})`}`;
}

export type FitLine = { readonly trace: Trace; readonly text: string; /** Why it says little about the crime; empty otherwise. */ readonly note: string };

/** The found traces that fit this person, as far as the investigator can know: named by an expert, or plain to see. Judges nothing. */
export function fitLines(s: InvestigationState, id: string): readonly FitLine[] {
  const from = s.evidence.report.hour;
  return foundTraces(s).flatMap((t) => {
    const r = s.readings.get(t.id);
    if (r === undefined) return [];
    const all = [r, ...(s.secondOpinions.get(t.id) ?? [])];
    const naming = r.reader === "" && r.names.length === 0 ? (t.pointsTo.includes(id) ? all : []) : all.filter((x) => x.names.includes(id));
    if (naming.length === 0) return [];
    const off = !naming[0]!.lied && t.hour != null && from !== undefined && !inWindow(from, t.hour);
    const note = explainedBy(s, t) !== null ? "schon erklärt" : off ? "aus einer anderen Stunde" : naming.length < all.length ? "die Fachleute sind sich nicht einig" : "";
    return [{ trace: t, text: naming[0]!.text, note }];
  });
}

/** Starting or resuming a talk. The first time the tone is the player's choice; empty when the person is done. */
export function openOffers(s: InvestigationState, id: string): { readonly first: boolean; readonly offers: readonly Offer[] } {
  const first = !greeted(s, id);
  if (personView(s, id).closed || s.ended !== null) return { first, offers: [] };
  if (!first) return { first, offers: [{ action: { kind: "ask", who: id, occasion: "greeting" }, label: "Weiterreden" }] };
  // Erstes Ansprechen: der Ton ist deine Wahl. Amtlich geht immer; die anderen kommen je nach Person gut oder schlecht an.
  return { first, offers: OPEN_TONES.map((tone) => ({ action: { kind: "ask", who: id, occasion: "greeting", tone }, label: investigatorLines().einstiege[tone].label })) };
}

export type TalkOffers = {
  /** Answers to the person's counter-question. */
  readonly replies: readonly Offer[];
  /** Remarks on the tone of the last line. */
  readonly remarks: readonly Offer[];
  readonly questions: readonly Offer[];
  /** „Was hältst du von …?“ about the known people of the case. */
  readonly about: readonly Offer[];
  /** „Stimmt das mit …?“: the story of someone who has said where they were (nacht.ts). */
  readonly confirm: readonly Offer[];
  /** Leverage against this person. */
  readonly press: readonly Offer[];
  readonly farewell: Offer | null;
  /** Found traces this person can explain; `showMinutes` is what it costs. */
  readonly show: readonly Offer[];
  readonly showMinutes: number;
  readonly checks: readonly Offer[];
  readonly pay: readonly Offer[];
};

/** Everything the investigator can do in a talk with someone who still talks. */
export function talkOffers(s: InvestigationState, id: string): TalkOffers {
  const v = personOf(s, id)!;
  const again = (key: string) => (s.verhoer.asked.has(key) ? " (nachhaken)" : "");
  // Das Opfer fragt man nicht nach dem Opfer, sondern was passiert ist (falls es dazu etwas sagt).
  const isVictim = s.cast.participants.some((p) => p.id === id && p.role === "victim");
  const lost = isVictim && s.verhoer.reactions.get(id)?.answers.some((x) => x.occasion === "heartpiece_lost") === true;
  const occasions: Occasion[] = QUESTIONS.filter((q) => q !== "about_person").flatMap((q) => (q === "about_victim" && isVictim ? (lost ? ["heartpiece_lost" as const] : []) : [q]));
  const questions: Offer[] = occasions.map((q) => ({ action: { kind: "ask", who: id, occasion: q }, label: `${q === "heartpiece_lost" ? "Was ist passiert?" : (ASK_LABEL[q] ?? q)}${again(`${id}|${q}`)}` }));
  // „Was hältst du von …?“ über jede bekannte Person des Falls, nicht nur über die, die sie selbst nennen würde.
  const targets = aboutTargets(s.verhoer, id).filter((t) => s.known.has(t));
  if (targets.length === 0) questions.push({ action: { kind: "ask", who: id, occasion: "about_person" }, label: `${ASK_LABEL.about_person}${again(`${id}|about_person`)}` });
  // Die Nacht: wen jemand gesehen hat. Ist das erzählt, verschwindet die Frage.
  if (!s.verhoer.asked.has(`${id}|gesehen|fertig`)) questions.splice(1, 0, { action: { kind: "witness", who: id }, label: `${WITNESS_LABEL}${again(`${id}|gesehen`)}` });
  return {
    // Auf eine Gegenfrage kann man antworten: ehrlich, bestimmt oder gar nicht.
    replies: canReply(s.verhoer, id) ? REPLIES.map((how) => ({ action: { kind: "reply", who: id, how }, label: REPLY_DE[how].label })) : [],
    // Auf den Ton der letzten Zeile eingehen: trösten, kontern, zurückflirten … (kostet keine Geduld, 5 Minuten).
    remarks: remarkOptions(s.verhoer, id).map((tone) => ({ action: { kind: "remark", who: id, tone }, label: investigatorLines().einwuerfe[tone].label })),
    questions,
    about: targets.map((t) => ({ action: { kind: "ask", who: id, occasion: "about_person", about: t }, label: `${nameOf(s, t)}${again(`${id}|about_person|${t}`)}` })),
    confirm: witnessTargets(s.verhoer, id).filter((t) => s.known.has(t)).map((t) => ({ action: { kind: "witness", who: id, about: t }, label: `${nameOf(s, t)}${again(`${id}|stimmt|${t}`)}`, hint: `Will ${nightBoard(s.verhoer).find((n) => n.who === t)?.claim ?? "irgendwo"} gewesen sein.` })),
    press: s.verhoer.leverage
      .filter((l) => l.against === id && !s.verhoer.usedLeverage.has(l.id))
      .map((l) => ({ action: { kind: "press", who: id, leverage: l.id }, label: `${LEVERAGE_DE[l.kind]} #${l.id} vorhalten`, hint: l.text })),
    // Gehen: Brack verabschiedet sich, die Person antwortet. Kostet nichts, man kann wiederkommen.
    farewell: canFarewell(s.verhoer, id) ? { action: { kind: "farewell", who: id }, label: "Verabschieden" } : null,
    show: showOffers(s, id),
    showMinutes: readMinutes(s),
    checks: CHECKS.map((k) => ({ action: { kind: "check", who: id, check: k }, label: CHECK_DE[k], hint: CHECK_WHAT[k] })),
    pay: [
      { action: { kind: "pay", who: id, with: "coin" }, label: `Bezahlen (${priceFor(s, v)} Schilling)` },
      { action: { kind: "pay", who: id, with: "favour" }, label: "Gefallen tun (2 Std.)" },
      ...GIFTS.filter((g) => (s.bag.get(g.id) ?? 0) > 0).map((g): Offer => ({ action: { kind: "pay", who: id, with: g.id }, label: `Geben: ${g.name}` })),
      ...s.verhoer.leverage.filter((l) => l.against !== id && !s.verhoer.usedLeverage.has(l.id)).map((l): Offer => ({ action: { kind: "pay", who: id, with: `gossip:${l.id}` }, label: `Gerede #${l.id} erzählen` })),
    ],
  };
}

/** Minutes a reading costs this investigator. */
export const readMinutes = (s: InvestigationState): number => (s.path === "faden" ? 30 - 5 * power(s) : 60);

/** Found, unexplained traces this person can explain at once (also someone who has no part in the case). */
export function showOffers(s: InvestigationState, id: string): readonly Offer[] {
  if (s.ended !== null || s.dead.has(id)) return [];
  return foundTraces(s)
    .filter((t) => !s.readings.has(t.id) && t.readBy.includes(id))
    .map((t) => ({ action: { kind: "read", trace: t.id, reader: id }, label: short(t.text, 70) }));
}

/** Explained traces this person could give a second opinion on. */
export function secondOffers(s: InvestigationState, id: string): readonly Offer[] {
  return foundTraces(s).flatMap((t) => (s.readings.has(t.id) ? traceView(s, t).ask.filter((x) => x.reader === id).map((x) => ({ action: x.action, label: short(t.text, 70) })) : []));
}

/** Traces to offer quietly to the person one is talking to; null when it is not the time for it. */
export function sellOffers(s: InvestigationState, id: string): readonly Offer[] | null {
  if (s.talkingTo !== id || s.ended !== null) return null;
  return foundTraces(s).map((t) => ({ action: { kind: "sell", trace: t.id, to: id }, label: short(t.text, 60) }));
}

/** What the moor water makes possible with this person: buying back their lost hour, and pouring them a glass (also for someone who does not talk any more). */
export function waterOffers(s: InvestigationState, id: string): readonly Offer[] {
  if (s.ended !== null || s.dead.has(id) || !s.verhoer.reactions.has(id)) return [];
  const out: Offer[] = [];
  if (hourClosed(s, id) === null) out.push({ action: { kind: "hour", who: id }, label: `Winifred Gall nach der verlorenen Stunde fragen (${HOUR_PRICE} Schilling)`, hint: "Sie weiß noch, was ihr die Gäste erzählt haben, und wer am Tresen stand." });
  const glasses = s.glasses.get(id) ?? 0;
  if ((s.bag.get(MOOR_WATER) ?? 0) > 0 && glasses < 2 && greeted(s, id)) out.push({ action: { kind: "pay", who: id, with: MOOR_WATER }, label: glasses === 0 ? "Moorwasser ins Glas" : "Noch ein Glas Moorwasser", hint: glasses === 0 ? "Vergisst die letzte Stunde: verlorene Geduld und Verdacht, aber auch, was dir in dieser Stunde gesagt wurde. Moorleute riechen es." : "Vergisst auch dein Gesicht und alles, was dir in diesem Fall gesagt wurde." });
  return out;
}

/** What one can do at the edge of the moor; `note` says why the name cannot be called right now. */
export function moorOffers(s: InvestigationState): { readonly draw: Offer | null; readonly call: Offer | null; readonly note: string } {
  if (s.ended !== null) return { draw: null, call: null, note: "" };
  const v = callable(s.village, s.cast);
  const closed = callClosed(s);
  return {
    draw: (s.bag.get(MOOR_WATER) ?? 0) > 0 ? null : { action: { kind: "draw" }, label: "Moorwasser schöpfen (45 Min.)" },
    call: v === undefined || closed !== null ? null : { action: { kind: "call" }, label: `${v.name} ins Moor rufen (1 Std.)` },
    note: v === undefined ? "" : (closed ?? ""),
  };
}

export const MOOR_NOTE = "Moorwasser lässt vergessen: Ein Glas kostet die letzte Stunde, das zweite Gesichter. Und wer hier einen Namen ruft, bekommt eine Antwort und schuldet dem Moor dafür einen Menschen. Wen es nimmt, sucht es sich selbst aus.";

export type SectView = { /** Name of the sect, once exposed. */ readonly exposed: string | null; /** The sign the investigator noticed. */ readonly sign: string | null; readonly offers: readonly Offer[] };

/** What is known of someone's sect, and naming them in public. */
export function sectView(s: InvestigationState, id: string): SectView {
  if (s.exposedMembers.has(id)) return { exposed: sectNameOf(s, personOf(s, id)!.sect ?? ""), sign: null, offers: [] };
  const seen = s.signs.get(id);
  const sign = seen === undefined ? null : (s.village.sects.find((x) => x.id === seen)?.sign ?? "");
  const can = s.ended === null && !s.dead.has(id) && s.evidence.suspects.includes(id);
  return { exposed: null, sign, offers: can ? s.village.sects.map((x) => ({ action: { kind: "expose", who: id, sect: x.id }, label: x.name })) : [] };
}

/** „Mädchen“, „Junge“, „Frau“ or „Mann“. */
export const kindOf = (v: Villager): string => (v.age < 16 ? (v.sex === "f" ? "Mädchen" : "Junge") : v.sex === "f" ? "Frau" : "Mann");

/** Said instead of the accusation when a suspect is a child. */
export const TOO_YOUNG = "Unter vierzehn stellt in Hagsend niemand vor ein Gericht.";
export const tooYoung = (s: InvestigationState, id: string): boolean => s.ended === null && !s.dead.has(id) && s.evidence.suspects.includes(id) && !ofAge(s, id);

/** Accusing someone: before the court of their own faction, or in the church on demand. Null: not possible. */
export function accuseView(s: InvestigationState, id: string): { readonly name: string; readonly counts: string; /** How strong the evidence is right now. */ readonly proof: string; /** The same before the church, where more counts than before the Kreisrichter. */ readonly church: string | null; readonly offers: readonly Offer[] } | null {
  if (s.ended !== null || s.dead.has(id) || !s.evidence.suspects.includes(id) || !ofAge(s, id)) return null;
  const court = courtOf(personOf(s, id)!);
  const { name, counts } = courtInfo(s, court, id);
  return {
    name,
    counts,
    proof: caseAgainst(s, id, false).text,
    church: court !== "kreisrichter" ? null : `In der Kirche zählt auch, was Leute gesagt haben und was nicht von dieser Welt ist. ${caseAgainst(s, id, true).text}`,
    offers: [
      { action: { kind: "accuse", who: id, church: false }, label: "Anklagen" },
      ...(court !== "kirche" ? [{ action: { kind: "accuse", who: id, church: true }, label: "In der Kirche anklagen (kostet Ruf)" } as const] : []),
    ],
  };
}

/** One step of a talk as it can be read later. */
export type TalkLine = {
  readonly entry: Entry;
  /** What the investigator says; null for something done (a check, a payment …), told in `story`. */
  readonly said: string | null;
  readonly story: string;
};

/** Everything that happened between the investigator and this person, in order. */
export function talkLines(s: InvestigationState, id: string): readonly TalkLine[] {
  return s.log
    .filter((e) => e.who === id || (e.action.kind === "read" && e.action.reader === id))
    .map((entry) => {
      const a = entry.action;
      if (a.kind === "ask" || a.kind === "press" || a.kind === "reply" || a.kind === "remark" || a.kind === "witness" || a.kind === "farewell") return { entry, said: entry.said !== undefined && entry.said !== "" ? entry.said : saidFor(s, a), story: "" };
      const story = a.kind === "check" ? `Du versuchst es mit ${CHECK_DE[a.check]}.` : a.kind === "hour" ? "Du gehst zu Winifred Gall." : a.kind === "pay" ? `Du gibst: ${payLabel(a.with)}.` : a.kind === "sell" ? "Du bietest leise eine Spur an." : a.kind === "read" ? "Du fragst, was eine Spur bedeutet." : a.kind === "expose" ? "Du entlarvst vor allen." : a.kind === "accuse" ? "Du klagst an." : "";
      return { entry, said: null, story };
    });
}

function saidFor(s: InvestigationState, a: Extract<Action, { kind: "ask" | "press" | "reply" | "remark" | "witness" | "farewell" }>): string {
  if (a.kind === "farewell") return "Das war’s fürs Erste.";
  if (a.kind === "witness") return a.about === undefined ? "Wen hast du in der Nacht gesehen?" : `Stimmt das, was ${nameOf(s, a.about)} über die Nacht sagt?`;
  if (a.kind === "remark") return investigatorLines().einwuerfe[a.tone].label;
  if (a.kind === "reply") return REPLY_DE[a.how].say;
  if (a.kind === "press") return `Man erzählt sich etwas über dich: ${s.verhoer.leverage.find((l) => l.id === a.leverage)?.text ?? `#${a.leverage}`}`;
  if (a.occasion === "about_victim") {
    const victim = s.cast.participants.find((p) => p.role === "victim");
    return `Was weißt du über ${victim === undefined ? "das Opfer" : nameOf(s, victim.id)}?`;
  }
  if (a.occasion === "about_person" && a.about !== undefined) return `Was hältst du von ${nameOf(s, a.about)}?`;
  return ASK_SAY[a.occasion] ?? a.occasion;
}

export type NightRow = {
  readonly id: string;
  readonly name: string;
  /** Where the person says they were; empty while they have not said it. */
  readonly claim: string;
  /** Names of those who back it. */
  readonly backed: readonly string[];
  /** What others say against it, or of someone who has not said anything yet. */
  readonly against: readonly { readonly name: string; readonly text: string; /** Breaks the claim, instead of only adding to it. */ readonly breaks: boolean }[];
  /** What it means when someone saw them among people elsewhere; empty otherwise. */
  readonly cleared: string;
};

/** „Wer war wo?“: everything the investigator has heard about the night, person by person, only as it was told. */
export const nightRows = (s: InvestigationState): readonly NightRow[] => {
  const board = nightBoard(s.verhoer);
  // Eine Bestätigung ist nichts wert, wenn dem Zeugen selbst jemand widerspricht.
  // Wem nur einer widerspricht, der selbst beim Lügen erwischt ist, der ist damit nicht widerlegt.
  const doubted = new Set(board.filter((n) => n.against.some((x) => x.breaks)).map((n) => n.who));
  const refuted = new Set(board.filter((n) => n.against.some((x) => x.breaks && !doubted.has(x.from))).map((n) => n.who));
  const mark = (id: string) => (refuted.has(id) ? " (selbst widerlegt)" : "");
  return board.filter((n) => s.known.has(n.who)).map((n) => ({ id: n.who, name: nameOf(s, n.who), claim: n.claim, backed: [...n.fits.map((x) => `${nameOf(s, x)}${mark(x)}`), ...n.lit.map((x) => `${nameOf(s, x)} (hat nur Licht gesehen)`)], against: n.against.map((x) => ({ name: `${nameOf(s, x.from)}${mark(x.from)}`, text: x.text, breaks: x.breaks })), cleared: n.claim !== "" && n.against.some((x) => x.elsewhere) ? `Gelogen, aber wenn das stimmt, war ${nameOf(s, n.who)} zur Tatzeit nicht am Tatort.` : "" }));
};

/** Traces in the investigator's hands (found and not sold). */
export const foundTraces = (s: InvestigationState): readonly Trace[] => allTraces(s).filter((t) => s.found.has(t.id) && !s.sold.has(t.id));

export type TraceView = {
  readonly trace: Trace;
  readonly placeName: string;
  readonly reading: Reading | null;
  /** Second opinions by other experts. */
  readonly seconds: readonly Reading[];
  /** The path of the thread notices a false explanation. */
  readonly torn: boolean;
  /** Who can still be asked what it means: known people first. With a reading, for a second opinion. */
  readonly ask: readonly (Offer & { readonly reader: string })[];
  /** The person whose exposed secret explains this trace. */
  readonly explainedBy: string | null;
};

export function traceView(s: InvestigationState, t: Trace): TraceView {
  const reading = s.readings.get(t.id) ?? null;
  const seconds = s.secondOpinions.get(t.id) ?? [];
  const readers =
    reading === null
      ? [...t.readBy.filter((id) => s.known.has(id)), ...t.readBy.filter((id) => !s.known.has(id))]
      : reading.reader === "" || s.ended !== null
        ? []
        : t.readBy.filter((id) => id !== reading.reader && !seconds.some((r) => r.reader === id) && !s.dead.has(id));
  return {
    trace: t,
    placeName: t.at ?? s.evidence.places.find((p) => p.id === t.place)?.name ?? t.place,
    reading,
    seconds,
    torn: reading !== null && s.path === "faden" && reading.lied,
    ask: readers.map((reader) => ({ reader, action: { kind: "read", trace: t.id, reader }, label: `${nameOf(s, reader)} fragen (${personOf(s, reader)?.trade ?? "kennt sich aus"})` })),
    explainedBy: explainedBy(s, t),
  };
}
