import { clockText, moonOn, phaseOf, PHASE_DE } from "../village/clock.ts";
import { KIND_DE, type Trace } from "../village/evidence.ts";
import { MOOR_NOTE, moorOffers, waterOffers, accuseView, kindOf, ASK_LABEL, fitLines, foundTraces, looksOf, LEVERAGE_DE, nightRows, openOffers, payLabel, personView, sectNameOf, sectView, sellOffers, TALK_STATE_DE, talkLines, talkOffers, TOO_YOUNG, tooYoung, traceView, type Offer } from "../village/angebot.ts";
import { REPLY_DE } from "../village/interrogation.ts";
import { investigatorLines } from "../village/ermittler.ts";
import { allTraces, carryOut, DIGEST_AT, exhausted, formulasHere, placeOpen, power, searchedOut, searchMinutes, type Action, type InvestigationState } from "../village/investigation.ts";
import { escape, layout } from "./web-page.ts";
import { courtInfo } from "../village/trial.ts";
import { bagName, GIFTS } from "../village/purse.ts";
import { NO_META, PATHS, runMetaQuery, type RunMeta } from "../village/paths.ts";
import { caseRecord, recordScript } from "../village/meta.ts";
import { finaleOpen, finaleView, signsOfRun } from "../village/finale.ts";
import { FRAGMENTS, plotPlace } from "../village/plot.ts";
import { runQuery } from "../village/lauf.ts";
import { SCHWERE_DE } from "../village/schwere.ts";
import { BAND_DE, bandOf } from "../village/sects.ts";
import { CHECK_DE } from "../village/checks.ts";

// Ermittlung page of the case tester: a whole case with clock, places, traces and the notebook.
// Like /dorf/verhoer it keeps no state: every link carries the action list, the server replays it.

const KIND_ICON = { physical: "◆", statement: "❝", document: "✉", body: "✝", supernatural: "☾" } as const;

const STYLE = `
.ermittlung .acts{display:flex;flex-wrap:wrap;gap:.35em;margin:.5em 0}
.ermittlung .acts a{font-size:.85em}
.ermittlung .log{list-style:none;padding:0}
.ermittlung .log li{margin:.6em 0}
.ermittlung .log .who{font-size:.85em;opacity:.75;display:block}
.ermittlung .log .fx{font-size:.85em;margin:.2em 0 0 1em;opacity:.85}
.ermittlung .closed{opacity:.55}
.ermittlung .gm{font-size:.9em}
.ermittlung .moon{font-size:1.3em;letter-spacing:.2em}
.ermittlung .trace{margin:.6em 0}
.ermittlung .trace .k{font-size:.8em;opacity:.7;text-transform:uppercase;letter-spacing:.05em}
.ermittlung .clock{font-size:1.15em}
.ermittlung .person.talking{outline:2px solid #8a2b1f;outline-offset:2px}
.ermittlung .badge{font-size:.6em;letter-spacing:.08em;text-transform:uppercase;color:#8a2b1f;vertical-align:middle}
.ermittlung .sell summary{cursor:pointer}
.ermittlung.desk3{max-width:1800px;margin:0 auto;padding:18px 22px 48px;display:grid;grid-template-columns:minmax(300px,1fr) minmax(440px,1.45fr) minmax(320px,1.05fr);gap:20px;align-items:start}
.ermittlung .col{display:flex;flex-direction:column;gap:16px;min-width:0}
.ermittlung .col > h2{margin:0;color:var(--paper);font:700 22px var(--display);font-variant:small-caps;letter-spacing:.12em;text-align:center}
.ermittlung .acts{gap:6px}
.ermittlung .card .ghost,.ermittlung .card .ghost:hover{color:var(--ink-soft);border-color:rgba(70,48,28,.4)}
.ermittlung .card .ghost:hover{color:var(--ink);background:rgba(0,0,0,.05)}
.ermittlung .card .meta a:not(.button){color:inherit}
.ermittlung .acts .button{padding:5px 11px;font-size:13.5px;min-height:0;line-height:1.3}
.ermittlung .trace.explained{opacity:.62}
.ermittlung .col-lage .card,.ermittlung .col-akte .card{padding:16px 18px}
.ermittlung .help summary{cursor:pointer;font-size:.9em}
.ermittlung .people{display:flex;flex-direction:column;gap:14px}
.ermittlung .people .person:not(.talking){padding-top:14px;padding-bottom:12px}
.ermittlung .people .person:not(.talking) h3{font-size:18px}
.ermittlung .people .person.talking{box-shadow:var(--shadow),inset 0 4px 0 #8a2b1f}
.ermittlung .people .person.st-new:not(.talking){box-shadow:var(--shadow),inset 0 5px 0 var(--brass),inset 5px 0 0 var(--brass)}
.ermittlung .people .person.st-open:not(.talking){box-shadow:var(--shadow),inset 0 5px 0 var(--ok),inset 5px 0 0 var(--ok)}
.ermittlung .people .person.st-done:not(.talking){box-shadow:var(--shadow),inset 0 5px 0 #7d746a;background:var(--paper-2)}
.ermittlung .chip{display:inline-block;font:700 10.5px var(--sans);letter-spacing:.08em;text-transform:uppercase;padding:.2em .55em;border-radius:4px;margin-left:.45em;vertical-align:middle;color:#fff}
.ermittlung .chip.st-new{background:#9a7426}
.ermittlung .chip.st-open{background:var(--ok)}
.ermittlung .chip.st-done{background:#6b625a}
.ermittlung .legend{display:flex;flex-wrap:wrap;gap:.4em;margin:-4px 0 0;justify-content:center}
.ermittlung .legend .chip{margin:0}
.ermittlung .legend.hint{color:var(--fog);font:italic 13.5px var(--serif);text-align:center}
.ermittlung .marks{float:right;display:flex;gap:3px;margin:-4px -6px 0 8px;opacity:1}
.ermittlung .marks button{min-height:0;width:26px;height:26px;padding:0;justify-content:center;font:700 14px var(--sans);color:#7d746a;background:transparent;border:1px dashed #b9a789;box-shadow:none;transform:none}
.ermittlung .marks button:hover{border-style:solid;color:var(--ink)}
.ermittlung .marks button[aria-pressed=true]{color:#fff;border-style:solid}
.ermittlung .marks button.m-ja[aria-pressed=true]{background:#2f6d8f;border-color:#2f6d8f}
.ermittlung .marks button.m-nein[aria-pressed=true]{background:#8a2b1f;border-color:#8a2b1f}
.ermittlung .marks button.m-frage[aria-pressed=true]{background:#7a4f9a;border-color:#7a4f9a}
.ermittlung .person[data-mark]::after{content:"";position:absolute;top:0;right:0;bottom:0;width:7px;border-radius:0 var(--radius) var(--radius) 0}
.ermittlung .person[data-mark=ja]::after{background:#2f6d8f}
.ermittlung .person[data-mark=nein]::after{background:#8a2b1f}
.ermittlung .person[data-mark=frage]::after{background:#7a4f9a}
.ermittlung .person.closed[data-mark]{opacity:.8}
.ermittlung .card{margin:0}
.ermittlung .places{padding-left:1.1em}
.ermittlung .places li{margin:.35em 0}
.ermittlung .places .button{padding:4px 10px;font-size:13.5px;min-height:0}
@media (min-width:1180px){
  .ermittlung .col-lage,.ermittlung .col-akte{position:sticky;top:72px;max-height:calc(100vh - 84px);overflow-y:auto;scrollbar-width:thin;padding-right:4px}
}
@media (max-width:1179px){
  .ermittlung.desk3{grid-template-columns:minmax(0,1fr) minmax(0,1.3fr)}
  .ermittlung .col-akte{grid-column:1/-1}
}
@media (max-width:760px){
  .ermittlung.desk3{grid-template-columns:minmax(0,1fr);padding:12px 10px 36px}
}
.ermittlung .talk{list-style:none;padding:0;margin:.8em 0;display:flex;flex-direction:column;gap:.55em}
.ermittlung .talk li{max-width:85%;padding:.55em .8em;border-radius:12px;line-height:1.45}
.ermittlung .talk .me{align-self:flex-end;background:rgba(138,43,31,.08);border:1px solid rgba(138,43,31,.35);border-bottom-right-radius:3px}
.ermittlung .talk .them{align-self:flex-start;background:rgba(255,255,255,.55);border:1px solid rgba(28,24,20,.22);border-bottom-left-radius:3px}
.ermittlung .talk .them.own{border-color:rgba(138,43,31,.55)}
.ermittlung .talk .story{align-self:center;max-width:95%;font-style:italic;opacity:.85;text-align:center;background:none;padding:.2em .5em}
.ermittlung .talk .speaker{display:block;font-size:.75em;letter-spacing:.06em;text-transform:uppercase;opacity:.7;margin-bottom:.15em}
.ermittlung .talk .note{display:block;font-size:.85em;margin-top:.35em;padding-top:.3em;border-top:1px dashed rgba(28,24,20,.25);opacity:.9}
.ermittlung .talk details.why{font-size:.8em;opacity:.7;margin-top:.3em}
.ermittlung .open-h{margin:.5em 0 .1em;font-size:.8em;letter-spacing:.06em;text-transform:uppercase;opacity:.75}
.ermittlung .talk-acts h4{margin:.8em 0 .2em;font-size:.8em;letter-spacing:.06em;text-transform:uppercase;opacity:.75}
.ermittlung .traces{display:grid;gap:.7em}
.ermittlung .trace{margin:0;padding:.7em .9em;border-left:4px solid #c99a4b;background:rgba(255,255,255,.45);border-radius:0 8px 8px 0}
.ermittlung .trace.k-physical{border-left-color:#a8742a}
.ermittlung .trace.k-statement{border-left-color:#3f6c9a}
.ermittlung .trace.k-document{border-left-color:#6b6440}
.ermittlung .trace.k-body{border-left-color:#b3261e}
.ermittlung .trace.k-supernatural{border-left-color:#6a4aa8}
.ermittlung .trace .txt{font-size:1.05em;margin:.25em 0}
.ermittlung .trace .ico{font-size:1.1em;margin-right:.35em}
.ermittlung .trace.new{box-shadow:0 0 0 2px #8a2b1f}
.ermittlung .trace .reading{margin:.3em 0 0;padding:.4em .6em;background:rgba(28,24,20,.05);border-radius:6px;font-style:italic}
.ermittlung .fresh{font-size:.65em;letter-spacing:.08em;text-transform:uppercase;background:#8a2b1f;color:#fff;padding:.1em .45em;border-radius:4px;margin-left:.4em;vertical-align:middle}
.ermittlung .found-here{margin:.3em 0 .2em 1em;font-size:.9em}
.ermittlung .torn{color:#8a2b1f}
.ermittlung .formula{border:2px solid #5a3e8a;border-radius:8px;padding:.6em .9em;margin:.6em 0;background:rgba(90,62,138,.06)}
.ermittlung .formula .paths{display:grid;grid-template-columns:repeat(auto-fill,minmax(14em,1fr));gap:.5em}
.ermittlung .formula .path{padding:.5em .7em;border:1px solid rgba(28,24,20,.2);border-radius:6px;background:rgba(255,255,255,.5)}
.ermittlung .formula .path span{display:block;font-size:.88em;margin:.2em 0 .4em}
.ermittlung .night{border:2px solid #5a3e8a}
.ermittlung .night .paths{display:grid;grid-template-columns:repeat(auto-fill,minmax(13em,1fr));gap:.5em}
.ermittlung .night .path{padding:.5em .7em;border:1px solid rgba(28,24,20,.2);border-radius:6px;background:rgba(255,255,255,.5)}
.ermittlung .night .path span{display:block;font-size:.88em;margin:.2em 0 .4em}
.ermittlung .night .path em{font-size:.88em;opacity:.75}
.ermittlung .night .scale,.ermittlung .night .report{border-top:1px solid rgba(28,24,20,.2);margin-top:.8em;padding-top:.4em}
.ermittlung .plotnote{color:#5a3e8a;font-style:italic}
.ermittlung .plot{border-left:4px solid #5a3e8a}
.ermittlung .last{padding:.5em .8em;border-left:3px solid #8a2b1f;background:rgba(255,255,255,.45)}
`;

