import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { checkVillage } from "./check.ts";
import { checkTraceTexts, traceSamples, traceSlots, traceVariety } from "./evidence.ts";
import { readVillageDir } from "./load.ts";
import { HAGSEND_DIR } from "./hagsend.ts";
import { parseVillage } from "./register.ts";
import { loadBankFiles, BANK_DIR } from "./voice/bank-files.ts";
import { checkBank, COVERAGE_TARGET } from "./voice/check-bank.ts";
import { FEELING_DE } from "./voice/blocks.ts";
import { LINES_FILE, parseInvestigatorLines, type InvestigatorLines } from "./ermittler.ts";
import { formalAddress } from "./voice/voice.ts";

// npm run check:dorf [-- --dir content/dorf/hagsend] and npm run check:stimmen [-- --dir content/stimmen]
// [--target 40]. Exit code 1 on errors, so Codex (or CI) can loop until everything is green.

const args = process.argv.slice(2);
const what = args[0];
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? undefined : args[i + 1];
};
const dirUrl = (d: string | undefined, fallback: URL) => (d === undefined ? fallback : pathToFileURL(resolve(d) + "/"));

function dorf(): number {
  const dir = dirUrl(opt("dir"), HAGSEND_DIR);
  const { input, issues } = readVillageDir(dir);
  for (const i of issues) console.log(`FEHLER  ${i.file}: ${i.text}`);
  if (input === null || issues.length > 0) {
    console.log(`\n${issues.length} Dateifehler. Erst die beheben, dann prüft check:dorf die Dorfregeln.`);
    return 1;
  }
  const village = parseVillage(input);
  // --spuren: alle Spuren, die spuren.json neu formulieren darf, mit der eingebauten Fassung.
  if (args.includes("--spuren")) {
    const slots = traceSlots(village);
    let open = 0;
    for (const s of slots) {
      const n = traceVariety(village, s.feature, s.place, s.kind);
      if (n === 0) open++;
      console.log(`${s.feature} · ${s.place} (${s.kind}, ${s.label}) · ${n === 0 ? "nur eingebaut" : `${n} Fassungen`}
  Text: ${s.text}
  Deutung: ${s.reading}`);
      if (n > 0 && args.includes("--beispiele")) for (const x of traceSamples(village, s, 5)) console.log(`  Beispiel: ${x}`);
    }
    const p = village.traceParts;
    const places = [...new Set(slots.map((s) => s.place))];
    const kinds = [...new Set(slots.map((s) => s.kind))];
    console.log(`
${slots.length} Spuren, ${open} noch ohne Bausteine.
Stellen: ${places.map((x) => `${x} ${p.stellen[x]?.length ?? 0}`).join(", ")}
Zustände: ${kinds.map((x) => `${x} ${p.zustaende[x]?.length ?? 0}`).join(", ")}
Rahmen: ${kinds.map((x) => `${x} ${p.rahmen[x]?.length ?? 0}`).join(", ")}`);
    return 0;
  }
  const raw = checkVillage(village);
  // --offen: parallel runs write different parts of liste.json at the same time. A reference to a
  // person that is in liste.json but not written yet is then only a hint, not an error.
  const open = args.includes("--offen") ? rosterSlugs(dir) : new Set<string>();
  const report = {
    ...raw,
    findings: raw.findings.map((f) => {
      const target = f.code === "UNKNOWN_PERSON" ? /unbekannte Person villager:([a-z0-9-]+)/.exec(f.text)?.[1] : undefined;
      return target !== undefined && open.has(target) ? { ...f, severity: "warning" as const, code: "OPEN_PERSON", text: `${f.text} (steht in liste.json, wird parallel geschrieben)` } : f;
    }),
  };
  const extra = [...takenNames(village.villagers), ...rosterIssues(dir, village.villagers), ...checkTraceTexts(village).map((t) => `FEHLER  ${t}`)];
  for (const f of extra) console.log(f);
  const extraErrors = extra.filter((l) => l.startsWith("FEHLER")).length;
  for (const f of report.findings) console.log(`${f.severity === "error" ? "FEHLER " : "Hinweis"} ${f.code}${f.who === null ? "" : ` (${f.who})`}: ${f.text}`);
  const errors = report.findings.filter((f) => f.severity === "error").length;
  console.log(`\n${report.stats.people} Personen · ${errors + extraErrors} Fehler · ${report.findings.length - errors + extra.length - extraErrors} Hinweise`);
  return errors + extraErrors > 0 ? 1 : 0;
}

