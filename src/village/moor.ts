import type { Cast } from "./casting.ts";
import { victimAlive } from "./reaction.ts";
import { prng, type VillageState, type Villager } from "./register.ts";

// Das Moor (dorf.json: law:moorwasser, law:moorname). Two of the six laws were only told, never felt:
// - „Moorwasser lässt vergessen.“ Winifred Gall waters her gin with it and sells what the guests told her
//   in the lost hour (her secret, liste.json). So guests of the tavern may lack the hour of the crime, and
//   it can be bought back from her. The investigator can also pour a glass himself: one sip costs the last
//   hour, a second one the faces.
// - „Wer im Moor einen Namen ruft, schuldet dem Moor einen Menschen.“ Whoever calls gets an answer, and
//   the moor takes someone for it, not necessarily the caller. Levi Kibble has such a debt open.
// Whether the moor has a will of its own and what answers there is left open on purpose. This file holds
// data, texts and pure rules; investigation.ts carries them out.

export const INNKEEPER = "villager:winifred-gall";
const LEVI = "villager:levi-kibble";
const GODFREY = "villager:godfrey-ingleby";
export const TAVERN = "in der Taverne";
export const MOOR_EDGE = "am Moorrand";

/** What the flask is called in the investigator's bag. */
export const MOOR_WATER = "moorwasser";

/** How often a guest of the tavern lacks the hour, and how often someone who only claims the tavern says so. */
const LOST = { guest: 0.5, liar: 0.35 };
/** What Winifred Gall takes for a lost hour, in Schilling. */
export const HOUR_PRICE = 4;
export const MOOR_MINUTES = { draw: 45, call: 60, hour: 30, pour: 5 } as const;
/** The moor collects at the earliest this long after the call (minutes). */
export const MOOR_WAIT = 12 * 60;
/** How often, per case, the moor collects what Levi owes. */
const LEVI_DUE = 0.12;

/** The innkeeper, while she stands at her tap: alive and no part of the case. */
export function innkeeper(village: VillageState, cast: Cast): Villager | undefined {
  return cast.participants.some((p) => p.id === INNKEEPER) ? undefined : village.villagers.find((v) => v.id === INNKEEPER && v.status === "alive");
}

/** Who lacks an hour of the night (`guests`: really there; `liars`: only say they were, and have nothing to tell). */
export function lostHours(village: VillageState, cast: Cast, guests: readonly string[], liars: readonly string[]): ReadonlySet<string> {
  if (innkeeper(village, cast) === undefined) return new Set();
  const rng = prng(cast.seed ^ 0x61a);
  return new Set([...guests.filter(() => rng() < LOST.guest), ...liars.filter(() => rng() < LOST.liar)]);
}

/** Whoever knows the moor smells the water in the glass: the moor folk and everyone in touch with what is not of this world. */
export const smellsMoor = (v: Villager): boolean => v.faction === "faction:moorleute" || v.supernatural === "contact" || v.supernatural === "afflicted";

/** The name one could call: a victim who is dead or missing. */
export function callable(village: VillageState, cast: Cast): Villager | undefined {
  if (cast.target !== null || victimAlive(cast)) return undefined;
  const v = cast.participants.find((p) => p.role === "victim");
  return v === undefined ? undefined : village.villagers.find((x) => x.id === v.id);
}

const pickBy = <T>(xs: readonly T[], seed: number): T | undefined => xs[Math.floor(prng(seed)() * xs.length)];

/**
 * Whom the moor takes for a call: an innocent of the case, first of all someone the investigator has met.
 * No child, no anchor figure (the courts need them), nobody in `spared`. Always the same for the same state.
 */
export function moorTakes(village: VillageState, cast: Cast, met: (id: string) => boolean, spared: ReadonlySet<string>): Villager | undefined {
  const free = cast.participants
    .filter((p) => p.role === "involved" && !spared.has(p.id))
    .map((p) => village.villagers.find((v) => v.id === p.id)!)
    .filter((v) => v.age >= 14 && v.tier !== "anchor" && (v.status === "alive" || v.status === "cursed"));
  const known = free.filter((v) => met(v.id));
  return pickBy(known.length > 0 ? known : free, cast.seed ^ 0x3e7a);
}

/** Someone the moor took between two cases, and for whose call. */
export type Taken = { readonly id: string; readonly by: "brack" | "levi" };

