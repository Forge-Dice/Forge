import type { Cast } from "../village/casting.ts";
import type { VillageReport } from "../village/check.ts";
import type { VillageState, Villager } from "../village/register.ts";
import { escape, layout } from "./web-page.ts";

// Dorf page of the case tester: the village register, the result of the rules check and one
// cast drawn from it. German only for now.

const CRIME = { murder: "Mord", theft: "Diebstahl", curse: "Fluch", disappearance: "Verschwinden", heartpiece: "Herzstück" } as const;
const MECHANISM = { ordinary: "rein menschlich", mixed: "gemischt", supernatural: "übernatürlich" } as const;
const ROLE = { direct_actor: "ausführend", planner: "planend", facilitator: "helfend" } as const;
const TIER = { anchor: "Anker (nie Täter)", core: "Kernfigur", generated: "generiert" } as const;
const STATUS = { alive: "lebt", dead: "tot", banished: "verbannt", jailed: "eingesperrt", missing: "verschwunden", cursed: "verflucht" } as const;
const SUPER = { none: "glaubt nicht daran", believer: "glaubt daran", contact: "Kontakt", afflicted: "selbst betroffen" } as const;
const TEMPER = { soft: "weich", hard: "hart", cold: "kalt", sly: "verschlagen", mad: "wahnhaft" } as const;
const BOND = { family: "Familie:", love: "liebt", loyalty: "treu zu", owes: "schuldet", owed: "bekommt noch von", feud: "Feind:", complicity: "Komplize von" } as const;
const CAP = { murder: "Mord", theft: "Diebstahl", curse: "Fluch", arson: "Brandstiftung", blackmail: "Erpressung", poison: "Gift" } as const;

const STYLE = `
.village .person h3{margin-bottom:.2em}
.village .meta{margin:.1em 0 .6em;opacity:.8;font-size:.95em}
.village blockquote{margin:.5em 0;padding-left:.8em;border-left:3px solid currentColor;opacity:.9;font-style:italic}
.village dl.facts{display:grid;grid-template-columns:max-content 1fr;gap:.25em .8em;margin:.4em 0}
.village dl.facts dt{font-weight:600}
.village dl.facts dd{margin:0}
.village .findings li.error{color:#b3261e;font-weight:600}
.village .grid{display:grid;gap:1rem;grid-template-columns:repeat(auto-fill,minmax(320px,1fr))}
.village .cast li{margin:.35em 0}
`;

function nameOf(village: VillageState, id: string): string {
  return village.villagers.find((v) => v.id === id)?.name ?? village.pendingPeople.find((p) => p.id === id)?.name ?? id;
}

function personCard(village: VillageState, v: Villager): string {
  const facts: [string, string][] = [
    ["Standardlüge", `„${v.standingLie.claim}“`],
    ["Geheimnisse", v.secrets.map((s) => `${s.text} (Schwere ${s.severity})`).join(" · ")],
    ["Feind", v.feuds.map((f) => `${nameOf(village, f.with)}: ${f.cause}`).join(" · ")],
    ["Deckt", v.protects.map((p) => `${nameOf(village, p.who)}: ${p.why}`).join(" · ")],
    ["Eigenheit", v.quirks.map((q) => `${q.text} Folge: ${q.behaviour}`).join(" · ")],
    ["Stimme", [v.voice.syntax, v.voice.tic].filter((t) => t !== "").join(". ")],
    ["Unter Druck", `${v.pressureText} Geduld: ${v.patience} Fragen.`],
    ["Fähig zu", v.capableOf.length === 0 ? "nichts" : v.capableOf.map((c) => CAP[c]).join(", ") + (v.hasKilled ? " (hat getötet)" : "")],
    ["Übernatürlich", SUPER[v.supernatural]],
    ["Temperament", TEMPER[v.temperament]],
    ["Bindungen", v.bonds.map((b) => `${BOND[b.kind]} ${nameOf(village, b.to)} (${b.strength}): ${b.note}`).join(" · ")],
    ["Herzstücke", v.heartpieces.map((h) => `${h.name} (${h.strength}): ${h.text}`).join(" · ")],
    ["Sekte", v.sect === null ? "keine" : (village.sects.find((s) => s.id === v.sect)?.name ?? v.sect)],
  ];
  if (v.memories.length > 0) facts.push(["Erinnert sich", v.memories.map((m) => m.text).join(" · ")]);
  return `<section class="card person"><h3>${escape(v.name)}, ${v.age}, ${escape(v.trade)}</h3>
<p class="meta">${escape(TIER[v.tier])} · ${escape(village.factions.find((f) => f.id === v.faction)?.name ?? "")} · ${escape(v.home)} · ${STATUS[v.status]}</p>
${v.voice.sampleLines.map((l) => `<blockquote>„${escape(l)}“</blockquote>`).join("")}
<dl class="facts">${facts.map(([k, t]) => `<dt>${escape(k)}</dt><dd>${escape(t)}</dd>`).join("")}</dl></section>`;
}

