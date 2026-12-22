import type { VillageState } from "../register.ts";
import type { Cast } from "../casting.ts";
import type { Bank } from "./blocks.ts";
import { aboutTargets, witnessTargets, canReply, remarkOptions, secretOut, type Action as VerhoerAction } from "../interrogation.ts";
import { OPEN_TONES } from "../ermittler.ts";
import { carryOut, startInvestigation, step, type Action, type Carry, type Entry, type InvestigationState } from "../investigation.ts";

// Gesprächs-Mitschrift: spielt einen Fall so, wie ein Mensch redet (Ton wählen, fragen, auf Ausweichen
// nachhaken, Gegenfragen beantworten, ab und zu auf den Ton eingehen, Druckmittel vorhalten), und schreibt
// jedes Gespräch als Dialog auf. Anders als probe:verhoer fragt sie nicht alles mit unendlicher Geduld ab,
// sondern zeigt, was ein Spieler wirklich liest (Seb 2026-12-19: Gespräche auf Flüssigkeit lesen).

export type Line = { readonly speaker: string; readonly text: string; readonly kind: "ermittler" | "person" | "notiz" };
export type Talk = { readonly who: string; readonly name: string; readonly trade?: string; readonly role: string; readonly feeling: string; readonly lines: Line[] };
/** How often each kind of move happened, so a reader can pick varied transcripts. */
export type Transcript = { readonly talks: Talk[]; readonly end: string; /** The verdict when the transcript accused someone (run mode). */ readonly verdict?: string; readonly moves: Record<string, number>; /** What this case hands on to the next one of the run. */ readonly carry: Carry; /** Notes from earlier cases shown at the start (grudges, the dead, a judge's letter). */ readonly carried: readonly string[] };

const INVESTIGATOR = "Brack";

