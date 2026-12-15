import type { Cast } from "./casting.ts";
import type { VillageState, Villager, VillagerId } from "./register.ts";

// Rückschreiben (write-back): what an accusation leaves behind in the village. Tote bleiben tot,
// a wrong accusation can hang an innocent, families remember who did it, and every participant
// keeps a memory of the case, including the lie they told. Returns a new state; the old one is
// untouched (Keine Rücknahme: there is no way back to it inside the game).

export type Outcome = { readonly village: VillageState; readonly correct: boolean; readonly changes: readonly string[] };

const clamp = (n: number): number => Math.max(-100, Math.min(100, n));

export function applyOutcome(village: VillageState, cast: Cast, accused: readonly VillagerId[]): Outcome {
  if (village.history.some((h) => h.caseId === cast.caseId)) throw new Error(`Fall ${cast.caseId} ist schon abgeschlossen.`);
  const next: VillageState = structuredClone(village);
  const byId = new Map(next.villagers.map((v) => [v.id as string, v]));
  const get = (id: string): Villager => {
    const v = byId.get(id);
    if (v === undefined) throw new Error(`Unbekannte Person ${id} in der Besetzung.`);
    return v;
  };
  const changes: string[] = [];
  const culprits = cast.participants.filter((p) => p.role === "culprit").map((p) => get(p.id));
  const victims = cast.participants.filter((p) => p.role === "victim").map((p) => get(p.id));
  const accusedSet = new Set<string>(accused);
  const correct = accusedSet.size === culprits.length && culprits.every((c) => accusedSet.has(c.id));

  // Opfer; beim Herzstück-Fall trifft es das Herzstück, nicht den Besitzer.
  if (cast.target !== null) {
    const hp = get(cast.target.owner).heartpieces.find((h) => h.id === cast.target!.heartpiece.id);
    if (hp !== undefined) {
      hp.status = cast.target.harm === "killed" ? "dead" : cast.target.harm === "stolen" ? "stolen" : "desecrated";
      changes.push(`${hp.name} von ${get(cast.target.owner).name}: ${HARM_TEXT[cast.target.harm]}.`);
    }
  }
  for (const x of cast.target === null ? victims : []) {
    const status = cast.crime === "murder" ? "dead" : cast.crime === "disappearance" ? "missing" : cast.crime === "curse" ? "cursed" : x.status;
    if (status !== x.status) {
      x.status = status;
      changes.push(`${x.name}: ${STATUS_TEXT[status]}.`);
    }
  }

  const hang = cast.crime === "murder" || cast.crime === "curse";
  // Herzstück-Täter werden nicht gehenkt, sondern eingesperrt (die Strafe des Besitzers kommt später).
  if (correct) {
    for (const c of culprits) {
      c.status = hang ? "dead" : "jailed";
      changes.push(`${c.name}: ${hang ? "gehenkt" : "eingesperrt"}.`);
      for (const v of next.villagers) {
        if (v.protects.some((p) => p.who === c.id) && v.status === "alive") {
          v.trust.investigator = clamp(v.trust.investigator - 40);
          changes.push(`${v.name} hasst den Ermittler für ${c.name}.`);
        }
        if (v.feuds.some((f) => f.with === c.id) && v.status === "alive") {
          v.trust.investigator = clamp(v.trust.investigator + 15);
          changes.push(`${v.name} ist dem Ermittler etwas freundlicher gesinnt.`);
        }
      }
    }
  } else {
    for (const id of accused) {
      const a = get(id);
      if (culprits.includes(a)) continue;
      a.status = "dead";
      changes.push(`${a.name}: unschuldig gehenkt.`);
      for (const v of next.villagers) {
        if (v.protects.some((p) => p.who === a.id) && v.status === "alive") {
          v.trust.investigator = clamp(v.trust.investigator - 60);
          changes.push(`${v.name} vergisst nicht, wer ${a.name} an den Strick gebracht hat.`);
        }
      }
    }
    for (const c of culprits) {
      if (c.status === "alive" && !accusedSet.has(c.id)) changes.push(`${c.name} bleibt im Dorf und weiß, dass der Falsche bezahlt hat.`);
    }
  }

  // Erinnerungen: jeder Lebende, der dabei war, behält den Fall und seine Lüge.
  const summary = `${CRIME_TEXT[cast.crime]} (${cast.caseId}): ${victims.map((v) => v.name).join(" und ")}. ${correct ? "Richtig angeklagt." : "Falsch angeklagt."}`;
  for (const p of cast.participants) {
    const v = get(p.id);
    if (v.status === "dead" || v.status === "missing") continue;
    const told = p.lie === null ? [] : [{ claim: v.standingLie.claim, true: false }];
    const role = p.role === "culprit" ? "Täter" : p.role === "victim" ? "Opfer" : "beteiligt";
    v.memories.push({ caseId: cast.caseId, text: `${summary} Selbst: ${role}.`, told });
  }
  changes.push(`${cast.participants.length} Beteiligte erinnern sich an ${cast.caseId}.`);

  next.history.push({ caseId: cast.caseId, summary, changes });
  return { village: next, correct, changes };
}

const STATUS_TEXT = { alive: "lebt", dead: "tot", banished: "verbannt", jailed: "eingesperrt", missing: "verschwunden", cursed: "verflucht" } as const;
const CRIME_TEXT = { murder: "Mord", theft: "Diebstahl", curse: "Fluch", disappearance: "Verschwinden", heartpiece: "Herzstück" } as const;
const HARM_TEXT = { killed: "getötet", stolen: "gestohlen", desecrated: "geschändet" } as const;
