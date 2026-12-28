import type { Cast } from "./casting.ts";
import { at, crimeHour, hourText, START } from "./clock.ts";
import { meldungOf, OPEN_AIR, sceneOf } from "./meldung.ts";
import { prng, type VillageState, type Villager } from "./register.ts";
import { BODY_READERS, gossip, MORE_KINDS, victimKinds, type Feature, type Variant } from "./spurarten.ts";

// Spuren (evidence) and Info-Dosierung, concept „Beweise und Info-Dosierung“. A case becomes hard
// when the player knows little, every trace fits several people and the village makes real noise
// with its own secrets. Rules:
// - No trace points at exactly one person: every trace fits at least two suspects.
// - Only the crossing of two independent chains narrows it to the culprit.
// - Every secret of a participant that ran that night leaves real traces of its own (Nebenspuren).
// - Traces decay: rain takes footprints the first morning, the body is washed on day two.
// - Traces must be read: most say nothing until someone who knows (and may lie) reads them.
// - Nothing is marked: the game never says which trace matters.
// The player starts with the report only: what happened, where, and at most two people.

export const TRACE_KINDS = ["physical", "statement", "document", "body", "supernatural"] as const;
export type TraceKind = (typeof TRACE_KINDS)[number];
export const KIND_DE: Readonly<Record<TraceKind, string>> = { physical: "Sachspur", statement: "Aussage", document: "Schriftstück", body: "Körperspur", supernatural: "Übernatürlich" };

/** Where a trace lies. Homes are `home:<villager id>`. */
export type PlaceId = "tatort" | "leiche" | "nachlass" | "taverne" | "schuldbuch" | "kirchenbuch" | "weg" | "totennacht";

export type Place = {
  readonly id: PlaceId;
  readonly name: string;
  /** Minutes a search here costs. */
  readonly minutes: number;
  /** Open only from/until these minutes and in these phases (empty: always). */
  readonly from?: number;
  readonly until?: number;
  readonly phases?: readonly ("morning" | "day" | "evening" | "night")[];
  readonly note: string;
};

export type TraceSource = { readonly kind: "crime" } | { readonly kind: "secret"; readonly person: string; readonly secretId: string } | { readonly kind: "forged"; readonly by: string };

export type Trace = {
  readonly id: string;
  readonly kind: TraceKind;
  readonly place: PlaceId;
  /** What the investigator sees, without meaning. */
  readonly text: string;
  /** What it means once read ("Torf. Frisch gestochen."), without the names. */
  readonly reading: string;
  /** The feature the trace stands for (GM only). */
  readonly feature: string;
  /** Suspects of this case the trace fits; always at least two. */
  readonly pointsTo: readonly string[];
  readonly source: TraceSource;
  /** Chain of a crime trace (A, B, …); traces of one chain share the feature. */
  readonly chain: string | null;
  /** Evidence weight for the accusation: 1 gossip … 3 material/document … 5 confession. */
  readonly weight: number;
  /** Gone from this minute on (null: never). */
  readonly decaysAt: number | null;
  readonly decayText: string | null;
  /** Who can read it; empty: it speaks for itself. */
  readonly readBy: readonly string[];
  readonly forgeable: boolean;
  /** Where it was found when that is none of the case's places (the answer from the moor). */
  readonly at?: string;
  /** Hour of the night the trace was left (0-23), as its reading tells it; null: it does not say. */
  readonly hour?: number | null;
};

export type Report = {
  readonly text: string;
  readonly place: string;
  /** People the investigator knows at the start (at most two). */
  readonly known: readonly string[];
  /** When it happened: from this hour, for two hours (Tatzeit). */
  readonly hour?: number;
};

export type CaseEvidence = {
  readonly report: Report;
  readonly places: readonly Place[];
  readonly traces: readonly Trace[];
  /** Possible culprits from the player's view: every non-victim participant. */
  readonly suspects: readonly string[];
  readonly chains: readonly { readonly id: string; readonly feature: string; readonly label: string; /** The word the dead mutter for it. */ readonly word: string; readonly fits: readonly string[] }[];
  /** Generator checks that failed; empty when the case holds. */
  readonly problems: readonly string[];
  /** Open suspects after each trace, cheapest first (crime traces narrow, others do not). */
  readonly openCurve: readonly number[];
};

// ---------------------------------------------------------------------------------------------
// Merkmale (features): what a trace can say about a person. Each has variants in different kinds
// and places; a chain uses one feature in two variants (one that decays, one that stays).
// Types, gossip() and the newer kinds (trades, wealth, animals, closeness) live in spurarten.ts.

const FOOTPRINT_READERS = null;

