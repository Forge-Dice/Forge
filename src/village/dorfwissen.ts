import type { Villager } from "./register.ts";
import { namesTrade } from "./voice/voice.ts";

// Dorfwissen: what the neighbours can tell about a person, a feud or a heartpiece. The lines stand in the
// person files (known, feuds[].told, heartpieces[].known) and say one plain fact each, so that „Was weißt du
// über X?“ gets an answer that is about X. Here: which of them a given speaker can say.

/** Words that sound odd from the relative they are about („Der Bruder hat …“ from the brother). */
const KIN = /(?<!\p{L})(Vaters?|Papa|Mutter|Mama|Eltern|Bruders?|Schwester|Geschwister|Sohn(es)?|Söhne|Tochter|Töchter|Buben?|Kinder[ns]?|Kind|Frau|Mann|Ehemann|Onkels?|Tante|Nichte|Neffen?|Gro(ß|ss)(vater|mutter)|Opa|Oma|Uropa|Enkel(in|s)?|Schwager|Schwieger\p{L}+|Verlobten?|Familie)(?!\p{L})/u;

/** How the village calls some trades; the speaker does not talk about himself in the third person. */
const TITLES: readonly (readonly [RegExp, RegExp])[] = [
  [/arzt/i, /(?<!\p{L})Doktors?(?!\p{L})/u],
  [/^Pfarrer/, /(?<!\p{L})(Pfarrhaus|Kanzel)(?!\p{L})/u],
  [/^Wachtmeister/, /(?<!\p{L})(Wache|Wachstube)(?!\p{L})/u],
  [/^Wirtin/, /(?<!\p{L})(Schänke|Wirtshaus)(?!\p{L})/u],
];

/** Things a child would not say of itself. */
const GROWN_UP = /\b(Bier|Schnaps|Gin|getrunken|geheiratet|meine Kinder|früher|seit ich denken kann|als ich klein war|seit ich klein war)\b/;
const CHILD = 14;

const word = (w: string) => new RegExp(`(?<!\\p{L})${w}(?:s|’)?(?!\\p{L})`, "u");

/** Whether `speaker` can say this line about `about`; `missing` are people who are dead, gone or the victim right now. */
export function canTell(line: string, speaker: Villager, about: readonly Villager[], everyone: readonly Villager[], missing: ReadonlySet<string>): boolean {
  if (namesTrade(speaker)(line)) return false;
  if (TITLES.some(([trade, title]) => trade.test(speaker.trade) && title.test(line))) return false;
  if (speaker.age < CHILD && GROWN_UP.test(line)) return false;
  const own = speaker.name.split(/\s+/);
  if (own.some((n) => word(n).test(line))) return false;
  if (about.some((x) => akin(speaker, x)) && KIN.test(line)) return false;
  for (const p of everyone) {
    if (!missing.has(p.id) || about.some((x) => x.id === p.id)) continue;
    if (word(p.name.split(/\s+/)[0]!).test(line)) return false;
  }
  return true;
}

/** Related, in love or of the same house. */
export function akin(a: Villager, b: Villager): boolean {
  const last = (n: string) => n.split(/\s+/).at(-1);
  return last(a.name) === last(b.name) || a.bonds.some((x) => x.to === b.id && (x.kind === "family" || x.kind === "love"));
}

/** A feud between two people as a third one tells it, with who is {Name} and who {Gegner}. */
export function feudBetween(a: Villager, b: Villager): { line: string; name: Villager; other: Villager } | undefined {
  for (const [x, y] of [[a, b], [b, a]] as const) {
    const told = x.feuds.find((f) => f.with === y.id)?.told;
    if (told !== undefined) return { line: told, name: x, other: y };
  }
  return undefined;
}
