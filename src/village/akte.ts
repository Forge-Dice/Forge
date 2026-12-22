import { DAY } from "./clock.ts";
import { passTime, reopenCase, step, type Action, type InvestigationState } from "./investigation.ts";

// Alte Akte (Seb 2026-12-18): Hat der Rivale im vorigen Fall einen Unschuldigen hängen lassen,
// bleibt der Gehenkte tot, aber die Akte lässt sich im nächsten Fall wieder aufschlagen. Beide
// Fälle laufen auf derselben Uhr: Jede Stunde an der alten Akte fehlt dem neuen Fall (dessen
// Täter handelt abends weiter, dessen Rivale meldet am zweiten Abend). Wer den echten Täter des
// alten Falls noch überführt, stellt das Urteil richtig. Die Handlungen beider Akten stehen in
// einer Liste, dem Log des laufenden Falls; o:akte und o:fall schalten zwischen ihnen um.

export type Desk = {
  readonly current: InvestigationState;
  /** The previous case, if its file can be or was taken up again. */
  readonly old: InvestigationState | null;
  focus: "current" | "old";
  /** What happened in the case lying in the background while the other one was worked. */
  readonly news: { readonly where: "current" | "old"; readonly text: string }[];
};

/** Whether a finished case is one whose file can be taken up again in the next case. */
export function reopenable(prev: InvestigationState | null): boolean {
  return prev !== null && prev.reopened === null && prev.ended?.kind === "rival" && prev.ended.rivalHanged !== undefined;
}

const abs = (s: InvestigationState, t = s.t) => s.runDay * DAY + t;
const local = (s: InvestigationState, a: number) => a - s.runDay * DAY;

/** The investigator is one person: purse, bag, wounds, path and tiredness are shared by both files. */
function share(from: InvestigationState, to: InvestigationState): void {
  to.purse = from.purse;
  to.debt = from.debt;
  to.seenPayments = from.seenPayments;
  to.wounded = from.wounded;
  to.path = from.path;
  to.seq = from.seq;
  to.digest = from.digest;
  to.standing = from.standing;
  to.plotFound = [...from.plotFound];
  to.named = from.named;
  to.awakeSince = local(to, abs(from, from.awakeSince));
  to.bag.clear();
  for (const [k, n] of from.bag) to.bag.set(k, n);
  for (const [k, n] of from.favour) to.favour.set(k, n);
}

/** Replays a case's action list; `prev` is the previous case of the run (its final state). */
export function replayDesk(current: InvestigationState, prev: InvestigationState | null, actions: readonly Action[]): Desk {
  const old = reopenable(prev) ? prev : null;
  const desk: Desk = { current, old, focus: "current", news: [] };
  const catchUp = (s: InvestigationState, where: "current" | "old", to: number) => {
    for (const text of passTime(s, local(s, to))) desk.news.push({ where, text });
  };
  for (const a of actions) {
    if (current.ended?.kind === "murdered") break;
    // Das Finale gehört zum laufenden Fall, gleich welche Akte offen liegt. Danach ist der Run vorbei.
    if (a.kind === "night") {
      desk.focus = "current";
      step(current, a);
      continue;
    }
    if (current.finale !== null) break;
    if (a.kind === "file") {
      if (!a.open) {
        desk.focus = "current";
        continue;
      }
      if (old === null || (old.reopened !== null && old.ended !== null)) continue;
      if (old.reopened === null) {
        reopenCase(old, local(old, abs(current)));
        current.oldCase = old;
      }
      share(current, old);
      desk.focus = "old";
      continue;
    }
    const open = old !== null && old.reopened !== null;
    const active = desk.focus === "old" && open ? old : current;
    const other = active === current ? (open ? old : null) : current;
    step(active, a);
    if (other === null) continue;
    share(active, other);
    catchUp(other, other === current ? "current" : "old", abs(active));
    // Ist die alte Akte geschlossen (Urteil, Flucht), liegt wieder der laufende Fall vor dir.
    if (old!.ended !== null) desk.focus = "current";
  }
  return desk;
}
