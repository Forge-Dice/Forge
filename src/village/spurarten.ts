import type { PlaceId, TraceKind } from "./evidence.ts";
import type { Villager } from "./register.ts";

// Spurarten jenseits von Geschlecht, Alter und Lager (Seb 2026-12-18: „bis jetzt war immer nur Mehl,
// ein Schloss und ein Fußabdruck“). Ein Dorf mit 200 Leuten und echten Berufen hinterlässt mehr:
// Haare aus dem Stall, Ruß von der Esse, Tinte an den Fingern, Tau unter den Schritten, ein Tier,
// das hinterherläuft, ein Brief mit einer Anrede, die nur Vertraute benutzen.
// Regel: pro Merkmal jeder Ort höchstens einmal (Merkmal + Ort ist der Schlüssel für spuren.json).

export type Variant = {
  readonly kind: TraceKind;
  readonly place: PlaceId;
  readonly text: string;
  readonly reading: string;
  /** Trade pattern of people who can read it; "contact" for people with supernatural contact; null: speaks for itself. */
  readonly readers: RegExp | "contact" | null;
  readonly decays?: "rain" | "cleaned" | "washed" | "aired";
  readonly weight: number;
  /** Only for crimes with a body. */
  readonly needsBody?: boolean;
};

export type Feature = {
  readonly id: string;
  readonly label: string;
  readonly test: (v: Villager) => boolean;
  readonly variants: readonly Variant[];
  /** Passt auf große Teile des Dorfs (Geschlecht, Alter, Armut …): wird für Ketten und Nebenspuren seltener gewählt. */
  readonly generic?: boolean;
  /** Zwischen besonders und Allerwelt (0 bis 1): Merkmale, die sonst in zu vielen Fällen stehen. */
  readonly common?: number;
  /** Was der Tote in der Totennacht murmelt, ohne den Satz zu Ende zu bringen. */
  readonly whisper?: string;
};

export const gossip = (seen: string): Variant => ({
  kind: "statement",
  place: "taverne",
  text: `Am Tresen erzählt einer, er habe in der Nacht ${seen} gesehen, „nicht weit von da, wo es passiert ist“.`,
  reading: `Gerede. Aber es deckt sich mit dem, was man über ${seen} weiß.`,
  readers: null,
  weight: 1,
});

export const BODY_READERS = /Toten|Bade|Wundarzt|Barbier|Leichen|Arzt/;

/** Berufsgruppen: welche Gewerbe dazugehören (Muster auf `trade`). Je Gruppe 10 bis 26 Leute im Dorf. */
export const TRADE_GROUPS = {
  vieh: /Hirt|Schäfer|Schaf|Stall|Pferde|Gänse|Enten|Esel|Milch|Lämmer|Hütehilfe|Schwein|Altbauer|Kornbäuer|Pflüger|Frettchen|Postillon|Frachtfuhr|Leichenkutscher|Eier/,
  feuer: /Schmied|Kessel|Ofen|Heizer|Schornstein|Ruß|Glaser|Töpfer|Laterne|Lampen|[Bb]äcker|Köchin|Docht|Wachsbild|Mälzer|Brauer|Obstdörr/,
  faden: /[Nn]äher|Putzmach|Spinn|[Ff]lick|Ausbesser|[Ff]lecht|[Bb]inder|Korbmach|Schuster|Kürschner/,
  feder: /[Ss]chreiber|Schulmeister|Telegraf|Postmeister|Briefträger|Pfarrer|[Vv]ermesser|Feldmess|Vorleser|Gouvernante|Druckerin|Kassenwart|Retusch|Schildermal/,
  werk: /Stein|Bruch|Dammmaurer|Lehmstech|Tischler|Wagenbauer|Rahmenmach|Fassbinder|Mühlenbauer|Reetdeck|Bohlenleger|Pfeifenmach/,
  heil: /Arzt|Hebamme|Kranken|Apothek|Kräuter|Bade|Barbier|Totenwäsch|Blutegel|Pfleger|Schönheit/,
  wasser: /Aal|Fisch|Reusen|Schleuse|Wasser|Eisschneid|Wäscher|Enten|Blutegel/,
  blut: /Schlacht|Fleisch|Wurst|Gerber|Kürschner|Rattenf|Fallenst|Frettchen|Vogelf/,
  nacht: /Nachtwächter|Laterne|Lampen|[Bb]äcker|Ofenheizer|Heizer|Strecken|Schranken|Bahnhofswärter|Totengräber|Leichen|Rattenfänger|Fallensteller|Wachtmeister|Glöckner/,
} as const;

