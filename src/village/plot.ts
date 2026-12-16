import { prng } from "./register.ts";

// Die Hauptakte: der rote Faden durch die fünf Fälle eines Runs. Der Seed wählt eine der fünf
// Sekten als Drahtzieher. In jedem Fall vor dem letzten liegt ein Bruchstück, das nichts mit dem
// eigenen Fall zu tun hat (an einem festen Ort des Falls). Wer genug Bruchstücke hat, meldet dem
// Kreisrichter den Drahtzieher. Im letzten Fall, in der ersten Nacht, kommt das Finale: gemeldet
// und richtig, wird es verhindert; sonst geschieht es, und jemand bezahlt.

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

/** The finale when it happens (not prevented). */
export const FINALE_HAPPENS: Readonly<Record<string, string>> = {
  "sect:fahrgaeste": "Um 0:14 fährt ein Zug, den es nicht gibt. Am Morgen fehlen Menschen im Dorf, und auf deinem Kissen liegt eine gelochte Fahrkarte mit deinem Namen.",
  "sect:schlammgemeinde": "In der Nacht bricht der Mühlendamm. Das Wasser holt sich die Hälfte der Gasse, und am Moorrand singen sie barfuß.",
  "sect:haarbund": "Im Kloster brennen die Zöpfe. Du wachst mit einer kahlen Stelle am Hinterkopf auf, und dir ist, als hielte jemand eine Schnur in der Hand, die zu dir führt.",
  "sect:waage": "Am Morgen liegt die Liste offen in der Mühle. Jeder im Dorf weiß jetzt etwas über jeden, und alle sehen dich an, als wärst du der Nächste auf der Waage.",
  "sect:witwenwache": "Die Suppe war für jemanden, der noch lebte. Er lebt nicht mehr, und die Witwen sitzen schwarz an seinem Bett.",
};

export const FINALE_PREVENTED: Readonly<Record<string, string>> = {
  "sect:fahrgaeste": "Der Kreisrichter hat dir geglaubt: Konstabler stehen um 0:14 auf Bahnsteig zwei. Der Zug kommt nicht. Die Fahrgäste stehen im Nebel und sehen dich an.",
  "sect:schlammgemeinde": "Die Konstabler halten die Nacht über den Mühlendamm. Am Moorrand bricht die Messe ab, und das Wasser bleibt, wo es ist.",
  "sect:haarbund": "Das Kloster ist besetzt, bevor das Feuer brennt. Die Zöpfe liegen in einer Kiste beim Kreisrichter. Einer davon ist aus deinem Haar.",
  "sect:waage": "Die Liste ist beschlagnahmt, bevor das Wiegen beginnt. Hamish Crowles Waage steht leer, und im Dorf atmen sie zum ersten Mal auf.",
  "sect:witwenwache": "Der Topf ist ausgekippt, bevor jemand davon isst. Ein Mann lebt, der es nicht weiß, und die Witwen wissen, wer ihnen das genommen hat.",
};

/** Where in a case the fragment lies: one of the case's places, fixed per case. */
export function plotPlace(placeIds: readonly string[], caseSeed: number): string | null {
  const pool = placeIds.filter((id) => id !== "totennacht");
  return pool.length === 0 ? null : pool[Math.floor(prng(caseSeed ^ 0x51a) () * pool.length)]!;
}