function castSection(village: VillageState, cast: Cast | null, problem: string | null, seed: number, next: number): string {
  const again = `<p><a class="button" href="/dorf?seed=${next}#besetzung">Neue Besetzung würfeln</a> <a class="button ghost" href="/dorf/run?seed=${seed}">Run mit 5 Fällen</a> <span class="muted">Seed ${seed}</span></p>`;
  if (cast === null) return `<section class="card" id="besetzung"><h2>Fallbesetzung</h2><p>${escape(problem ?? "")}</p>${again}</section>`;
  const line = (p: Cast["participants"][number]) => {
    const role = p.role === "culprit" ? `Täter (${ROLE[p.culpritRole!]})` : p.role === "victim" ? "Opfer" : "beteiligt";
    const ties = p.ties.length === 0 ? "" : ` · ${p.ties.join(", ")}`;
    const silent = p.role === "victim" && (cast.crime === "murder" || cast.crime === "disappearance");
    const lie = silent ? (cast.crime === "murder" ? " · tot" : " · verschwunden") : p.lie === null ? " · sagt die Wahrheit" : ` · lügt: ${p.lie.reason}`;
    return `<li><strong>${escape(nameOf(village, p.id))}</strong>: ${escape(role + ties + lie)}</li>`;
  };
  const pairs = cast.forbiddenPairs.map(([a, b]) => `${nameOf(village, a)} und ${nameOf(village, b)}`);
  return `<section class="card" id="besetzung"><h2>Fallbesetzung</h2>
<p class="lead-ink">${CRIME[cast.crime]}, ${MECHANISM[cast.mechanism]}${cast.fakeHaunting ? ", sieht aus wie ein Fluch (falscher Spuk)" : ""}. ${Math.round(cast.liarShare * 100)} % der Befragbaren lügen.</p>
<ul class="cast">${cast.participants.map(line).join("")}</ul>
${pairs.length === 0 ? "" : `<p>Verbotene Paare (zusammen befragt gibt es Streit): ${escape(pairs.join("; "))}</p>`}
${cast.problems.length === 0 ? "<p>Die Besetzung hält die Dorfregeln ein.</p>" : `<ul class="findings">${cast.problems.map((p) => `<li class="error">${escape(p)}</li>`).join("")}</ul>`}
<p class="muted">Nur die Besetzung: Aus ihr einen spielbaren Fall zu bauen ist der nächste Schritt.</p>
${again}</section>`;
}

export function renderVillage(village: VillageState, report: VillageReport, cast: Cast | null, castProblem: string | null, seed: number, next: number): string {
  const errors = report.findings.filter((f) => f.severity === "error");
  const warnings = report.findings.filter((f) => f.severity === "warning");
  const s = report.stats;
  const finding = (f: VillageReport["findings"][number]) => `<li class="${f.severity}">${f.who === null ? "" : `<strong>${escape(f.who)}</strong>: `}${escape(f.text)}</li>`;
  return layout(
    `Dorfregister ${village.name}`,
    `<header class="topbar"><a class="home" href="/"><span aria-hidden="true">←</span> Alle Fälle</a><div class="case-title"><p class="kicker">Dorfregister</p><h1>${escape(village.name)}</h1></div></header>
<main class="manual village">
<section class="card"><h2>Das Dorf</h2><p class="lead-ink">${escape(village.description)}</p>
<p>${s.people} Personen (${s.anchors} Anker, ${s.core} Kernfiguren, ${s.generated} generiert), ${s.alive} am Leben, ${s.women} Frauen und ${s.men} Männer. ${s.capableOfMurder} mögliche Mörder, ${s.haveKilled} haben schon getötet, ${s.supernaturalContact} mit übernatürlichem Kontakt.</p></section>
${castSection(village, cast, castProblem, seed, next)}
<section class="card"><h2>Regelprüfung</h2>
<p>${errors.length === 0 ? "Keine Regel verletzt." : `${errors.length} Regelverstöße.`} ${warnings.length} Hinweise.</p>
<ul class="findings">${[...errors, ...warnings].map(finding).join("")}</ul>
<p class="muted">Automatisch geprüft: Pflichtfelder, Verweise, Doppelungen, Verbotsphrasen, Mischregeln. Ob Stimme und Eigenheit wirklich wiedererkennbar sind, prüft das noch nicht.</p></section>
<section class="card"><h2>Lager</h2><dl class="facts">${village.factions.map((f) => `<dt>${escape(f.name)}</dt><dd>${escape(f.members)}. Glaubt: ${escape(f.believes)}. Hasst ${escape(village.factions.find((g) => g.id === f.hates)?.name ?? "")}: ${escape(f.hatesWhy)}</dd>`).join("")}</dl></section>
${village.sects.length === 0 ? "" : `<section class="card"><h2>Geheimsekten</h2><dl class="facts">${village.sects.map((x) => `<dt>${escape(x.name)}</dt><dd>${escape(x.believes)} Ritual: ${escape(x.ritual)} Erkennungszeichen: ${escape(x.sign)} Will: ${escape(x.wants)} Fürchtet: ${escape(x.fear)} Mitglieder: ${escape(village.villagers.filter((v) => v.sect === x.id).map((v) => v.name).join(", ") || "noch keine")}.</dd>`).join("")}</dl></section>`}
<section class="card"><h2>Gesetze von ${escape(village.name)}</h2><ol>${village.laws.map((l) => `<li><strong>${escape(l.title)}</strong> ${escape(l.text)}</li>`).join("")}</ol></section>
<h2>Personen</h2>
<div class="grid">${village.villagers.map((v) => personCard(village, v)).join("")}</div>
${village.pendingPeople.length === 0 ? "" : `<section class="card"><h2>Erwähnt, noch nicht angelegt</h2><ul>${village.pendingPeople.map((p) => `<li><strong>${escape(p.name)}</strong>: ${escape(p.note)}</li>`).join("")}</ul></section>`}
</main>`,
    "",
    STYLE,
  );
}
