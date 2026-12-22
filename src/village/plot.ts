import { prng } from "./register.ts";

// Die Hauptakte: der rote Faden durch die fünf Fälle eines Runs. Der Seed wählt eine der fünf
// Sekten als Drahtzieher. In jedem Fall vor dem letzten liegt ein Bruchstück, das nichts mit dem
// eigenen Fall zu tun hat (an einem festen Ort des Falls). Wer genug Bruchstücke hat, meldet dem
// Kreisrichter den Drahtzieher. Nach dem letzten Fall, bei Neumond, kommt das Finale. Es wird
// gespielt (finale.ts); hier stehen der Plan, die Bruchstücke und die Texte der Nacht.
// Platzhalter: {Name} ist, um wen es heute geht, {M} ein Mitglied der Sekte, das man anspricht.

export type Plot = {
  readonly sect: string;
  /** Case index (1-based) and the number of cases of the run. */
  readonly caseIndex: number;
  readonly cases: number;
};

export const PLOT_SECTS = ["sect:fahrgaeste", "sect:schlammgemeinde", "sect:haarbund", "sect:waage", "sect:witwenwache"] as const;

/** The mastermind of a run: fixed per seed. */
export const plotSectOf = (seed: number): string => PLOT_SECTS[Math.floor(prng(seed ^ 0x9a7) () * PLOT_SECTS.length)]!;

/** What the run is after, one line per sect (shown once the plot is understood). */
export const PLAN: Readonly<Record<string, string>> = {
  "sect:fahrgaeste": "Den Nachtzug voll machen. Um 0:14 auf Bahnsteig zwei: Wer steigt ein, wer wird mitgeschickt?",
  "sect:schlammgemeinde": "Den Mühlendamm brechen. Die Neumondmesse am Moorrand, während das Wasser steigt.",
  "sect:haarbund": "Jeden im Dorf einmal in der Hand haben. Die Zopfverbrennung im Kloster, auch mit einem Haar von dir.",
  "sect:waage": "Das Dorf über die Liste besitzen. Das Wiegen in der Mühle, die Liste liegt auf der Waage.",
  "sect:witwenwache": "Eine Totenwache für einen Lebenden zu viel. Die Suppe wird gekocht. Für wen, ist die Frage.",
};

/**
 * Four fragments per mastermind, one per case 1 to 4. They never name the sect; together they
 * point at its ritual, sign or goal. The first two are vague, the last two clearer.
 */
export const FRAGMENTS: Readonly<Record<string, readonly string[]>> = {
  "sect:fahrgaeste": [
    "Ein Zettel mit einer Liste von Namen, daneben Uhrzeiten. Alle Zeiten sind dieselbe: 0:14.",
    "Ein Koffer, gepackt, mit Kinderschuhen darin. Kein Name, nur ein Gepäckschein ohne Ziel.",
    "In der Asche eines Ofens die Reste von Fahrkarten, alle gelocht, keine mit Datum.",
    "Ein Brief: „Der Bahnsteig ist frei. Diesmal fahren mehr mit. Bring den Fremden mit, er hat einen Platz.“",
  ],
  "sect:schlammgemeinde": [
    "Nasse Fußspuren, barfuß, die vom Moor bis an den Mühlendamm führen und dort enden.",
    "Ein Beutel Torf, sorgfältig zerkrümelt, wie für eine Kommunion.",
    "Am Mühlendamm frisch gelockerte Steine. Jemand hat Nacht für Nacht gegraben.",
    "Ein Gebetbuch voller Torfkrümel, aufgeschlagen bei einer Seite über die Flut: „Bei Neumond holt das Moor sich das Dorf.“",
  ],
  "sect:haarbund": [
    "Ein Kamm mit Haaren von mindestens fünf Menschen, sauber nach Farben sortiert.",
    "Ein Zopf aus grauem und blondem Haar, mit rotem Faden umwickelt, im Kissen eines Toten.",
    "Im verfallenen Kloster eine frische Feuerstelle. In der Asche angesengte Haarschlaufen.",
    "Eine Liste aller Dorfbewohner, hinter fast jedem Namen ein Haar festgeklebt. Hinter deinem Namen ist noch Platz.",
  ],
  "sect:waage": [
    "Ein Schuldschein über eine Summe, die niemand im Dorf je hatte, unterschrieben mit einem Mehlfingerabdruck.",
    "Eine Seite aus einem Kontobuch: keine Zahlen, nur Geheimnisse, gewogen in Pfund und Unzen.",
    "Mehl auf der Treppe zum Kornboden, und oben eine Waage, auf der Briefe statt Korn liegen.",
    "Eine Liste mit Namen und Gewichten. Am Ende: „Zum Monatsersten gehört uns das Dorf, Pfund für Pfund.“",
  ],
  "sect:witwenwache": [
    "Ein Suppentopf, frisch gescheuert, und daneben ein Rezept mit einer Zutat, die niemand kochen sollte.",
    "Eine Liste von Männern im Dorf, drei davon durchgestrichen. Bei allen dreien steht: „Lieblingssuppe“.",
    "Lorbeerblätter in einer Schürzentasche, mehr als ein Haushalt im Jahr braucht.",
    "Ein Zettel: „Die Wache beginnt bei Neumond. Diesmal für einen, der noch lebt und es nicht weiß.“",
  ],
};

