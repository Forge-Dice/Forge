import { parseVillage, type VillageInput, type VillageState } from "./register.ts";

// Hagsend, Moordorf am Ende einer stillgelegten Bahnlinie. Inhalt aus den Dokumenten
// "Dorfregeln für Nebelakten 2" und "Hagsend: Kernfiguren, Runde 1". Diese Datei ist nur die
// Übertragung ins Register: Änderungen an Figuren zuerst im Dokument, dann hier.

type Person = Omit<VillageInput["villagers"][number], "trust" | "memories" | "rumoursHeard" | "status" | "id"> & {
  readonly slug: string;
};

/** Start trust: suspicious towards the investigator, hate for feuds, loyalty for the protected. */
const INVESTIGATOR_START = -30;
const FEUD_TRUST = -80;
const PROTECT_TRUST = 70;

function villager(p: Person): VillageInput["villagers"][number] {
  const { slug, ...rest } = p;
  const villagers: Record<string, number> = {};
  for (const f of p.feuds) villagers[f.with] = FEUD_TRUST;
  for (const q of p.protects) villagers[q.who] = PROTECT_TRUST;
  return { id: `villager:${slug}`, status: "alive", ...rest, trust: { investigator: INVESTIGATOR_START, villagers }, memories: [], rumoursHeard: [] };
}

const V = {
  reuben: "villager:reuben-dunnage",
  winifred: "villager:winifred-gall",
  hosea: "villager:hosea-vantry",
  edith: "villager:edith-scrope",
  cuthbert: "villager:cuthbert-marl",
  ezekiel: "villager:ezekiel-rush",
  thomasin: "villager:thomasin-bettany",
  hamish: "villager:hamish-crowle",
  jonah: "villager:jonah-crowle",
  prudence: "villager:prudence-crowle",
  reynard: "villager:reynard-bettany",
} as const;

const F = {
  kirchspiel: "faction:kirchspiel",
  muehle: "faction:muehle",
  moorleute: "faction:moorleute",
  bahnleute: "faction:bahnleute",
} as const;

