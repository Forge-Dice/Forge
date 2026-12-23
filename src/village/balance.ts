import type { Cast } from "./casting.ts";
import { at, phaseOf, START } from "./clock.ts";
import { inWindow, placeCost, type CaseEvidence, type PlaceId, type Trace } from "./evidence.ts";
import { allTraces, explainedBy, hourClosed, ofAge, placeOpen, startInvestigation, step, type Action, type InvestigationState } from "./investigation.ts";
import { witnessTargets } from "./interrogation.ts";
import { HOME } from "./nacht.ts";
import type { VillageState } from "./register.ts";
import type { Bank, Occasion } from "./voice/blocks.ts";

// Fallschwere und Spiel-Bot (Seb 2026-12-18: von zehn Runs einen gelöst, sechsmal war der Rivale
// schneller, dreimal falsch angeklagt). Two measures:
// - `oracleHours`: how long someone needs who knows which traces belong to the crime, searching in
//   the cheapest sensible order. A lower bound; the case cannot be solved faster.
// - `playBot`: a player who only sees what the page shows. He greets, searches, has traces read
//   (a second opinion when the first reader is himself a suspect), counts how often each suspect is
//   named and accuses when one clearly leads, or when the time runs out.

/** Order in which a careful player searches: what decays first, then the far places. */
const SEARCH_ORDER: readonly PlaceId[] = ["tatort", "leiche", "nachlass", "weg", "schuldbuch", "kirchenbuch", "taverne", "totennacht"];

/** Names a reading gives, or for a trace that speaks for itself the suspects it fits (the player can tell from the person cards). */
function namesOf(s: InvestigationState, t: Trace): readonly string[] | null {
  const r = s.readings.get(t.id);
  if (r === undefined) return null;
  if (r.reader === "") return t.pointsTo;
  const second = s.secondOpinions.get(t.id) ?? [];
  if (second.length === 0) return r.names;
  // Zwei Meinungen: wer nur in einer vorkommt, zählt halb (hier: die Schnittmenge plus die Vereinigung).
  const all = [r, ...second];
  return [...new Set(all.flatMap((x) => x.names))].filter((id) => all.filter((x) => x.names.includes(id)).length * 2 >= all.length);
}

/** Whether the trace's hour, if its reading gives one, lies in the crime's window. */
export function fitsTatzeit(s: InvestigationState, t: Trace): boolean {
  const from = s.evidence.report.hour;
  const r = s.readings.get(t.id);
  if (from === undefined || t.hour === undefined || t.hour === null || r === undefined) return true;
  // Wer lügt, lässt die Uhrzeit weg.
  if (r.lied && (s.secondOpinions.get(t.id) ?? []).length === 0) return true;
  return inWindow(from, t.hour);
}

export type Tally = { readonly id: string; readonly score: number; readonly hits: number };

/**
 * What the talks about the night are worth next to the traces. Seen among people at the hour of the crime is the
 * strongest word, met outside comes next. A place where he was only missed says little: many lie about the night.
 */
const NIGHT_WORTH = { seen: -1.5, outside: 1, missed: 0.25 };

/** What the talks about the night say for (negative) or against (positive) someone. */
export function nightScore(s: InvestigationState, id: string): number {
  const about = s.verhoer.testimonies.filter((x) => x.about === id);
  // „Er war daheim bei mir“ sagt auch, wer ihn deckt; an einem Ort unter Leuten gesehen zu werden, wiegt mehr.
  if (about.some((x) => x.t.kind === "there" && x.t.place !== HOME && !x.t.place.startsWith("with:"))) return NIGHT_WORTH.seen;
  const broken = s.verhoer.leverage.some((l) => l.kind === "alibi" && l.against === id);
  if (about.some((x) => x.t.kind === "outside")) return broken ? NIGHT_WORTH.outside : NIGHT_WORTH.outside / 2;
  return broken ? NIGHT_WORTH.missed : 0;
}

/** How strongly the traces read so far point at each suspect (known people only); with `night` also what the talks about the night say. */
export function tally(s: InvestigationState, night = false): Tally[] {
  const score = new Map<string, { score: number; hits: number }>();
  for (const id of s.evidence.suspects) if (!s.dead.has(id) && ofAge(s, id)) score.set(id, { score: 0, hits: 0 });
  for (const t of allTraces(s)) {
    if (!s.found.has(t.id)) continue;
    const names = namesOf(s, t);
    if (names === null || names.length === 0) continue;
    // Eine Spur aus einer anderen Stunde als der Tatzeit, oder eine, die ein aufgeflogenes Geheimnis erklärt, zählt nicht.
    if (!fitsTatzeit(s, t) || explainedBy(s, t) !== null) continue;
    // Eine Spur, die auf wenige passt, sagt mehr als eine, die auf viele passt.
    const w = t.weight / Math.sqrt(names.length);
    for (const id of names) {
      const x = score.get(id);
      if (x !== undefined) (x.score += w), x.hits++;
    }
  }
  if (night) for (const [id, x] of score) x.score += nightScore(s, id);
  return [...score].map(([id, x]) => ({ id, ...x })).sort((a, b) => b.score - a.score || b.hits - a.hits);
}