/** Where each sect meets that night: name and note for the choice, „where“ in a sentence, and what is heard from afar. */
export const PLACE: Readonly<Record<string, { readonly name: string; readonly note: string; readonly where: string; readonly heard: string }>> = {
  "sect:fahrgaeste": { name: "Bahnsteig zwei", note: "Hier hält seit Jahren kein Zug mehr.", where: "auf Bahnsteig zwei", heard: "Dann pfeift es vom Bahnhof her, kurz vor 0:14." },
  "sect:schlammgemeinde": { name: "Der Mühlendamm", note: "Dahinter steht das Wasser, darunter das halbe Dorf.", where: "am Mühlendamm", heard: "Dann hörst du vom Mühlendamm her Gesang, und darunter Wasser." },
  "sect:haarbund": { name: "Das verfallene Kloster", note: "Kein Dach, aber vier Wände gegen den Wind.", where: "im verfallenen Kloster", heard: "Dann riecht es nach verbranntem Haar, und im Kloster ist Licht." },
  "sect:waage": { name: "Der Kornboden der Mühle", note: "Oben, wo sonst nur Säcke stehen.", where: "auf dem Kornboden der Mühle", heard: "Dann siehst du Licht oben in der Mühle. Jemand liest dort Namen vor." },
  "sect:witwenwache": { name: "Die Küche hinter dem Waschhaus", note: "Um diese Zeit kocht hier sonst niemand.", where: "in der Küche hinter dem Waschhaus", heard: "Dann riechst du Suppe. Hinter dem Waschhaus brennt noch Licht." },
};

/** What the investigator finds when he gets there. */
export const SCENE: Readonly<Record<string, string>> = {
  "sect:fahrgaeste": "Bahnsteig zwei, kurz vor 0:14. Sie stehen in einer Reihe, jeder mit einer gelochten Karte in der Hand, und keiner redet. Mitten unter ihnen steht {Name} im Nachthemd, mit offenen Augen, und schläft. Auf den Schienen ist Licht, aber kein Geräusch.",
  "sect:schlammgemeinde": "Am Mühlendamm stehen sie barfuß im Schlamm, Torf auf der Zunge, und ziehen Stein um Stein heraus. Das Wasser drückt schon durch. Weiter unten brennt in einem Fenster Licht: Dort sitzt {Name} und ahnt nichts.",
  "sect:haarbund": "Im Kloster brennt das Feuer schon. Sie halten Zöpfe in den Händen, nach Familien sortiert. Auf dem Stein liegt der von {Name}, und daneben einer, der noch nicht fertig geflochten ist. Es ist dein Haar.",
  "sect:waage": "Auf dem Kornboden steht die große Waage, auf der einen Schale die Liste, auf der anderen Mehl. Sie lesen einen Namen vor, dann ein Geheimnis, dann das Gewicht. Als Nächstes ist {Name} an der Reihe.",
  "sect:witwenwache": "In der Küche hinter dem Waschhaus stehen sie in Schwarz um den Herd. Am Tisch sitzt {Name}, die Serviette schon im Kragen, und freut sich auf die Suppe.",
};