// Die Seitenspalten scrollen für sich (Desktop). Beim Neuaufbau nach einer Handlung bleiben sie,
// wo sie waren: die Stände liegen beim Fenster der Hülle (Einzeldatei) oder gehen verloren (Server).
const COL_SCROLL = `<script>(function(){var m=document.querySelector("main.desk3");if(!m)return;var box;try{box=window.top;box.__kfCols=box.__kfCols||{};}catch(e){return;}var k=m.dataset.key;var st=box.__kfCols[k]||{};document.querySelectorAll(".col-lage,.col-akte").forEach(function(c){var v=st[c.className];if(v)c.scrollTop=v;c.addEventListener("scroll",function(){st[c.className]=c.scrollTop;box.__kfCols={};box.__kfCols[k]=st;},{passive:true});});})();</script>`;

// Nach „Ansprechen“ das Gespräch oben zeigen. Die Hülle (Einzeldatei) lässt dann die alte Scrollposition weg.
const JUMP = `<script>(function(){var m=document.querySelector("main[data-jump]");var t=m&&document.getElementById(m.dataset.jump);if(t)t.scrollIntoView({block:"start",behavior:"instant"});})();</script>`;

// Eigene Markierungen an Personen (Häkchen, Kreuz, Fragezeichen): tun nichts, nur zum Merken.
// Nur von Hand gesetzt, im Browser gespeichert je Run und Fall.
const MARK_BUTTONS = `<span class="marks" role="group" aria-label="Eigene Markierung"><button type="button" class="m-ja" data-mark="ja" title="Markieren: passt" aria-pressed="false">✓</button><button type="button" class="m-nein" data-mark="nein" title="Markieren: passt nicht" aria-pressed="false">✗</button><button type="button" class="m-frage" data-mark="frage" title="Markieren: unklar" aria-pressed="false">?</button></span>`;
const MARKS = `<script>(function(){var m=document.querySelector("main.desk3");if(!m)return;var KEY="hagsend.marks.v1",k=m.dataset.key,all={};try{all=JSON.parse(localStorage.getItem(KEY)||"{}")||{};}catch(e){}var mine=all[k]||{};function show(c){var v=mine[c.dataset.who];if(v)c.dataset.mark=v;else delete c.dataset.mark;c.querySelectorAll(".marks button").forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.mark===v));});}document.querySelectorAll(".person[data-who]").forEach(function(c){show(c);c.querySelectorAll(".marks button").forEach(function(b){b.addEventListener("click",function(e){e.preventDefault();var w=c.dataset.who;if(mine[w]===b.dataset.mark)delete mine[w];else mine[w]=b.dataset.mark;all[k]=mine;try{localStorage.setItem(KEY,JSON.stringify(all));}catch(e){}show(c);});});});})();</script>`;

