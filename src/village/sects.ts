// Sekten als Spielinhalt (concept „Sekten: Gunst und Rache“). Every one of the five sects has a
// favour towards the investigator, separate from the factions. Exposing a member lowers that sect's
// favour and raises the favour of its enemies. At the bottom stands murder, and the run is over.
// Before a murder there is always at least one warning with the sect's sign.

/** Who hates whom (the concept's proposal; Seb has not confirmed it yet, and dorf.json has no field for it). */
export const SECT_ENEMIES: Readonly<Record<string, readonly string[]>> = {
  "sect:schlammgemeinde": ["sect:waage"],
  "sect:fahrgaeste": ["sect:witwenwache"],
  "sect:haarbund": ["sect:waage"],
  "sect:waage": ["sect:schlammgemeinde", "sect:haarbund"],
  "sect:witwenwache": ["sect:fahrgaeste"],
};

export const FAVOUR_MIN = -6;
export const FAVOUR_MAX = 5;

/** The warning each sect leaves, with its sign. */
export const WARNING: Readonly<Record<string, string>> = {
  "sect:schlammgemeinde": "In deinem Bett liegt nasser Torf, sorgfältig unter die Decke geschoben.",
  "sect:haarbund": "Auf deinem Kissen liegt ein fremdes Haar, zu einem Knoten geflochten.",
  "sect:fahrgaeste": "In deiner Manteltasche steckt eine gelochte Fahrkarte ohne Datum.",
  "sect:waage": "Auf deinem linken Ärmel ist ein Mehlfleck, den du dir nicht gemacht hast.",
  "sect:witwenwache": "In der Suppe, die dir die Wirtin bringt, schwimmt ein Lorbeerblatt.",
};

/** The attack below the warning: hurt or cursed. */
export const ATTACK: Readonly<Record<string, string>> = {
  "sect:schlammgemeinde": "Auf dem Bohlenweg stößt dich jemand ins Moor. Du kommst wieder heraus, mit einem Knie, das nicht mehr will.",
  "sect:haarbund": "Dir fallen Haare aus, büschelweise, und nachts juckt die Kopfhaut wie unter Ameisen. Jemand hat ein Stück von dir.",
  "sect:fahrgaeste": "Um 0:14 pfeift es draußen, obwohl kein Neumond ist. Du schläfst nicht mehr richtig.",
  "sect:waage": "Dein Brot schmeckt bitter. Zwei Tage Krämpfe.",
  "sect:witwenwache": "Nach der Suppe wird dir schwarz vor Augen. Du wachst in der Leichenhalle auf, zugedeckt.",
};

/** How each sect kills. */
export const MURDER: Readonly<Record<string, string>> = {
  "sect:schlammgemeinde": "Nachts auf dem Bohlenweg: ein Stoß, und das Moor schließt sich über dir.",
  "sect:fahrgaeste": "Bei Neumond setzen sie dich in den Nachtzug. Wer einsteigt, kommt nicht zurück.",
  "sect:haarbund": "Ein Fluch aus deinem eigenen Haar. Der Barbier wusste, wer es hatte.",
  "sect:waage": "Vergiftetes Mehl in deinem Brot. Auf der Liste stand dein Name schon lange.",
  "sect:witwenwache": "Die Suppe. Deine Lieblingssuppe. Woher wussten sie das?",
};

export type FavourBand = "high" | "neutral" | "low" | "very_low" | "bottom";

export function bandOf(f: number): FavourBand {
  if (f >= 3) return "high";
  if (f > -2) return "neutral";
  if (f > -4) return "low";
  if (f > FAVOUR_MIN) return "very_low";
  return "bottom";
}

export const BAND_DE: Readonly<Record<FavourBand, string>> = {
  high: "wohlgesonnen: Mitglieder geben Hinweise und decken dich",
  neutral: "beobachtet dich",
  low: "warnt dich",
  very_low: "plant einen Anschlag",
  bottom: "will dich tot sehen",
};

/** Exposing a member: the sect hates it, its enemies enjoy it. */
export function exposeEffect(favour: Map<string, number>, sect: string): void {
  favour.set(sect, Math.max(FAVOUR_MIN, (favour.get(sect) ?? 0) - 3));
  for (const e of SECT_ENEMIES[sect] ?? []) favour.set(e, Math.min(FAVOUR_MAX, (favour.get(e) ?? 0) + 2));
}
