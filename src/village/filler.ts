import { prng, parseVillage, BOND_KINDS, CAPABILITIES, TEMPERAMENTS, type VillageInput, type VillageState } from "./register.ts";

// Platzhalter (fillers): crude stand-ins that pad a small village to run size, so the tester
// and the tests can show five cases per run before Codex has written all ~200 people. They are
// marked as such in name and trade and never belong in content/.

const FIRST_F = ["Agnes", "Bathsheba", "Dorcas", "Esther", "Hester", "Keziah", "Lettice", "Mercy", "Nell", "Orpah", "Rosamund", "Tabitha", "Ursula", "Wilhelmina"];
const FIRST_M = ["Abner", "Barnaby", "Caleb", "Eli", "Gideon", "Jethro", "Lemuel", "Mordecai", "Obadiah", "Silas", "Thaddeus", "Uriah", "Zebedee", "Jasper"];
const LAST = ["Platz-Ash", "Platz-Birch", "Platz-Coyle", "Platz-Dorn", "Platz-Fenn", "Platz-Grubb", "Platz-Hale", "Platz-Knell", "Platz-Lusk", "Platz-Moss", "Platz-Nock", "Platz-Pike", "Platz-Rook", "Platz-Snell", "Platz-Tuck", "Platz-Wren"];
const HEART = [
  { kind: "animal", name: "die Ziege" },
  { kind: "animal", name: "der Hund" },
  { kind: "object", name: "die Taschenuhr" },
  { kind: "object", name: "das Gebetbuch" },
  { kind: "place", name: "das Grab der Mutter" },
  { kind: "place", name: "der Gemüsegarten" },
] as const;
const ADDRESS = ["Fremder", "du da", "", "Herr Ermittler", "Schnüffler"];

/** Adds placeholder villagers until the village has `total` people. Deterministic per seed. */
export function padVillage(village: VillageState, total: number, seed = 1): VillageState {
  const rng = prng(seed);
  const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)]!;
  const input = structuredClone(village) as unknown as VillageInput;
  const existing = village.villagers.map((v) => v.id as string);
  const ids: string[] = [];
  const need = Math.max(0, total - village.villagers.length);
  for (let i = 0; i < need; i++) ids.push(`villager:platzhalter-${i + 1}`);
  const everyone = [...existing, ...ids];
  const other = (self: string) => {
    let o = self;
    while (o === self) o = pick(everyone);
    return o;
  };
  ids.forEach((id, i) => {
    const sex = rng() < 0.5 ? "f" : "m";
    const age = 10 + Math.floor(rng() * 75);
    const adult = age >= 14;
    const caps = adult ? CAPABILITIES.filter(() => rng() < 0.3) : [];
    const h = pick(HEART);
    input.villagers.push({
      id,
      tier: "core",
      name: `${pick(sex === "f" ? FIRST_F : FIRST_M)} ${LAST[i % LAST.length]}${Math.floor(i / LAST.length) || ""}`,
      sex,
      age,
      trade: `Platzhalter ${i + 1}`,
      home: "irgendwo im Dorf",
      faction: pick(village.factions).id,
      status: "alive",
      secrets: [{ id: "geheimnis", text: "Platzhalter-Geheimnis.", severity: 1 + Math.floor(rng() * 5), knownBy: [other(id)], exposed: false }],
      standingLie: { claim: "Ich weiß von nichts, und das ist auch gut so.", protects: "geheimnis" },
      quirks: [{ text: `Platzhalter-Eigenheit ${i + 1}.`, behaviour: "Keine." }],
      voice: { syntax: "Platzhalter", favouriteWord: "", tic: "", addressesInvestigatorAs: "", sampleLines: ["Platzhalter."] },
      pressureResponse: pick(["confess", "lie_again", "rage", "break_down", "attack", "flee"] as const),
      pressureText: "Platzhalter.",
      patience: 2 + Math.floor(rng() * 7),
      capableOf: caps,
      hasKilled: caps.includes("murder") && rng() < 0.3,
      supernatural: pick(["none", "none", "believer", "contact"] as const),
      trust: { investigator: -30, villagers: {} },
      feuds: [{ with: other(id), cause: "Platzhalter." }],
      protects: [{ who: other(id), why: "Platzhalter." }],
      memories: [],
      rumoursHeard: [],
      temperament: pick(TEMPERAMENTS),
      bonds: [{ to: other(id), kind: pick(BOND_KINDS.filter((k) => adult || k !== "love")), strength: 1 + Math.floor(rng() * 5), note: "Platzhalter." }],
      heartpieces: rng() < 0.6 ? [{ id: "herz", kind: h.kind, name: h.name, text: "Platzhalter.", strength: 2 + Math.floor(rng() * 4) }] : [],
      voiceRules: { address: pick(ADDRESS), nameStyle: pick(["full", "surname", "firstname"] as const) },
      sect: adult && rng() < 0.25 ? pick(village.sects).id : null,
    });
  });
  return parseVillage(input);
}
