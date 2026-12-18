import { PRESSURE_RESPONSES } from "../register.ts";
import { FORBIDDEN_PHRASES } from "../check.ts";
import { formalAddress } from "./voice.ts";
import {
  FEELINGS,
  OCCASIONS,
  PLACEHOLDERS,
  QUESTION_OCCASIONS,
  STANCES,
  placeholdersOf,
  type Bank,
  type Block,
  type Occasion,
  type ParseIssue,
} from "./blocks.ts";

// Prüfung der Textbausteine: what `npm run check:stimmen` reports. Errors make the bank unusable
// or break a rule (unknown placeholder, forbidden phrase, duplicate); coverage shows which cells
// of occasion x feeling x stance are still thin, so whoever writes the next batch knows where.

export type BankFinding = { readonly severity: "error" | "warning"; readonly code: string; readonly block: string | null; readonly text: string };
export type CoverageCell = { readonly occasion: Occasion; readonly feeling: string; readonly stance: string; readonly count: number };
export type BankReport = {
  readonly ok: boolean;
  readonly blocks: number;
  readonly signatureLines: number;
  readonly findings: readonly BankFinding[];
  readonly coverage: readonly CoverageCell[];
  /** Cells with no block at all: the engine falls back to a neighbouring feeling there. */
  readonly empty: number;
  /** Cells below the target count. */
  readonly thin: number;
};

/** Blocks per cell the bank should reach; below it the text starts to repeat across runs. */
export const COVERAGE_TARGET = 40;
/** How many blocks of one cell may start with the same five words. */
export const NEAR_DUPLICATE_LIMIT = 3;
/** Occasions that are not questions only vary by feeling (and pressured by reaction). */
const QUESTIONS = new Set<string>(QUESTION_OCCASIONS);