function rngFrom(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Plays one case like a talking player and returns every conversation as lines. */
export function transcribe(village: VillageState, cast: Cast, bank: Bank, seed: number, opts: { maxTalks?: number; carry?: Carry; accuse?: boolean } = {}): Transcript {
  const s = startInvestigation(village, cast, bank, opts.carry !== undefined ? { carry: opts.carry } : {});
  const rng = rngFrom(seed * 7919 + 13);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)]!;
  const name = (id: string) => village.villagers.find((v) => v.id === id)?.name ?? id;
  const talks: Talk[] = [];
  const maxTalks = opts.maxTalks ?? 6;
  const talked = new Set<string>();

  for (let round = 0; round < 12 && talks.length < maxTalks && s.ended === null; round++) {
    const who = [...s.known].find((id) => !talked.has(id) && !s.dead.has(id) && s.verhoer.reactions.has(id));
    if (who === undefined) {
      // Niemand mehr offen: im Dorf herumfragen bringt eine neue Person.
      const before = s.known.size;
      step(s, { kind: "scout" });
      if (s.known.size === before) break;
      continue;
    }
    talked.add(who);
    const role = s.cast.participants.find((p) => p.id === who)?.role ?? "?";
    const talk: Talk = { who, name: name(who), ...(village.villagers.find((v) => v.id === who)?.trade !== undefined ? { trade: village.villagers.find((v) => v.id === who)!.trade } : {}), role, feeling: s.verhoer.reactions.get(who)?.feeling ?? "?", lines: [] };
    talks.push(talk);
    const write = (e: Entry) => {
      if (e.said) talk.lines.push({ speaker: INVESTIGATOR, text: e.said, kind: "ermittler" });
      if (e.text && !e.text.startsWith("(")) talk.lines.push({ speaker: talk.name, text: e.text, kind: "person" });
      else if (e.text) talk.lines.push({ speaker: "", text: e.text, kind: "notiz" });
      // Erst die Notizen zur Antwort („weicht aus“), dann das Schlusswort, dann „redet nicht mehr mit dir“.
      const end = (f: string) => f.includes("nicht mehr mit dir");
      for (const f of e.effects.filter((x) => !end(x))) talk.lines.push({ speaker: "", text: f, kind: "notiz" });
      if (e.closing) talk.lines.push({ speaker: talk.name, text: e.closing, kind: "person" });
      for (const f of e.effects.filter(end)) talk.lines.push({ speaker: "", text: f, kind: "notiz" });
    };
    const open = () => !s.verhoer.closed.has(who) && s.ended === null;
    const doo = (a: VerhoerAction): Entry => {
      const e = step(s, a as Action);
      write(e);
      return e;
    };
    // Nach jeder Zeile: Gegenfrage beantworten, sonst manchmal auf den Ton eingehen.
    const after = () => {
      if (!open()) return;
      if (canReply(s.verhoer, who)) {
        doo({ kind: "reply", who, how: rng() < 0.7 ? "ehrlich" : "bestimmt" });
        return;
      }
      // Ein Spieler geht nicht auf jede Zeile ein, und wenn, dann auf das, was die Person gerade
      // ausstrahlt (Trauer, Wut, ein Flirt), nicht mit dem Einwurf, der immer passt.
      const offers = remarkOptions(s.verhoer, who);
      const specific = offers.filter((t) => t !== "erzaehlen" && t !== "danken" && t !== "zureden");
      if (specific.length > 0 && rng() < 0.3) doo({ kind: "remark", who, tone: pick(specific) });
      else if (offers.length > 0 && rng() < 0.08) doo({ kind: "remark", who, tone: pick(offers) });
    };

    doo({ kind: "ask", who, occasion: "greeting", tone: pick(OPEN_TONES) });
    after();
    // Das Opfer fragt man, was passiert ist, nicht, wo es war.
    const plan: VerhoerAction[] = [{ kind: "ask", who, occasion: role === "victim" && s.cast.target !== null ? "heartpiece_lost" : "whereabouts" }];
    if (role !== "victim") plan.push({ kind: "ask", who, occasion: "about_victim" });
    if (role !== "victim") plan.push({ kind: "witness", who });
    plan.push({ kind: "ask", who, occasion: "suspicion" });
    for (const a of plan) {
      if (!open()) break;
      const e = doo(a);
      // Wer ausweicht, bekommt die Frage ein zweites Mal.
      if (open() && e.text && s.verhoer.log.at(-1)?.answer?.stance === "evade" && rng() < 0.6) doo(a);
      after();
    }
    // Nachprüfen, was ein anderer über die Nacht gesagt hat.
    const claims = witnessTargets(s.verhoer, who).filter((t) => s.known.has(t));
    if (open() && claims.length > 0) {
      doo({ kind: "witness", who, about: pick(claims) });
      after();
    }
    // Dem Faden folgen: nach dem fragen, den die Person gerade verdächtigt hat, sonst nach jemandem, den man kennt.
    const targets = aboutTargets(s.verhoer, who).filter((t) => t !== who && s.known.has(t));
    const named = [...s.verhoer.log].reverse().find((e) => e.who === who && e.answer?.occasion === "suspicion")?.answer?.about?.suspect;
    if (open() && targets.length > 0) {
      doo({ kind: "ask", who, occasion: "about_person", about: named !== undefined && targets.includes(named) ? named : pick(targets) });
      after();
    }
    // Druckmittel vorhalten, wenn man eins gegen sie hat.
    const lev = s.verhoer.leverage.find((l) => l.against === who && !s.verhoer.usedLeverage.has(l.id));
    if (open() && lev !== undefined) {
      doo({ kind: "press", who, leverage: lev.id });
      after();
    }
    // Nach dem Geheimnis fragt man nicht mehr, wenn es eben herausgekommen ist.
    // Und nicht nach einem Gerücht, wenn die Person eben die Tat gestanden hat (Seed 3401, Josiah Jopling).
    if (open() && rng() < 0.5 && !secretOut(s.verhoer, who) && !s.verhoer.confessed.has(who)) {
      doo({ kind: "ask", who, occasion: "own_secret" });
      after();
    }
    // Wer noch redet, wird verabschiedet; sonst brach jedes Gespräch mitten im Satz ab (Gesprächsnotiz).
    if (open()) doo({ kind: "farewell", who });
  }
  // Im Lauf klagt die Mitschrift am Ende an, meist richtig: sonst hätte kein Urteil Folgen für die nächsten Fälle.
  let verdict: string | undefined;
  if (opts.accuse === true && s.ended === null) {
    const culprit = s.cast.participants.find((p) => p.role === "culprit")?.id;
    const open = s.evidence.suspects.filter((id) => s.known.has(id) && !s.dead.has(id));
    const who = culprit !== undefined && open.includes(culprit) && rng() < 0.7 ? culprit : open.length > 0 ? pick(open) : undefined;
    if (who !== undefined) verdict = step(s, { kind: "accuse", who, church: false }).text;
  }
  const moves: Record<string, number> = {};
  for (const e of s.verhoer.log) {
    const k = e.action.kind === "ask" ? (e.action.occasion === "greeting" ? "begruessung" : "frage") : e.action.kind === "reply" ? "gegenfrage" : e.action.kind === "remark" ? "einwurf" : e.action.kind === "farewell" ? "abschied" : e.action.kind === "witness" ? "nacht" : "druck";
    moves[k] = (moves[k] ?? 0) + 1;
  }
  const keys = s.verhoer.log.filter((e) => e.action.kind === "ask").map((e) => JSON.stringify(e.action));
  moves.nachhaken = keys.length - new Set(keys).size;
  return { talks, end: s.ended?.text ?? "", ...(verdict !== undefined ? { verdict } : {}), moves, carry: carryOut(s), carried: [...s.carried] };
}