const trade = (id: keyof typeof TRADE_GROUPS, label: string, whisper: string, variants: readonly Variant[]): Feature => ({
  id: `trade:${id}`,
  label,
  whisper,
  test: (v) => TRADE_GROUPS[id].test(v.trade),
  variants,
});

const TRADE_FEATURES: readonly Feature[] = [
  trade("vieh", "jemand, der mit Vieh arbeitet", "Stall", [
    { kind: "physical", place: "tatort", text: "An einem Nagel auf Hüfthöhe hängt ein Büschel grober Haare, hell und drahtig.", reading: "Pferdehaar oder Ziege. So was trägt mit sich herum, wer jeden Tag im Stall steht.", readers: /Stall|Pferde|Schäfer|Schafscher|Hirt/, decays: "cleaned", weight: 2 },
    { kind: "physical", place: "weg", text: "Mitten auf dem Weg ein platt getretener Klumpen Mist mit Häcksel, wo sonst kein Vieh lang geht.", reading: "Vom Stiefel abgestreift. Den Mist trägt nur mit, wer gerade aus dem Stall kommt.", readers: /Stall|Pferde|Schäfer|Hirt|Bauer/, weight: 2 },
    { kind: "body", place: "leiche", text: "Wo jemand den Toten am Kragen gepackt hat, riecht der Stoff nach Stall, nach Mist und nassem Stroh.", reading: "Stallgeruch hält sich in den Händen. Wer zugepackt hat, steht täglich beim Vieh.", readers: BODY_READERS, decays: "washed", weight: 2, needsBody: true },
    gossip("jemanden, der nach Stall roch, einen Strick über der Schulter"),
  ]),
  trade("feuer", "jemand, der am Feuer arbeitet", "Ruß", [
    { kind: "physical", place: "tatort", text: "Ein schwarzer, öliger Daumenabdruck, und daneben ein kleines Brandloch, wie von einem Funken.", reading: "Ruß mit Talg, und das Loch von einem Funken, der aus einer Schürze gefallen ist. So sieht aus, wer den ganzen Tag am Feuer steht.", readers: /Schmied|Ofen|Heizer|Schornstein|Kessel|Glaser/, decays: "cleaned", weight: 2 },
    { kind: "physical", place: "weg", text: "Im Gras ein Lappen, steif von Ruß und mit Brandlöchern übersät.", reading: "Ein Fasslappen von Ofen oder Esse. Den hat in der Tasche, wer am Feuer arbeitet.", readers: /Schmied|Ofen|Heizer|Schornstein|Kessel|[Bb]äcker/, weight: 2 },
    { kind: "body", place: "leiche", text: "Am Kragen des Toten ein schwarzer Griff aus Ruß, vier Finger und ein Daumen.", reading: "Eine Hand, die eben noch am Feuer war. Mit so einer Hand geht man nicht aus dem Haus, wenn man nicht muss.", readers: BODY_READERS, decays: "washed", weight: 2, needsBody: true },
    gossip("jemanden mit rußigem Gesicht, wie gerade von der Arbeit"),
  ]),
  trade("faden", "jemand, der mit Nadel, Faden oder Flechtwerk arbeitet", "Faden", [
    { kind: "physical", place: "tatort", text: "An einem Splitter hängt ein Faden, sauber abgebissen, mit einem flachen, festen Knoten.", reading: "Ein Weberknoten. Den knüpft ohne Hinsehen, wer mit Faden oder Binsen sein Brot verdient.", readers: /[Nn]äher|Putzmach|Spinn|[Ff]lick|[Ff]lecht|Korbmach/, decays: "cleaned", weight: 2 },
    { kind: "physical", place: "weg", text: "Am Zaun ist in der Nacht ein Riss geflickt worden, mit sehr kleinen, sehr geraden Stichen.", reading: "Wer im Dunkeln so näht, macht das jeden Tag.", readers: /[Nn]äher|Putzmach|[Ff]lick|Ausbesser|Schuster/, weight: 2 },
    { kind: "physical", place: "nachlass", text: "Zwischen den Sachen des Opfers ein Fingerhut, der nicht ihm gehört, an der Kuppe durchgescheuert.", reading: "Ein Arbeitsfingerhut, jahrelang benutzt. Der gehört jemandem, der damit sein Geld verdient.", readers: /[Nn]äher|Putzmach|Spinn|[Ff]lick|Ausbesser/, weight: 3 },
    gossip("jemanden, der noch im Gehen an einem Faden zupfte"),
  ]),
  trade("feder", "jemand, der jeden Tag schreibt", "Tinte", [
    { kind: "physical", place: "tatort", text: "Ein blauschwarzer Fleck, verwischt, wie von einem Finger, der in Tinte war.", reading: "Eisengallustinte, die geht nicht ab. So sehen die Finger von Leuten aus, die jeden Tag schreiben.", readers: /[Ss]chreiber|Schulmeister|Post|Telegraf|Abschreib/, decays: "cleaned", weight: 2 },
    { kind: "document", place: "weg", text: "Im Graben ein abgebrochener Federkiel, frisch angespitzt.", reading: "Mit dem Messer zugeschnitten, nicht gekauft. Das macht, wer viel schreibt.", readers: /[Ss]chreiber|Schulmeister|Post|Abschreib/, weight: 2 },
    { kind: "document", place: "nachlass", text: "Ein Brief an das Opfer in einer Hand, die nicht zittert: gerade Zeilen, saubere Bögen, kein Klecks, keine Unterschrift.", reading: "Das schreibt, wer jeden Tag die Feder führt. Wer selten schreibt, malt die Buchstaben.", readers: /[Ss]chreiber|Schulmeister|Post|Abschreib|Pfarrer/, weight: 3 },
    gossip("jemanden mit Tinte an den Fingern"),
  ]),
  trade("werk", "jemand, der mit Stein oder Holz arbeitet", "Staub", [
    { kind: "physical", place: "tatort", text: "Grauer, feiner Staub in einer Linie, dazwischen ein heller Span.", reading: "Steinstaub und Hobelspan, aus den Kleiderfalten geschüttelt. Das tragen Leute mit sich, die mit Meißel oder Hobel arbeiten.", readers: /Stein|Tischler|Wagenbauer|Bruch|Mühlenbauer/, decays: "cleaned", weight: 2 },
    { kind: "physical", place: "weg", text: "Am Weg liegt ein Keil aus Hartholz, abgegriffen, mit Schlagspuren am Kopf.", reading: "Ein Werkzeugkeil. Den hat in der Tasche, wer Steine spaltet oder Balken setzt.", readers: /Stein|Tischler|Wagenbauer|Bruch|Mühlenbauer|Fassbinder/, weight: 2 },
    gossip("jemanden mit Staub im Haar, wie aus dem Bruch oder der Werkstatt"),
  ]),
  trade("heil", "jemand, der heilt oder pflegt", "Kampfer", [
    { kind: "physical", place: "tatort", text: "Ganz schwach riecht es nach Kampfer und Essig.", reading: "So riechen Krankenstuben. Wer das an sich hat, pflegt oder heilt.", readers: /Arzt|Hebamme|Kranken|Apothek|Bade/, decays: "aired", weight: 2 },
    { kind: "body", place: "leiche", text: "Am Handgelenk des Toten zwei blasse Druckstellen, genau dort, wo man den Puls sucht.", reading: "Jemand hat nachgesehen, ob es vorbei ist, und wusste, wo man greift. Das hat er gelernt.", readers: BODY_READERS, decays: "washed", weight: 3, needsBody: true },
    { kind: "physical", place: "weg", text: "Am Weg ein Streifen Leinen, gerollt wie ein Verband, mit einem flachen Knoten am Ende.", reading: "Verbandsleinen, und richtig gewickelt. Das trägt bei sich, wer Kranke versorgt.", readers: /Arzt|Hebamme|Kranken|Apothek|Bade|Barbier/, weight: 2 },
    gossip("jemanden mit einer Tasche, wie sie die Leute tragen, die zu Kranken gehen"),
  ]),
  trade("wasser", "jemand, der am Wasser arbeitet", "Wasser", [
    { kind: "physical", place: "tatort", text: "Ein paar silbrige Schuppen, angetrocknet, wo kein Fisch hingehört.", reading: "Fischschuppen. Die kleben an jedem, der Reusen leert oder am Wasser schafft.", readers: /Aal|Fisch|Reusen|Schleuse/, decays: "cleaned", weight: 2 },
    { kind: "physical", place: "weg", text: "Am Weg ein nasses Seil mit einem Knoten, der sich unter Zug von selbst fester zieht.", reading: "Ein Fischerknoten. Den macht, wer am Wasser arbeitet, ohne nachzudenken.", readers: /Aal|Fisch|Reusen|Schleuse|Wäscher/, weight: 2 },
    gossip("jemanden, der tropfnass war, als käme er geradewegs vom Wasser"),
  ]),
  trade("blut", "jemand, der schlachtet, jagt oder Felle macht", "Blut", [
    { kind: "physical", place: "tatort", text: "Es hängt ein süßlicher, schwerer Geruch in der Luft, nach Lohe und altem Blut.", reading: "So riechen Schlachthaus und Gerberei. Das wäscht man nicht in einer Nacht ab.", readers: /Schlacht|Fleisch|Gerber|Kürschner|Fallenst/, decays: "aired", weight: 2 },
    { kind: "body", place: "leiche", text: "Der Schnitt ist kurz und tief, an genau der Stelle, wo man ein Tier absticht.", reading: "Wer so schneidet, hat es an Tieren gelernt.", readers: BODY_READERS, decays: "washed", weight: 3, needsBody: true },
    { kind: "physical", place: "weg", text: "Am Wegrand eine Schlinge aus Draht, frisch ausgelegt, sauber verankert.", reading: "Eine Fallenschlinge, fachkundig gelegt. Wer das kann, jagt oder fängt.", readers: /Fallenst|Rattenf|Vogelf|Frettchen/, weight: 2 },
    gossip("jemanden mit einer blutigen Schürze unter dem Mantel"),
  ]),
  trade("nacht", "jemand, der nachts arbeitet", "Dienst", [
    { kind: "physical", place: "tatort", text: "Unter den Schritten ist das Gras trocken, rundherum liegt Tau.", reading: "Wer hier stand, kam vor dem Tau und ging erst danach: zwischen zwei und vier. Um die Zeit ist nur auf, wer nachts arbeitet.", readers: /Nachtwächter|Glöckner|Wachtmeister|Fallenst|Schäfer/, decays: "rain", weight: 2 },
    { kind: "physical", place: "weg", text: "Am Wegrand steht eine Laterne mit Blende, die Kerze bis auf den Stumpf heruntergebrannt.", reading: "Eine Dienstlaterne, wie sie Leute im Nachtdienst tragen. Die brennt, wenn sonst keiner draußen ist.", readers: /Nachtwächter|Laterne|Lampen|Wachtmeister/, weight: 2 },
    gossip("jemanden auf seiner Nachtrunde, aber weit weg von seinem Weg"),
  ]),
];

