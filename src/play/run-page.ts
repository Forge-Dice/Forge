import type { Cast } from "../village/casting.ts";
import type { Run } from "../village/run.ts";
import type { Reaction } from "../village/reaction.ts";
import type { VillageState } from "../village/register.ts";
import { FEELING_DE, STANCE_DE, type Occasion } from "../village/voice/blocks.ts";
import { escape, layout } from "./web-page.ts";

// Run page of the case tester: five cases carved from the village by one seed, and how every
// participant reacts in each of them (feeling, stance, generated answers). German only for now.

const CRIME = { murder: "Mord", theft: "Diebstahl", curse: "Fluch", disappearance: "Verschwinden", heartpiece: "Herzstück" } as const;
const MECHANISM = { ordinary: "Rein menschlich", mixed: "Gemischt menschlich und übernatürlich", supernatural: "Übernatürlich" } as const;
const HARM = { killed: "getötet", stolen: "gestohlen", desecrated: "geschändet" } as const;
const ROLE = { culprit: "Täter", victim: "Opfer", involved: "beteiligt" } as const;
const TEMPER = { soft: "weich", hard: "hart", cold: "kalt", sly: "verschlagen", mad: "wahnhaft" } as const;
const OCCASION: Readonly<Record<Occasion, string>> = {
  greeting: "Begrüßung",
  whereabouts: "Wo warst du?",
  about_victim: "Über das Opfer",
  suspicion: "Wer war es?",
  about_person: "Über jemanden",
  own_secret: "Eigenes Geheimnis",
  pressured: "Unter Druck",
  out_of_patience: "Geduld am Ende",
  secret_exposed: "Geheimnis aufgeflogen",
  heartpiece_lost: "Herzstück verloren",
  nachhaken: "Bleibt dabei",
  einlenken: "Lenkt ein",
  nachlegen: "Legt nach",
  abwehren: "Wehrt ab",
};

const STYLE = `
.run .answers{list-style:none;padding:0;margin:.4em 0}
.run .answers li{margin:.45em 0}
.run .answers .q{display:block;font-size:.85em;opacity:.75}
.run .answers .lie{color:#b3261e}
.run .answers .gap{opacity:.6}
.run .why{font-size:.9em;opacity:.8}
.run .gm{font-size:.85em;opacity:.7}
`;

function reactionCard(r: Reaction): string {
  const v = r.villager;
  const answers = r.answers
    .map((a) => {
      const head = `${OCCASION[a.occasion]}${a.stance === null ? "" : ` · ${STANCE_DE[a.stance]}`} · ${FEELING_DE[a.feeling]}`;
      const cls = a.blockId === null ? "gap" : a.truthful === false ? "lie" : "";
      return `<li class="${cls}"><span class="q">${escape(head)}${a.blockId === null ? "" : ` · <code>${escape(a.blockId)}</code>`}</span>„${escape(a.text)}“</li>`;
    })
    .join("");
  const s = r.stake;
  const gm = r.realFeeling !== r.feeling ? `<p class="gm">Spielleitung: zeigt ${FEELING_DE[r.feeling]}, fühlt ${FEELING_DE[r.realFeeling]}.</p>` : "";
  return `<section class="card person"><h3>${escape(v.name)}</h3>
<p class="meta">${ROLE[r.role]} · ${TEMPER[v.temperament]} · ${FEELING_DE[r.feeling]}, dazu ${FEELING_DE[r.secondFeeling]} · Geduld ${r.patience}</p>
<p class="why">Nähe zum Opfer ${s.victimCloseness}, zum Täter ${s.culpritTie}, eigenes Risiko ${s.ownRisk}${r.why.length === 0 ? "" : `: ${escape(r.why.join("; "))}`}</p>
${gm}${r.answers.length === 0 ? `<p class="muted">${r.role === "victim" ? "Spricht nicht mehr." : "Sagt nichts."}</p>` : `<ul class="answers">${answers}</ul>`}</section>`;
}