const norm = (t: string): string =>
  t
    .toLowerCase()
    .replace(/\{[a-z]+\}/gi, "x")
    .replace(/[„“”"'’.,!?;:()…–-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function stancesFor(occasion: Occasion): readonly string[] {
  if (QUESTIONS.has(occasion)) return STANCES;
  if (occasion === "pressured") return PRESSURE_RESPONSES;
  return ["*"];
}

export function checkBank(
  bank: Bank,
  opts: { knownVillagers?: ReadonlySet<string>; secretsOf?: ReadonlyMap<string, ReadonlySet<string>>; parseIssues?: readonly ParseIssue[]; target?: number } = {},
): BankReport {
  const findings: BankFinding[] = [];
  const add = (severity: "error" | "warning", code: string, b: Block | null, text: string) => findings.push({ severity, code, block: b?.id ?? null, text });
  for (const p of opts.parseIssues ?? []) findings.push({ severity: "error", code: "PARSE", block: null, text: `${p.file}:${p.line}: ${p.text}` });

  const ids = new Set<string>();
  const texts = new Map<string, string>();
  const known = new Set(Object.keys(PLACEHOLDERS));
  for (const b of bank.blocks) {
    if (ids.has(b.id)) add("error", "DUPLICATE_ID", b, `Die id „${b.id}“ gibt es mehrfach.`);
    ids.add(b.id);
    const n = norm(b.text);
    const twin = texts.get(n);
    if (twin !== undefined) add("error", "DUPLICATE_TEXT", b, `Gleicher Text wie ${twin}.`);
    else texts.set(n, b.id);

    for (const p of placeholdersOf(b.text)) if (!known.has(p)) add("error", "UNKNOWN_PLACEHOLDER", b, `Unbekannter Platzhalter {${p}}.`);
    if (/[{}]/.test(b.text.replace(/\{[A-Za-z]+\}/g, ""))) add("error", "BROKEN_BRACES", b, "Geschweifte Klammer ohne gültigen Platzhalter.");
    const allowed = new Set(["*", ...stancesFor(b.occasion)]);
    if (!allowed.has(b.stance)) add("error", "STANCE_FOR_OCCASION", b, `Haltung „${b.stance}“ passt nicht zu „${b.occasion}“ (erlaubt: ${[...allowed].join(", ")}).`);
    for (const f of FORBIDDEN_PHRASES) if (n.includes(f)) add("error", "FORBIDDEN_PHRASE", b, `Enthält die verbotene Floskel „${f}“.`);
    if (b.occasion === "about_person" && !b.text.includes("{Person}")) add("warning", "PERSON_MISSING", b, "about_person ohne {Person}.");
    if (formalAddress(b.text, b.villager !== undefined)) add("warning", "FORMAL_ADDRESS", b, "Siezt den Ermittler; der Ermittler duzt alle, die Antwort duzt zurück. Wird im Spiel übersprungen.");
    if (b.toward !== undefined && b.occasion !== "about_person") add("error", "TOWARD_OCCASION", b, "toward gibt es nur bei about_person.");
    if (b.villager !== undefined && b.stance === "*" && (QUESTION_OCCASIONS as readonly string[]).includes(b.occasion)) add("warning", "SIGNATURE_ANY_STANCE", b, "Signatursatz zu einer Frage ohne Haltung: zählt nur als Ausweichen, nie als Antwort.");
    if (b.occasion === "pressured" && b.stance === "*" && b.villager === undefined) add("warning", "PRESSURE_ANY", b, "Druck-Baustein ohne Reaktion passt zu jeder Reaktion.");
    if (b.villager !== undefined && opts.knownVillagers !== undefined && !opts.knownVillagers.has(b.villager)) {
      add("error", "UNKNOWN_VILLAGER", b, `Signatursatz für unbekannte Person ${b.villager}.`);
    }
    if (b.secret !== undefined) {
      if (b.villager === undefined) add("error", "SECRET_WITHOUT_VILLAGER", b, "Ein Geheimnis-Filter gibt es nur bei Signatursätzen (mit villager).");
      else if (opts.secretsOf !== undefined && !(opts.secretsOf.get(b.villager)?.has(b.secret) ?? false)) add("error", "UNKNOWN_SECRET", b, `${b.villager} hat kein Geheimnis „${b.secret}“.`);
    }
    if (/TODO|XXX|lorem/i.test(b.text)) add("error", "PLACEHOLDER_TEXT", b, "Platzhaltertext.");
  }

  // Beinahe-Dubletten: gleicher Anfang (erste fünf Wörter) in derselben Zelle, oft wiederholt.
  // Die exakte Dublettenprüfung oben fängt nur wörtlich Gleiches; bei Massenproduktion
  // entstehen sonst hunderte Varianten desselben Satzes mit ausgetauschtem Wort.
  const openings = new Map<string, Block[]>();
  for (const b of bank.blocks) {
    if (b.villager !== undefined) continue;
    const start = norm(b.text).split(" ").slice(0, 5).join(" ");
    if (start.split(" ").length < 5) continue;
    const key = `${b.occasion}|${b.feeling}|${b.stance}|${start}`;
    const list = openings.get(key) ?? [];
    list.push(b);
    openings.set(key, list);
  }
  for (const [key, list] of openings) {
    if (list.length > NEAR_DUPLICATE_LIMIT) {
      add("warning", "NEAR_DUPLICATE", list[0]!, `${list.length} Bausteine in ${key.split("|").slice(0, 3).join(" · ")} beginnen gleich („${key.split("|")[3]} …“), höchstens ${NEAR_DUPLICATE_LIMIT}: ${list.slice(0, 5).map((b) => b.id).join(", ")} …`);
    }
  }

  // Abdeckung: nur die gemeinsame Bank, Signatursätze zählen nicht.
  const shared = bank.blocks.filter((b) => b.villager === undefined);
  const target = opts.target ?? COVERAGE_TARGET;
  const coverage: CoverageCell[] = [];
  for (const occasion of OCCASIONS) {
    const pool = shared.filter((b) => b.occasion === occasion);
    for (const feeling of FEELINGS) {
      for (const stance of stancesFor(occasion)) {
        const count = pool.filter((b) => (b.feeling === "*" || b.feeling === feeling) && (b.stance === "*" || stance === "*" || b.stance === stance)).length;
        coverage.push({ occasion, feeling, stance, count });
      }
    }
  }
  const empty = coverage.filter((c) => c.count === 0).length;
  const thin = coverage.filter((c) => c.count < target).length;
  const errors = findings.filter((f) => f.severity === "error").length;
  return { ok: errors === 0, blocks: bank.blocks.length, signatureLines: bank.blocks.length - shared.length, findings, coverage, empty, thin };
}