export type InvestigationPageOptions = {
  readonly seed: number;
  readonly caseIndex: number;
  readonly cases: number;
  readonly padded: boolean;
  readonly actions: readonly Action[];
  /** Action lists of the earlier cases of the run, in order (case 1 first). */
  readonly earlier: readonly (readonly Action[])[];
  readonly title: string;
  readonly meta?: RunMeta;
  /** The previous case's file, when the rival hanged an innocent there (akte.ts). */
  readonly file?: OldFile;
  /** Set when the page shows the old file itself; links still extend the running case's log. */
  readonly oldView?: { readonly file: OldFile; readonly current: InvestigationState; readonly currentTitle: string };
};

type OldFile = { readonly index: number; readonly title: string; readonly state: InvestigationState; readonly focus: "current" | "old"; readonly news: readonly { readonly where: "current" | "old"; readonly text: string }[] };

function href(o: InvestigationPageOptions, actions: readonly Action[], caseIndex = o.caseIndex): string {
  // Frühere Fälle reisen mit, damit ihre Folgen im nächsten ankommen.
  const lists: (readonly Action[] | undefined)[] = [...o.earlier];
  lists[o.caseIndex - 1] = caseIndex === o.caseIndex ? actions : o.actions;
  if (caseIndex !== o.caseIndex) lists[caseIndex - 1] = undefined;
  return `/dorf/ermittlung?${runQuery(o.seed, caseIndex, lists, o.meta ?? NO_META, o.padded)}`;
}