function rosterSlugs(dir: URL): Set<string> {
  try {
    const roster: unknown = JSON.parse(readFileSync(new URL("liste.json", dir), "utf8"));
    return new Set(Array.isArray(roster) ? roster.map((r: { slug?: unknown }) => r.slug).filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

type Person = { readonly id: string; readonly name: string; readonly sex: string; readonly age: number };

/** Names already used in Nebelakten (docs/codex/nebelakten-namen.txt). */
function takenNames(people: readonly Person[]): string[] {
  const file = new URL("../../docs/codex/nebelakten-namen.txt", import.meta.url);
  if (!existsSync(file)) return [];
  const full = new Set<string>();
  const sur = new Set<string>();
  let section = "";
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    if (line.startsWith("# [")) section = line;
    else if (line.startsWith("#") || line.trim() === "") continue;
    else if (section.includes("voll")) full.add(line.trim());
    else sur.add(line.trim());
  }
  const out: string[] = [];
  for (const p of people) {
    if (full.has(p.name)) out.push(`FEHLER  NAME_TAKEN (${p.name}): Der Name kommt schon in Nebelakten vor.`);
    else if (sur.has(p.name.split(" ").at(-1)!)) out.push(`Hinweis SURNAME_TAKEN (${p.name}): Der Nachname kommt schon in Nebelakten vor.`);
  }
  return out;
}

/** liste.json: the plan of all ~200 people (Auftrag 1). Person files must match it. */
function rosterIssues(dir: URL, people: readonly Person[]): string[] {
  const file = new URL("liste.json", dir);
  if (!existsSync(file)) return [];
  let roster: { slug?: string; name?: string; sex?: string; age?: number }[];
  try {
    roster = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    return [`FEHLER  liste.json: kein gültiges JSON: ${(e as Error).message}`];
  }
  if (!Array.isArray(roster)) return ["FEHLER  liste.json: muss ein Array sein."];
  const out: string[] = [];
  const slugs = new Set<string>();
  const names = new Set<string>();
  for (const r of roster) {
    if (typeof r.slug !== "string" || typeof r.name !== "string") {
      out.push(`FEHLER  liste.json: Eintrag ohne slug oder name: ${JSON.stringify(r).slice(0, 80)}`);
      continue;
    }
    if (slugs.has(r.slug)) out.push(`FEHLER  liste.json: slug ${r.slug} doppelt.`);
    if (names.has(r.name)) out.push(`FEHLER  liste.json: Name ${r.name} doppelt.`);
    slugs.add(r.slug);
    names.add(r.name);
    const p = people.find((x) => x.id === `villager:${r.slug}`);
    if (p !== undefined && (p.name !== r.name || p.sex !== r.sex || p.age !== r.age)) out.push(`FEHLER  personen/${r.slug}.json passt nicht zu liste.json (Name, Geschlecht oder Alter).`);
  }
  for (const p of people) if (!slugs.has(p.id.slice(9))) out.push(`Hinweis NOT_IN_ROSTER (${p.name}): steht nicht in liste.json.`);
  const missing = roster.filter((r) => typeof r.slug === "string" && !people.some((p) => p.id === `villager:${r.slug}`)).length;
  if (missing > 0) out.push(`Hinweis ROSTER_OPEN: ${missing} von ${roster.length} Personen aus liste.json haben noch keine Datei.`);
  return out;
}

/** content/stimmen/ermittler/zeilen.json: parses (Zod) and checks reactions for placeholders and Sie-form. Returns the error count. */
function checkErmittler(): number {
  let lines: InvestigatorLines;
  try {
    lines = parseInvestigatorLines(readFileSync(LINES_FILE, "utf8"));
  } catch (e) {
    console.log(`FEHLER ERMITTLER_ZEILEN: content/stimmen/ermittler/zeilen.json lässt sich nicht lesen: ${(e as Error).message.slice(0, 600)}`);
    return 1;
  }
  let errors = 0;
  const bad = (where: string, x: string) => {
    if (/\{(?!Anrede\})[^}]*\}/.test(x)) {
      console.log(`FEHLER ERMITTLER_PLATZHALTER [${where}]: nur {Anrede} ist erlaubt: „${x}“`);
      errors++;
    }
    if (formalAddress(x, true)) {
      console.log(`FEHLER ERMITTLER_SIE [${where}]: der Ermittler wird geduzt: „${x}“`);
      errors++;
    }
  };
  let own = 0;
  for (const [temp, byOutcome] of Object.entries(lines.einstiegAntwort.temperament ?? {}))
    for (const [outcome, byTone] of Object.entries(byOutcome ?? {}))
      for (const [tone, xs] of Object.entries(byTone ?? {})) for (const x of xs ?? []) (own++, bad(`einstiegAntwort.temperament.${temp}.${outcome}.${tone}`, x));
  for (const [tone, e] of Object.entries(lines.einwuerfe))
    for (const [temp, byOutcome] of Object.entries(e.temperament ?? {}))
      for (const [outcome, xs] of Object.entries(byOutcome ?? {})) for (const x of xs ?? []) (own++, bad(`einwuerfe.${tone}.temperament.${temp}.${outcome}`, x));
  for (const [tone, xs] of Object.entries(lines.einstiegAntwort.egal ?? {})) for (const x of xs ?? []) bad(`einstiegAntwort.egal.${tone}`, x);
  // Antworten auf einen Vorhalt: nur {Zeuge} (wer es gesagt hat), geduzt wie alles andere.
  let vorhalt = 0;
  for (const [kind, byReaction] of Object.entries(lines.vorhaltAntwort ?? {}))
    for (const [reaction, xs] of Object.entries(byReaction ?? {}))
      for (const x of xs ?? []) {
        vorhalt++;
        bad(`vorhaltAntwort.${kind}.${reaction}`, x.replaceAll("{Zeuge}", "Zeuge"));
      }
  console.log(`Ermittler-Zeilen: gelesen, ${own} Reaktionen nach Temperament, ${Object.values(lines.einstiegAntwort.egal ?? {}).flat().length} egal-Einstiege, ${vorhalt} Antworten auf Vorhalte.`);
  return errors;
}