/** One line on what happened in a case: "Mord an …" or "… von … gestohlen". */
export function caseTitle(village: VillageState, cast: Cast): string {
  const name = (id: string) => village.villagers.find((v) => v.id === id)?.name ?? id;
  const victims = cast.participants.filter((p) => p.role === "victim").map((p) => name(p.id));
  return cast.target === null ? `${CRIME[cast.crime]} an ${victims.join(" und ")}` : `${cast.target.heartpiece.name} von ${name(cast.target.owner)} ${HARM[cast.target.harm]}`;
}

export function renderRun(start: VillageState, run: Run, opts: { next: number; padded: boolean; meta?: string }): string {
  const name = (id: string) => start.villagers.find((v) => v.id === id)?.name ?? id;
  const link = (seed: number, pad: boolean) => `/dorf/run?seed=${seed}${pad ? "&fuellen=1" : ""}`;
  const cases = run.cases
    .map((c) => {
      const culprits = c.cast.participants.filter((p) => p.role === "culprit").map((p) => name(p.id));
      const what = caseTitle(start, c.cast);
      return `<section class="card" id="fall-${c.index}"><h2>Fall ${c.index}: ${escape(what)}</h2>
<p class="lead-ink">${MECHANISM[c.cast.mechanism]}${c.cast.fakeHaunting ? ", sieht aus wie ein Fluch" : ""}. Täter: ${escape(culprits.join(" und "))}. ${Math.round(c.cast.liarShare * 100)} % der Befragbaren lügen.</p>
${c.problems.length === 0 ? "" : `<ul class="findings">${c.problems.map((p) => `<li class="error">${escape(p)}</li>`).join("")}</ul>`}
<p><a class="button" href="/dorf/verhoer?seed=${run.seed}&amp;fall=${c.index}${opts.padded ? "&amp;fuellen=1" : ""}">Diesen Fall verhören</a> <a class="button" href="/dorf/ermittlung?seed=${run.seed}&amp;fall=${c.index}${opts.padded ? "&amp;fuellen=1" : ""}${escape(opts.meta ?? "")}">Ermitteln (Spuren und Zeit)</a></p>
<div class="grid">${c.reactions.map(reactionCard).join("")}</div></section>`;
    })
    .join("");
  return layout(
    `Run ${run.seed} · ${start.name}`,
    `<header class="topbar"><a class="home" href="/dorf"><span aria-hidden="true">←</span> Dorfregister</a><div class="case-title"><p class="kicker">Run · Seed ${run.seed}</p><h1>Fünf Fälle aus ${escape(start.name)}</h1></div></header>
<main class="manual village run">
<section class="card"><p class="lead-ink">Dieselben ${start.villagers.length} Leute, jeder Seed schnitzt andere Fälle. Die Fälle bauen aufeinander auf: Wer tot ist, bleibt tot, kein Täter schlägt zweimal zu, und Trauer aus einem früheren Fall färbt die späteren. Die Antworten kommen aus den Textbausteinen in <code>content/stimmen/</code>.</p>
<p><a class="button" href="${link(opts.next, opts.padded)}">Neuen Run würfeln</a> ${opts.padded ? `<a class="button ghost" href="${link(run.seed, false)}">Nur echte Bewohner</a>` : `<a class="button ghost" href="${link(run.seed, true)}">Mit Platzhaltern auf 200 auffüllen</a>`}</p>
${opts.padded ? `<p class="muted">Aufgefüllt mit Platzhaltern („Platz-…“), bis Codex alle 200 geschrieben hat.</p>` : ""}
${run.problems.length === 0 ? "" : `<ul class="findings">${run.problems.map((p) => `<li class="error">${escape(p)}</li>`).join("")}</ul>`}
<p>${run.cases.map((c) => `<a href="#fall-${c.index}">Fall ${c.index}</a>`).join(" · ")}</p></section>
${cases}
</main>`,
    "",
    STYLE,
  );
}
