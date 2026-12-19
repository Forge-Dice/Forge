import type { VillageState } from "../register.ts";
import type { Cast } from "../casting.ts";
import type { Bank } from "./blocks.ts";
import { aboutTargets, canReply, remarkOptions, type Action as VerhoerAction } from "../interrogation.ts";
import { OPEN_TONES } from "../ermittler.ts";
import { startInvestigation, step, type Action, type Entry, type InvestigationState } from "../investigation.ts";

// Gesprächs-Mitschrift: spielt einen Fall so, wie ein Mensch redet (Ton wählen, fragen, auf Ausweichen
// nachhaken, Gegenfragen beantworten, ab und zu auf den Ton eingehen, Druckmittel vorhalten), und schreibt
// jedes Gespräch als Dialog auf. Anders als probe:verhoer fragt sie nicht alles mit unendlicher Geduld ab,
// sondern zeigt, was ein Spieler wirklich liest (Seb 2026-12-19: Gespräche auf Flüssigkeit lesen).

export type Line = { readonly speaker: string; readonly text: string; readonly kind: "ermittler" | "person" | "notiz" };
export type Talk = { readonly who: string; readonly name: string; readonly role: string; readonly feeling: string; readonly lines: Line[] };
/** How often each kind of move happened, so a reader can pick varied transcripts. */
export type Transcript = { readonly talks: Talk[]; readonly end: string; readonly moves: Record<string, number> };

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
export function transcribe(village: VillageState, cast: Cast, bank: Bank, seed: number, opts: { maxTalks?: number } = {}): Transcript {
  const s = startInvestigation(village, cast, bank);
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
    const talk: Talk = { who, name: name(who), role, feeling: s.verhoer.reactions.get(who)?.feeling ?? "?", lines: [] };
    talks.push(talk);
    const write = (e: Entry) => {
      if (e.said) talk.lines.push({ speaker: INVESTIGATOR, text: e.said, kind: "ermittler" });
      if (e.text && !e.text.startsWith("(")) talk.lines.push({ speaker: talk.name, text: e.text, kind: "person" });
      else if (e.text) talk.lines.push({ speaker: "", text: e.text, kind: "notiz" });
      if (e.closing) talk.lines.push({ speaker: talk.name, text: e.closing, kind: "person" });
      for (const f of e.effects) talk.lines.push({ speaker: "", text: f, kind: "notiz" });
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
      const offers = remarkOptions(s.verhoer, who);
      if (offers.length > 0 && rng() < 0.35) doo({ kind: "remark", who, tone: pick(offers) });
    };

    doo({ kind: "ask", who, occasion: "greeting", tone: pick(OPEN_TONES) });
    after();
    const plan: VerhoerAction[] = [{ kind: "ask", who, occasion: "whereabouts" }];
    if (role !== "victim") plan.push({ kind: "ask", who, occasion: "about_victim" });
    plan.push({ kind: "ask", who, occasion: "suspicion" });
    for (const a of plan) {
      if (!open()) break;
      const e = doo(a);
      // Wer ausweicht, bekommt die Frage ein zweites Mal.
      if (open() && e.text && s.verhoer.log.at(-1)?.answer?.stance === "evade" && rng() < 0.6) doo(a);
      after();
    }
    // Nach einer Person fragen, die im Gespräch gefallen ist oder die man kennt.
    const targets = aboutTargets(s.verhoer, who).filter((t) => t !== who && s.known.has(t));
    if (open() && targets.length > 0) {
      doo({ kind: "ask", who, occasion: "about_person", about: pick(targets) });
      after();
    }
    // Druckmittel vorhalten, wenn man eins gegen sie hat.
    const lev = s.verhoer.leverage.find((l) => l.against === who && !s.verhoer.usedLeverage.has(l.id));
    if (open() && lev !== undefined) {
      doo({ kind: "press", who, leverage: lev.id });
      after();
    }
    if (open() && rng() < 0.5) {
      doo({ kind: "ask", who, occasion: "own_secret" });
      after();
    }
  }
  const moves: Record<string, number> = {};
  for (const e of s.verhoer.log) {
    const k = e.action.kind === "ask" ? (e.action.occasion === "greeting" ? "begruessung" : "frage") : e.action.kind === "reply" ? "gegenfrage" : e.action.kind === "remark" ? "einwurf" : "druck";
    moves[k] = (moves[k] ?? 0) + 1;
  }
  const keys = s.verhoer.log.filter((e) => e.action.kind === "ask").map((e) => JSON.stringify(e.action));
  moves.nachhaken = keys.length - new Set(keys).size;
  return { talks, end: s.ended?.text ?? "", moves };
}

/** One talk as Markdown: investigator and person in turns, notes as small italics. */
export function talkMarkdown(t: Talk): string {
  const out = [`### ${t.name} (${t.role}, ${t.feeling})`, ""];
  for (const l of t.lines) {
    if (l.kind === "notiz") out.push(`> _${l.text}_`, "");
    else out.push(`**${l.speaker}:** ${l.text}`, "");
  }
  return out.join("\n");
}