function factionFeature(id: string, name: string): Feature {
  const v: Record<string, readonly Variant[]> = {
    "faction:kirchspiel": [
      { kind: "physical", place: "tatort", text: "Gelbe Wachstropfen auf den Dielen, in einer Linie zur Tür.", reading: "Bienenwachs aus der Sakristei. Das tragen nur Leute an den Schuhen, die in der Kirche ein und aus gehen.", readers: /Pfarrer|Küster|Leichenbitter|Balg|Kerzen/, decays: "cleaned", weight: 3 },
      { kind: "document", place: "kirchenbuch", text: "Im Kirchenbuch fehlt eine Seite, sauber herausgeschnitten, frisch.", reading: "An den Schrank in der Sakristei kommt nur, wer zum Kirchspiel gehört.", readers: /Pfarrer|Leichenbitter|Küster|Balg/, weight: 3 },
      { kind: "body", place: "leiche", text: "An den Kleidern des Toten, wo ihn jemand gepackt hat, hängt ein Hauch Weihrauch.", reading: "Weihrauch aus der Kirche. Den hat an den Händen, wer dort ein und aus geht.", readers: /Pfarrer|Küster|Leichenbitter|Glöckner|Organist/, decays: "washed", weight: 2, needsBody: true },
      gossip("jemanden im schwarzen Kirchenmantel"),
    ],
    "faction:muehle": [
      { kind: "physical", place: "tatort", text: "Feiner weißer Staub in den Rillen der Türklinke.", reading: "Mehl, dreimal gesiebt. So fein mahlt nur die Wassermühle, und so tragen es nur die Leute von der Mühle herum.", readers: /Müller|Sack|Bäcker|Wirt/, decays: "cleaned", weight: 3 },
      { kind: "document", place: "schuldbuch", text: "Im Schuldbuch der Mühle ist bei der Tatnacht ein Eintrag dick durchgestrichen.", reading: "Mühlentinte, die steht nur am Pult in der Mühle. Wer da streicht, gehört dazu.", readers: /Müller|Sack|Wirt/, weight: 3 },
      { kind: "body", place: "leiche", text: "Am Ärmel des Toten ein heller Griff, und der Stoff riecht nach Malz und warmem Korn.", reading: "Mühlengeruch, der in den Händen sitzt. Den hat, wer an der Mühle schafft.", readers: /Müller|Sack|Mälzer|Bäcker/, decays: "washed", weight: 2, needsBody: true },
      gossip("jemanden mit Mehl an den Ärmeln"),
    ],
    "faction:moorleute": [
      { kind: "physical", place: "tatort", text: "Schwarze, faserige Krümel auf der Schwelle, noch feucht.", reading: "Torf, frisch gestochen. Den trägt nur rein, wer am Moor lebt.", readers: /Torf|Aal|Bade|Moor/, decays: "cleaned", weight: 3 },
      { kind: "physical", place: "weg", text: "Ein Fetzen Binsengeflecht hängt am Zaun, auf Schulterhöhe.", reading: "Binsen vom Moorrand. So flicken die Moorleute ihre Jacken.", readers: /Torf|Aal|Bade|Moor/, weight: 3 },
      { kind: "body", place: "leiche", text: "Das Haar des Toten riecht nach Torfrauch, säuerlich, wie aus einer Kate am Moor.", reading: "Torfrauch bleibt an allem, was man anfasst. Wer so riecht, heizt mit Torf und lebt draußen am Moor.", readers: /Torf|Aal|Bade|Moor/, decays: "washed", weight: 2, needsBody: true },
      gossip("jemanden in Moorstiefeln"),
    ],
    "faction:bahnleute": [
      { kind: "physical", place: "tatort", text: "Ein schmieriger schwarzer Fleck am Fensterrahmen.", reading: "Kohlenruß mit Achsfett. Das kriegt man nur vom alten Bahnhof an die Finger.", readers: /Bahn|Fundsachen|Gepäck|Totengräber/, decays: "cleaned", weight: 3 },
      { kind: "document", place: "weg", text: "Im Graben liegt eine gelochte Fahrkarte, Hagsend – Kreisstadt.", reading: "Die Linie fährt seit Jahren nicht mehr. Solche Karten tragen nur noch die Bahnleute in den Taschen.", readers: /Bahn|Fundsachen|Gepäck/, weight: 3 },
      { kind: "body", place: "leiche", text: "Am Hals des Toten ein grauer Schmierfilm, der nach Schmieröl und Kohlengrus riecht.", reading: "Achsfett und Kohle. Solche Hände haben die Leute vom alten Bahnhof.", readers: /Bahn|Fundsachen|Gepäck|Totengräber/, decays: "washed", weight: 2, needsBody: true },
      gossip("jemanden in der alten Bahnerjacke"),
    ],
  };
  return { id, label: `Lager ${name}`, common: 0.3, whisper: name, test: (x) => x.faction === id, variants: v[id] ?? [gossip(`jemanden von den ${name}`)] };
}

const FEATURES_BASE: readonly Feature[] = [
  {
    id: "sex:f",
    generic: true,
    whisper: "eine Frau",
    label: "eine Frau",
    test: (v) => v.sex === "f",
    variants: [
      { kind: "physical", place: "tatort", text: "Ein schmaler Abdruck im Lehm vor der Tür, mit kleinem Absatz.", reading: "Ein Frauenschuh.", readers: FOOTPRINT_READERS, decays: "rain", weight: 2 },
      { kind: "body", place: "leiche", text: "Würgemale am Hals, die Daumen dicht beieinander.", reading: "Kleine Hände. Eine Frau.", readers: BODY_READERS, decays: "washed", weight: 3, needsBody: true },
      gossip("eine Frau, allein, ohne Laterne"),
    ],
  },
  {
    id: "sex:m",
    generic: true,
    whisper: "ein Mann",
    label: "ein Mann",
    test: (v) => v.sex === "m",
    variants: [
      { kind: "physical", place: "tatort", text: "Ein breiter Abdruck im Lehm, die Sohle genagelt.", reading: "Ein Männerstiefel.", readers: FOOTPRINT_READERS, decays: "rain", weight: 2 },
      { kind: "body", place: "leiche", text: "Würgemale am Hals, die Daumen weit auseinander.", reading: "Große Hände. Ein Mann.", readers: BODY_READERS, decays: "washed", weight: 3, needsBody: true },
      gossip("einen Mann, der den Hut tief trug"),
    ],
  },
  {
    id: "age:old",
    generic: true,
    whisper: "alt",
    label: "jemand Altes (60+)",
    test: (v) => v.age >= 60,
    variants: [
      { kind: "physical", place: "tatort", text: "Neben den Schritten kleine runde Löcher im Lehm.", reading: "Ein Stock. Wer hier ging, hat alte Knie.", readers: FOOTPRINT_READERS, decays: "rain", weight: 2 },
      { kind: "body", place: "leiche", text: "Der Schlag kam zögernd, mehrmals, als hätte die Kraft nicht gereicht.", reading: "Wer das war, hat keine junge Kraft mehr.", readers: BODY_READERS, decays: "washed", weight: 2, needsBody: true },
      gossip("jemanden Altes, gebückt, das trotzdem schnell war"),
    ],
  },
  {
    id: "age:young",
    generic: true,
    whisper: "jung",
    label: "jemand Junges (unter 30)",
    test: (v) => v.age < 30,
    variants: [
      { kind: "physical", place: "tatort", text: "Die Schritte im Lehm sind weit und kaum eingesunken.", reading: "Jung und leicht. Keine dreißig.", readers: FOOTPRINT_READERS, decays: "rain", weight: 2 },
      { kind: "physical", place: "weg", text: "Über die Mauer am Weg ist jemand gesprungen, nicht geklettert.", reading: "Das macht keiner mit alten Knochen.", readers: null, weight: 2 },
      gossip("jemand Junges, flink auf den Beinen"),
    ],
  },
  {
    id: "touch:supernatural",
    common: 0.3,
    whisper: "von drüben",
    label: "jemand mit Kontakt zur anderen Seite",
    test: (v) => v.supernatural === "contact" || v.supernatural === "afflicted",
    variants: [
      { kind: "supernatural", place: "tatort", text: "Der Spiegel im Flur ist von innen beschlagen. Ein Fingerabdruck darauf trocknet nicht.", reading: "Da war jemand, der mit der anderen Seite redet. Gewöhnliche Leute hinterlassen so was nicht.", readers: "contact", decays: "cleaned", weight: 2 },
      { kind: "supernatural", place: "weg", text: "Am Weg sind die Krähen tot, alle mit dem Kopf in dieselbe Richtung.", reading: "Wer so etwas hinter sich herzieht, hat einen Handel mit drüben.", readers: "contact", weight: 2 },
      gossip("ein Licht, das nicht flackerte, wie es eine Lampe täte"),
    ],
  },
];

