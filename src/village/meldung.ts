import type { Cast, HeartpieceHarm } from "./casting.ts";
import { genusOf, prng, type Villager } from "./register.ts";

// Meldung: the first sentences of a case, and so the first thing the player reads. There used to be
// one sentence per crime ("X wurde heute Nacht bestohlen und will, dass jemand dafür bezahlt"), so
// every run opened the same way. Rules for new lines:
// - No clue and no false clue: nothing about footprints, locks, smells, tools or who it could be.
// - Names only in the nominative; a heartpiece brings its own article ("der Eckstein am Gasbehälter").
// - One victim or two: use the verb forms from `Words`.
// - No pronoun for finder or victim unless it comes from `Words`.

/** Fundorte für Morde; die Weltkarte (src/welt/dorf/faelle.js) braucht für jeden einen Ort. */
export const MURDER_PLACES = [
  "am Bohlenweg hinter der Mühle",
  "auf dem Friedhof, zwischen den schiefen Steinen",
  "im alten Lokschuppen",
  "am Torfstich",
  "im Hof hinter der Taverne",
  "an der Schleuse des Mühlgrabens",
  "hinter dem Schulhaus",
  "im leeren Schulzimmer",
  "neben der Kirchentür",
  "in der letzten Kirchenbank",
  "vor der Leichenhalle",
  "keine zwanzig Schritt von der Wachstube",
];
/** Murder places under the open sky: no door, no window, no wall. */
export const OPEN_AIR: ReadonlySet<string> = new Set(["am Bohlenweg hinter der Mühle", "auf dem Friedhof, zwischen den schiefen Steinen", "am Torfstich", "an der Schleuse des Mühlgrabens"]);

/** How often a single victim is found at home instead. */
const AT_HOME = 0.25;

type Words = {
  readonly finder: string;
  readonly victims: string;
  readonly ist: string;
  readonly wurde: string;
  readonly hat: string;
  readonly lag: string;
};

/** {wo}: the place of the murder, or "zu Hause" with the home. */
const MURDER: readonly ((w: Words, wo: string) => string)[] = [
  (w, wo) => `${w.finder} hat heute früh ${w.victims} gefunden, tot, ${wo}.`,
  (w, wo) => `${w.victims} ${w.ist} tot. ${w.lag} bei Sonnenaufgang ${wo}, sagt ${w.finder}, und da schon eine Weile.`,
  (w, wo) => `Mord. ${w.victims} ${w.wurde} heute früh ${wo} gefunden. ${w.finder} stand daneben, als die Ersten kamen, und sagt, das sei Zufall.`,
  (w, wo) => `${w.finder} hat dich aus dem Bett geklopft: ${w.victims} ${w.ist} tot, ${wo}. Der Tee ist noch heiß, die Leiche nicht mehr.`,
  (w, wo) => `Heute früh lag ein Zettel unter deiner Tür: „${w.victims}, tot, ${wo}.“ Geschrieben hat ihn ${w.finder}, unterschrieben auch.`,
  (w, wo) => `${w.victims} ${w.hat} die Nacht nicht überlebt. ${w.lag} ${wo}. ${w.finder} hat den Fund gemeldet, das halbe Dorf war schon gucken.`,
  (w, wo) => `Die Glocke hat heute früh außer der Reihe geläutet. ${w.victims} ${w.ist} tot, ${wo}, und ${w.finder} hat den Fund gemeldet.`,
  (w, wo) => `„Da liegt was“, hat ${w.finder} heute früh gesagt. Was da lag, ${wo}: ${w.victims}, tot.`,
];

const DISAPPEARANCE: readonly ((w: Words, two: boolean) => string)[] = [
  (w) => `${w.victims} ${w.ist} seit heute Nacht verschwunden. ${w.finder} hat es gemeldet.`,
  (w, two) => `${w.finder} sagt, bei ${w.victims} ${two ? "sind die Betten" : "ist das Bett"} unberührt. Seit gestern Abend hat niemand mehr etwas gehört.`,
  (w) => `Der Tisch ist gedeckt, die Suppe kalt, und ${w.victims} ${w.ist} weg. ${w.finder} hat das heute früh gemeldet.`,
  (w) => `${w.victims} ${w.hat} gestern noch gute Nacht gesagt. Heute früh war niemand mehr da, dem ${w.finder} guten Morgen hätte sagen können.`,
  (w) => `${w.finder} hat heute früh dreimal geklopft und dann dich geholt. ${w.victims} ${w.ist} fort, und niemand im Dorf will etwas gesehen haben.`,
  (w) => `Vermisst: ${w.victims}. ${w.finder} hat es gemeldet und gleich dazugesagt, dass das Moor nichts zurückgibt.`,
  (w, two) => `${w.victims} ${w.ist} in der Nacht verschwunden. Mantel und Schuhe ${two ? "beider " : ""}sind noch da, sagt ${w.finder}.`,
  (w) => `Heute früh fehlte beim Zählen jemand. ${w.finder} hat den Namen gemeldet: ${w.victims}.`,
];