const ROLE: Readonly<Record<string, string>> = { victim: "Opfer", culprit: "Täter", involved: "beteiligt" };
const FEELING: Readonly<Record<string, string>> = { grief: "trauert", anger: "wütend", glee: "schadenfroh", relief: "erleichtert", fear: "hat Angst", greed: "gierig", indifference: "gleichgültig", madness: "wirr" };

/**
 * Notes a reader of the dialogue needs: what changed in the talk (gives in, dodges, a press that was
 * wrong, someone leaves). Patience, notebook and leverage bookkeeping only clutter the reading.
 */
const READING_NOTE = /gibt nach|weicht|dreht die Frage um|schickt dich weiter|stellt sich unwissend|will dazu nichts sagen|Druckmittel war falsch|Aufgeflogen|gesteht|flieht|tobt|geht auf dich los|bleibt bei der Lüge|redet in diesem Fall nicht mehr|lässt die Frage fallen/;

/**
 * One talk as Markdown: investigator and person in turns, notes as small italics. `full` keeps every
 * note (patience, notebook, leverage); without it only the notes that matter for reading the talk.
 */
export function talkMarkdown(t: Talk, full = true): string {
  // Der Beruf gehört in den Kopf: viele Eigenheiten der Leute („Halt still, da guckt ein Gesicht durch deins“) versteht man erst damit.
  const out = [`### ${t.name} (${t.trade !== undefined ? `${t.trade}, ` : ""}${ROLE[t.role] ?? t.role}, ${FEELING[t.feeling] ?? t.feeling})`, ""];
  for (const l of t.lines) {
    if (l.kind === "notiz") {
      if (full) out.push(`> _${l.text}_`, "");
      else if (READING_NOTE.test(l.text)) out.push(`> _${l.text.replace(/\s*Nachhaken lohnt sich vielleicht\.|\s*Mit einem zweiten Druckmittel bricht es vielleicht\./g, "")}_`, "");
    } else out.push(`**${l.speaker}:** ${l.text}`, "");
  }
  return out.join("\n");
}