const time = (t: number) => {
  const d = Math.floor(t / 1440) + 1;
  const h = Math.floor((t % 1440) / 60);
  return `T${d} ${String(h).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

export function renderInvestigation(s: InvestigationState, o: InvestigationPageOptions): string {
  // Die alte Akte liegt offen: dieselbe Seite für den alten Fall, die Links verlängern das Log des laufenden.
  if (o.file !== undefined && o.file.focus === "old" && o.oldView === undefined) {
    const { file: _f, ...rest } = o;
    return renderInvestigation(o.file.state, { ...rest, title: o.file.title, oldView: { file: o.file, current: s, currentTitle: o.title } });
  }
  const byId = new Map(s.village.villagers.map((v) => [v.id as string, v]));
  const name = (id: string) => byId.get(id)?.name ?? id;
  const faction = (id: string) => s.village.factions.find((f) => f.id === id)?.name ?? id;
  const more = (a: Action) => (s.ended === null ? href(o, [...o.actions, a]) : "#");
  const btn = (a: Action, label: string, ghost = false) => `<a class="button${ghost ? " ghost" : ""}" href="${more(a)}">${escape(label)}</a>`;

  const nextCaseLink = () => (s.ended !== null && o.caseIndex < o.cases && s.ended.kind !== "murdered" ? `<p><a class="button" href="${href(o, o.actions, o.caseIndex + 1)}">Weiter zu Fall ${o.caseIndex + 1}, mit allen Folgen</a></p>` : "");
  const verdictBlock = () => {
    const v = s.ended?.verdict;
    if (v === undefined) return "";
    const lvl = { high: "hoch", medium: "mittel", low: "niedrig" }[v.level];
    // Warum er es war, erfährt nur, wer den Täter selbst vor Gericht gebracht hat (nicht nur einen Helfer).
    const lead = s.cast.participants.some((p) => p.id === v.accused && p.culpritRole === "direct_actor");
    const why = v.right && lead ? `<p><b>Der Grund:</b> ${escape(s.cast.motive.reason)}</p>` : "";
    return `${why}<p>${escape(courtInfo(s, v.court, v.accused).counts)}</p><p>Vorgelegt (Beweiskraft ${v.weight}, ${lvl}):</p><ul>${v.exhibits.map((e) => `<li>${escape(e.what)} (${e.weight}${e.counted ? "" : ", zählt hier nicht"})</li>`).join("")}</ul>${v.consequences.length > 0 ? `<p>Folgen:</p><ul>${v.consequences.map((c) => `<li>${escape(c)}</li>`).join("")}</ul>` : ""}`;
  };

  // Die Formeln kommen: ab dem dritten Fall einen ersten Trank brauen und einen Pfad betreten.
  const formulaCard = () =>
    `<div class="formula"><p><b>Ein Paket ohne Absender.</b> Der Nebel aus deiner alten Welt hat dich gefunden: In der Postkutsche lag ein Bündel Formeln und Zutaten, eingeschlagen in Wachstuch. Für einen Trank reicht es. Wer ihn trinkt, betritt einen Pfad, Sequenz 9, und kommt nicht mehr zurück.</p><div class="paths">${PATHS.filter((x) => s.open.includes(x.id))
      .map((x) => `<div class="path"><b>${escape(x.title)}</b><span>${escape(x.does)}</span>${btn({ kind: "path", path: x.id }, "Brauen und trinken (1 Std.)", false)}</div>`)
      .join("")}</div>${s.open.length < PATHS.length ? `<p class="muted">Weitere Formeln schaltest du über mehrere Runs frei (siehe Startseite).</p>` : ""}</div>`;

  // Uhr und Mond.
  const moon = Array.from({ length: 7 }, (_, i) => {
    const m = moonOn(s.moonAge, s.runDay + i);
    return `<span title="Tag ${i + 1}${m.phase === "new" ? ": Neumond, Nachtzug 0:14" : ""}">${m.symbol}</span>`;
  }).join("");
  const head = `<section class="card"><p class="clock"><b>${escape(clockText(s.t))}</b>${exhausted(s) ? " · <b>übermüdet</b>" : ""}${s.wounded ? " · <b>verletzt</b> (Suchen dauert länger)" : ""}</p>
<p>Mondkalender, Tag 1 bis 7: <span class="moon">${moon}</span> <span class="muted">(● Neumond: Nachtzug um 0:14)</span></p>
${s.path !== null ? `<p class="meta"><b>Sequenz ${s.seq}</b>${s.seq > 7 ? ` · verdaut ${s.digest}/${DIGEST_AT[(s.seq - 1) as 8 | 7]} (pfadgerechtes Handeln verdaut den Trank)` : " · höchste Stufe in diesem Run"} · ${escape(PATHS.find((x) => x.id === s.path)!.title)}: ${escape(PATHS.find((x) => x.id === s.path)!.does)}</p>` : ""}
${s.path === null && s.ended === null ? (formulasHere(s) ? formulaCard() : `<p class="meta">Noch ohne Pfad. Du ermittelst nur mit dem, was jeder kann.</p>`) : ""}
${s.path === "uhr" && s.ended === null ? `<p><b>Die Uhr:</b> Du ahnst, dass der Täter bis etwa ${escape(clockText(s.deadline))} stillhält. Jede Warnung in der Taverne zieht die Frist vor.${power(s) >= 1 ? ` Heute hat er ${s.heat === 0 ? "noch nichts" : `${s.heat}× etwas`} von deinen Fragen gehört.` : ""}</p>` : ""}
${s.rival !== null && s.ended === null && s.reopened === null ? `<p class="meta">Rivale im Dorf: ${escape(s.rival)}. Wer bis zum ${["ersten", "zweiten", "dritten", "vierten", "fünften"][s.rivalEvening] ?? "letzten"} Abend (Tag ${s.rivalEvening + 1}, 20 Uhr) keinen Namen hat, dem nimmt er den Fall ab.</p>` : ""}
<p class="lead-ink">${escape(s.evidence.report.text)}</p>
<p class="meta">Der Fall gilt als <b>${escape(SCHWERE_DE[s.schwere])}</b>.${s.rival !== null ? "" : " Je verzwickter, desto länger hält der Täter still."}</p>
${s.carried.length > 0 ? `<p><b>Aus früheren Fällen:</b></p><ul>${s.carried.map((c) => `<li>${escape(c)}</li>`).join("")}</ul>` : ""}
${(() => {
    const e = s.log.at(-1);
    if (e === undefined || s.ended !== null || !["wait", "buy", "bribe", "appease", "plot", "path", "scout", "draw", "call", "hour"].includes(e.action.kind)) return "";
    return `<p class="last">${escape(e.text)}${e.effects.map((f) => `<br><span class="muted">${escape(f)}</span>`).join("")}</p>`;
  })()}
${s.ended !== null ? `<p><b>${escape(s.ended.text)}</b></p>${verdictBlock()}${nextCaseLink()}${s.night !== null ? `<p><button type="button" class="button" onclick="document.getElementById('neumond').scrollIntoView({block:'start'})">${s.finale === null ? "Zur Neumondnacht" : "Zum Ende des Runs"}</button></p>` : ""}` : ""}
<p>Börse: <b>${s.purse} Schilling</b>${s.debt > 0 ? ` · Schulden beim Kreisrichter: ${s.debt}` : ""}${[...s.bag].filter(([, n]) => n > 0).length > 0 ? ` · In der Tasche: ${escape([...s.bag].filter(([, n]) => n > 0).map(([g, n]) => `${n}× ${bagName(g)}`).join(", "))}` : ""}</p>
${s.bribe !== null && s.ended === null ? `<p><b>Ein Umschlag mit ${s.bribe} Schilling: „Lass es.“</b></p><div class="acts">${btn({ kind: "bribe", accept: true }, "Annehmen (der Fall ist dann vorbei)", false)}${btn({ kind: "bribe", accept: false }, "Verbrennen")}</div>` : ""}
${s.leaving && s.ended === null ? "<p><b>Heute Nacht reist jemand ab.</b> Danach ist der Fall verloren.</p>" : ""}
${phaseOf(s.t) === "morning" && s.ended === null ? `<p>Markt (nur morgens):</p><div class="acts">${GIFTS.map((g) => btn({ kind: "buy", gift: g.id }, `${g.name} (${g.price})`)).join("")}</div>` : ""}
${s.ended !== null ? "" : `<div class="acts">${btn({ kind: "scout" }, "Im Dorf herumfragen (1 Std.)")}${phaseOf(s.t) !== "evening" ? btn({ kind: "wait", until: "evening" }, "Warten bis Abend") : ""}${phaseOf(s.t) !== "night" && s.evidence.places.some((p) => p.id === "totennacht" && placeOpen(s, p) !== "vorbei") ? btn({ kind: "wait", until: "night" }, "Wach bleiben bis 22 Uhr") : ""}${btn({ kind: "wait", until: "sleep" }, "Schlafen bis 6 Uhr")}${s.reopened === null ? btn({ kind: "drop" }, "Niemanden anklagen") : ""}</div>`}
<details class="help"><summary class="muted">Wie die Zeit läuft</summary><p class="muted">Jede Handlung kostet Zeit: Frage 30 Min. (nach der Nacht nur 15), Druck 45, Suchen 45 bis 120, Spur erklären lassen 60. Nichts wird als wichtig markiert, und keine Spur zeigt auf nur eine Person. Proben (Durchschauen, Einschüchtern, Überreden) würfeln nicht: Sie gelingen, wenn die Lage genug hergibt.</p></details></section>`;

  // Orte.
  const places = s.evidence.places
    .map((p) => {
      const closed = placeOpen(s, p);
      const searched = s.log.filter((e) => e.action.kind === "search" && e.action.place === p.id).map((e) => `<p class="found-here">${time(e.t)}: ${escape(e.text)}${e.effects.map((f) => `<br><span class="${f.startsWith("Etwas, das nicht") ? "plotnote" : "muted"}">${escape(f)}</span>`).join("")}</p>`).join("");
      return `<li><b>${escape(p.name)}</b> <span class="muted">(${searchMinutes(s, p)} Min., ${escape(p.note)})</span> ${s.ended !== null ? "" : closed === null ? searchedOut(s, p.id) ? `<span class="muted">· Hier hast du alles gesehen.</span>` : btn({ kind: "search", place: p.id }, searched === "" ? "Durchsuchen" : "Nochmal durchsuchen", false) : `<span class="muted">· ${escape(closed)}</span>`}${searched}</li>`;
    })
    .join("");

  const offer = (x: Offer, ghost = false) => btn(x.action, x.label, ghost);
  const offers = (list: readonly Offer[], ghost = false) => list.map((x) => offer(x, ghost)).join("");
  // Verkaufen nur im laufenden Gespräch: eine gefundene Spur leise anbieten.
  const moor = moorOffers(s);
  const moorRow = s.ended !== null ? "" : `<li><b>Am Moorrand</b> <span class="muted">(${escape(MOOR_NOTE)}${moor.note === "" ? "" : ` ${escape(moor.note)}`})</span> ${offers([moor.draw, moor.call].filter((x) => x !== null))}</li>`;
  const sellActs = (id: string) => {
    const list = sellOffers(s, id);
    if (list === null) return "";
    if (list.length === 0) return `<p class="meta">Im Gespräch. Hättest du eine Spur, könntest du sie ${escape(byId.get(id)!.name)} jetzt leise anbieten.</p>`;
    return `<details class="sell"><summary>Im Gespräch: eine Spur leise anbieten …</summary><p class="muted">Wert hat sie nur für den, dem sie schadet: dem Täter, wer ein Geheimnis darin sieht oder einen Täter deckt. Alle anderen lachen dich aus. Ein Kauf verrät dir, wer damit zu tun hat, aber danach zählt die Spur vor Gericht nicht mehr.</p><div class="acts">${offers(list)}</div></details>`;
  };
  const checkActs = (list: readonly Offer[]) => `<div class="acts">${list.map((x) => `<a class="button" title="${escape(x.hint ?? "")}" href="${more(x.action)}">${escape(x.label)}</a>`).join("")}</div>`;
  const waterActs = (id: string) => waterOffers(s, id).map((x) => `<div class="acts">${offer(x)}</div><p class="meta">${escape(x.hint ?? "")}</p>`).join("");
  const sectName = (id: string) => sectNameOf(s, id);
  const sectActs = (id: string) => {
    const v = sectView(s, id);
    if (v.exposed !== null) return `<p class="meta">entlarvt: ${escape(v.exposed)}</p>`;
    const signLine = v.sign !== null ? `<p class="meta">Zeichen: ${escape(v.sign)}</p>` : "";
    return v.offers.length === 0 ? signLine : `${signLine}<details><summary class="muted">Öffentlich entlarven als …</summary><div class="acts">${offers(v.offers)}</div></details>`;
  };

  // Anklage: vor dem Gericht des Lagers des Angeklagten, oder auf Verlangen in der Kirche.
  const accuseActs = (id: string) => {
    const a = accuseView(s, id);
    if (tooYoung(s, id)) return `<p class="meta">${TOO_YOUNG}</p>`;
    return a === null ? "" : `<p class="meta"><b>Gericht:</b> ${escape(a.name)}. ${escape(a.counts)}</p><p class="meta"><b>${escape(a.proof)}</b></p>${a.church === null ? "" : `<p class="meta">${escape(a.church)}</p>`}<div class="acts">${offers(a.offers)}</div>`;
  };

  // Notizbuch: Personen. Wer gerade im Gespräch ist, bekommt die ganze Breite, das Gespräch als
  // Dialog und alle Handlungen; die anderen Karten bleiben knapp: ansprechen, entlarven, anklagen.
  const why = (e: (typeof s.log)[number]) =>
    e.check === undefined
      ? ""
      : `<details class="why"><summary>Aufschlüsselung</summary>Schwierigkeit ${e.check.difficulty} (${escape(e.check.difficultyWhy.map((f) => `${f.label} ${f.value}`).join(", "))}) · Anhaltspunkte ${e.check.total}${e.check.factors.length > 0 ? ` (${escape(e.check.factors.map((f) => `${f.label} ${f.value > 0 ? "+" : ""}${f.value}`).join(", "))})` : " (keine)"}</details>`;
  const notes = (e: (typeof s.log)[number]) => e.effects.map((f) => `<span class="note">${escape(f)}</span>`).join("");
  const bubbles = (id: string) => {
    const who = escape(name(id));
    const lines = talkLines(s, id).map(({ entry: e, said, story }) =>
      said !== null
        ? `<li class="me"><span class="speaker">Du · ${time(e.t)}</span>${escape(said)}</li><li class="them${e.ownVoice === true ? " own" : ""}"><span class="speaker">${who}</span>${escape(e.text)}${e.closing === undefined ? notes(e) : ""}</li>${e.closing === undefined ? "" : `<li class="them closing"><span class="speaker">${who}</span>${escape(e.closing)}${notes(e)}</li>`}`
        : `<li class="story">${escape(story)} ${escape(e.text)}${notes(e)}${why(e)}</li>`,
    );
    return lines.length === 0 ? "" : `<ol class="talk">${lines.join("")}</ol>`;
  };
  const fits = (id: string) => {
    const lines = fitLines(s, id);
    return lines.length === 0 ? "" : `<details><summary class="muted">Spuren, die auf ${escape(name(id))} passen (${lines.length})</summary><ul>${lines.map((l) => `<li>${escape(l.text)}${l.note === "" ? "" : ` <span class="muted">(${escape(l.note)})</span>`}</li>`).join("")}</ul></details>`;
  };
  const people = [...s.known]
    .sort((x, y) => (x === s.talkingTo ? -1 : y === s.talkingTo ? 1 : 0))
    .map((id) => {
      const { person: v, dead, closed, talking, state: st, status } = personView(s, id);
      const chip = talking ? ' <span class="badge">im Gespräch</span>' : ` <span class="chip ${st}">${escape(dead ? status : TALK_STATE_DE[st])}</span>`;
      const headLine = `${MARK_BUTTONS}<h3>${escape(v.name)}${chip}</h3>
<p class="meta">${escape(v.trade)} · ${kindOf(v)}, ${v.age} · ${escape(faction(v.faction))} · wohnt: ${escape(v.home)} · ${escape(looksOf(v))} · ${escape(status)}</p>${fits(id)}`;
      const cls = `card person ${st}${closed ? " closed" : ""}${talking ? " talking" : ""}`;
      const anchor = `p-${id.replace("villager:", "")}`;
      if (!talking) {
        const open = openOffers(s, id);
        const start = open.offers.length === 0 ? "" : `${open.first ? `<h4 class="open-h">Ansprechen, im Ton:</h4>` : ""}<div class="acts">${offers(open.offers)}</div>`;
        const past = bubbles(id);
        return `<section class="${cls}" id="${anchor}" data-who="${escape(id)}">${headLine}${start}${past === "" ? "" : `<details><summary class="muted">Bisheriges Gespräch</summary>${past}</details>`}${waterActs(id)}${sectActs(id)}${accuseActs(id)}</section>`;
      }
      const t = talkOffers(s, id);
      const group = (title: string, list: readonly Offer[]) => (list.length === 0 ? "" : `<h4>${title}</h4><div class="acts">${offers(list)}</div>`);
      return `<section class="${cls}" id="${anchor}" data-who="${escape(id)}">${headLine}${bubbles(id)}
${closed ? "" : `<div class="talk-acts">${group("Auf die Gegenfrage antworten", t.replies)}${group("Auf den Ton eingehen", t.remarks)}${group("Fragen", t.questions)}${group("Was hältst du von …?", t.about)}${group("Stimmt das mit … in der Nacht? (15 Min.)", t.confirm)}${group("Druck machen", t.press)}${t.farewell === null ? "" : `<div class="acts">${offer(t.farewell, true)}</div>`}${group(`Spur zeigen (${t.showMinutes} Min.)`, t.show)}<h4>Proben</h4>${checkActs(t.checks)}${group("Bezahlen", t.pay)}${sellActs(id)}</div>`}${waterActs(id)}${sectActs(id)}${accuseActs(id)}</section>`;
    })
    .join("");

  // Spuren. Was die letzte Handlung gefunden oder deuten lassen hat, ist als neu markiert.
  const last = s.log.at(-1);
  const fresh = new Set<string>(
    last === undefined ? [] : last.action.kind === "search" ? [...s.found].filter(([, t]) => t >= last.t).map(([id]) => id) : last.action.kind === "read" ? [last.action.trace] : [],
  );
  const traceItem = (t: Trace) => {
    const { reading, seconds, torn, ask, explainedBy: why, placeName } = traceView(s, t);
    let body: string;
    if (reading !== null) {
      const by = reading.reader === "" ? "" : ` <span class="muted">(erklärt von ${escape(name(reading.reader))}; wer den Täter deckt, kann lügen)</span>`;
      body = `<p class="reading">${escape(reading.text)}${reading.names.length > 0 ? ` Genannt: ${escape(reading.names.map(name).join(", "))}.` : ""}${by}${torn ? ' <b class="torn">Der Faden reißt: diese Erklärung passt nicht zu dem, was die Spur zeigt.</b>' : ""}</p>`;
      // Zweite Meinung: dieselbe Spur noch jemand anderem vom Fach zeigen. Wer den Täter deckt, fällt so auf.
      body += seconds.map((r) => `<p class="reading">Zweite Meinung von ${escape(name(r.reader))}: ${r.names.length > 0 ? `genannt: ${escape(r.names.map(name).join(", "))}.` : "niemand genannt."}</p>`).join("");
      if (ask.length > 0) body += `<p class="meta">Zweite Meinung einholen (1 Std.):</p><div class="acts">${offers(ask, true)}</div>`;
    } else body = `<p class="meta">Was heißt das? Frag jemanden vom Fach (1 Std.):</p><div class="acts">${offers(ask)}</div>`;
    // Ein aufgeflogenes Geheimnis erklärt seine Nebenspur: sie hat mit der Tat nichts zu tun.
    if (why !== null) body += `<p class="meta"><b>Erklärt:</b> Das gehört zu dem, was ${escape(name(why))} zugegeben hat. Mit der Tat hat es wohl nichts zu tun.</p>`;
    return `<div class="trace k-${t.kind}${fresh.has(t.id) ? " new" : ""}${why !== null ? " explained" : ""}"><span class="k"><span class="ico" aria-hidden="true">${KIND_ICON[t.kind]}</span>${escape(KIND_DE[t.kind])} · ${escape(placeName)} · ${time(s.found.get(t.id)!)}${fresh.has(t.id) ? '<span class="fresh">neu</span>' : ""}</span><p class="txt">${escape(t.text)}</p>${body}</div>`;
  };
  const found = foundTraces(s);
  const traces = found.length === 0 ? `<p class="muted">Noch nichts gefunden. Der Tatort ist nur heute frisch.</p>` : `<div class="traces">${found.map(traceItem).join("")}</div>`;

  const lev =
    s.verhoer.leverage.length === 0
      ? `<p class="muted">Noch keine. Druck geht nur mit etwas, das dir andere gegeben haben.</p>`
      : `<ul>${s.verhoer.leverage.map((l) => `<li>#${l.id} gegen <b>${escape(name(l.against))}</b> (${LEVERAGE_DE[l.kind]}, von ${escape(name(l.from))})${s.verhoer.usedLeverage.has(l.id) ? " · benutzt" : ""}${s.verhoer.forgotten.has(l.id) ? " · vergessen, zählt vor Gericht nicht" : ""}: ${escape(l.text)}</li>`).join("")}</ul>`;

  // Wer war wo: was über die Nacht gesagt wurde, nebeneinander. Bewertet wird nichts, auch Bestätigungen können gelogen sein.
  const rows = nightRows(s);
  const night =
    rows.length === 0
      ? `<p class="muted">Noch nichts. Frag die Leute, wo sie waren und wen sie gesehen haben. Dann kannst du bei anderen nachprüfen, ob es stimmt.</p>`
      : `<ul>${rows.map((r) => `<li><b>${escape(r.name)}</b>: ${r.claim === "" ? '<span class="muted">hat selbst noch nichts gesagt</span>' : escape(r.claim)}${r.backed.length > 0 ? ` · bestätigt von ${escape(r.backed.join(", "))}` : ""}${r.against.map((x) => ` · ${escape(x.name)}: ${escape(x.text)}`).join("")}${r.cleared === "" ? "" : ` · ${escape(r.cleared)}`}</li>`).join("")}</ul><p class="muted">Wer lügt, hat nicht unbedingt die Tat zu verbergen. Und auch eine Bestätigung kann gelogen sein.</p>`;

  const what = (a: Action) =>
    a.kind === "witness" ? `${name(a.who)} · ${a.about === undefined ? "Wen gesehen?" : `Stimmt das mit ${name(a.about)}?`}` : a.kind === "ask" ? `${name(a.who)} · ${a.occasion === "greeting" ? "Angesprochen" : (ASK_LABEL[a.occasion] ?? "Was ist passiert?")}` : a.kind === "press" ? `${name(a.who)} · Druck mit #${a.leverage}` : a.kind === "reply" ? `${name(a.who)} · Gegenfrage: ${REPLY_DE[a.how].label}` : a.kind === "remark" ? `${name(a.who)} · Einwurf: ${investigatorLines().einwuerfe[a.tone].label}` : a.kind === "farewell" ? `${name(a.who)} · Verabschiedet` : a.kind === "search" ? `Durchsuchen: ${s.evidence.places.find((p) => p.id === a.place)?.name ?? a.place}` : a.kind === "read" ? `${name(a.reader)} erklärt Spur ${a.trace}` : a.kind === "accuse" ? `Anklage gegen ${name(a.who)}${a.church ? " (in der Kirche)" : ""}` : a.kind === "drop" ? "Fall aufgeben" : a.kind === "scout" ? "Im Dorf herumgefragt" : a.kind === "draw" ? "Moorwasser geschöpft" : a.kind === "call" ? "Ins Moor gerufen" : a.kind === "hour" ? `${name(a.who)} · verlorene Stunde bei Winifred Gall gekauft` : a.kind === "buy" ? `Markt: ${GIFTS.find((g) => g.id === a.gift)?.name ?? a.gift}` : a.kind === "pay" ? `${name(a.who)} bezahlen (${payLabel(a.with)})` : a.kind === "sell" ? `Spur ${a.trace} an ${name(a.to)} verkaufen` : a.kind === "check" ? `${name(a.who)} · ${CHECK_DE[a.check]}` : a.kind === "expose" ? `${name(a.who)} als Mitglied von ${sectName(a.sect)} entlarven` : a.kind === "appease" ? `Gefallen für ${sectName(a.sect)}` : a.kind === "bribe" ? (a.accept ? "Bestechung angenommen" : "Bestechung abgelehnt") : a.kind === "plot" ? `Hauptakte gemeldet: ${sectName(a.sect)}` : a.kind === "path" ? `Trank getrunken: ${PATHS.find((x) => x.id === a.path)?.title ?? a.path}` : a.kind === "file" ? (a.open ? "Alte Akte aufgeschlagen" : "Alte Akte weggelegt") : a.kind === "night" ? "Neumondnacht" : a.until === "evening" ? "Warten" : "Schlafen";
  const log =
    s.log.length === 0
      ? `<p class="muted">Noch nichts getan.</p>`
      : `<ol class="log">${s.log.map((e) => `<li><span class="who">${time(e.t)} · ${escape(what(e.action))}${e.ownVoice === true ? ' · <span title="Signatursatz dieser Person">✦ eigene Stimme</span>' : ""}</span>${escape(e.text)}${e.check !== undefined ? `<p class="fx">Schwierigkeit ${e.check.difficulty} (${escape(e.check.difficultyWhy.map((f) => `${f.label} ${f.value}`).join(", "))}) · Anhaltspunkte ${e.check.total}${e.check.factors.length > 0 ? ` (${escape(e.check.factors.map((f) => `${f.label} ${f.value > 0 ? "+" : ""}${f.value}`).join(", "))})` : " (keine)"}</p>` : ""}${e.effects.map((f) => `<p class="fx">${escape(f)}</p>`).join("")}</li>`).join("")}</ol>`;

  // Das Finale: die Neumondnacht nach dem letzten Fall und danach der Abschlussbericht (finale.ts).
  const nightCard = (() => {
    const v = finaleView(s, carryOut(s));
    if (v === null) return "";
    const story = v.lines.map((l) => `<p>${escape(l)}</p>`).join("");
    const st = v.strength;
    const scale = st === null ? "" : `<div class="scale"><p><b>Wenn du dazwischengehst: ${st.total} von ${st.need}.</b> ${escape(st.forecast)}</p><ul>${st.factors.map((f) => `<li><b>${f.value > 0 ? "+" : "−"}${Math.abs(f.value)}</b> ${escape(f.label)}</li>`).join("")}</ul></div>`;
    const choices = v.options.map((c) => `<div class="path"><b>${escape(c.label)}</b><span>${escape(c.note)}</span>${c.blocked === null ? `<a class="button" href="${href(o, [...o.actions, { kind: "night", choice: c.choice }])}">${{ ort: "Dorthin gehen", begleitung: c.choice === "allein" ? "Allein gehen" : "Mitnehmen", tat: "Das tust du", vorbei: "" }[v.stage]}</a>` : `<em>${escape(c.blocked)}</em>`}</div>`).join("");
    const ask = v.question === null ? "" : `<p class="ask"><b>${escape(v.question)}</b></p><div class="paths">${choices}</div>`;
    const frags = v.stage !== "ort" || s.plotFound.length === 0 ? "" : `<ul>${[...s.plotFound].sort((a, b) => a - b).map((i) => `<li>${escape(FRAGMENTS[s.plot!.sect]?.[i - 1] ?? "")}</li>`).join("")}</ul>`;
    const rep = v.report === null ? "" : `<div class="report"><h3>Abschlussbericht an den Kreisrichter</h3><ul>${v.report.cases.map((c) => `<li>${escape(c)}</li>`).join("")}</ul><p><b>Hauptakte:</b> ${escape(v.report.finale)}</p><p>${escape(v.report.verdict)}</p>${v.report.left === null ? "" : `<p>${escape(v.report.left)}</p>`}<p><a class="button" href="/">Zur Startseite</a></p></div>`;
    return `<section class="card night" id="neumond"><h2>${v.stage === "vorbei" ? "Ende des Runs" : "Die Neumondnacht"}</h2>${story}${frags}${scale}${ask}${rep}</section>`;
  })();

  // Hauptakte: Bruchstücke aus diesem und früheren Fällen, melden, Finale.
  const plotCard = (() => {
    const p = s.plot;
    if (p === null) return "";
    const frags = (FRAGMENTS[p.sect] ?? []);
    const found = [...s.plotFound].sort((a, b) => a - b);
    const last = p.caseIndex === p.cases;
    const list = found.length === 0 ? `<p class="muted">Noch nichts. In jedem Fall vor dem letzten liegt irgendwo ein Bruchstück, das nicht zum Fall gehört.</p>` : `<ul>${found.map((i) => `<li><b>Fall ${i}:</b> ${escape(frags[Math.min(frags.length - 1, i - 1)] ?? "")}</li>`).join("")}</ul>`;
    const named = s.named !== null ? `<p>Gemeldet: <b>${escape(sectName(s.named))}</b>.${s.finale === null ? " Ob du recht hast, zeigt sich nach dem letzten Fall bei Neumond." : ""}</p>` : "";
    const can = s.ended === null && s.named === null && found.length >= 2;
    const act = can ? `<details><summary>Dem Kreisrichter melden, wer dahintersteckt …</summary><p class="muted">Nur einmal pro Run. Richtig gemeldet, stehen im Finale Konstabler neben dir; falsch gemeldet, suchen sie woanders.</p><div class="acts">${s.village.sects.map((x) => btn({ kind: "plot", sect: x.id }, x.name)).join("")}</div></details>` : s.named === null && s.ended === null ? `<p class="muted">Ab zwei Bruchstücken kannst du dem Kreisrichter melden, welche Sekte dahintersteckt.</p>` : "";
    const signs = signsOfRun(s, carryOut(s));
    const seen = signs.length === 0 ? "" : `<p>Zeichen, die du in diesem Run gesehen hast:</p><ul>${signs.map((x) => `<li><b>${escape(x.name)}</b>${x.away ? " (tot oder fort)" : ""}: ${escape(x.sign)}</li>`).join("")}</ul>`;
    const warn = last && s.ended === null ? `<p><b>Letzter Fall.</b> Sobald er vorbei ist, kommt die Neumondnacht, und du bist dabei.</p>` : "";
    const help = s.night !== null ? "" : `<details class="help"><summary class="muted">Was im Finale zählt</summary><p class="muted">Nach dem letzten Fall entscheidest du, wohin du gehst, wen du mitnimmst und was du tust: verhindern, verändern oder mitmachen. Es helfen Bruchstücke, eine richtige Meldung, richtig gelöste Fälle, erkannte Zeichen und Leute, mit denen du dich gut verstanden hast. Es schaden gehenkte Unschuldige, Wunden und Käuflichkeit.</p></details>`;
    return `<section class="card plot"><h2>Hauptakte</h2><p class="muted">Etwas zieht sich durch alle Fälle dieses Runs. Eine der fünf Sekten hat einen Plan, und nach dem letzten Fall ist das Finale.</p>${warn}${list}${seen}${named}${act}${help}</section>`;
  })();

  // Spielleitung.
  const culprits = s.cast.participants.filter((p) => p.role === "culprit").map((p) => name(p.id));
  const status = (t: Trace) => (s.destroyed.has(t.id) ? "vernichtet" : s.found.has(t.id) ? "gefunden" : t.decaysAt !== null && s.t >= t.decaysAt ? "verfallen" : "liegt");
  const source = (t: Trace) => (t.source.kind === "crime" ? `Tat, Kette ${t.chain}` : t.source.kind === "secret" ? `Nebenspur: Geheimnis „${t.source.secretId}“ von ${name(t.source.person)}` : `gefälscht von ${name(t.source.by)}`);
  const runPage = `/dorf/run?seed=${o.seed}${o.padded ? "&fuellen=1" : ""}${runMetaQuery(o.meta ?? NO_META)}#fall-${o.caseIndex}`;
  const gm = `<details class="card gm"><summary>Spielleitung</summary>
<p><a href="${escape(runPage)}">Run-Übersicht mit allen fünf Fällen (verrät die Täter)</a></p>
${s.plot !== null ? `<p>Hauptakte: ${escape(sectName(s.plot.sect))}; Bruchstück dieses Falls: ${escape(s.plot.caseIndex < s.plot.cases ? (plotPlace(s.evidence.places.map((x) => x.id), s.cast.seed) ?? "keins") : "keins (Finale)")}.</p>` : ""}
<p>Täter: ${escape(culprits.join(" und "))}. Frist des Täters: ${escape(clockText(s.deadline))}. Gewarnt seit dem letzten Abend: ${s.heat}×. Furcht im Dorf: ${s.fear}/${s.mobAt} (dann kommt der Mob). Sektengunst: ${escape(s.village.sects.map((x) => `${x.name} ${s.favour.get(x.id) ?? 0}`).join(", "))}.</p>
${s.ended?.verdict !== undefined ? `<p>Urteil ${s.ended.verdict.convicted ? "Schuldspruch" : "Freispruch"}, Angeklagter ${s.ended.verdict.right ? "war der Täter" : "war unschuldig"}.</p>` : ""}
<p>Ketten: ${s.evidence.chains.map((c) => `${c.id} = ${escape(c.label)} (${escape(c.fits.map(name).join(", "))})`).join(" · ")}</p>
<p>Stimmen: ${(() => {
    const all = [...s.verhoer.reactions.values()].flatMap((r) => r.answers.filter((a) => a.blockId !== null));
    const own = all.filter((a) => a.blockId!.startsWith("figur.")).length;
    return `${own} von ${all.length} vorbereiteten Antworten sind Signatursätze der Personen (${all.length === 0 ? 0 : Math.round((own / all.length) * 100)} %), der Rest kommt aus der allgemeinen Textbank mit Stimmfilter.`;
  })()}</p>
<p>Offene Verdächtige nach jeder Spur, billigste zuerst: ${s.evidence.openCurve.join(" → ")} (von ${s.evidence.suspects.length})</p>
${s.evidence.problems.length > 0 ? `<p><b>Generator-Prüfung:</b></p><ul>${s.evidence.problems.map((p) => `<li>${escape(p)}</li>`).join("")}</ul>` : "<p>Generator-Prüfung: alles erfüllt.</p>"}
<ul>${allTraces(s).map((t) => `<li>${t.id} ${escape(KIND_DE[t.kind])} @${t.place} (${escape(source(t))}, ${status(t)}${t.decaysAt !== null ? `, verfällt ${time(t.decaysAt)}` : ""}): passt auf ${escape(t.pointsTo.map(name).join(", "))}; Deuter: ${t.readBy.length === 0 ? "keiner nötig" : escape(t.readBy.slice(0, 5).map(name).join(", ")) + (t.readBy.length > 5 ? " …" : "")}</li>`).join("")}</ul>
${s.moves.length > 0 ? `<p>Züge des Täters:</p><ul>${s.moves.map((m) => `<li>${time(m.t)}: ${escape(m.text)}</li>`).join("")}</ul>` : ""}
</details>`;

  const fileCard = o.file !== undefined ? oldFileCard(o.file, s, (a) => href(o, [...o.actions, a]), name) : "";
  const oldBanner = o.oldView !== undefined ? oldViewBanner(o.oldView, (a) => href(o, [...o.actions, a])) : "";
  const oldRecord = (() => {
    const f = o.file ?? o.oldView?.file;
    if (f === undefined || f.state.reopened === null || f.state.ended === null) return "";
    return recordScript(caseRecord(f.state, { seed: o.seed, caseIndex: f.index, cases: o.cases, title: f.title, next: href(o, o.actions) }));
  })();
  const currentRecord = (() => {
    const c = o.oldView?.current;
    if (c === undefined || c.ended === null) return "";
    return recordScript(caseRecord(c, { seed: o.seed, caseIndex: o.caseIndex, cases: o.cases, title: o.oldView!.currentTitle, next: o.caseIndex < o.cases ? href(o, o.actions, o.caseIndex + 1) : finaleOpen(c) ? href(o, o.actions) : null }));
  })();

  // Wer gerade angesprochen wurde: die Seite springt zum Gespräch (sonst bleibt sie stehen).
  const lastAct = o.actions.at(-1);
  const jump = lastAct?.kind === "ask" && lastAct.occasion === "greeting" && s.talkingTo === lastAct.who && s.ended === null ? `p-${lastAct.who.replace("villager:", "")}` : lastAct?.kind === "night" ? "neumond" : null;
  const caseLinks = Array.from({ length: o.cases }, (_, i) => (i + 1 === o.caseIndex ? `<b>Fall ${i + 1}</b>` : `<a href="${href(o, [], i + 1)}">Fall ${i + 1}</a>`)).join(" · ");
  return layout(
    `Ermittlung · Fall ${o.caseIndex} · Run ${o.seed}`,
    `<header class="topbar"><a class="home" href="/"><span aria-hidden="true">←</span> Startseite</a><div class="case-title"><p class="kicker">${o.oldView !== undefined ? `Alte Akte · Run ${o.seed} · Fall ${o.oldView.file.index}, wieder aufgeschlagen in Fall ${o.caseIndex}` : `Ermittlung · Run ${o.seed} · Fall ${o.caseIndex}`} · ${escape(PHASE_DE[phaseOf(s.t)])}</p><h1>${escape(o.title)}</h1></div></header>
<main class="village ermittlung desk3" data-key="${o.seed}:${o.caseIndex}${o.oldView !== undefined ? ":akte" : ""}"${jump === null ? "" : ` data-jump="${jump}"`}>
<div class="col col-lage">
${oldBanner}${fileCard}
${head.replace('<section class="card">', `<section class="card"><p class="meta">${caseLinks} · <a href="${href(o, [])}">Von vorn</a></p>`)}
<section class="card"><h2>Orte</h2><ul class="places">${places}${moorRow}</ul></section>
${plotCard}
<section class="card"><h2>Sekten</h2><ul>${s.village.sects
    .map((x) => {
      const f = s.favour.get(x.id) ?? 0;
      return `<li><b>${escape(x.name)}</b>: ${escape(BAND_DE[bandOf(f)])}${s.sectsKnown.has(x.id) ? ` · ihr Zeichen: ${escape(x.sign)}` : ""}${f < 0 && s.ended === null ? ` ${btn({ kind: "appease", sect: x.id }, "Gefallen tun (3 Std.)")}` : ""}</li>`;
    })
    .join("")}</ul><p class="muted">Wer ein Mitglied entlarvt, macht sich die Sekte zum Feind und ihre Feinde zu Freunden. Vor einem Mord kommt immer eine Warnung.</p></section>
</div>
<div class="col col-talk">
${nightCard}
<h2>Notizbuch</h2>
<p class="legend">${Object.entries(TALK_STATE_DE).map(([k, t]) => `<span class="chip ${k}">${t}</span>`).join("")}</p>
<p class="legend hint">✓ ✗ ? oben rechts an jeder Karte: deine eigenen Markierungen, nur zum Merken.</p>
<div class="people">${people}</div>
</div>
<div class="col col-akte">
<section class="card"><h2>Spuren</h2><p class="muted">Eine Spur allein sagt wenig. Wer sich damit auskennt (Schmied beim Hufeisen, Apothekerin beim Gift), sagt dir, was sie bedeutet und auf wen sie passt. Das kostet eine Stunde, und wer den Täter deckt, erklärt sie dir falsch.</p>${traces}</section>
<section class="card"><h2>Wer war wo?</h2>${night}</section>
<section class="card"><h2>Deine Druckmittel</h2>${lev}</section>
<details class="card"><summary><b>Verlauf</b> <span class="muted">(alle Handlungen der Reihe nach)</span></summary>${log}</details>
${gm}
</div>
</main>${COL_SCROLL}${JUMP}${MARKS}${oldRecord}${currentRecord}${s.ended !== null && o.oldView === undefined ? recordScript(caseRecord(s, { seed: o.seed, caseIndex: o.caseIndex, cases: o.cases, title: o.title, next: o.caseIndex < o.cases ? href(o, o.actions, o.caseIndex + 1) : finaleOpen(s) ? href(o, o.actions) : null })) : ""}`,
    "",
    STYLE,
  );
}