const animal = (v: Villager) => v.heartpieces.some((h) => h.kind === "animal");
const closeTo = (ids: ReadonlySet<string>, victims: readonly Villager[], kinds: readonly string[]) => (v: Villager) =>
  v.bonds.some((b) => kinds.includes(b.kind) && ids.has(b.to)) || victims.some((x) => x.bonds.some((b) => kinds.includes(b.kind) && b.to === v.id));

/** Merkmale, die nicht vom Opfer abhängen. */
export const MORE_KINDS: readonly Feature[] = [
  ...TRADE_FEATURES,
  {
    id: "wealth:poor",
    label: "jemand Armes",
    generic: true,
    whisper: "arm",
    test: (v) => v.wealth === "poor",
    variants: [
      { kind: "physical", place: "tatort", text: "Ein Abdruck mit einem Loch in der Sohle, das mit etwas Weichem gestopft ist.", reading: "Die Sohle ist durch und mit Zeitung gestopft. Das trägt, wer sich keinen Schuster leisten kann.", readers: null, decays: "rain", weight: 1 },
      { kind: "physical", place: "weg", text: "Am Weg ein Stück Brotrinde, sorgfältig in ein Tuch geknotet und dann doch verloren.", reading: "So hebt sich Brot nur auf, wer nicht weiß, wovon er morgen isst.", readers: null, weight: 1 },
      gossip("jemanden in geflickten Sachen, barfuß trotz der Kälte"),
    ],
  },
  {
    id: "wealth:better",
    label: "jemand, der nicht arm ist",
    generic: true,
    whisper: "Silber",
    test: (v) => v.wealth === "modest" || v.wealth === "rich",
    variants: [
      { kind: "physical", place: "tatort", text: "Zwischen zwei Ritzen steckt eine Silbermünze, und nicht die kleinste.", reading: "Wer hier Silber verliert und nicht danach sucht, hat genug davon.", readers: null, decays: "cleaned", weight: 2 },
      { kind: "document", place: "nachlass", text: "Bei den Sachen des Opfers ein Schuldschein über eine Summe, die kaum einer im Dorf aufbringt, quittiert, ohne Namen.", reading: "Wer so eine Summe zurückzahlt, hat Geld im Rücken.", readers: /Krämer|[Ss]chreiber|Postmeister|Kassenwart/, weight: 2 },
      gossip("jemanden in einem Mantel, der mehr gekostet hat als ein Schwein"),
    ],
  },
  {
    id: "has:pet",
    common: 0.6,
    label: "jemand mit einem Tier, an dem er hängt",
    whisper: "das Tier",
    test: animal,
    variants: [
      { kind: "physical", place: "tatort", text: "Neben den Schuhabdrücken kleine Tierspuren, die ihnen folgen, Schritt für Schritt.", reading: "Ein Tier, das seinem Menschen nachläuft. Das tut es nur bei dem, an dem es hängt.", readers: null, decays: "rain", weight: 2 },
      { kind: "physical", place: "weg", text: "Am Weg ein paar Tierhaare und eine kleine Feder, die nicht zusammengehören, beides an einem Fetzen Stoff.", reading: "Von einer Jacke, in der ein Tier getragen wird. Wer so herumläuft, hat eins, an dem er hängt.", readers: /Stall|Hirt|Schäfer|Frettchen|Vogel|Rattenf|Tauben/, weight: 2 },
      gossip("jemanden, dem ein Tier hinterherlief"),
    ],
  },
];