const homeFeature = (id: string, label: string, pattern: RegExp, text: string, reading: string, readers: RegExp): Feature => ({
  id,
  label,
  test: (v) => pattern.test(v.home),
  variants: [
    { kind: "physical", place: "tatort", text, reading, readers, decays: "cleaned", weight: 2 },
    { kind: "physical", place: "weg", text: `Am Weg noch einmal dasselbe: ${text.charAt(0).toLowerCase()}${text.slice(1)}`, reading, readers, weight: 2 },
  ],
});

/** Wohnort-Text -> „wohnt am …“-Merkmal. Die Weltkarte prüft, dass diese Leute dort auch wohnen (check:orte). */
export const HOME_AREAS = {
  friedhof: /Friedhof|Leichenhalle|Kirche|Pfarrhaus/,
  moor: /Moor|Torf|Kahn/,
  muehle: /Mühle|Mühlgraben|Badestube|Taverne/,
  bahnhof: /Bahnhof|Gepäck|Lokschuppen|Wartehalle/,
} as const;

const MORE_FEATURES: readonly Feature[] = [
  homeFeature("home:friedhof", "wohnt am Friedhof", HOME_AREAS.friedhof, "Gelblicher Lehm mit weißen Kalkkörnern unter dem Fenster.", "Kalk streut man auf die Gräber. Den Lehm schleppt nur rein, wer am Friedhof wohnt.", /Totengräber|Küster|Leichen/),
  homeFeature("home:moor", "wohnt am Moor", HOME_AREAS.moor, "Grünlicher Schlamm, der nach Fäulnis riecht, in einer Ecke abgestreift.", "Moorschlamm vom Rand, nicht vom Weg. Den hat, wer draußen am Moor wohnt.", /Torf|Aal|Moor/),
  homeFeature("home:muehle", "wohnt an der Mühle", HOME_AREAS.muehle, "Feine Spreu und ein nasser Abdruck mit Algen.", "Spreu und Grabenwasser. Das bringt mit, wer am Mühlgraben wohnt.", /Müller|Sack/),
  homeFeature("home:bahnhof", "wohnt am Bahnhof", HOME_AREAS.bahnhof, "Schwarzer Schotter, ein paar Körner, quer über den Boden.", "Gleisschotter. Den hat nur in den Schuhen, wer am alten Bahnhof wohnt.", /Bahn|Fundsachen|Gepäck/),
  {
    id: "age:middle",
    generic: true,
    whisper: "nicht jung, nicht alt",
    label: "jemand zwischen 30 und 59",
    test: (v) => v.age >= 30 && v.age < 60,
    variants: [
      { kind: "physical", place: "tatort", text: "Ein fester, gleichmäßiger Schritt im Lehm, tief eingesunken.", reading: "Kein Kind, kein Greis. Jemand in den besten Jahren.", readers: FOOTPRINT_READERS, decays: "rain", weight: 1 },
      gossip("jemanden, weder jung noch alt, mit schwerem Schritt"),
    ],
  },
  {
    id: "capable:poison",
    whisper: "bitter",
    label: "jemand, der mit Gift umgehen kann",
    test: (v) => v.capableOf.includes("poison"),
    variants: [
      { kind: "body", place: "leiche", text: "Die Lippen sind bläulich, und aus dem Mund riecht es süßlich.", reading: "Gift, und nicht von einem Anfänger dosiert.", readers: BODY_READERS, decays: "washed", weight: 3, needsBody: true },
      { kind: "physical", place: "weg", text: "Im Gebüsch eine kleine braune Flasche, ausgespült, aber nicht gut genug.", reading: "Darin war etwas, das man nicht trinkt. Wer so etwas mischen kann, ist nicht jeder.", readers: /Bade|Wirt|Wundarzt|Kräuter|Apothek/, weight: 3 },
    ],
  },
  {
    id: "capable:curse",
    whisper: "verflucht",
    label: "jemand, der Flüche wirken kann",
    test: (v) => v.capableOf.includes("curse"),
    variants: [
      { kind: "supernatural", place: "tatort", text: "Unter der Schwelle ein Knoten aus Haar, mit rotem Faden umwickelt.", reading: "Ein Fluchknoten nach dem Körpergesetz. Den knüpft nur, wer weiß, wie es geht.", readers: "contact", decays: "cleaned", weight: 3 },
      { kind: "supernatural", place: "weg", text: "Am Weg ein Zahn, in Wachs gedrückt.", reading: "Ein Fluchpfand. Das legt nur aus, wer das Handwerk kann.", readers: "contact", weight: 3 },
    ],
  },
  {
    id: "capable:theft",
    generic: true,
    whisper: "Schloss",
    label: "jemand mit geschickten Fingern",
    test: (v) => v.capableOf.includes("theft"),
    variants: [
      { kind: "physical", place: "tatort", text: "Das Schloss ist nicht aufgebrochen, nur ein feiner Kratzer am Riegel.", reading: "Mit einem Draht geöffnet, von jemandem, der das nicht zum ersten Mal macht.", readers: /Schmied|Schloss|Wachtmeister|Fundsachen/, decays: "cleaned", weight: 2 },
      { kind: "physical", place: "weg", text: "Am Weg ein Stück Draht, am Ende zu einem Haken gebogen und blank gerieben.", reading: "Ein Sperrhaken, oft benutzt. Den trägt bei sich, wer Schlösser ohne Schlüssel aufkriegt.", readers: /Schmied|Schloss|Wachtmeister|Fundsachen/, weight: 2 },
      gossip("jemanden, der sich an Türen auskennt, um die Häuser schleichen"),
    ],
  },
  {
    id: "capable:blackmail",
    generic: true,
    whisper: "ich weiß es",
    label: "jemand, der erpresst",
    test: (v) => v.capableOf.includes("blackmail"),
    variants: [
      { kind: "document", place: "nachlass", text: "Ein Zettel in Druckbuchstaben: „Ich weiß es. Freitag. Allein.“", reading: "Erpressung, und kein Anfänger: kein Name, kein Betrag, nur der Tag.", readers: null, weight: 2 },
      { kind: "document", place: "weg", text: "In einer Mauerritze am Wegkreuz steckt ein gefalteter Zettel, darauf nur eine Uhrzeit und ein Betrag.", reading: "Ein Ablageplatz für Geld, das man nicht freiwillig zahlt. Wer so etwas einfädelt, erpresst nicht zum ersten Mal.", readers: null, weight: 2 },
      gossip("jemanden, der dem Opfer etwas ins Ohr geflüstert hat, bis es blass wurde"),
    ],
  },
  {
    id: "has:killed",
    whisper: "nicht das erste Mal",
    label: "jemand, der schon einmal getötet hat",
    test: (v) => v.hasKilled,
    variants: [
      { kind: "body", place: "leiche", text: "Ein einziger Stoß, sauber, ohne Zögern.", reading: "Wer so trifft, hat es schon einmal getan.", readers: BODY_READERS, decays: "washed", weight: 3, needsBody: true },
      gossip("jemanden mit Blut an den Händen, „und nicht zum ersten Mal“"),
    ],
  },
];

