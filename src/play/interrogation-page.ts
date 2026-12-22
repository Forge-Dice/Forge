import type { Cast } from "../village/casting.ts";
import { encodeActions, fullText, QUESTIONS, type Action, type InterrogationState } from "../village/interrogation.ts";
import type { Occasion } from "../village/voice/blocks.ts";
import { escape, layout } from "./web-page.ts";

// Verhör page of the case tester: question the people of one case of a run. The page keeps no
// state; every link carries the whole list of actions, and the server replays it.

const QUESTION_DE: Readonly<Partial<Record<Occasion, string>>> = {
  whereabouts: "Wo warst du?",
  about_victim: "Über das Opfer",
  suspicion: "Wer war es?",
  about_person: "Über jemanden",
  own_secret: "Was verbirgst du?",
};
const KIND_DE = { accusation: "Beschuldigung", secret: "Geheimnis", alibi: "Alibi hält nicht", lie: "Lüge" } as const;
const RESPONSE_DE = { confess: "gesteht", lie_again: "lügt weiter", rage: "tobt", break_down: "bricht zusammen", attack: "greift an", flee: "flieht" } as const;

const STYLE = `
.verhoer .meter{display:inline-block;width:8em;height:.6em;border:1px solid currentColor;vertical-align:middle;margin-left:.4em}
.verhoer .meter span{display:block;height:100%;background:currentColor;opacity:.7}
.verhoer .acts{display:flex;flex-wrap:wrap;gap:.35em;margin:.5em 0}
.verhoer .acts a{font-size:.85em}
.verhoer .log{list-style:none;padding:0}
.verhoer .log li{margin:.6em 0}
.verhoer .log .who{font-size:.85em;opacity:.75;display:block}
.verhoer .log .fx{font-size:.85em;margin:.2em 0 0 1em;opacity:.85}
.verhoer .closed{opacity:.55}
.verhoer .gm{font-size:.9em}
`;

export type InterrogationPageOptions = {
  readonly seed: number;
  readonly caseIndex: number;
  readonly cases: number;
  readonly padded: boolean;
  readonly actions: readonly Action[];
  readonly title: string;
};

function href(o: InterrogationPageOptions, actions: readonly Action[], caseIndex = o.caseIndex): string {
  const q = new URLSearchParams({ seed: String(o.seed), fall: String(caseIndex) });
  if (o.padded) q.set("fuellen", "1");
  if (actions.length > 0) q.set("log", encodeActions(actions));
  return `/dorf/verhoer?${q.toString()}`;
}

const culprits = (cast: Cast) => cast.participants.filter((p) => p.role === "culprit").map((p) => p.id);