/** Whether the moor collects Levi's debt after this case, and with whom: him, or the man on the note in his shoe. */
export function leviPays(village: VillageState, cast: Cast, away: ReadonlySet<string>): Taken | null {
  const rng = prng(cast.seed ^ 0x1e71);
  if (rng() >= LEVI_DUE) return null;
  const here = (id: string) => !away.has(id) && village.villagers.some((v) => v.id === id && v.status === "alive");
  if (!here(LEVI) || !here(GODFREY)) return null;
  return { id: rng() < 0.5 ? LEVI : GODFREY, by: "levi" };
}

/** How the next case tells who is missing. */
export function takenText(t: Taken, v: Villager): string {
  if (t.by === "brack") return `Das Moor hat sich geholt, was du ihm schuldig warst: ${v.name} ist abends über den Bohlenweg gegangen und nicht angekommen. ${v.sex === "f" ? "Ihre" : "Seine"} Schuhe standen noch da, nebeneinander.`;
  if (v.id === LEVI) return `Levi Kibble bittet an keiner Tür mehr um Aufschub. Auf dem letzten Steg steht ein einzelner linker Schuh, mit Draht geflickt. Die Moorleute sagen, da hat einer einen Namen gerufen, und jetzt ist es bezahlt.`;
  return `${v.name} ist vom letzten Steg nicht zurückgekommen. Levi Kibble hüpft seitdem nicht mehr. Er geht auf beiden Füßen und grüßt. Die Moorleute sagen, da hat einer einen Namen gerufen, und jetzt ist es bezahlt.`;
}

/** The same during a case, on the evening the moor collects. */
export const takenNow = (v: Villager, called: string): string =>
  `${v.name} ist heute nicht nach Hause gekommen. Am Bohlenweg stehen ${v.sex === "f" ? "ihre" : "seine"} Schuhe, nebeneinander, die Bänder aufgebunden. Du hast ${called} gerufen, und das ist der Preis.`;

/** „{Name}“ is the one called; said once by each of the moor folk in the first answer after the call. */
const HEARD: readonly string[] = [
  "Und noch was. Du hast draußen gerufen. Das haben wir bis in die Hütten gehört.",
  "Du hast da draußen {Name} gerufen. Weißt du, was das kostet? Dich vielleicht nicht. Einen von uns.",
  "Bei uns klopft man an die Pfähle. Man ruft nicht. Jetzt ist es zu spät.",
  "Seit du gerufen hast, zählen wir abends die Kinder. Dann die Alten.",
  "Einen Namen hast du gerufen, im Moor. Dafür nimmt es einen. Ich geh da heut nicht mehr raus.",
  "Du bist der, der gerufen hat. Komm mir nicht zu nah an den Steg.",
  "Mein Vater hat einmal geniest da draußen und sich hinterher entschuldigt. Und du rufst {Name}.",
  "Ich hab dich rufen hören. Seitdem hängt bei uns an jeder Tür ein Eisen.",
  "Wer hat dir gesagt, dass man da ruft? Den würd ich gern fragen, wen er dafür hergibt.",
  "Nach deinem Ruf war es so still, dass ich die Frösche vermisst hab.",
];
const HEARD_BY: Readonly<Record<string, string>> = {
  "villager:thomasin-bettany": "Du hast gerufen, ha! Er hat zugehört. Er hört immer zu, und dann will er was.",
  [LEVI]: "Gerufen hast du? Dann bitt um Aufschub, gleich heute. Bis morgen gibt es manchmal. Hab ich gehört, von anderen.",
};
/** Said once by whoever was close to the one the moor took. */
const BLAMED: readonly string[] = [
  "Du hast gerufen, und jetzt ist {Name} weg. Glaub nicht, dass ich das nicht zusammenzähle.",
  "{Name} hat dir nichts getan. Gerufen hast du.",
  "Die Schuhe von {Name} stehen bei mir in der Stube. Die gehören eigentlich dir.",
  "Red schnell. Wegen dir muss ich heut {Name} betrauern.",
];
const byPerson = (cast: Cast, id: string) => [...id].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), cast.seed);
/** A line nobody has said in this case yet (`said` remembers them). */
function fresh(pool: readonly string[], cast: Cast, who: string, said: Set<string>): string {
  const free = pool.filter((x) => !said.has(x));
  const line = pickBy(free.length > 0 ? free : pool, byPerson(cast, who))!;
  said.add(line);
  return line;
}
export const heardLine = (cast: Cast, who: string, called: string, said: Set<string>): string => HEARD_BY[who] ?? fresh(HEARD, cast, who, said).replace("{Name}", called);
export const blameLine = (cast: Cast, who: string, taken: string, said: Set<string>): string => fresh(BLAMED, cast, who, said).replace("{Name}", taken);