/** Motive features depend on the victims: who hated them, who owed them. */
function motiveFeatures(victims: readonly Villager[]): Feature[] {
  if (victims.length === 0) return [];
  const ids = new Set(victims.map((v) => v.id as string));
  const hatedVictim = (v: Villager) => v.feuds.some((f) => ids.has(f.with)) || v.bonds.some((b) => b.kind === "feud" && ids.has(b.to)) || victims.some((x) => x.feuds.some((f) => f.with === v.id));
  const owesVictim = (v: Villager) => v.bonds.some((b) => (b.kind === "owes" || b.kind === "owed") && ids.has(b.to)) || victims.some((x) => x.bonds.some((b) => (b.kind === "owes" || b.kind === "owed") && b.to === v.id));
  return [
    {
      id: "motive:feud",
      whisper: "Streit",
      label: "jemand, der mit dem Opfer verfeindet war",
      test: hatedVictim,
      variants: [
        { kind: "document", place: "nachlass", text: "Bei den Sachen des Opfers ein Bündel Briefe, eine Hand voller Drohungen, keiner unterschrieben.", reading: "Wer so schreibt, hatte offene Rechnungen mit dem Opfer.", readers: null, weight: 2 },
        gossip("jemanden, der mit dem Opfer im Streit lag, vor dessen Tür"),
      ],
    },
    {
      id: "motive:debt",
      whisper: "Schulden",
      label: "jemand, der mit dem Opfer in Schuld stand",
      test: owesVictim,
      variants: [
        { kind: "document", place: "schuldbuch", text: "Im Schuldbuch der Mühle steht der Name des Opfers neben anderen Namen, mit Beträgen.", reading: "Wer hier steht, hat dem Opfer etwas geschuldet oder es ihm.", readers: null, weight: 3 },
        { kind: "document", place: "nachlass", text: "Bei den Sachen des Opfers ein Zettel mit Zahlen und Anfangsbuchstaben.", reading: "Eine Schuldenliste.", readers: null, weight: 2 },
      ],
    },
  ];
}

function sectFeature(id: string, name: string, sign: string): Feature {
  return {
    id,
    label: name,
    whisper: name,
    test: (v) => v.sect === id,
    variants: [
      { kind: "supernatural", place: "tatort", text: `An der Innenseite der Tür: ${sign}`, reading: `Das Zeichen von ${name}. Wer es setzt, gehört dazu.`, readers: "contact", decays: "cleaned", weight: 2 },
      { kind: "supernatural", place: "weg", text: `Am Wegkreuz, frisch: ${sign}`, reading: `Das Zeichen von ${name}. Sie markieren, wo sie waren.`, readers: "contact", weight: 2 },
    ],
  };
}

/** Alle Merkmale für diese Opfer (auch für Tests: jeder Ort je Merkmal höchstens einmal). */
export function featuresOf(village: VillageState, victims: readonly Villager[]): Feature[] {
  return [
    ...village.factions.map((f) => factionFeature(f.id, f.name)),
    ...FEATURES_BASE,
    ...MORE_FEATURES,
    ...MORE_KINDS,
    ...motiveFeatures(victims),
    ...victimKinds(victims),
    ...village.sects.map((s) => sectFeature(s.id, s.name, s.sign)),
  ];
}

// ---------------------------------------------------------------------------------------------

const DECAY: Readonly<Record<NonNullable<Variant["decays"]>, { at: number; text: string }>> = {
  rain: { at: at(1, 10), text: "Der Regen am Vormittag hat die Abdrücke weggespült." },
  cleaned: { at: at(1, 22), text: "Bis zum Abend ist dort aufgeräumt und geschrubbt worden." },
  washed: { at: at(2, 8), text: "Die Totenwäscherin hat die Leiche gewaschen und aufgebahrt." },
  aired: { at: at(1, 12), text: "Bis Mittag ist der Geruch verflogen." },
};

const PLACE_BASE: Readonly<Record<PlaceId, Omit<Place, "id">>> = {
  tatort: { name: "Tatort", minutes: 60, note: "Frisch nur am ersten Tag." },
  leiche: { name: "Leichenhalle", minutes: 45, note: "Bis zur Waschung am zweiten Morgen." },
  nachlass: { name: "Sachen des Opfers", minutes: 90, note: "Die Familie lässt nicht jeden ran." },
  taverne: { name: "Taverne „Zum Ersoffenen Hund“", minutes: 60, phases: ["evening"], note: "Nur abends. Viel Gerede, viele Lügen." },
  schuldbuch: { name: "Schuldbuch der Mühle", minutes: 120, note: "Hamish Crowle zeigt es nicht gern." },
  kirchenbuch: { name: "Kirchenbuch in der Sakristei", minutes: 120, note: "Der Pfarrer hat den Schlüssel." },
  weg: { name: "Wege um den Tatort", minutes: 90, note: "Weit, nass, schlecht beleuchtet." },
  totennacht: { name: "Die Nacht bei der Leiche", minutes: 120, phases: ["night"], until: at(2, 6), note: "Tote sprechen eine Nacht lang, mit dem, der sie zuletzt berührt hat." },
};
/** Alle Suchorte, auch für die Weltkarte (check:orte). */
export const PLACE_IDS = Object.keys(PLACE_BASE) as PlaceId[];

/** Rough cost of getting a trace read: search time plus waiting for the place plus reading. */
function costOf(t: Pick<Trace, "place" | "readBy">): number {
  const p = PLACE_BASE[t.place];
  const wait = t.place === "taverne" ? at(1, 18) - START : t.place === "totennacht" ? at(1, 22) - START : 0;
  return p.minutes + wait + (t.readBy.length > 0 ? 60 : 0);
}

/** What one can tell about a person by looking at them or at their card in the notebook. */
const OPEN_FEATURE = /^(sex|age|faction|home|wealth|has:pet)/;
/** People who know the whole village: they can say whom talk about a hidden side (Diebeshand, Erpressung, Streit …) fits. */
const KNOWERS = /^Wirtin|Schankköchin|Wachtmeister|Hebamme$|^Krämer$|^Barbier$|Briefträgerin|Marktaufseher|Gemeindediener|Milchfrau|Nachtwächter|Postmeister|Vermieterin|Geiger/;
/**
 * Who can read a trace. One that speaks for itself must point at something everyone can see: „jemand, der sich mit
 * Schlössern auskennt“ named nobody, and the player had no way to find out who that is.
 */
const askable = (feature: string, readers: Variant["readers"]): Variant["readers"] => readers ?? (OPEN_FEATURE.test(feature) ? null : feature.startsWith("touch:") ? "contact" : KNOWERS);