export function renderInterrogation(s: InterrogationState, o: InterrogationPageOptions): string {
  const name = (id: string) => s.village.villagers.find((v) => v.id === id)?.name ?? id;
  const more = (a: Action) => href(o, [...o.actions, a]);
  const people = [...s.reactions.values()]
    .map((r) => {
      const id = r.villager.id;
      const left = s.patience.get(id) ?? 0;
      const max = s.maxPatience.get(id) ?? 1;
      const closed = s.closed.has(id);
      const asks = QUESTIONS.map((q) => {
        const again = s.asked.has(`${id}|${q}`);
        return `<a class="button" href="${more({ kind: "ask", who: id, occasion: q })}">${escape(QUESTION_DE[q] ?? q)}${again ? " (nochmal)" : ""}</a>`;
      }).join("");
      const presses = s.leverage
        .filter((l) => l.against === id && !s.usedLeverage.has(l.id))
        .map((l) => `<a class="button" href="${more({ kind: "press", who: id, leverage: l.id })}">Druck: ${escape(KIND_DE[l.kind])} #${l.id}</a>`)
        .join("");
      const state = s.confessed.has(id) ? " · hat gestanden" : closed ? " · redet nicht mehr" : "";
      return `<section class="card person${closed ? " closed" : ""}"><h3>${escape(r.villager.name)}</h3>
<p class="meta">Geduld ${left}/${max}<span class="meter" aria-hidden="true"><span style="width:${Math.round((left / max) * 100)}%"></span></span>${state}</p>
${closed ? "" : `<div class="acts">${asks}${presses}</div>`}</section>`;
    })
    .join("");
  const lev =
    s.leverage.length === 0
      ? `<p class="muted">Noch keine. Druck geht nur mit etwas, das dir andere gegeben haben: eine Beschuldigung, ein Geheimnis, ein Alibi, das nicht hält.</p>`
      : `<ul>${s.leverage.map((l) => `<li>#${l.id} gegen <b>${escape(name(l.against))}</b> (${KIND_DE[l.kind]}, von ${escape(name(l.from))})${s.usedLeverage.has(l.id) ? " · benutzt" : ""}: ${escape(l.text)}</li>`).join("")}</ul>`;
  const log =
    s.log.length === 0
      ? `<p class="muted">Noch nichts gefragt.</p>`
      : `<ol class="log">${s.log
          .map((e) => {
            const what = e.action.kind === "witness" ? (e.action.about === undefined ? "Wen gesehen?" : `Stimmt das mit ${name(e.action.about)}?`) : e.action.kind === "ask" ? (QUESTION_DE[e.action.occasion] ?? e.action.occasion) : e.action.kind === "press" ? `Druck mit #${e.action.leverage}` : e.action.kind === "remark" ? `Einwurf: ${e.action.tone}` : e.action.kind === "farewell" ? "Abschied" : `Gegenfrage: ${e.action.how}`;
            return `<li><span class="who">${escape(name(e.who))} · ${escape(what)}</span>„${escape(fullText(e))}“${e.effects.map((f) => `<p class="fx">${escape(f)}</p>`).join("")}</li>`;
          })
          .join("")}</ol>`;
  const gm = `<details class="card gm"><summary>Spielleitung</summary>
<p>Täter: ${escape(culprits(s.cast).map(name).join(" und "))}.</p>
<p>Signatursätze: ${[...s.reactions.values()].flatMap((r) => r.answers).filter((a) => a.blockId?.startsWith("figur.") === true).length} von ${[...s.reactions.values()].flatMap((r) => r.answers).filter((a) => a.blockId !== null).length} vorbereiteten Antworten.</p>
<ul>${[...s.reactions.values()].map((r) => `<li>${escape(r.villager.name)}: unter Druck ${RESPONSE_DE[r.villager.pressureResponse]}</li>`).join("")}</ul>
${s.leverage.length === 0 ? "" : `<p>Druckmittel: ${s.leverage.map((l) => `#${l.id} ${l.true ? "stimmt" : "falsch"}`).join(", ")}</p>`}</details>`;
  const caseLinks = Array.from({ length: o.cases }, (_, i) => (i + 1 === o.caseIndex ? `<b>Fall ${i + 1}</b>` : `<a href="${href(o, [], i + 1)}">Fall ${i + 1}</a>`)).join(" · ");
  const back = `/dorf/run?seed=${o.seed}${o.padded ? "&fuellen=1" : ""}#fall-${o.caseIndex}`;
  return layout(
    `Verhör · Fall ${o.caseIndex} · Run ${o.seed}`,
    `<header class="topbar"><a class="home" href="${back}"><span aria-hidden="true">←</span> Run ${o.seed}</a><div class="case-title"><p class="kicker">Verhör · Run ${o.seed} · Fall ${o.caseIndex}</p><h1>${escape(o.title)}</h1></div></header>
<main class="manual village verhoer">
<section class="card"><p class="lead-ink">Jede Frage kostet Geduld, Druck kostet mehr, falscher Druck am meisten. Bei null redet die Person in diesem Fall nicht mehr mit dir.</p>
<p>${caseLinks} · <a href="${href(o, [])}">Von vorn</a></p></section>
<div class="grid">${people}</div>
<section class="card"><h2>Deine Druckmittel</h2>${lev}</section>
<section class="card"><h2>Verlauf</h2>${log}</section>
${gm}
</main>`,
    "",
    STYLE,
  );
}