function stimmen(): number {
  const dir = dirUrl(opt("dir"), BANK_DIR);
  const loaded = loadBankFiles(dir);
  const village = readVillageDir(dirUrl(opt("dorf"), HAGSEND_DIR)).input;
  const known = new Set((village?.villagers ?? []).map((v) => v.id as string));
  const target = Number(opt("target") ?? COVERAGE_TARGET);
  const secretsOf = new Map((village?.villagers ?? []).map((v) => [v.id as string, new Set(v.secrets.map((x) => x.id))]));
  const report = checkBank(loaded.bank, { knownVillagers: known, secretsOf, parseIssues: loaded.issues, target });
  const shown = report.findings.slice(0, 200);
  for (const f of shown) console.log(`${f.severity === "error" ? "FEHLER " : "Hinweis"} ${f.code}${f.block === null ? "" : ` [${f.block}]`}: ${f.text}`);
  if (report.findings.length > shown.length) console.log(`… und ${report.findings.length - shown.length} weitere.`);
  // Abdeckung: die dünnsten Zellen zuerst, damit klar ist, wo der nächste Stapel hin muss.
  const thin = [...report.coverage].filter((c) => c.count < target).sort((a, b) => a.count - b.count);
  if (thin.length > 0) {
    console.log(`\nDünne Zellen (unter ${target} Bausteinen), die dünnsten zuerst:`);
    for (const c of thin.slice(0, 40)) console.log(`  ${String(c.count).padStart(4)}  ${c.occasion} · ${FEELING_DE[c.feeling as keyof typeof FEELING_DE] ?? c.feeling} · ${c.stance}`);
    if (thin.length > 40) console.log(`  … und ${thin.length - 40} weitere.`);
  }
  const ermittler = checkErmittler();
  const errors = report.findings.filter((f) => f.severity === "error").length + ermittler;
  console.log(`\n${loaded.files.length} Dateien · ${report.blocks} Bausteine (${report.signatureLines} Signatursätze) · ${errors} Fehler · ${report.empty} leere und ${report.thin} dünne Zellen von ${report.coverage.length}`);
  return errors > 0 ? 1 : 0;
}

if (what === "dorf") process.exitCode = dorf();
else if (what === "stimmen") process.exitCode = stimmen();
else {
  console.log("Aufruf: check-cli.ts dorf|stimmen [--dir <ordner>] [--target <n>] [--offen]");
  process.exitCode = 2;
}