/** In the running case: the previous case's file, where the rival hanged an innocent. */
function oldFileCard(f: OldFile, s: InvestigationState, link: (a: Action) => string, name: (id: string) => string): string {
  const old = f.state;
  const hanged = (old.reopened ?? old.ended)?.rivalHanged;
  const who = hanged !== undefined ? name(hanged) : "jemand";
  const news = f.news.filter((n) => n.where === "old").slice(-3);
  const newsList = news.length > 0 ? `<ul>${news.map((n) => `<li class="muted">${escape(n.text)}</li>`).join("")}</ul>` : "";
  const blocked = s.ended?.kind === "murdered";
  if (old.reopened === null) {
    return `<section class="card old-file"><h2>Alte Akte: Fall ${f.index}</h2><p>${escape(f.title)}. ${escape(old.rival ?? "Der Rivale")} hat ${escape(who)} hängen lassen, unschuldig. Der echte Täter ist noch im Dorf und fühlt sich sicher.</p><p class="muted">Du kannst die Akte wieder aufschlagen. Beide Fälle laufen auf derselben Uhr: Jede Stunde an der alten Akte fehlt dir hier. Spuren, die inzwischen verfallen sind, bleiben weg.</p>${blocked ? "" : `<div class="acts"><a class="button" href="${link({ kind: "file", open: true })}">Akte Fall ${f.index} wieder aufschlagen</a></div>`}</section>`;
  }
  if (old.ended !== null) {
    return `<section class="card old-file"><h2>Alte Akte: Fall ${f.index}</h2><p><b>${escape(old.ended.text)}</b></p>${newsList}</section>`;
  }
  return `<section class="card old-file"><h2>Alte Akte: Fall ${f.index}</h2><p>Liegt aufgeschlagen auf dem Tisch. Dort ist es jetzt ${escape(clockText(old.t))}; der Täter von damals hat noch nicht gemerkt, dass jemand wieder fragt${old.heat > 0 ? ", oder doch" : ""}.</p>${newsList}${blocked ? "" : `<div class="acts"><a class="button" href="${link({ kind: "file", open: true })}">Weiter an der alten Akte</a></div>`}</section>`;
}