/** What was stolen: `rich` only from people who are not poor. */
const LOOT: readonly { readonly what: string; readonly rich?: boolean }[] = [
  { what: "die Blechdose mit dem Ersparten" },
  { what: "der Speck für den ganzen Winter" },
  { what: "die einzigen guten Stiefel" },
  { what: "ein Bündel Briefe, über das hier keiner reden will" },
  { what: "der Kochtopf, mitsamt dem Essen" },
  { what: "das Geld fürs eigene Begräbnis" },
  { what: "eine Schachtel, deren Inhalt nur auf Nachfrage und dann ungenau beschrieben wird" },
  { what: "die Wolldecke, direkt vom Bett" },
  { what: "ein Schlüssel, und niemand will sagen, wozu er passt" },
  { what: "das Silberbesteck der Großmutter", rich: true },
  { what: "eine Taschenuhr, die ohnehin falsch ging", rich: true },
  { what: "eine Geldkassette, für die zwei Leute zum Tragen nötig sind", rich: true },
  { what: "ein Ring, der angeblich nie abgelegt wurde", rich: true },
  { what: "das Haushaltsbuch mit allen Schulden darin", rich: true },
];
const THEFT: readonly ((v: string, loot: string) => string)[] = [
  (v, l) => `${v} wurde heute Nacht bestohlen und will, dass jemand dafür bezahlt. Es fehlt: ${l}.`,
  (v, l) => `Einbruch bei ${v}. Verschwunden ist: ${l}.`,
  (v, l) => `${v} steht seit Sonnenaufgang vor deiner Tür. Gestohlen wurde heute Nacht: ${l}.`,
  (v, l) => `Heute Nacht war jemand bei ${v} im Haus. Was jetzt fehlt: ${l}.`,
  (v, l) => `${v} hat heute früh Diebstahl gemeldet, laut genug für die ganze Gasse. Weg ist: ${l}.`,
  (v, l) => `„Ausgeräumt“, sagt ${v}. Das ist übertrieben. Weg ist nur eins: ${l}.`,
];

const SYMPTOMS: readonly string[] = [
  "Seit heute Nacht schmeckt dort alles nach Asche, sogar das Wasser.",
  "Seit heute Nacht bleibt jede Uhr stehen, die in die Nähe kommt.",
  "Der Schatten zeigt seit heute Nacht in die falsche Richtung.",
  "Im Spiegel ist seit heute Nacht niemand mehr zu sehen.",
  "Die Milch wird im Haus sauer, bevor sie im Krug ist.",
  "Seit heute Nacht klopft es dort von innen an die Wände.",
  "Kein Hund im Dorf geht seit heute Nacht noch an der Haustür vorbei.",
  "Die Kerzen im Haus brennen seit heute Nacht nach unten.",
  "Seit heute Nacht antwortet dort eine zweite Stimme, immer einen Atemzug zu spät.",
  "Das Brot auf dem Tisch hat heute früh geblutet. Der Bäcker streitet alles ab.",
];
const CURSE: readonly ((v: string, sign: string) => string)[] = [
  (v, z) => `${v} wurde heute Nacht verflucht und will, dass jemand dafür bezahlt. ${z}`,
  (v, z) => `Auf ${v} liegt seit heute Nacht ein Fluch. ${z}`,
  (v, z) => `${v} meldet einen Fluch. ${z} Der Wachtmeister hat das unter „Sonstiges“ eingetragen.`,
  (v, z) => `Jemand hat ${v} heute Nacht verflucht. ${z}`,
  (v, z) => `${v} hat die Nacht mit offenen Augen im Stuhl gesessen und sagt: verflucht. ${z}`,
  (v, z) => `Die Nachbarn machen um ${v} seit heute früh einen Bogen. Das ist ein Fluch, da sind sich alle einig. ${z}`,
];