/** The finale when it happens (neither stopped, changed nor joined). */
export const FINALE_HAPPENS: Readonly<Record<string, string>> = {
  "sect:fahrgaeste": "Um 0:14 fährt ein Zug, den es nicht gibt. Am Morgen fehlen Menschen im Dorf, und auf deinem Kissen liegt eine gelochte Fahrkarte mit deinem Namen.",
  "sect:schlammgemeinde": "In der Nacht bricht der Mühlendamm. Das Wasser holt sich die Hälfte der Gasse, und am Moorrand singen sie barfuß.",
  "sect:haarbund": "Im Kloster brennen die Zöpfe. Du wachst mit einer kahlen Stelle am Hinterkopf auf, und dir ist, als hielte jemand eine Schnur in der Hand, die zu dir führt.",
  "sect:waage": "Am Morgen liegt die Liste offen in der Mühle. Jeder im Dorf weiß jetzt etwas über jeden, und alle sehen dich an, als wärst du der Nächste auf der Waage.",
  "sect:witwenwache": "Die Suppe war für jemanden, der noch lebte. Er lebt nicht mehr, und die Witwen sitzen schwarz an seinem Bett.",
};

/** Stopped with the judge's constables: the mastermind was reported and right. */
export const FINALE_PREVENTED: Readonly<Record<string, string>> = {
  "sect:fahrgaeste": "Der Kreisrichter hat dir geglaubt: Konstabler stehen um 0:14 auf Bahnsteig zwei. Der Zug kommt nicht. Die Fahrgäste stehen im Nebel und sehen dich an.",
  "sect:schlammgemeinde": "Die Konstabler halten die Nacht über den Mühlendamm. Am Moorrand bricht die Messe ab, und das Wasser bleibt, wo es ist.",
  "sect:haarbund": "Das Kloster ist besetzt, bevor das Feuer brennt. Die Zöpfe liegen in einer Kiste beim Kreisrichter. Einer davon ist aus deinem Haar.",
  "sect:waage": "Die Liste ist beschlagnahmt, bevor das Wiegen beginnt. Hamish Crowles Waage steht leer, und im Dorf atmen sie zum ersten Mal auf.",
  "sect:witwenwache": "Der Topf ist ausgekippt, bevor jemand davon isst. Ein Mann lebt, der es nicht weiß, und die Witwen wissen, wer ihnen das genommen hat.",
};

/** Stopped without constables, by the investigator himself. */
export const PREVENTED_ALONE: Readonly<Record<string, string>> = {
  "sect:fahrgaeste": "Du gehst die Reihe ab und nimmst ihnen die Karten aus der Hand, eine nach der anderen. Um 0:14 geht das Licht auf den Schienen aus. {Name} wacht auf und fragt, was alle hier wollen. Keiner sagt es.",
  "sect:schlammgemeinde": "Du stellst dich in die Lücke im Damm, bis zum Bauch im Wasser, und schreist, bis im Dorf die Fenster aufgehen. Dann kommen Leute mit Säcken und Schaufeln. Bei Tagesanbruch hält der Damm.",
  "sect:haarbund": "Du trittst das Feuer aus, bevor der erste Zopf brennt, und wirfst die übrigen in den Klosterbrunnen. {Name} schläft in dieser Nacht zum ersten Mal seit Wochen durch.",
  "sect:waage": "Du nimmst die Liste von der Schale und hältst sie in die Lampe. Sie brennt gut, es ist Mehl daran. Keiner hält dich auf, denn jeder von ihnen steht selbst darauf.",
  "sect:witwenwache": "Du setzt dich neben {Name} und schiebst den Teller über den Tisch, der Köchin hin. „Nach dir.“ Niemand isst. Irgendwann steht {Name} auf und geht hungrig nach Hause.",
};

