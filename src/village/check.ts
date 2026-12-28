import { genusOf, type VillageState, type Villager } from "./register.ts";
import { formalAddress } from "./voice/voice.ts";

// Automatic part of the village rules check ("Dorfregeln", Figurenbau and Verbotsliste).
// Errors break a rule; warnings mark what the village still lacks on its way to ~200 people
// or what an author should look at. The judgement questions (is the voice recognisable, is the
// quirk more than decoration) need a reader or a language model and are not checked here.

export type Severity = "error" | "warning";
export type Finding = { readonly severity: Severity; readonly code: string; readonly who: string | null; readonly text: string };
export type VillageReport = { readonly ok: boolean; readonly findings: readonly Finding[]; readonly stats: VillageStats };
export type VillageStats = {
  readonly people: number;
  readonly alive: number;
  readonly anchors: number;
  readonly core: number;
  readonly generated: number;
  readonly capableOfMurder: number;
  readonly haveKilled: number;
  readonly supernaturalContact: number;
  readonly women: number;
  readonly men: number;
};

/** Phrases every villager must avoid (Verbotsliste), compared without case and punctuation. */
export const FORBIDDEN_PHRASES: readonly string[] = [
  "ich habe nichts gesehen",
  "ich hab nichts gesehen",
  "das ist ja schrecklich",
  "er war ein guter mann",
  "sie war eine gute frau",
  "hier passiert doch sonst nie etwas",
  "hier passiert sonst nie etwas",
];

/** Target size of the village and the mix rules that only make sense at that size. */
export const VILLAGE_TARGET = { people: 200, capableOfMurder: 20, haveKilled: 10, contactShare: 0.1, maxPerTrade: 5, anchors: 5 } as const;