const PEOPLE: readonly Person[] = [
  // ---------- Ankerfiguren: nie Täter, aber Lügner mit Geheimnissen ----------
  {
    slug: "reuben-dunnage",
    tier: "anchor",
    name: "Reuben Dunnage",
    sex: "m",
    age: 54,
    trade: "Wachtmeister",
    home: "Wachstube",
    faction: F.kirchspiel,
    secrets: [
      { id: "bestechung", text: "Nahm vor neun Jahren Geld von Hamish Crowle und ließ dessen Bruder Jonah hängen, obwohl Ezekiel Rush ihm ein Alibi für Jonah geben wollte.", severity: 5, knownBy: [V.hamish, V.ezekiel], exposed: false },
      { id: "winifred", text: "Liebt seit zwanzig Jahren die Wirtin Winifred Gall.", severity: 2, knownBy: [], exposed: false },
    ],
    standingLie: { claim: "Der Fall Crowle war sauber. Er hat gestanden.", protects: "bestechung" },
    quirks: [{ text: "Bewahrt den Strick jeder Hinrichtung nummeriert in der Wachstube auf. Es sind neun. Nagel Nummer zehn ist schon eingeschlagen.", behaviour: "Droht mit Nagel zehn, sobald ihm jemand Arbeit macht. Die Stricke sind Beweisstücke für jeden alten Fall." }],
    voice: { syntax: "Protokollsprache", favouriteWord: "Vermerkt.", tic: "Sagt nach jeder Antwort „Vermerkt.“", addressesInvestigatorAs: "Sie (duzt niemanden)", sampleLines: ["Name, Herkunft, Grund des Aufenthalts. In dieser Reihenfolge. Vermerkt.", "Nagel zehn ist für den Nächsten, der mir Arbeit macht. Arbeitest du gerade an etwas?"] },
    pressureResponse: "rage",
    pressureText: "Wut, dann Amtsgewalt: Arrest, Hausverbot, Nachtwache vor deiner Tür.",
    patience: 4,
    capableOf: ["murder", "blackmail"],
    hasKilled: false,
    supernatural: "believer",
    feuds: [{ with: V.ezekiel, cause: "Ezekiel will seine Aussage zu Jonah Crowle immer noch machen." }],
    protects: [{ who: V.winifred, why: "Er liebt sie seit zwanzig Jahren und kommt immer, wenn sie ruft." }],
  },
  {
    slug: "winifred-gall",
    tier: "anchor",
    name: "Winifred Gall",
    sex: "f",
    age: 47,
    trade: "Wirtin „Zum Ersoffenen Hund“",
    home: "Taverne „Zum Ersoffenen Hund“",
    faction: F.muehle,
    secrets: [
      { id: "moorgin", text: "Streckt den Gin mit Moorwasser, damit Gäste vergessen, was sie ihr erzählt haben, und verkauft das Gehörte an Hamish Crowle.", severity: 4, knownBy: [V.hamish], exposed: false },
      { id: "brief", text: "Hat Jonah Crowles letzten Brief nie zugestellt.", severity: 3, knownBy: [], exposed: false },
    ],
    standingLie: { claim: "Ich hör nicht zu. Ich zapf.", protects: "moorgin" },
    quirks: [{ text: "Niemand hat sie in zwanzig Jahren sitzen sehen. Auch nicht bei der Beerdigung ihres Sohnes.", behaviour: "Bleibt in jedem Gespräch stehen; wer sie zum Sitzen bringt, bringt sie aus dem Takt." }],
    voice: { syntax: "Trocken und kurz", favouriteWord: "Kundschaft", tic: "Rechnet alles in Gläsern.", addressesInvestigatorAs: "Kundschaft", sampleLines: ["Setz dich. Ich nicht. Gin oder Ale, beides schmeckt nach Moor.", "Weißt du noch, was du mir gestern erzählt hast? Nein? Dann war’s auch nicht wichtig."] },
    pressureResponse: "attack",
    pressureText: "Ruft den Wachtmeister, der immer kommt.",
    patience: 3,
    capableOf: ["poison", "blackmail"],
    hasKilled: false,
    supernatural: "contact",
    feuds: [{ with: V.hosea, cause: "Der Pfarrer ist ihr Konkurrent im Geheimnishandel." }],
    protects: [{ who: V.reuben, why: "Er kommt immer, wenn sie ruft." }],
  },
  {
    slug: "hosea-vantry",
    tier: "anchor",
    name: "Hosea Vantry",
    sex: "m",
    age: 66,
    trade: "Pfarrer",
    home: "Pfarrhaus an der Kirche",
    faction: F.kirchspiel,
    secrets: [
      { id: "moormesse", text: "Glaubt nicht mehr an Gott, sondern an das Moor, und hält bei Neumond eine Messe am Moorrand.", severity: 5, knownBy: [V.thomasin], exposed: false },
      { id: "beichtverkauf", text: "Verkauft Beichten an Hamish Crowle, darunter die von Edith Scrope.", severity: 4, knownBy: [V.hamish, V.edith], exposed: false },
    ],
    standingLie: { claim: "Das Beichtgeheimnis ist mir heilig.", protects: "beichtverkauf" },
    quirks: [{ text: "Führt eine Strichliste über jede Lüge, die er im Dorf hört, und liest sonntags die Zahlen vor, ohne Namen.", behaviour: "Sagt seine Standardlüge nur draußen vor der Kirche, nie drinnen, weil er dort bluten würde. Seine Strichliste verrät, wer gelogen hat." }],
    voice: { syntax: "Sanft", favouriteWord: "mein Kind", tic: "Zitiert Bibelverse, die es nicht gibt.", addressesInvestigatorAs: "mein Kind", sampleLines: ["Gott hört zu, mein Kind. Ich auch. Nur einer von uns schreibt mit.", "Steht im zweiten Buch der Ertrunkenen: Was das Moor nimmt, zählt es nicht."] },
    pressureResponse: "break_down",
    pressureText: "Bricht zusammen und gesteht die kleinere Sünde, um die größere zu verstecken.",
    patience: 6,
    capableOf: ["blackmail", "curse"],
    hasKilled: false,
    supernatural: "contact",
    feuds: [{ with: V.edith, cause: "Sie weiß, dass er ihre Beichte verkauft hat." }],
    protects: [{ who: V.thomasin, why: "Sie hört das Moor." }],
  },
  // ---------- Weitere Kernfiguren: Täter, Opfer oder Zeuge ----------
  {
    slug: "edith-scrope",
    tier: "core",
    name: "Edith Scrope",
    sex: "f",
    age: 61,
    trade: "Totenwäscherin",
    home: "Haus mit Apfelbaum am Friedhof",
    faction: F.kirchspiel,
    secrets: [
      { id: "apfelbaum", text: "Hat ihren Mann nach dreißig Jahren Prügel erschlagen. Er liegt unter ihrem Apfelbaum.", severity: 5, knownBy: [V.cuthbert, V.hosea, V.hamish], exposed: false },
      { id: "totengespraeche", text: "Spricht nach dem dritten Gesetz mit jedem Toten in seiner Todesnacht und weiß über jeden Tod mehr als alle anderen.", severity: 3, knownBy: [], exposed: false },
    ],
    standingLie: { claim: "Mein Mann ist auf See geblieben.", protects: "apfelbaum" },
    quirks: [{ text: "Kocht jedem Toten seine Lieblingssuppe und isst sie selbst, „damit nichts verkommt“.", behaviour: "Bietet unter Druck Suppe an. Die Suppe ist mit Moorwasser gekocht." }],
    voice: { syntax: "Lebende nur mit Nachnamen, Tote mit Kosenamen", favouriteWord: "mein Schätzchen", tic: "Redet Tote mit „mein Schätzchen“ an.", addressesInvestigatorAs: "mit Nachnamen", sampleLines: ["Die Toten erzählen mir mehr als du. Und sie riechen ehrlicher.", "Setz dich. Graupensuppe. Die mochte der Schmied. Der braucht sie nicht mehr."] },
    pressureResponse: "attack",
    pressureText: "Wird freundlich und bietet Suppe an. Die Suppe ist mit Moorwasser gekocht.",
    patience: 5,
    capableOf: ["murder"],
    hasKilled: true,
    supernatural: "contact",
    feuds: [{ with: V.hosea, cause: "Der Pfarrer hat ihre Beichte verkauft." }],
    protects: [{ who: V.cuthbert, why: "Er hat das Loch unter dem Apfelbaum gegraben." }],
  },
  {
    slug: "cuthbert-marl",
    tier: "core",
    name: "Cuthbert Marl",
    sex: "m",
    age: 38,
    trade: "Totengräber",
    home: "Friedhof mit Leichenhalle",
    faction: F.bahnleute,
    secrets: [
      { id: "ringe", text: "Zieht den Toten Ringe und Goldzähne ab.", severity: 3, knownBy: [V.edith], exposed: false },
      { id: "kaeuferliste", text: "Verkauft Haar und Nägel der Toten an jeden, der zahlt. Jeder Fluch in Hagsend geht durch seine Hände, und er führt eine Liste der Käufer.", severity: 5, knownBy: [], exposed: false },
    ],
    standingLie: { claim: "Ich hab nur die Schaufel angefasst.", protects: "ringe" },
    quirks: [{ text: "Summt Wiegenlieder, aber nur an leeren Gräbern. An vollen schweigt er.", behaviour: "Sein Summen verrät, welches Grab leer ist, auch wenn es voll sein müsste." }],
    voice: { syntax: "Stotternd höflich", favouriteWord: "Entschuldigung", tic: "Entschuldigt sich für alles, außer für das, was er tut.", addressesInvestigatorAs: "Sie", sampleLines: ["Entschuldigung. Entschuldigung. Das Grab da hinten ist noch frei. Nur so als Hinweis.", "Haare wachsen nach dem Tod weiter, wussten Sie das? Irgendwer muss sie ja schneiden."] },
    pressureResponse: "flee",
    pressureText: "Flieht ins Moor und kommt nach zwei Tagen ohne Erinnerung zurück.",
    patience: 5,
    capableOf: ["theft", "curse", "murder"],
    hasKilled: false,
    supernatural: "contact",
    feuds: [{ with: V.reuben, cause: "Der Wachtmeister hat ihn einmal eine Woche in Ketten gelegt." }],
    protects: [{ who: V.edith, why: "Er hat das Loch unter dem Apfelbaum gegraben." }],
  },
  {
    slug: "ezekiel-rush",
    tier: "core",
    name: "Ezekiel Rush",
    sex: "m",
    age: 70,
    trade: "Bahnhofswärter",
    home: "Bahnhof Hagsend",
    faction: F.bahnleute,
    secrets: [
      { id: "weiche", text: "Hat in der Unglücksnacht betrunken die Weiche falsch gestellt. Der Zug fuhr ins Moor, 31 Tote.", severity: 5, knownBy: [], exposed: false },
      { id: "fahrkarten", text: "Verkauft bei jedem Neumond eine Fahrkarte für den Nachtzug und sucht selbst aus, wer eine bekommt.", severity: 5, knownBy: [], exposed: false },
    ],
    standingLie: { claim: "Das Signal stand auf Rot. Der Lokführer war betrunken.", protects: "weiche" },
    quirks: [{ text: "Antwortet nur in Uhrzeiten nach Fahrplan.", behaviour: "Seine Zeiten stimmen immer, aber er lässt Zeiten weg. Die Lücke ist der Hinweis." }],
    voice: { syntax: "Uhrzeit, dann ein halber Satz", favouriteWord: "Gleis eins", tic: "Stempelt beim Reden Fahrkarten.", addressesInvestigatorAs: "", sampleLines: ["0:14, Gleis eins. Einfache Fahrt. Rückfahrkarten führen wir nicht.", "22:50, Crowle der Jüngere auf Bahnsteig zwei. Vor neun Jahren. Hat keiner aufgeschrieben."] },
    pressureResponse: "attack",
    pressureText: "Bietet dir eine Fahrkarte an.",
    patience: 8,
    capableOf: ["murder"],
    hasKilled: false,
    supernatural: "afflicted",
    feuds: [{ with: V.reuben, cause: "Der Wachtmeister hat seine Aussage zu Jonah Crowle nie aufgeschrieben." }],
    protects: [{ who: V.thomasin, why: "Ihr Vater starb im Zug. Er legt ihr jeden Monat anonym Geld vor die Tür." }],
  },
  {
    slug: "thomasin-bettany",
    tier: "core",
    name: "Thomasin Bettany",
    sex: "f",
    age: 29,
    trade: "Torfstecherin",
    home: "Hütte am Moorrand",
    faction: F.moorleute,
    secrets: [
      { id: "reynard", text: "Rief den Namen ihres toten Vaters ins Moor und schuldete dem Moor danach einen Menschen. Sie bezahlte mit ihrem Mann Reynard.", severity: 5, knownBy: [V.hosea], exposed: false },
      { id: "neumondmesse", text: "Leitet die Neumondmesse, zu der der Pfarrer kommt.", severity: 4, knownBy: [V.hosea], exposed: false },
    ],
    standingLie: { claim: "Reynard ist in die Stadt. Arbeit in der Fabrik.", protects: "reynard" },
    quirks: [{ text: "Ist mit einer zweitausend Jahre alten Moorleiche verheiratet, die in ihrer Hütte im Sessel sitzt. Sie deckt ihm abends den Tisch.", behaviour: "Wer die Moorleiche anfasst oder beleidigt, bekommt den Torfspaten zu spüren." }],
    voice: { syntax: "Nennt das Moor „er“", favouriteWord: "Er hört zu", tic: "Lacht an falschen Stellen.", addressesInvestigatorAs: "", sampleLines: ["Mein Mann ist zweitausend Jahre alt und hat noch nie die Hand gegen mich erhoben. Sag das mal über deinen.", "Ruf hier draußen keinen Namen. Nicht mal deinen."] },
    pressureResponse: "attack",
    pressureText: "Greift mit dem Torfspaten an.",
    patience: 3,
    capableOf: ["murder"],
    hasKilled: true,
    supernatural: "contact",
    feuds: [{ with: V.hamish, cause: "Sein Damm hat die Torfstiche ihrer Familie ertränkt." }],
    protects: [{ who: V.hosea, why: "Er kommt zu ihrer Neumondmesse." }],
  },
  {
    slug: "hamish-crowle",
    tier: "core",
    name: "Hamish Crowle",
    sex: "m",
    age: 58,
    trade: "Müller",
    home: "Wassermühle",
    faction: F.muehle,
    secrets: [
      { id: "magd", text: "Hat vor neun Jahren eine Magd erschlagen und die Tat seinem Bruder Jonah angehängt. Er bezahlte Dunnage, Jonah wurde gehenkt.", severity: 5, knownBy: [V.reuben], exposed: false },
      { id: "beichtkauf", text: "Kauft Beichten vom Pfarrer und Gerede von der Wirtin und hält damit das Dorf in der Hand.", severity: 4, knownBy: [V.hosea, V.winifred], exposed: false },
    ],
    standingLie: { claim: "Jonah war krank im Kopf. Ich hab für ihn gebetet.", protects: "magd" },
    quirks: [{ text: "Trägt eine Feinwaage bei sich und wiegt alles: Brot, Münzen, Briefe, einmal einen abgeschnittenen Finger.", behaviour: "Zahlt für Auskünfte in Mehl, nach Gewicht. Wer von ihm Mehl hat, hat ihm etwas verkauft." }],
    voice: { syntax: "Feilscht bei allem, auch beim Beileid", favouriteWord: "Was wiegt das?", tic: "Wiegt beim Reden etwas ab.", addressesInvestigatorAs: "Fremder", sampleLines: ["Zwei Pfund Mehl für einen Namen. Drei, wenn er falsch ist und trotzdem hängt.", "Mein Bruder hat gestanden, Fremder. In der Kirche. Und er hat nicht geblutet."] },
    pressureResponse: "attack",
    pressureText: "Erst Bestechung, dann lässt er dich von Dunnage verhaften, dann schickt er nachts jemanden.",
    patience: 5,
    capableOf: ["murder", "blackmail", "arson"],
    hasKilled: true,
    supernatural: "none",
    feuds: [{ with: V.thomasin, cause: "Die Moorleute wollen seinen Damm einreißen, und sie führt sie an." }],
    protects: [{ who: V.prudence, why: "Seine Tochter stiehlt bei den Bahnleuten." }],
  },
];