/** Changed: a member listened. The sect gets something, but not what it came for. */
export const ALTERED: Readonly<Record<string, string>> = {
  "sect:fahrgaeste": "Du sprichst {M} leise an, beim Namen. Ihr redet, bis der Zug dasteht. Dann geht die Reihe auseinander, und jemand bringt {Name} nach Hause. Nur {M} steigt ein, allein und freiwillig. Der Zug fährt. Voll ist er nicht.",
  "sect:schlammgemeinde": "Du redest mit {M}, die Füße im selben Schlamm. Am Ende legen sie die Steine zurück, bis auf drei. Seitdem läuft ein dünnes Rinnsal vom Damm ins Moor. Das Dorf nennt es ein Leck. Die Schlammgemeinde nennt es einen Anfang.",
  "sect:haarbund": "{M} hört dir zu, länger als den anderen lieb ist. Dann bekommt jeder Zopf seinen Besitzer zurück, auch deiner. Verbrannt wird nur einer, der von {M}. In der Hand haben sie seitdem nur noch sich selbst.",
  "sect:waage": "Du rechnest {M} vor, was die Liste wert ist, wenn jeder sie kennt: nichts. Sie schneiden sie in Streifen, und am Morgen findet jeder im Dorf seinen eigenen unter der Tür. Erpresst wird damit keiner mehr. Gut geschlafen auch nicht.",
  "sect:witwenwache": "Du fragst {M}, wann {Name} je die Hand gegen jemanden gehoben hat. Lange sagt keine etwas. Dann nimmt {M} den Teller und kippt ihn in die Asche. Die Wache bleibt bestehen, für die, die es verdient haben, und du hast versprochen, das nie gehört zu haben.",
};

/** Joined: the investigator helps them. */
export const JOINED: Readonly<Record<string, string>> = {
  "sect:fahrgaeste": "Du nimmst eine Karte und stellst dich in die Reihe. Um 0:14 hält der Zug, und die Türen gehen auf, ohne dass jemand sie öffnet. {Name} steigt vor dir ein. Du bleibst auf dem Bahnsteig: Einer muss beim nächsten Neumond die Karten lochen.",
  "sect:schlammgemeinde": "Du ziehst die Schuhe aus und nimmst den nächsten Stein. Er ist leichter, als er aussieht. Als der Damm nachgibt, singst du mit, und du kennst den Text. {Name} findet niemand wieder.",
  "sect:haarbund": "Du legst deinen eigenen Zopf ins Feuer, dann den von {Name}. Am nächsten Morgen grüßt dich {Name} auf der Straße und tut, was du sagst, bevor du es gesagt hast.",
  "sect:waage": "Du legst dazu, was du in fünf Fällen gehört hast, Geheimnis für Geheimnis. Es ist mehr, als sie in einem Jahr gewogen haben. Das Geheimnis von {Name} wiegt am schwersten. Ab jetzt gehört ihnen das Dorf, und ein Stück davon gehört dir.",
  "sect:witwenwache": "Du holst einen Löffel und rührst um. {Name} lobt die Suppe zweimal. Danach sitzt du bis zum Morgen mit am Bett, in Schwarz, und jemand schiebt dir ein Lorbeerblatt in die Tasche.",
};

/** Who paid for it, after FINALE_HAPPENS; `without` when the investigator died before the night. */
export const FINALE_WHO: Readonly<Record<string, { readonly told: string; readonly without: string }>> = {
  "sect:fahrgaeste": { told: "Auch {Name} ist fort. Das Bett ist gemacht.", without: "Um 0:14 fährt ein Zug, den es nicht gibt, und auf deinem Platz sitzt jemand anderes." },
  "sect:schlammgemeinde": { told: "{Name} finden sie zwei Tage später, weit unterhalb des Damms.", without: "In der Nacht bricht der Mühlendamm, und niemand weiß, wen man danach fragen soll." },
  "sect:haarbund": { told: "Auch der Zopf von {Name} ist verbrannt. Seitdem nickt {er}, bevor man etwas gefragt hat.", without: "Im Kloster brennen die Zöpfe, und am Morgen ist das Dorf sehr still und sehr höflich." },
  "sect:waage": { told: "Das Geheimnis von {Name} stand ganz oben. Mittags steht das Haus leer.", without: "Am Morgen liegt die Liste offen in der Mühle. Dein Name ist schon durchgestrichen." },
  "sect:witwenwache": { told: "Es war {Name}.", without: "Hinter dem Waschhaus wird Suppe gekocht, und am Morgen läutet die Glocke für einen, der gestern noch gesund war." },
};

/** Where in a case the fragment lies: one of the case's places, fixed per case. */
export function plotPlace(placeIds: readonly string[], caseSeed: number): string | null {
  const pool = placeIds.filter((id) => id !== "totennacht");
  return pool.length === 0 ? null : pool[Math.floor(prng(caseSeed ^ 0x51a) () * pool.length)]!;
}