/** On the old file itself: the running case keeps going in the background. */
function oldViewBanner(v: NonNullable<InvestigationPageOptions["oldView"]>, link: (a: Action) => string): string {
  const c = v.current;
  const news = v.file.news.filter((n) => n.where === "current").slice(-4);
  const hanged = v.file.state.reopened?.rivalHanged;
  const who = hanged === undefined ? "" : (v.file.state.village.villagers.find((x) => x.id === hanged)?.name ?? "");
  return `<section class="card old-file"><h2>Alte Akte, wieder aufgeschlagen</h2><p>${who !== "" ? `${escape(who)} ist gehenkt und bleibt tot. ` : ""}Wen du jetzt anklagst, kommt vor Gericht wie damals; triffst du den Richtigen, wird das Urteil des Rivalen aufgehoben.</p><p class="muted">Die Uhr dieser Akte zählt die Tage ab Beginn von Fall ${v.file.index}.</p><p>Im Hintergrund: <b>${escape(v.currentTitle)}</b>, ${escape(clockText(c.t))}${c.ended !== null ? `, vorbei: ${escape(c.ended.text)}` : ". Die Zeit läuft dort mit."}</p>${news.length > 0 ? `<p>Inzwischen dort:</p><ul>${news.map((n) => `<li class="muted">${escape(n.text)}</li>`).join("")}</ul>` : ""}<div class="acts"><a class="button" href="${link({ kind: "file", open: false })}">Akte weglegen, zurück zum laufenden Fall</a></div></section>`;
}