export const HAGSEND_INPUT: VillageInput = {
  name: "Hagsend",
  description:
    "Moordorf am Ende einer stillgelegten Bahnlinie. Kern mit Kirche, Taverne, Markt und Wachstube; Umland mit Torfstecherei, Wassermühle, verfallenem Kloster, drei Einzelhöfen, Friedhof mit Leichenhalle und Steinbruch.",
  villagers: PEOPLE.map(villager),
  pendingPeople: [
    { id: V.jonah, name: "Jonah Crowle", note: "Vor neun Jahren für die Magd gehenkt, die sein Bruder Hamish erschlagen hat." },
    { id: V.prudence, name: "Prudence Crowle", note: "Hamishs Tochter, stiehlt bei den Bahnleuten. Kommt in Runde 2." },
    { id: V.reynard, name: "Reynard Bettany", note: "Vom Moor geholt; Thomasin behauptet, er arbeite in der Stadt." },
  ],
  factions: [
    { id: F.kirchspiel, name: "Kirchspiel", members: "Alteingesessene um Pfarrer und Kirche", believes: "An Ordnung, Beichte und dass der Herr Hagsend vergessen hat", hates: F.moorleute, hatesWhy: "Die Moorleute opfern dem Moor." },
    { id: F.muehle, name: "Mühle", members: "Wer Land, Arbeit oder Schulden bei der Familie Crowle hat", believes: "An Geld und Gewicht", hates: F.bahnleute, hatesWhy: "Die Bahnleute zahlen nichts und gehen nicht." },
    { id: F.moorleute, name: "Moorleute", members: "Torfstecher und Hütten am Moorrand", believes: "An das Moor, das nimmt und gibt", hates: F.muehle, hatesWhy: "Der Damm der Mühle hat das halbe Moor ertränkt." },
    { id: F.bahnleute, name: "Bahnleute", members: "Reste der Bahngesellschaft seit dem Unglück vor 12 Jahren", believes: "An gar nichts mehr", hates: F.kirchspiel, hatesWhy: "Das Kirchspiel gibt ihnen die Schuld am Unglück." },
  ],
  laws: [
    { id: "law:moorwasser", title: "Moorwasser lässt vergessen.", text: "Wer einen Schluck trinkt, vergisst die letzte Stunde. Wer viel trinkt, vergisst Gesichter." },
    { id: "law:kirchenblut", title: "In der Kirche blutet die Lüge.", text: "Wer dort laut lügt, bekommt Nasenbluten. Deshalb ist die Beichte in Hagsend wahr, und deshalb ist sie so viel wert." },
    { id: "law:totennacht", title: "Tote sprechen eine Nacht lang.", text: "Aber nur mit dem, der sie zuletzt berührt hat." },
    { id: "law:nachtzug", title: "Der Nachtzug kommt bei Neumond um 0:14.", text: "Wer einsteigt, kommt nicht zurück. Wer ihn ruft, muss jemanden mitschicken." },
    { id: "law:fluchkoerper", title: "Ein Fluch braucht etwas vom Körper.", text: "Haar, Zahn, Blut oder Nagel. Ohne das ist es nur ein Gebet mit schlechter Laune." },
    { id: "law:moorname", title: "Wer im Moor einen Namen ruft, schuldet dem Moor einen Menschen.", text: "Das Moor holt sich die Schuld irgendwann, nicht unbedingt beim Rufer." },
  ],
  history: [],
};

/** The village as it stands before the first case. */
export function hagsend(): VillageState {
  return parseVillage(HAGSEND_INPUT);
}