const norm = (t: string): string =>
  t
    .toLowerCase()
    .replace(/[„“”"'’.,!?;:()…–-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Every sentence a villager says or claims, for the phrase check. */
function spoken(v: Villager): string[] {
  return [v.standingLie.claim, ...(v.standingLie.answers ?? []), ...v.voice.sampleLines];
}

export function checkVillage(village: VillageState): VillageReport {
  const findings: Finding[] = [];
  const add = (severity: Severity, code: string, who: Villager | null, text: string) =>
    findings.push({ severity, code, who: who === null ? null : who.name, text });

  const ids = new Map(village.villagers.map((v) => [v.id as string, v]));
  const pending = new Set(village.pendingPeople.map((p) => p.id as string));
  const factions = new Set(village.factions.map((f) => f.id as string));
  const sects = new Set(village.sects.map((s) => s.id as string));

  // ---------- Village level ----------
  for (const p of village.pendingPeople) {
    if (ids.has(p.id)) add("error", "PENDING_DUPLICATE", null, `${p.name} steht im Register und zugleich in der Liste der noch nicht angelegten Personen.`);
  }
  const seenIds = new Set<string>();
  for (const v of village.villagers) {
    if (seenIds.has(v.id)) add("error", "DUPLICATE_ID", v, `Die ID ${v.id} kommt doppelt vor.`);
    seenIds.add(v.id);
  }
  if (village.factions.length < 3 || village.factions.length > 5) add("error", "FACTION_COUNT", null, `Das Dorf braucht 3 bis 5 Lager, es hat ${village.factions.length}.`);
  for (const f of village.factions) {
    if (!factions.has(f.hates) || f.hates === f.id) add("error", "FACTION_HATE", null, `Lager ${f.name} muss ein anderes bestehendes Lager hassen.`);
  }
  if (village.sects.length !== 0 && village.sects.length !== 5) add("error", "SECT_COUNT", null, `Das Dorf hat genau 5 Geheimsekten, nicht ${village.sects.length}.`);
  if (village.laws.length < 5 || village.laws.length > 8) add("error", "LAW_COUNT", null, `Das Dorf braucht 5 bis 8 übernatürliche Gesetze, es hat ${village.laws.length}.`);

  // ---------- Per villager ----------
  const quirkOwners = new Map<string, string>();
  const trades = new Map<string, number>();
  const hatedBy = new Map<string, number>();
  for (const v of village.villagers) {
    for (const f of v.feuds) hatedBy.set(f.with, (hatedBy.get(f.with) ?? 0) + 1);
  }

  for (const v of village.villagers) {
    // Endfassung: alle 200 sind volle Figuren. "generated" bleibt nur für alte Daten erlaubt.
    const handwritten = v.tier !== "generated";
    if (v.tier === "generated") add("warning", "GENERATED_TIER", v, "Stufe „generated“ ist veraltet: In der Endfassung ist jede Person eine volle Figur (core).");
    const ref = (target: string, what: string) => {
      if (target === v.id) add("error", "SELF_REFERENCE", v, `${what} verweist auf die Person selbst.`);
      else if (pending.has(target)) add("warning", "PENDING_REFERENCE", v, `${what} verweist auf ${village.pendingPeople.find((p) => p.id === target)!.name}, die noch nicht angelegt ist.`);
      else if (!ids.has(target)) add("error", "UNKNOWN_PERSON", v, `${what} verweist auf unbekannte Person ${target}.`);
    };

    if (!factions.has(v.faction)) add("error", "UNKNOWN_FACTION", v, `Lager ${v.faction} gibt es nicht.`);

    // Regel 1: Jeder lügt. Geheimnisse: Kern 2 bis 4, generiert 1 bis 2.
    const [minS, maxS] = handwritten ? [2, 4] : [1, 2];
    if (v.secrets.length === 0) add("error", "NO_SECRET", v, "Hat kein Geheimnis. Regel 1: Jeder lügt.");
    else if (v.secrets.length < minS || v.secrets.length > maxS) add("warning", "SECRET_COUNT", v, `Hat ${v.secrets.length} Geheimnisse, vorgesehen sind ${minS} bis ${maxS}.`);
    const secretIds = new Set(v.secrets.map((s) => s.id));
    if (secretIds.size !== v.secrets.length) add("error", "DUPLICATE_SECRET", v, "Zwei Geheimnisse haben dieselbe ID.");
    const lies = v.standingLie.answers ?? [];
    if (lies.length > 0 && (lies.length < 4 || lies.length > 12)) add("warning", "LIE_ANSWERS_COUNT", v, `standingLie.answers hat ${lies.length} Antworten, gewünscht sind 4 bis 8.`);
    for (const x of lies) {
      if (/[{}]/.test(x)) add("error", "LIE_ANSWER_PLACEHOLDER", v, `Platzhalter in standingLie.answers: „${x}“`);
      if (formalAddress(x, true)) add("error", "LIE_ANSWER_FORMAL", v, `Sie-Form in standingLie.answers (der Ermittler wird geduzt): „${x}“`);
      if (x.length > 260) add("warning", "LIE_ANSWER_LONG", v, `standingLie.answers zu lang (${x.length} Zeichen): „${x.slice(0, 60)}…“`);
    }
    if (new Set(lies).size !== lies.length) add("error", "LIE_ANSWER_DUPLICATE", v, "standingLie.answers enthält eine Antwort doppelt.");
    if (!secretIds.has(v.standingLie.protects)) add("error", "LIE_PROTECTS_NOTHING", v, `Die Standardlüge schützt das Geheimnis „${v.standingLie.protects}“, das es nicht gibt.`);
    for (const s of v.secrets) for (const k of s.knownBy) ref(k, `Mitwisser von „${s.id}“`);
    if (!v.secrets.some((s) => s.severity >= 3)) add("warning", "NOTHING_TO_LOSE", v, "Kein Geheimnis ab Schwere 3: Hat sie etwas zu verlieren, wenn der Ermittler gräbt?");

    // Regel 4: Jeder hasst jemanden und deckt jemanden.
    if (v.feuds.length === 0) add("error", "NO_FEUD", v, "Hat keinen Feind. Regel 4: Jeder hasst jemanden im Dorf.");
    if (v.protects.length === 0) add("error", "NO_PROTECTED", v, "Deckt niemanden. Regel 4 verlangt einen Menschen, den sie decken würde.");
    for (const f of v.feuds) ref(f.with, "Feindschaft");
    for (const f of v.feuds) {
      if (f.said !== undefined && /\{(?!Name\})[^}]*\}/.test(f.said)) add("error", "FEUD_SAID_PLACEHOLDER", v, `feuds.said kennt nur {Name}: „${f.said}“`);
    }
    for (const p of v.protects) ref(p.who, "Deckt");
    const onlyName = (field: string, x: string | undefined) => {
      if (x === undefined) return;
      if (/\{(?!Name\})[^}]*\}/.test(x)) add("error", "TIE_SAID_PLACEHOLDER", v, `${field} kennt nur {Name}: „${x}“`);
      if (!x.includes("{Name}")) add("warning", "TIE_SAID_NO_NAME", v, `${field} nennt die andere Person nicht ({Name}): „${x}“`);
      if (formalAddress(x, true)) add("error", "TIE_SAID_FORMAL", v, `Sie-Form in ${field} (der Ermittler wird geduzt): „${x}“`);
      if (x.length > 260) add("warning", "TIE_SAID_LONG", v, `${field} zu lang (${x.length} Zeichen): „${x.slice(0, 60)}…“`);
    };
    for (const p of v.protects) onlyName("protects.said", p.said);
    for (const b of v.bonds) {
      onlyName("bonds.said", b.said);
      onlyName("bonds.mourn", b.mourn);
    }
    // Dorfwissen: was andere über die Person, ihre Fehden und ihre Herzstücke erzählen (dorfwissen.ts).
    const villageLine = (field: string, x: string, slots: readonly string[]) => {
      if ([...x.matchAll(/\{([^}]*)\}/g)].some((m) => !slots.includes(m[1]!))) add("error", "KNOWN_PLACEHOLDER", v, `${field} kennt nur ${slots.map((s) => `{${s}}`).join(" und ")}: „${x}“`);
      if (x.length > 220) add("warning", "KNOWN_LONG", v, `${field} zu lang (${x.length} Zeichen): „${x.slice(0, 60)}…“`);
    };
    for (const x of v.known?.now ?? []) villageLine("known.now", x, ["Name"]);
    for (const x of v.known?.gone ?? []) villageLine("known.gone", x, ["Name"]);
    for (const x of v.known?.odd ?? []) villageLine("known.odd", x, []);
    for (const h of v.heartpieces) for (const x of h.known ?? []) villageLine(`heartpieces.${h.id}.known`, x, ["Name"]);
    for (const f of v.feuds) {
      if (f.told === undefined) continue;
      villageLine("feuds.told", f.told, ["Name", "Gegner"]);
      if (!f.told.includes("{Name}") && !f.told.includes("{Gegner}")) add("error", "FEUD_TOLD_NO_NAME", v, `feuds.told nennt keinen der beiden: „${f.told}“`);
    }
    if ((hatedBy.get(v.id) ?? 0) === 0) add("warning", "NOBODY_HATES", v, "Niemand im Register will diese Person tot sehen (Prüffrage 4).");

    // Regel 8: Eine Sache ist komplett irre. Kern 2 bis 3 Eigenheiten, generiert 1.
    if (v.quirks.length === 0) add("error", "NO_QUIRK", v, "Hat keine Eigenheit. Regel 8: Eine Sache ist komplett irre.");
    else if (handwritten && v.quirks.length < 2) add("warning", "QUIRK_COUNT", v, `Hat ${v.quirks.length} Eigenheit, für Kernfiguren sind 2 bis 3 vorgesehen.`);
    for (const q of v.quirks) {
      const key = norm(q.text);
      const owner = quirkOwners.get(key);
      if (owner !== undefined) add("error", "DUPLICATE_QUIRK", v, `Dieselbe Eigenheit hat schon ${owner}.`);
      quirkOwners.set(key, v.name);
    }

    // Stimme: mindestens zwei feste Merkmale.
    const marks = [v.voice.favouriteWord, v.voice.tic, v.voice.addressesInvestigatorAs].filter((t) => t.trim() !== "").length + 1;
    if (marks < 2) add("error", "THIN_VOICE", v, "Die Stimme braucht mindestens zwei feste Merkmale.");

    // Regel 10 und Verbotsliste: keine 0815-Sätze.
    for (const line of spoken(v)) {
      const n = norm(line);
      for (const phrase of FORBIDDEN_PHRASES) if (n.includes(phrase)) add("error", "FORBIDDEN_PHRASE", v, `Verbotener 0815-Satz: „${line}“`);
    }

    // Kinder: können Opfer sein, nie Täter.
    if (v.age < 14 && v.capableOf.length > 0) add("error", "CHILD_CAPABLE", v, "Kinder sind nie Täter: capableOf muss leer sein.");
    if (v.hasKilled && v.capableOf.length === 0) add("error", "KILLER_INCAPABLE", v, "Hat schon getötet, ist aber zu nichts fähig.");

    // Bindungen, Herzstücke, Sekte, Stimmregeln (Konzept „Wie Figuren je nach Fall anders reagieren“).
    for (const b of v.bonds) ref(b.to, `Bindung (${b.kind})`);
    const bondTargets = new Set(v.bonds.map((b) => `${b.to}|${b.kind}`));
    if (bondTargets.size !== v.bonds.length) add("error", "DUPLICATE_BOND", v, "Zwei Bindungen gleicher Art zur selben Person.");
    if (handwritten && v.bonds.length < 2) add("warning", "FEW_BONDS", v, `Hat ${v.bonds.length} Bindung(en) neben Feind und Gedecktem, vorgesehen sind mindestens 2 (Familie, Liebe, Schuld, Komplizenschaft).`);
    if (v.age < 18 && v.bonds.some((b) => b.kind === "love")) add("error", "MINOR_LOVE", v, "Unter 18: keine Liebesbindung.");
    if (handwritten && v.heartpieces.length === 0) add("warning", "NO_HEARTPIECE", v, "Hat kein Herzstück (Tier, Ding oder Ort), an dem sie hängt.");
    if (v.heartpieces.length > 3) add("warning", "MANY_HEARTPIECES", v, `${v.heartpieces.length} Herzstücke, vorgesehen sind 1 bis 3.`);
    for (const h of v.heartpieces) {
      if (genusOf(h) === null) add("warning", "HEARTPIECE_GENUS", v, `Herzstück „${h.name}“ hat keinen Artikel: genus ("f", "m", "n" oder "pl") angeben.`);
    }
    const hpIds = new Set(v.heartpieces.map((h) => h.id));
    if (hpIds.size !== v.heartpieces.length) add("error", "DUPLICATE_HEARTPIECE", v, "Zwei Herzstücke haben dieselbe ID.");
    if (v.sect !== null && !sects.has(v.sect)) add("error", "UNKNOWN_SECT", v, `Sekte ${v.sect} gibt es nicht.`);
    if (v.sect !== null && v.age < 14) add("error", "CHILD_IN_SECT", v, "Kinder unter 14 sind in keiner Sekte.");
    if (v.wealth === undefined || v.price === undefined) add("warning", "NO_PRICE", v, "Vermögen (wealth) oder Preis (price) fehlt: Was nimmt sie als Bezahlung, was beleidigt sie?");
    if (v.price !== undefined && v.price.takes.some((t) => v.price!.insultedBy.includes(t))) add("error", "PRICE_CONFLICT", v, "Dieselbe Bezahlung steht in takes und insultedBy.");
    const r = v.voiceRules;
    if (r.address === "" && r.prefixes.length + r.suffixes.length + r.replace.length === 0 && r.nameStyle === "full" && r.timeStyle === "plain") {
      add("warning", "THIN_VOICE_RULES", v, "Stimmregeln leer: Anrede, Vor- oder Nachsatz, Wortersatz oder Namensstil fehlen, die generierten Sätze klingen dann nach niemandem.");
    }

    trades.set(v.trade, (trades.get(v.trade) ?? 0) + 1);
  }

  for (const [trade, n] of trades) {
    if (n > VILLAGE_TARGET.maxPerTrade) add("error", "TRADE_TOO_COMMON", null, `Beruf „${trade}“ kommt ${n}-mal vor, höchstens ${VILLAGE_TARGET.maxPerTrade} sind erlaubt.`);
  }

  // ---------- Mix rules (warnings until the village is full) ----------
  const alive = village.villagers.filter((v) => v.status === "alive");
  const stats: VillageStats = {
    people: village.villagers.length,
    alive: alive.length,
    anchors: village.villagers.filter((v) => v.tier === "anchor").length,
    core: village.villagers.filter((v) => v.tier === "core").length,
    generated: village.villagers.filter((v) => v.tier === "generated").length,
    capableOfMurder: alive.filter((v) => v.capableOf.includes("murder") && v.tier !== "anchor").length,
    haveKilled: village.villagers.filter((v) => v.hasKilled).length,
    supernaturalContact: village.villagers.filter((v) => v.supernatural === "contact" || v.supernatural === "afflicted").length,
    women: village.villagers.filter((v) => v.sex === "f").length,
    men: village.villagers.filter((v) => v.sex === "m").length,
  };
  if (stats.people < VILLAGE_TARGET.people) add("warning", "VILLAGE_SIZE", null, `${stats.people} von etwa ${VILLAGE_TARGET.people} Personen angelegt.`);
  if (stats.capableOfMurder < VILLAGE_TARGET.capableOfMurder) add("warning", "FEW_MURDERERS", null, `${stats.capableOfMurder} mögliche Mörder (ohne Anker), Ziel mindestens ${VILLAGE_TARGET.capableOfMurder}.`);
  if (stats.haveKilled < VILLAGE_TARGET.haveKilled) add("warning", "FEW_KILLERS", null, `${stats.haveKilled} haben schon getötet, Ziel mindestens ${VILLAGE_TARGET.haveKilled}.`);
  if (stats.anchors > VILLAGE_TARGET.anchors + 2) add("warning", "MANY_ANCHORS", null, `${stats.anchors} Ankerfiguren, vorgesehen sind etwa ${VILLAGE_TARGET.anchors}.`);
  if (stats.people >= 50 && stats.supernaturalContact > stats.people * VILLAGE_TARGET.contactShare * 2) add("warning", "TOO_MUCH_CONTACT", null, `${stats.supernaturalContact} Personen mit direktem übernatürlichem Kontakt, vorgesehen ist etwa ein Zehntel.`);
  const minors = village.villagers.filter((v) => v.age < 18).length;
  const elders = village.villagers.filter((v) => v.age > 75).length;
  if (minors === 0) add("warning", "NO_YOUNG", null, "Noch niemand unter 18.");
  if (elders === 0) add("warning", "NO_OLD", null, "Noch niemand über 75.");
  const inSect = village.villagers.filter((v) => v.sect !== null).length;
  if (stats.people >= 50 && (inSect < stats.people * 0.15 || inSect > stats.people * 0.5)) add("warning", "SECT_SHARE", null, `${inSect} von ${stats.people} in einer Sekte, vorgesehen sind 15 bis 50 %.`);
  for (const s of village.sects) {
    const n = village.villagers.filter((v) => v.sect === s.id).length;
    if (stats.people >= 50 && n < 4) add("warning", "SECT_SMALL", null, `${s.name} hat nur ${n} Mitglieder.`);
  }
  if (Math.abs(stats.women - stats.men) > Math.max(2, stats.people * 0.2)) add("warning", "SEX_MIX", null, `${stats.women} Frauen und ${stats.men} Männer.`);

  return { ok: !findings.some((f) => f.severity === "error"), findings, stats };
}