/** Höchstens so viele Leute bietet eine Spur zum Deuten an. Mehr wirkt beliebig: vom Fach sind im Dorf nur wenige. */
export const MAX_READERS = 3;

function readersOf(village: VillageState, r: Variant["readers"], exclude: ReadonlySet<string>, seed: number): string[] {
  if (r === null) return [];
  const all = village.villagers
    .filter((v) => v.status === "alive" && !exclude.has(v.id) && (r === "contact" ? v.supernatural === "contact" || v.supernatural === "afflicted" : r.test(v.trade)))
    .map((v) => v.id as string);
  if (all.length <= MAX_READERS) return all;
  // Eigener Zufall pro Spur, damit der Rest des Falls bei gleichem Seed gleich bleibt.
  const rng = prng(seed);
  const pool = [...all];
  const picked: string[] = [];
  while (picked.length < MAX_READERS) picked.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]!);
  return picked;
}

const PART_HOLES = ["Ding", "Stelle", "Zustand"] as const;
const holesOf = (frame: string) => [...frame.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]!);

/** Spots at a crime scene that need a house around them, and what the open air has instead. */
const INDOORS = /Schwelle|Wand|Mauer|Fenster|Tür|Kehricht|Gasse/;
const OUTDOORS = ["im nassen Gras", "unter nassem Laub", "in einer flachen Kuhle", "neben einem morschen Pfosten", "zwischen zwei Grasbüscheln"];

/**
 * One wording of a trace. With parts in spuren.json for this feature and place, the text is built
 * from a thing, a spot, a state and a frame, and the reading from the trace's readings: practically
 * never the same twice. Without parts, the built-in text. Own random stream per trace and seed.
 */