type HeartWords = { readonly owner: string; readonly thing: string; readonly Thing: string; readonly wurde: string; readonly ist: string };
const HEART: Readonly<Record<HeartpieceHarm, readonly ((w: HeartWords) => string)[]>> = {
  killed: [
    (w) => `${w.owner} meldet: ${w.thing} ${w.wurde} heute Nacht tot aufgefunden.`,
    (w) => `${w.Thing} ${w.ist} tot. ${w.owner} hat heute früh kein Wort gesagt, nur gezeigt, wo.`,
    (w) => `Es geht um ein Tier, und im Dorf lachen ein paar darüber. ${w.owner} lacht nicht: ${w.thing} ${w.wurde} heute Nacht umgebracht.`,
    (w) => `Umgebracht ${w.wurde} heute Nacht: ${w.thing}. ${w.owner} verlangt dieselbe Mühe wie bei einem Menschen.`,
  ],
  stolen: [
    (w) => `${w.owner} meldet: ${w.thing} ${w.wurde} heute Nacht gestohlen.`,
    (w) => `${w.Thing} ${w.ist} seit heute Nacht weg. ${w.owner} sagt, alles andere hätte der Dieb gern haben können.`,
    (w) => `${w.owner} hat heute früh das ganze Haus auf den Kopf gestellt. Es bleibt dabei: ${w.thing} ${w.wurde} gestohlen.`,
    (w) => `Geld lag offen auf dem Tisch und liegt da noch. Gestohlen ${w.wurde} nur eins: ${w.thing}. ${w.owner} will es zurück.`,
  ],
  desecrated: [
    (w) => `${w.owner} meldet: ${w.thing} ${w.wurde} heute Nacht geschändet.`,
    (w) => `${w.Thing} ${w.ist} kaum wiederzuerkennen. Jemand hat dort heute Nacht gewütet, und ${w.owner} will wissen, wer.`,
    (w) => `Für andere ist es nur ein Fleck in Hagsend. Für ${w.owner} nicht: ${w.thing} ${w.wurde} heute Nacht geschändet.`,
    (w) => `${w.owner} hat dich heute früh wortlos am Ärmel mitgenommen. ${w.Thing} ${w.wurde} in der Nacht geschändet.`,
  ],
};

/** The crime scene as the report will name it (the finder makes no difference to it). */
export function sceneOf(cast: Cast, get: (id: string) => Villager): string {
  return meldungOf(cast, get, cast.participants.filter((p) => p.role === "victim").map((p) => p.id), undefined).place;
}

/** The opening of a case: its text, the crime scene and whom the investigator knows at once. Own random stream. */
export function meldungOf(cast: Cast, get: (id: string) => Villager, victims: readonly string[], finder: Villager | undefined): { text: string; place: string; known: string[] } {
  const rng = prng(cast.seed ^ 0x3e1d);
  const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)]!;
  const first = get(victims[0]!);
  const two = victims.length > 1;
  const words: Words = { finder: finder?.name ?? "Jemand", victims: victims.map((id) => get(id).name).join(" und "), ist: two ? "sind" : "ist", wurde: two ? "wurden" : "wurde", hat: two ? "haben" : "hat", lag: two ? "Beide lagen" : "Die Leiche lag" };
  if (cast.target !== null) {
    const owner = get(cast.target.owner);
    const thing = cast.target.heartpiece.name;
    const many = genusOf(cast.target.heartpiece) === "pl";
    return { text: pick(HEART[cast.target.harm])({ owner: owner.name, thing, Thing: thing.charAt(0).toUpperCase() + thing.slice(1), wurde: many ? "wurden" : "wurde", ist: many ? "sind" : "ist" }), place: owner.home, known: [owner.id] };
  }
  if (cast.crime === "murder") {
    const line = pick(MURDER);
    if (!two && rng() < AT_HOME) return { text: line(words, "im eigenen Bett"), place: first.home, known: [...(finder ? [finder.id] : []), ...victims].slice(0, 2) };
    const past = new Set(cast.past?.places ?? []);
    const place = pick(MURDER_PLACES.filter((p) => !past.has(p)));
    return { text: line(words, place), place, known: [...(finder ? [finder.id] : []), ...victims].slice(0, 2) };
  }
  if (cast.crime === "disappearance") return { text: pick(DISAPPEARANCE)(words, two), place: first.home, known: finder ? [finder.id] : [] };
  if (cast.crime === "theft") return { text: pick(THEFT)(first.name, pick(LOOT.filter((l) => l.rich !== true || first.wealth !== "poor")).what), place: first.home, known: [first.id] };
  return { text: pick(CURSE)(first.name, pick(SYMPTOMS)), place: first.home, known: [first.id] };
}