/** Merkmale, die vom Opfer abhängen: wer ihm nah stand, wer mit ihm etwas ausgeheckt hat. */
export function victimKinds(victims: readonly Villager[]): Feature[] {
  if (victims.length === 0) return [];
  const ids = new Set(victims.map((v) => v.id as string));
  return [
    {
      id: "motive:close",
      label: "jemand, der dem Opfer nahestand",
      whisper: "ausgerechnet du",
      test: closeTo(ids, victims, ["family", "love", "loyalty"]),
      variants: [
        { kind: "physical", place: "tatort", text: "Nichts ist aufgebrochen, nichts umgeworfen. Wer da war, wurde nicht gefürchtet.", reading: "Das Opfer kannte seinen Besuch und hat nichts befürchtet. So nah kommt nur, wer zur Familie gehört oder ihm nahesteht.", readers: null, decays: "cleaned", weight: 2 },
        { kind: "document", place: "nachlass", text: "Ein Brief an das Opfer, mit einer Anrede, die nur Vertraute benutzen, und ohne Unterschrift.", reading: "Wer so schreibt, stand dem Opfer nah.", readers: null, weight: 2 },
        gossip("jemanden aus dem engsten Kreis des Opfers, wie er nachts vor dessen Tür stritt"),
      ],
    },
    {
      id: "motive:complicity",
      label: "jemand, der mit dem Opfer etwas ausgeheckt hatte",
      whisper: "unsere Sache",
      test: closeTo(ids, victims, ["complicity"]),
      variants: [
        { kind: "document", place: "nachlass", text: "Eine Liste mit Zeichen statt Wörtern, darin zwei verschiedene Handschriften.", reading: "Eine Abmachung zwischen zweien, verschlüsselt. Wer die andere Hand ist, steckte mit dem Opfer in etwas drin.", readers: null, weight: 3 },
        { kind: "physical", place: "weg", text: "In einer hohlen Weide am Weg ein Versteck, frisch leer geräumt.", reading: "Ein Versteck, das zwei benutzt haben. Jemand hat geholt, was nur die beiden kannten.", readers: null, weight: 2 },
        gossip("jemanden, mit dem das Opfer immer die Köpfe zusammensteckte"),
      ],
    },
  ];
}