function wordingOf(village: VillageState, feature: string, v: Variant, seed: number, openAir = false, used: Set<string> = new Set()): { text: string; reading: string } {
  const parts = village.traceParts;
  const slot = parts.spuren.find((t) => t.feature === feature && t.place === v.place);
  if (slot === undefined || slot.dinge.length === 0) return v;
  let h = seed >>> 0;
  for (const c of `${feature}|${v.place}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rng = prng(h >>> 0);
  const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)]!;
  // Zwischen Grabsteinen gibt es kein Fensterbrett.
  const all = parts.stellen[v.place] ?? [];
  const stellen = openAir && v.place === "tatort" && all.length > 0 ? [...all.filter((x) => !INDOORS.test(x)), ...OUTDOORS] : all;
  const zustaende = parts.zustaende[v.kind] ?? [];
  const frames = (parts.rahmen[v.kind] ?? []).filter((f) => holesOf(f).every((x) => x === "Ding" || (x === "Stelle" && stellen.length > 0) || (x === "Zustand" && zustaende.length > 0)));
  const reading = slot.deutungen.length > 0 ? pick(slot.deutungen) : v.reading;
  if (frames.length === 0) return { text: pick(slot.dinge), reading };
  // Im selben Fall nicht zweimal derselbe Satzbau und nicht zweimal dieselbe Stelle, solange es andere gibt.
  const unused = (xs: readonly string[]): string => {
    const free = xs.filter((x) => !used.has(x));
    const x = pick(free.length > 0 ? free : xs);
    used.add(x);
    return x;
  };
  const fill: Record<string, string> = { Ding: pick(slot.dinge), Stelle: stellen.length > 0 ? unused(stellen) : "", Zustand: zustaende.length > 0 ? pick(zustaende) : "" };
  const text = unused(frames).replace(/\{([^{}]+)\}/g, (_, k: string) => fill[k] ?? "");
  return { text: tidyTrace(text), reading };
}

/** A few composed wordings of one trace, for reading them aloud (check:dorf -- --spuren --beispiele). */
export function traceSamples(village: VillageState, slot: { feature: string; place: PlaceId; kind: TraceKind; text: string; reading: string }, n: number): string[] {
  const v = { kind: slot.kind, place: slot.place, text: slot.text, reading: slot.reading } as Variant;
  return Array.from({ length: n }, (_, i) => wordingOf(village, slot.feature, v, 1000 + i * 7919).text);
}

/** Spaces, punctuation and a capital at the start, after filling a frame. */
function tidyTrace(t: string): string {
  const s = t.replace(/\s+/g, " ").replace(/\s+([.,!?;:])/g, "$1").replace(/,\s*([.!?])/g, "$1").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Every trace the engine can lay, as feature + place, with the built-in wording (for spuren.json and its check). */
export function traceSlots(village: VillageState): { feature: string; label: string; place: PlaceId; kind: TraceKind; text: string; reading: string }[] {
  const victims = village.villagers.slice(0, 1);
  const out = new Map<string, { feature: string; label: string; place: PlaceId; kind: TraceKind; text: string; reading: string }>();
  for (const f of featuresOf(village, victims)) for (const v of f.variants) out.set(`${f.id}|${v.place}`, { feature: f.id, label: f.label, place: v.place, kind: v.kind, text: v.text, reading: v.reading });
  return [...out.values()];
}

/** How many different texts the parts give for one trace (0: only the built-in one). */
export function traceVariety(village: VillageState, feature: string, place: string, kind: string): number {
  const p = village.traceParts;
  const slot = p.spuren.find((t) => t.feature === feature && t.place === place);
  if (slot === undefined || slot.dinge.length === 0) return 0;
  const stellen = p.stellen[place]?.length ?? 0;
  const zustaende = p.zustaende[kind]?.length ?? 0;
  let n = 0;
  for (const f of p.rahmen[kind] ?? []) {
    const h = holesOf(f);
    if ((h.includes("Stelle") && stellen === 0) || (h.includes("Zustand") && zustaende === 0)) continue;
    n += slot.dinge.length * (h.includes("Stelle") ? stellen : 1) * (h.includes("Zustand") ? zustaende : 1);
  }
  return Math.max(n, slot.dinge.length);
}

/** Problems in spuren.json: unknown trace, place or kind, unknown holes in a frame, doubles. */
export function checkTraceTexts(village: VillageState): string[] {
  const slots = traceSlots(village);
  const keys = new Set(slots.map((s) => `${s.feature}|${s.place}`));
  const p = village.traceParts;
  const out: string[] = [];
  const twice = (where: string, xs: readonly string[]) => {
    const seen = new Set<string>();
    for (const x of xs) {
      const n = x.trim().toLowerCase();
      if (seen.has(n)) out.push(`spuren.json ${where}: „${x}“ doppelt.`);
      seen.add(n);
    }
  };
  p.spuren.forEach((t, i) => {
    if (!keys.has(`${t.feature}|${t.place}`)) out.push(`spuren.json spuren[${i}]: keine Spur „${t.feature}“ am Ort „${t.place}“ (npm run check:dorf -- --spuren listet alle).`);
    for (const x of [...t.dinge, ...t.deutungen]) if (/[{}]/.test(x)) out.push(`spuren.json spuren[${i}]: keine Platzhalter in Dingen und Deutungen: „${x}“.`);
    twice(`spuren[${i}].dinge`, t.dinge);
    twice(`spuren[${i}].deutungen`, t.deutungen);
  });
  for (const place of Object.keys(p.stellen)) if (!(PLACE_IDS as readonly string[]).includes(place)) out.push(`spuren.json stellen: unbekannter Ort „${place}“ (erlaubt: ${PLACE_IDS.join(", ")}).`);
  for (const [what, rec] of [["zustaende", p.zustaende], ["rahmen", p.rahmen]] as const) {
    for (const kind of Object.keys(rec)) if (!(TRACE_KINDS as readonly string[]).includes(kind)) out.push(`spuren.json ${what}: unbekannte Spurart „${kind}“ (erlaubt: ${TRACE_KINDS.join(", ")}).`);
  }
  for (const [kind, frames] of Object.entries(p.rahmen)) {
    for (const f of frames) {
      if (!f.includes("{Ding}")) out.push(`spuren.json rahmen.${kind}: „${f}“ ohne {Ding}.`);
      for (const h of holesOf(f)) if (!(PART_HOLES as readonly string[]).includes(h)) out.push(`spuren.json rahmen.${kind}: unbekannter Platzhalter {${h}} in „${f}“.`);
    }
    twice(`rahmen.${kind}`, frames);
  }
  for (const [k, xs] of Object.entries(p.stellen)) twice(`stellen.${k}`, xs);
  for (const [k, xs] of Object.entries(p.zustaende)) twice(`zustaende.${k}`, xs);
  return out;
}

/** Abzug je Allerweltsmerkmal in einer Kettenpaarung; kleiner als der Bonus für eine Kreuzung nur im Täter (100). */
const GENERIC_PENALTY = 30;
const PAIR_JITTER = 16;
/** Abzug für ein Merkmal, das in einem früheren Fall des Runs schon vorkam. */
const PAST_PENALTY = 10;

function weighted<T>(xs: readonly T[], w: (x: T) => number, rng: () => number): T | undefined {
  const total = xs.reduce((n, x) => n + w(x), 0);
  let r = rng() * total;
  for (const x of xs) if ((r -= w(x)) < 0) return x;
  return xs[xs.length - 1];
}

export function generateEvidence(village: VillageState, cast: Cast): CaseEvidence {
  const rng = prng(cast.seed ^ 0xe71d);
  const byId = new Map(village.villagers.map((v) => [v.id as string, v]));
  const get = (id: string) => byId.get(id)!;
  const victims = cast.participants.filter((p) => p.role === "victim").map((p) => p.id as string);
  const culprits = cast.participants.filter((p) => p.role === "culprit").map((p) => p.id as string);
  const lead = cast.participants.find((p) => p.role === "culprit" && p.culpritRole === "direct_actor")?.id ?? culprits[0]!;
  const suspects = cast.participants.filter((p) => p.role !== "victim").map((p) => p.id as string);
  const hasBody = cast.crime === "murder";
  const features = featuresOf(village, victims.map(get));
  const fits = (f: Feature) => suspects.filter((id) => f.test(get(id)));
  const problems: string[] = [];
  const victimSet = new Set(victims);

  // Zwei Ketten: Merkmale des Täters, die je auf mindestens zwei passen und sich nur im Täter kreuzen.
  const usable = features.filter((f) => f.test(get(lead)) && fits(f).length >= 2 && f.variants.some((v) => hasBody || !v.needsBody));
  type Pair = { a: Feature; b: Feature; cross: string[] };
  const pairs: Pair[] = [];
  for (let i = 0; i < usable.length; i++)
    for (let j = 0; j < usable.length; j++) {
      if (i === j) continue;
      const a = usable[i]!;
      const b = usable[j]!;
      const cross = fits(a).filter((x) => fits(b).includes(x));
      pairs.push({ a, b, cross });
    }
  // Beste Paarung: Kreuzung nur Täter, Kette A möglichst breit (für „drei Verdächtige nach drei Spuren“).
  // Allerweltsmerkmale (Geschlecht, Alter, Armut, Schloss, Erpressung) passen fast immer; ohne Abzug
  // war jeder zweite Fall ein Fußabdruck (Seb 2026-12-18). Etwas Zufall, damit gleiche Lagen anders aussehen.
  const common = (f: Feature) => (f.generic === true ? 1 : (f.common ?? 0));
  const pastFeatures = new Set(cast.past?.features ?? []);
  const past = (f: Feature) => (pastFeatures.has(f.id) ? 1 : 0);
  const score = (p: Pair) => (p.cross.every((x) => culprits.includes(x)) ? 100 : 0) - p.cross.length * 10 + (fits(p.a).length >= 3 ? 20 : 0) - (fits(p.a).every((x) => culprits.includes(x)) || fits(p.b).every((x) => culprits.includes(x)) ? 60 : 0) + Math.min(fits(p.a).length, 5) * 2 + Math.min(fits(p.b).length, 4) - (common(p.a) + common(p.b)) * GENERIC_PENALTY - (past(p.a) + past(p.b)) * PAST_PENALTY + rng() * PAIR_JITTER;
  const scored = new Map(pairs.map((p) => [p, score(p)]));
  pairs.sort((x, y) => scored.get(y)! - scored.get(x)!);
  let chosen: Feature[] = [];
  if (pairs.length > 0) {
    const best = pairs[0]!;
    chosen = [best.a, best.b];
    let cross = best.cross;
    // Reicht die Kreuzung nicht, kommt eine dritte Kette dazu.
    if (!cross.every((x) => culprits.includes(x))) {
      const third = usable.filter((f) => f !== best.a && f !== best.b).map((f) => ({ f, c: cross.filter((x) => fits(f).includes(x)) })).sort((x, y) => x.c.length - y.c.length)[0];
      if (third !== undefined && third.c.length < cross.length) {
        chosen.push(third.f);
        cross = third.c;
      }
    }
    if (!cross.every((x) => culprits.includes(x))) problems.push(`Die Spuren grenzen den Täter nicht ein: übrig bleiben ${cross.map((x) => get(x).name).join(", ")}.`);
  } else problems.push("Der Täter hat kein Merkmal, das er mit einem anderen Beteiligten teilt.");

  const openAir = cast.crime === "murder" && OPEN_AIR.has(sceneOf(cast, get));
  const worded = new Set<string>();
  const traces: Trace[] = [];
  // Which built-in variants are laid already: the text may be composed from parts, so compare variants, not texts.
  const laid = new Set<Variant>();
  const add = (f: Feature, v: Variant, source: TraceSource, chain: string | null, pointsTo: readonly string[]) => {
    laid.add(v);
    const decay = v.decays !== undefined ? DECAY[v.decays] : null;
    // Lesen kann jeder Kundige außer den Opfern und, bei Täterspuren, den Tätern selbst nicht ausgeschlossen: Täter lügen beim Lesen.
    const readBy = readersOf(village, askable(f.id, v.readers), victimSet, (cast.seed ^ 0x2ead) + traces.length * 7919);
    if (v.readers !== null && readBy.length === 0) {
      // Niemand im Dorf kann es deuten: dann spricht die Spur für sich.
    }
    // Dieselbe Spur in anderen Worten (spuren.json): eigener Zufall, damit der Rest des Falls gleich bleibt.
    const wording = wordingOf(village, f.id, v, cast.seed, openAir, worded);
    traces.push({
      id: `s${traces.length + 1}`,
      kind: v.kind,
      place: v.place,
      text: wording.text,
      reading: wording.reading,
      feature: f.id,
      pointsTo,
      source,
      chain,
      weight: v.weight,
      decaysAt: decay?.at ?? null,
      decayText: decay?.text ?? null,
      readBy,
      forgeable: v.kind === "physical" || v.kind === "document",
    });
  };

  // Kette A darf billig sein, ab Kette B nur Varianten abseits des Tatorts oder mit Deuter: sonst ist der Fall nach drei Spuren gelöst.
  const chainIds = ["A", "B", "C"];
  // Der Kreisrichter liest nur Sachspuren und Schriftstücke. Führten zu einem Bahner nur Gerede und Gespenster, käme er nie vor Gericht durch.
  const solid = (xs: readonly Variant[]): readonly Variant[] => {
    const hard = get(lead).faction === "faction:bahnleute" ? xs.filter((v) => v.kind !== "statement" && v.kind !== "supernatural") : [];
    return hard.length > 0 ? hard : xs;
  };
  chosen.forEach((f, i) => {
    const vs = f.variants.filter((v) => hasBody || !v.needsBody);
    const fast = vs.filter((v) => v.decays !== undefined);
    const stay = vs.filter((v) => v.decays === undefined);
    const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rng() * xs.length)];
    const picked: Variant[] = [];
    if (i === 0) {
      const a = pick(solid(fast)) ?? pick(vs);
      if (a !== undefined) picked.push(a);
      const s = pick(solid(stay.filter((v) => !picked.includes(v))));
      if (s !== undefined) picked.push(s);
    } else {
      // Späte Ketten liegen abseits: Wege, Bücher, Nachlass, Taverne. Am Tatort wäre der Fall nach drei Spuren gelöst.
      const far = vs.filter((v) => v.place !== "tatort" && v.place !== "leiche");
      const pool = far.length > 0 ? far : vs;
      const b = pick(solid(pool.filter((v) => v.decays === undefined))) ?? pick(pool);
      if (b !== undefined) picked.push(b);
      const c = pick(solid(pool.filter((v) => !picked.includes(v))));
      if (c !== undefined) picked.push(c);
    }
    for (const v of picked) add(f, v, { kind: "crime" }, chainIds[i]!, fits(f));
  });

  // Nebenspuren: jedes Geheimnis eines Beteiligten, das in der Tatnacht lief, hinterlässt eigene echte Spuren.
  const crimeCount = traces.length;
  const chainFeatures = new Set(chosen.map((f) => f.id));
  const secretHolders = suspects.filter((id) => !culprits.includes(id)).map(get).filter((v) => v.secrets.some((s) => !s.exposed && s.severity >= 2));
  const shuffled = [...secretHolders].sort(() => rng() - 0.5);
  let noise = 0;
  for (let round = 0; round < 3 && noise < crimeCount; round++) {
    for (const v of shuffled) {
      if (noise >= crimeCount) break;
      const secret = v.secrets.filter((s) => !s.exposed && s.severity >= 2)[round % v.secrets.length];
      if (secret === undefined) continue;
      const options = features
        .filter((x) => !chainFeatures.has(x.id) && x.test(v) && fits(x).length >= 2)
        .flatMap((f) => f.variants.filter((x) => (hasBody || !x.needsBody) && !laid.has(x)).map((variant) => ({ f, variant })));
      // Nebenspuren liegen bevorzugt am Tatort: billig gefunden, und sie führen woandershin.
      const near = options.filter((x) => x.variant.place === "tatort");
      const from = near.length > 0 && rng() < 0.7 ? near : options;
      // Gerede und Allerweltsmerkmale seltener, sonst ist jede zweite Nebenspur „Am Tresen erzählt einer …“.
      const o = weighted(from, (x) => (1 - 0.65 * common(x.f)) * (past(x.f) ? 0.5 : 1) * (x.variant.kind === "statement" ? 0.4 : 1), rng);
      if (o === undefined) continue;
      const { f, variant } = o;
      add(f, variant, { kind: "secret", person: v.id, secretId: secret.id }, null, fits(f));
      noise++;
    }
  }

  // Totennacht: bei Mord spricht der Tote eine Nacht lang, mit dem, der ihn zuletzt berührt hat.
  if (hasBody && chosen.length > 1) {
    const f = chosen[chosen.length - 1]!;
    traces.push({
      id: `s${traces.length + 1}`,
      kind: "supernatural",
      place: "totennacht",
      text: `Mitten in der Nacht bewegt die Leiche die Lippen. „…${f.whisper ?? f.label}…“, mehr kommt nicht.`,
      reading: `Der Tote meint: ${f.label}.`,
      feature: f.id,
      pointsTo: fits(f),
      source: { kind: "crime" },
      chain: chainIds[chosen.length - 1]!,
      weight: 3,
      decaysAt: at(2, 6),
      decayText: "Die Totennacht ist vorbei.",
      readBy: readersOf(village, askable(f.id, null), victimSet, (cast.seed ^ 0x2ead) + traces.length * 7919),
      forgeable: false,
    });
  }

  // Meldung: was passiert ist, wo, wer es gefunden hat. Höchstens zwei Personen.
  const innocent = suspects.filter((id) => !culprits.includes(id));
  // Wer es meldet, ist ein beliebiger Unschuldiger, keine bevorzugte Ankerfigur: sonst war fast jeder
  // Fall mit dem Pfarrer zuerst (Seb 2026-12-18). Eigener Zufall, damit der Rest des Falls gleich bleibt.
  const finderRng = prng(cast.seed ^ 0xf1d3);
  const finder = innocent.length === 0 ? undefined : get(innocent[Math.floor(finderRng() * innocent.length)]!);
  let report: Report = meldungOf(cast, get, victims, finder);

  const places: Place[] = [...new Set(traces.map((t) => t.place))]
    .concat(["tatort", "taverne"].filter((p) => !traces.some((t) => t.place === p)) as PlaceId[])
    .map((id) => ({ id, ...PLACE_BASE[id], ...(id === "tatort" ? { name: `Tatort: ${report.place}` } : {}) }));

  // Tatzeit: die Meldung sagt, wann es passiert ist; viele Spuren verraten, wann sie entstanden sind.
  // Nebenspuren stammen meist aus einer anderen Stunde der Nacht: so lassen sie sich aussortieren.
  const timed = timeTraces(traces, cast.seed, lead, cast.past?.cases);
  traces.splice(0, traces.length, ...timed.traces);
  report = { ...report, text: `${report.text} ${tatzeitText(timed.hour)}`, hour: timed.hour };

  const chains = chosen.map((f, i) => ({ id: chainIds[i]!, feature: f.id, label: f.label, word: f.whisper ?? f.label, fits: fits(f) }));
  const openCurve = curve(traces, suspects);
  problems.push(...checkEvidence({ report, traces, suspects, chains, culprits, openCurve }));
  return { report, places, traces, suspects, chains, problems, openCurve };
}

const NIGHT = [20, 21, 22, 23, 0, 1, 2, 3, 4, 5] as const;
/** Whether an hour lies in the two-hour window starting at `from`. */
export const inWindow = (from: number, h: number) => (h - from + 24) % 24 < 2;

export function tatzeitText(from: number): string {
  return `Passiert sein muss es in der Nacht, zwischen ${hourText(from)} und ${hourText((from + 2) % 24)}.`;
}

/**
 * Up to here a side trace falls into the hour of the crime by chance or does not tell its hour (the first fifth), by
 * how many cases of the run came before: The first case teaches to sort by the clock, in the last ones the clock helps less.
 */
const BLUR = [0.4, 0.5, 0.55, 0.7, 0.75] as const;

/** The time phrase a reading ends with. */
function timePhrase(t: Trace, h: number): string {
  if (t.kind === "statement") return ` Das soll gegen ${hourText(h)} gewesen sein.`;
  if (t.kind === "body") return ` Passt zu ${hourText(h)}, nicht früher.`;
  return ` Das ist von etwa ${hourText(h)}, ${h === 0 ? "nicht viel davor oder danach" : "eher nicht früher oder später"}.`;
}

/**
 * Gives the traces their hour: crime traces fall into the crime's window (some say nothing), most
 * side traces into another hour of the night, a few by chance into the same. Own random stream.
 * With `lead` (the culprit) no innocent may end up with traces of the crime's hour that weigh as much as his:
 * then a side trace moves to another hour, so that somebody who sorts by the clock is not led astray.
 */
export function timeTraces(traces: readonly Trace[], seed: number, lead?: string, before = 2): { hour: number; traces: Trace[] } {
  const rng = prng(seed ^ 0x70d);
  rng();
  const from = crimeHour(seed);
  const inside = [from, (from + 1) % 24];
  const outside = NIGHT.filter((h) => !inWindow((from + 23) % 24, h) && !inWindow(from, h) && !inWindow((from + 2) % 24, h));
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rng() * xs.length)]!;
  const blur = BLUR[Math.min(before, BLUR.length - 1)]!;
  const out = traces.map((t) => {
    if (t.place === "totennacht") return { ...t, hour: null };
    const r = rng();
    const hour = t.source.kind === "crime" ? (r < 0.25 ? null : pick(inside)) : r < 0.2 ? null : r < blur ? pick(inside) : pick(outside);
    return hour === null ? { ...t, hour } : { ...t, hour, reading: `${t.reading}${timePhrase(t, hour)}` };
  });
  if (lead !== undefined) {
    const counts = (t: Trace) => t.hour == null || inWindow(from, t.hour);
    const load = (id: string) => out.filter((t) => counts(t) && t.pointsTo.includes(id)).reduce((a, t) => a + t.weight / Math.sqrt(t.pointsTo.length), 0);
    for (const id of new Set(out.flatMap((t) => t.pointsTo))) {
      while (id !== lead && load(id) >= load(lead)) {
        const i = out.findIndex((t) => t.source.kind === "secret" && counts(t) && t.pointsTo.includes(id) && !t.pointsTo.includes(lead));
        if (i < 0) break;
        const hour = pick(outside);
        out[i] = { ...traces[i]!, hour, reading: `${traces[i]!.reading}${timePhrase(traces[i]!, hour)}` };
      }
    }
  }
  return { hour: from, traces: out };
}

/** Open suspects after each trace, cheapest first. Only crime traces narrow (noise is a dead end). */
function curve(traces: readonly Trace[], suspects: readonly string[]): number[] {
  let open = new Set(suspects);
  const out: number[] = [];
  for (const t of [...traces].sort((a, b) => costOf(a) - costOf(b))) {
    if (t.source.kind === "crime") open = new Set([...open].filter((x) => t.pointsTo.includes(x)));
    out.push(open.size);
  }
  return out;
}

/** Generator checks from the concept: few facts at the start, slow narrowing, decay, two chains. */
function checkEvidence(e: { report: Report; traces: readonly Trace[]; suspects: readonly string[]; chains: CaseEvidence["chains"]; culprits: readonly string[]; openCurve: readonly number[] }): string[] {
  const out: string[] = [];
  if (e.report.known.length > 2) out.push(`Die Meldung nennt ${e.report.known.length} Personen, erlaubt sind zwei.`);
  const minAfter3 = Math.min(e.suspects.length, 3);
  if (e.openCurve.length >= 3 && e.openCurve[2]! < minAfter3) out.push(`Nach den drei billigsten Spuren sind nur noch ${e.openCurve[2]} Verdächtige offen, verlangt sind ${minAfter3}.`);
  for (const t of e.traces) if (t.pointsTo.length < 2) out.push(`Spur ${t.id} zeigt auf nur eine Person.`);
  for (const c of e.chains) if (c.fits.every((x) => e.culprits.includes(x))) out.push(`Kette ${c.id} allein verrät den Täter.`);
  if (e.chains.length < 2) out.push("Es gibt keine zwei unabhängigen Spurketten.");
  if (!e.traces.some((t) => t.decaysAt !== null && t.decaysAt < at(3, 0))) out.push("Keine Spur verfällt vor dem zweiten Tag.");
  for (const c of e.chains) if (!e.traces.some((t) => t.chain === c.id && t.decaysAt === null)) out.push(`Kette ${c.id} hat keine Spur, die bleibt: wer trödelt, kann den Fall nicht mehr lösen.`);
  const noise = e.traces.filter((t) => t.source.kind === "secret").length;
  const crime = e.traces.filter((t) => t.source.kind === "crime" && t.place !== "totennacht").length;
  if (noise < crime) out.push(`Nur ${noise} Nebenspuren auf ${crime} Täterspuren: das Dorf rauscht zu wenig.`);
  return out;
}

export const placeCost = costOf;
