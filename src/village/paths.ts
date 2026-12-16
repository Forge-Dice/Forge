// Pfade des Ermittlers. Die Namen kommen aus Nebelakten und bleiben so; was ein Pfad in Hagsend
// tut, ist eigen. Jeder Pfad ändert genau eine Art zu ermitteln, sichtbar und ohne Würfel.
// Drei sind von Anfang an offen, die anderen schaltet man über mehrere Runs durch Taten frei
// (siehe meta.ts: unlocks).

export const PATH_IDS = ["laterne", "faden", "echo", "maske", "kessel", "eisen", "schluessel", "waage", "moor", "uhr"] as const;
export type PathId = (typeof PATH_IDS)[number];

export type PathInfo = {
  readonly id: PathId;
  readonly name: string;
  /** "Pfad der Laterne", with the right article. */
  readonly title: string;
  /** What the path does in a case, one sentence for the player. */
  readonly does: string;
  /** How it is unlocked (empty for the three open from the start). */
  readonly unlock: string;
};

export const PATHS: readonly PathInfo[] = [
  { id: "laterne", name: "Laterne", title: "Pfad der Laterne", does: "Durchschauen fällt dir leichter (+3): Lügen sieht man dir nicht so leicht unter.", unlock: "" },
  { id: "faden", name: "Faden", title: "Pfad des Fadens", does: "Spuren erklären lassen dauert nur 30 Minuten, und eine gelogene Erklärung merkst du: der Faden reißt.", unlock: "" },
  { id: "echo", name: "Echo", title: "Pfad des Echos", does: "Die Nacht bei der Leiche geht zwei Nächte lang statt einer, und du hörst die Toten auch tagsüber.", unlock: "" },
  { id: "maske", name: "Maske", title: "Pfad der Maske", does: "Überreden fällt dir leichter (+3), und Auskünfte kosten ein Drittel weniger.", unlock: "Fünfmal mit Gaben oder Gefallen bezahlt" },
  { id: "kessel", name: "Kessel", title: "Pfad des Kessels", does: "Körperspuren und Übernatürliches liest du selbst: sie sind sofort erklärt, ohne Lüge.", unlock: "Acht Spuren erklären lassen" },
  { id: "eisen", name: "Eisen", title: "Pfad des Eisens", does: "Anschläge verletzen dich nicht, und Einschüchtern fällt dir leichter (+2).", unlock: "Einen Anschlag überlebt" },
  { id: "schluessel", name: "Schlüssel", title: "Pfad des Schlüssels", does: "Orte sind dir zu jeder Tageszeit offen, und du suchst schneller (zwei Drittel der Zeit).", unlock: "Fünfzehn Orte durchsucht" },
  { id: "waage", name: "Waage", title: "Pfad der Waage", does: "Beweise verkaufst du teurer (das Anderthalbfache), und Auskünfte kosten 2 Schilling weniger.", unlock: "Einmal einen Beweis verkauft oder Geld vom Täter genommen" },
  { id: "moor", name: "Moor", title: "Pfad des Moors", does: "Die Moorleute haben mehr Geduld mit dir (+2), und die Schlammgemeinde mag dich von Anfang an.", unlock: "Einen Fall vor dem Moorgericht entschieden" },
  { id: "uhr", name: "Uhr", title: "Pfad der Uhr", does: "Du ahnst, bis wann der Täter stillhält: seine Frist steht bei der Uhr.", unlock: "Einen Fall noch am ersten Tag richtig gelöst" },
];

/** Shown under the paths: every sequence step makes the path's effect stronger. */
export const SEQUENCE_NOTE = "Jeder Run beginnt auf Sequenz 9. Wer nach seinem Pfad handelt, verdaut den Trank und steigt auf 8 (3 Punkte) und 7 (7 Punkte): die Fähigkeit wird mit jeder Stufe stärker.";

export const START_PATHS: readonly PathId[] = ["laterne", "faden", "echo"];

export const parsePath = (raw: string | null): PathId | null => (PATH_IDS as readonly string[]).includes(raw ?? "") ? (raw as PathId) : null;

/** Rank at the district court: a number from points, with name and what it gives at the start. */
export const RANKS = [
  { min: 0, name: "Hilfsermittler", gives: "nichts außer dem Bestallungsschreiben" },
  { min: 4, name: "Ermittler", gives: "Kerzen für die Toten in der Tasche" },
  { min: 10, name: "Oberermittler", gives: "Kerzen und Tabak in der Tasche, dazu ein Brief des Kreisrichters mit einem Hinweis" },
  { min: 20, name: "Vertrauensmann des Kreisrichters", gives: "Kerzen, Tabak und Gin in der Tasche, der Brief mit Hinweis, und das Dorf weiß, wer dich schickt (+1 Geduld bei allen)" },
] as const;

export const rankOf = (points: number): number => RANKS.reduce((r, x, i) => (points >= x.min ? i : r), 0);

/** Rivals: a second Pfadgänger of the district court, from the second run on. */
export const RIVALS = ["Silas Fenwick", "Cordula Marsh", "Ignaz Vellacott", "Henrietta Sloane", "Barnaby Crane"] as const;

/** What the meta progression hands to one run: path, rank and rival travel in every link. */
/** A run starts without a path; `open` lists the paths unlocked beyond the three start paths. */
export type RunMeta = { readonly open: readonly PathId[]; readonly rank: number; readonly rival: string | null };
export const NO_META: RunMeta = { open: [], rank: 0, rival: null };

/** From this case on, the formulas arrive and the investigator can drink a first potion. */
export const PATH_FROM_CASE = 3;

export function parseRunMeta(q: URLSearchParams): RunMeta {
  const rank = /^[0-3]$/.test(q.get("rang") ?? "") ? Number(q.get("rang")) : 0;
  const rawRival = q.get("rivale");
  const rival = rawRival !== null && /^[0-9]$/.test(rawRival) ? (RIVALS[Number(rawRival)] ?? null) : null;
  const open = (q.get("offen") ?? "").split(".").map(parsePath).filter((x): x is PathId => x !== null && !START_PATHS.includes(x));
  return { open: [...new Set(open)], rank, rival };
}

/** The meta as query parameters, for links (starts with "&" or is empty). */
export function runMetaQuery(m: RunMeta): string {
  const q = new URLSearchParams();
  if (m.open.length > 0) q.set("offen", m.open.join("."));
  if (m.rank > 0) q.set("rang", String(m.rank));
  if (m.rival !== null) q.set("rivale", String(RIVALS.indexOf(m.rival as (typeof RIVALS)[number])));
  const s = q.toString();
  return s === "" ? "" : `&${s}`;
}