export type BotResult = {
  readonly actions: readonly Action[];
  readonly end: string;
  readonly accused: string | null;
  readonly right: boolean;
  readonly convicted: boolean;
  /** Hours from the report to the end of the case. */
  readonly hours: number;
  readonly state: InvestigationState;
};

export type BotOptions = {
  readonly rival?: string | null;
  /** Accuse when the leader is this far ahead (score). */
  readonly margin?: number;
  /** Accuse at the latest at this minute, whatever the tally says (default: never by force). */
  readonly latest?: number;
  /** Questions per person after the greeting, like a human who talks (default 0: only greets). */
  readonly questions?: number;
  /** Uses the talks about the night: asks everyone whom they saw and checks the claims of the leading suspects. */
  readonly night?: boolean;
  /** How the case starts within a run (carry, calendar, plot …); without it the case stands alone. */
  readonly start?: Parameters<typeof startInvestigation>[3];
};

/** How many people at most the bot asks whether one claim is true. */
const CHECKS_PER_CLAIM = 3;

export function playBot(village: VillageState, cast: Cast, bank: Bank, opts: BotOptions = {}): BotResult {
  const s = startInvestigation(village, cast, bank, { ...opts.start, rival: opts.rival ?? null });
  const margin = opts.margin ?? 2.5;
  const actions: Action[] = [];
  const doo = (a: Action) => {
    actions.push(a);
    step(s, a);
  };
  const greeted = new Set<string>();
  const talked = new Map<string, number>();
  const searched = new Set<PlaceId>();
  const sawAsked = new Map<string, number>();
  const checks = new Map<string, number>();
  const talks = (id: string) => !s.dead.has(id) && !s.verhoer.closed.has(id);
  const leader = () => {
    const tl = tally(s, opts.night).filter((x) => s.known.has(x.id));
    const [a, b] = tl;
    return a !== undefined && a.hits >= 2 && a.score - (b?.score ?? 0) >= margin ? a.id : null;
  };
  for (let guard = 0; guard < 200 && s.ended === null; guard++) {
    if (opts.latest !== undefined && s.t >= opts.latest) break;
    const sure = leader();
    if (sure !== null) {
      doo({ kind: "accuse", who: sure, church: false });
      break;
    }
    // 1. Wer bekannt und noch nicht begrüßt ist, wird begrüßt (nennt neue Leute).
    const g = [...s.known].find((id) => !greeted.has(id) && !s.dead.has(id) && s.verhoer.reactions.has(id));
    if (g !== undefined) {
      greeted.add(g);
      doo({ kind: "ask", who: g, occasion: "greeting" });
      continue;
    }
    // 1b. Wie ein Mensch: jeden ein paar Dinge fragen (kostet Zeit, bringt Namen und Druckmittel).
    const asks: Occasion[] = ["whereabouts", "suspicion", "about_victim"];
    const q = [...greeted].find((id) => !s.dead.has(id) && !s.verhoer.closed.has(id) && (talked.get(id) ?? 0) < Math.min(opts.questions ?? 0, asks.length));
    if (q !== undefined) {
      const n = talked.get(q) ?? 0;
      talked.set(q, n + 1);
      doo({ kind: "ask", who: q, occasion: asks[n]! });
      continue;
    }
    // 1c. Und wen sie in der Nacht gesehen haben; wer ausweicht, wird noch einmal gefragt.
    const w = opts.night === true ? [...greeted].find((id) => talks(id) && (sawAsked.get(id) ?? 0) < 2 && !s.verhoer.asked.has(`${id}|gesehen|fertig`)) : undefined;
    if (w !== undefined) {
      sawAsked.set(w, (sawAsked.get(w) ?? 0) + 1);
      doo({ kind: "witness", who: w });
      continue;
    }
    // 1d. Fehlt einem Gast der Taverne die Stunde, kauft er sie bei der Wirtin.
    const gap = opts.night === true ? [...s.verhoer.gaps].find((id) => hourClosed(s, id) === null) : undefined;
    if (gap !== undefined) {
      doo({ kind: "hour", who: gap });
      continue;
    }
    // 2. Gefundene, ungedeutete Spuren deuten lassen; ist der Deuter selbst verdächtig, eine zweite Meinung.
    const unread = allTraces(s).find((t) => s.found.has(t.id) && !s.readings.has(t.id) && t.readBy.some((r) => !s.dead.has(r)));
    if (unread !== undefined) {
      const readers = unread.readBy.filter((r) => !s.dead.has(r));
      const pick = readers.find((r) => !s.evidence.suspects.includes(r)) ?? readers[0]!;
      doo({ kind: "read", trace: unread.id, reader: pick });
      continue;
    }
    const doubt = allTraces(s).find((t) => {
      const r = s.readings.get(t.id);
      return r !== undefined && r.reader !== "" && s.evidence.suspects.includes(r.reader) && (s.secondOpinions.get(t.id) ?? []).length === 0 && t.readBy.some((x) => x !== r.reader && !s.dead.has(x));
    });
    if (doubt !== undefined) {
      const r = s.readings.get(doubt.id)!;
      doo({ kind: "read", trace: doubt.id, reader: doubt.readBy.find((x) => x !== r.reader && !s.dead.has(x))! });
      continue;
    }
    // 3. Suchen: der nächste offene Ort in der Reihenfolge.
    const place = SEARCH_ORDER.map((id) => s.evidence.places.find((p) => p.id === id)).find((p) => p !== undefined && !searched.has(p.id) && placeOpen(s, p) === null);
    if (place !== undefined) {
      searched.add(place.id);
      doo({ kind: "search", place: place.id });
      continue;
    }
    // 3b. Die Spuren reichen nicht: bei den drei Vordersten nachprüfen, ob sie waren, wo sie sagen.
    if (opts.night === true) {
      const check = tally(s, true).slice(0, 3).flatMap((x) => [...greeted].filter((id) => talks(id) && (checks.get(x.id) ?? 0) < CHECKS_PER_CLAIM && !s.verhoer.asked.has(`${id}|stimmt|${x.id}`) && witnessTargets(s.verhoer, id).includes(x.id)).map((id) => ({ id, about: x.id })))[0];
      if (check !== undefined) {
        checks.set(check.about, (checks.get(check.about) ?? 0) + 1);
        doo({ kind: "witness", who: check.id, about: check.about });
        continue;
      }
    }
    // 4. Herumfragen, solange es Leute bringt, sonst warten.
    const unknown = s.cast.participants.some((p) => p.role !== "victim" && !s.known.has(p.id) && s.verhoer.reactions.has(p.id) && !s.dead.has(p.id));
    if (unknown) {
      doo({ kind: "scout" });
      continue;
    }
    // Nichts mehr zu tun: auf Taverne oder Totennacht warten, wenn sie noch kommen, sonst anklagen.
    const left = s.evidence.places.filter((p) => !searched.has(p.id) && placeOpen(s, p) !== "vorbei");
    if (left.length === 0) break;
    const ph = phaseOf(s.t);
    if (left.some((p) => p.id === "totennacht") && (ph === "evening" || ph === "night")) {
      if (ph === "night") break;
      doo({ kind: "wait", until: "night" });
      continue;
    }
    if (ph === "evening" || ph === "night") break;
    doo({ kind: "wait", until: "evening" });
  }
  if (s.ended === null) {
    const top = tally(s, opts.night).find((x) => s.known.has(x.id));
    if (top !== undefined) doo({ kind: "accuse", who: top.id, church: false });
    else doo({ kind: "drop" });
  }
  const v = s.ended?.verdict;
  return {
    actions,
    end: s.ended?.kind ?? "open",
    accused: v?.accused ?? null,
    right: v?.right ?? false,
    convicted: v?.convicted ?? false,
    hours: Math.round(((s.ended?.t ?? s.t) - START) / 6) / 10,
    state: s,
  };
}

/**
 * The fastest a player who knew which traces matter could narrow it to the culprit: crime traces,
 * cheapest first (with waiting for the tavern or the night), until only culprits fit. Hours from the
 * report; Infinity when the traces never isolate him.
 */
export function oracleHours(e: CaseEvidence, culprits: readonly string[]): number {
  let open = new Set(e.suspects);
  let spent = 0;
  for (const t of e.traces.filter((x) => x.source.kind === "crime").sort((a, b) => placeCost(a) - placeCost(b))) {
    spent = Math.max(spent, placeCost(t));
    open = new Set([...open].filter((x) => t.pointsTo.includes(x)));
    if ([...open].every((x) => culprits.includes(x))) return Math.round(spent / 6) / 10;
  }
  return Infinity;
}

export const rivalMinute = (evening: number) => at(evening + 1, 20);
