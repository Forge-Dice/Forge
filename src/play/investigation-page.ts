import { clockText, moonOn, phaseOf, PHASE_DE } from "../village/clock.ts";
import { KIND_DE, type Trace } from "../village/evidence.ts";
import { QUESTIONS } from "../village/interrogation.ts";
import { allTraces, encodeInvestigation, exhausted, placeOpen, type Action, type InvestigationState } from "../village/investigation.ts";
import type { Occasion } from "../village/voice/blocks.ts";
import { escape, layout } from "./web-page.ts";
import { COURT_DE, courtOf } from "../village/trial.ts";
import { GIFTS, infoPrice } from "../village/purse.ts";
import { BAND_DE, bandOf } from "../village/sects.ts";
import { CHECK_DE, CHECK_WHAT, CHECKS } from "../village/checks.ts";

// Ermittlung page of the case tester: a whole case with clock, places, traces and the notebook.
// Like /dorf/verhoer it keeps no state: every link carries the action list, the server replays it.

const QUESTION_DE: Readonly<Partial<Record<Occasion, string>>> = {
  whereabouts: "Wo warst du?",
  about_victim: "Über das Opfer",
  suspicion: "Wer war es?",
  about_person: "Über jemanden",
  own_secret: "Was verbirgst du?",
};
const LEV_DE = { accusation: "Beschuldigung", secret: "Geheimnis", alibi: "Alibi hält nicht", lie: "Lüge" } as const;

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
`;

export type InvestigationPageOptions = {
  readonly seed: number;
  readonly caseIndex: number;
  readonly cases: number;
  readonly padded: boolean;
  readonly actions: readonly Action[];
  /** Action lists of the earlier cases of the run, in order (case 1 first). */
  readonly earlier: readonly (readonly Action[])[];
  readonly title: string;
};

function href(o: InvestigationPageOptions, actions: readonly Action[], caseIndex = o.caseIndex): string {
  const q = new URLSearchParams({ seed: String(o.seed), fall: String(caseIndex) });
  if (o.padded) q.set("fuellen", "1");
  // Frühere Fälle reisen mit, damit ihre Folgen im nächsten ankommen.
  const lists: (readonly Action[] | undefined)[] = [...o.earlier];
  lists[o.caseIndex - 1] = caseIndex === o.caseIndex ? actions : o.actions;
  for (let i = 0; i < caseIndex; i++) {
    const a = lists[i];
    if (i === caseIndex - 1 && caseIndex !== o.caseIndex) break;
    if (a !== undefined && a.length > 0) q.set(`l${i + 1}`, encodeInvestigation(a));
  }
  return `/dorf/ermittlung?${q.toString()}`;
}

const time = (t: number) => {
  const d = Math.floor(t / 1440) + 1;
  const h = Math.floor((t % 1440) / 60);
  return `T${d} ${String(h).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

export function renderInvestigation(s: InvestigationState, o: InvestigationPageOptions): string {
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
    return `<p>${escape(COURT_DE[v.court].counts)}</p><p>Vorgelegt (Beweiskraft ${v.weight}, ${lvl}):</p><ul>${v.exhibits.map((e) => `<li>${escape(e.what)} (${e.weight}${e.counted ? "" : ", zählt hier nicht"})</li>`).join("")}</ul>${v.consequences.length > 0 ? `<p>Folgen:</p><ul>${v.consequences.map((c) => `<li>${escape(c)}</li>`).join("")}</ul>` : ""}`;
  };

  // Uhr und Mond.
  const moon = Array.from({ length: 7 }, (_, i) => {
    const m = moonOn(s.moonAge, s.runDay + i);
    return `<span title="Tag ${i + 1}${m.phase === "new" ? ": Neumond, Nachtzug 0:14" : ""}">${m.symbol}</span>`;
  }).join("");
  const head = `<section class="card"><p class="clock"><b>${escape(clockText(s.t))}</b>${exhausted(s) ? " · <b>übermüdet</b>" : ""}${s.wounded ? " · <b>verletzt</b> (Suchen dauert länger)" : ""}</p>
<p>Mondkalender, Tag 1 bis 7: <span class="moon">${moon}</span> <span class="muted">(● Neumond: Nachtzug um 0:14)</span></p>
<p class="lead-ink">${escape(s.evidence.report.text)}</p>
${s.carried.length > 0 ? `<p><b>Aus früheren Fällen:</b></p><ul>${s.carried.map((c) => `<li>${escape(c)}</li>`).join("")}</ul>` : ""}
${s.ended !== null ? `<p><b>${escape(s.ended.text)}</b></p>${verdictBlock()}${nextCaseLink()}` : ""}
<p>Börse: <b>${s.purse} Schilling</b>${s.debt > 0 ? ` · Schulden beim Kreisrichter: ${s.debt}` : ""}${[...s.bag].filter(([, n]) => n > 0).length > 0 ? ` · In der Tasche: ${escape([...s.bag].filter(([, n]) => n > 0).map(([g, n]) => `${n}× ${GIFTS.find((x) => x.id === g)?.name ?? g}`).join(", "))}` : ""}</p>
${s.bribe !== null && s.ended === null ? `<p><b>Ein Umschlag mit ${s.bribe} Schilling: „Lass es.“</b></p><div class="acts">${btn({ kind: "bribe", accept: true }, "Annehmen (der Fall ist dann vorbei)", false)}${btn({ kind: "bribe", accept: false }, "Verbrennen")}</div>` : ""}
${phaseOf(s.t) === "morning" && s.ended === null ? `<p>Markt (nur morgens):</p><div class="acts">${GIFTS.map((g) => btn({ kind: "buy", gift: g.id }, `${g.name} (${g.price})`)).join("")}</div>` : ""}
<div class="acts">${phaseOf(s.t) !== "evening" ? btn({ kind: "wait", until: "evening" }, "Warten bis Abend") : ""}${btn({ kind: "wait", until: "sleep" }, "Schlafen bis 6 Uhr")}${btn({ kind: "drop" }, "Niemanden anklagen")}</div>
<p class="muted">Jede Handlung kostet Zeit: Frage 30 Min., Druck 45, Suchen 45 bis 120, Deuten lassen 60. Nichts wird als wichtig markiert, und keine Spur zeigt auf nur eine Person. Proben (Durchschauen, Einschüchtern, Überreden) würfeln nicht: Sie gelingen, wenn die Lage genug hergibt.</p></section>`;

  // Orte.
  const places = s.evidence.places
    .map((p) => {
      const closed = placeOpen(s, p);
      return `<li><b>${escape(p.name)}</b> <span class="muted">(${p.minutes} Min., ${escape(p.note)})</span> ${closed === null ? btn({ kind: "search", place: p.id }, "Durchsuchen", false) : `<span class="muted">· ${escape(closed)}</span>`}</li>`;
    })
    .join("");

  // Verkaufen nur im laufenden Gespräch: eine gefundene Spur leise anbieten.
  const sellActs = (id: string) => {
    if (s.talkingTo !== id || s.ended !== null) return "";
    const offer = allTraces(s).filter((t) => s.found.has(t.id) && !s.sold.has(t.id));
    if (offer.length === 0) return `<p class="meta">Im Gespräch. Hättest du eine Spur, könntest du sie ${escape(byId.get(id)!.name)} jetzt leise anbieten.</p>`;
    return `<details class="sell"><summary>Im Gespräch: eine Spur leise anbieten …</summary><p class="muted">Wert hat sie nur für den, dem sie schadet. Wer nicht betroffen ist, lacht dich aus.</p><div class="acts">${offer.map((t) => btn({ kind: "sell", trace: t.id, to: id }, t.text.length > 60 ? `${t.text.slice(0, 57)}…` : t.text)).join("")}</div></details>`;
  };
  const checkActs = (id: string) => `<div class="acts">${CHECKS.map((k) => `<a class="button" title="${escape(CHECK_WHAT[k])}" href="${more({ kind: "check", who: id, check: k })}">${escape(CHECK_DE[k])}</a>`).join("")}</div>`;
  const sectName = (id: string) => s.village.sects.find((x) => x.id === id)?.name ?? id;
  const sectActs = (id: string) => {
    if (s.exposedMembers.has(id)) return `<p class="meta">entlarvt: ${escape(sectName(byId.get(id)!.sect ?? ""))}</p>`;
    const sign = s.signs.get(id);
    const signLine = sign !== undefined ? `<p class="meta">Zeichen: ${escape(s.village.sects.find((x) => x.id === sign)?.sign ?? "")}</p>` : "";
    if (s.ended !== null || s.dead.has(id) || !s.evidence.suspects.includes(id)) return signLine;
    return `${signLine}<details><summary class="muted">Öffentlich entlarven als …</summary><div class="acts">${s.village.sects.map((x) => btn({ kind: "expose", who: id, sect: x.id }, x.name)).join("")}</div></details>`;
  };
  const payLabel = (w: string) => (w === "coin" ? "Schilling" : w === "favour" ? "Gefallen" : w.startsWith("gossip:") ? `Gerede #${w.slice(7)}` : (GIFTS.find((g) => g.id === w)?.name ?? w));
  const payActs = (id: string) => {
    const v = byId.get(id)!;
    const gifts = GIFTS.filter((g) => (s.bag.get(g.id) ?? 0) > 0).map((g) => btn({ kind: "pay", who: id, with: g.id }, `Geben: ${g.name}`));
    const gossip = s.verhoer.leverage.filter((l) => l.against !== id && !s.verhoer.usedLeverage.has(l.id)).map((l) => btn({ kind: "pay", who: id, with: `gossip:${l.id}` }, `Gerede #${l.id} erzählen`));
    return `<div class="acts">${btn({ kind: "pay", who: id, with: "coin" }, `Bezahlen (${infoPrice(v)} Schilling)`)}${btn({ kind: "pay", who: id, with: "favour" }, "Gefallen tun (2 Std.)")}${gifts.join("")}${gossip.join("")}</div>`;
  };

  // Anklage: vor dem Gericht des Lagers des Angeklagten, oder auf Verlangen in der Kirche.
  const accuseActs = (id: string) => {
    if (s.ended !== null || s.dead.has(id) || !s.evidence.suspects.includes(id)) return "";
    const court = courtOf(byId.get(id)!);
    return `<p class="meta">Gericht: ${escape(COURT_DE[court].name)}</p><div class="acts">${btn({ kind: "accuse", who: id, church: false }, "Anklagen", false)}${court !== "kirche" ? btn({ kind: "accuse", who: id, church: true }, "In der Kirche anklagen (kostet Ruf)", false) : ""}</div>`;
  };

  // Notizbuch: Personen.
  const people = [...s.known]
    .map((id) => {
      const v = byId.get(id)!;
      const r = s.verhoer.reactions.get(id);
      const dead = s.dead.has(id) || r === undefined;
      const closed = dead || s.verhoer.closed.has(id);
      const left = s.verhoer.patience.get(id) ?? 0;
      const max = s.verhoer.maxPatience.get(id) ?? 1;
      const asks = QUESTIONS.map((q) => btn({ kind: "ask", who: id, occasion: q }, `${QUESTION_DE[q] ?? q}${s.verhoer.asked.has(`${id}|${q}`) ? " (nochmal)" : ""}`)).join("");
      const presses = s.verhoer.leverage
        .filter((l) => l.against === id && !s.verhoer.usedLeverage.has(l.id))
        .map((l) => btn({ kind: "press", who: id, leverage: l.id }, `Druck: ${LEV_DE[l.kind]} #${l.id}`, false))
        .join("");
      const status = s.dead.has(id) ? "tot" : r === undefined ? (s.cast.participants.some((p) => p.id === id && p.role === "victim") ? "Opfer" : "nicht befragbar") : s.verhoer.confessed.has(id) ? "hat gestanden" : closed ? "redet nicht mehr" : `Geduld ${left}/${max}`;
      return `<section class="card person${closed ? " closed" : ""}${s.talkingTo === id ? " talking" : ""}" id="p-${id.replace("villager:", "")}"><h3>${escape(v.name)}${s.talkingTo === id ? ' <span class="badge">im Gespräch</span>' : ""}</h3>
<p class="meta">${escape(v.trade)} · ${v.sex === "f" ? "Frau" : "Mann"}, ${v.age} · ${escape(faction(v.faction))} · wohnt: ${escape(v.home)}</p>
<p class="meta">${escape(status)}</p>
${closed ? "" : `<div class="acts">${asks}${presses}</div>${checkActs(id)}${payActs(id)}${sellActs(id)}`}${sectActs(id)}${accuseActs(id)}</section>`;
    })
    .join("");

  // Spuren.
  const traceItem = (t: Trace) => {
    const reading = s.readings.get(t.id);
    let body: string;
    if (reading !== undefined) {
      const by = reading.reader === "" ? "" : ` <span class="muted">(gedeutet von ${escape(name(reading.reader))})</span>`;
      body = `<p>${escape(reading.text)}${reading.names.length > 0 ? ` Genannt: ${escape(reading.names.map(name).join(", "))}.` : ""}${by}</p>`;
    } else {
      const known = t.readBy.filter((id) => s.known.has(id));
      const others = t.readBy.filter((id) => !s.known.has(id));
      const readers = [...known, ...others].slice(0, 6);
      body = `<div class="acts">${readers.map((id) => btn({ kind: "read", trace: t.id, reader: id }, `Deuten: ${name(id)}`)).join("")}${t.readBy.length > readers.length ? `<span class="muted">… und ${t.readBy.length - readers.length} weitere</span>` : ""}</div>`;
    }
    return `<div class="trace"><span class="k">${escape(KIND_DE[t.kind])} · ${escape(s.evidence.places.find((p) => p.id === t.place)?.name ?? t.place)} · ${time(s.found.get(t.id)!)}</span><p>${escape(t.text)}</p>${body}</div>`;
  };
  const found = allTraces(s).filter((t) => s.found.has(t.id) && !s.sold.has(t.id));
  const traces = found.length === 0 ? `<p class="muted">Noch nichts gefunden. Der Tatort ist nur heute frisch.</p>` : found.map(traceItem).join("");

  const lev =
    s.verhoer.leverage.length === 0
      ? `<p class="muted">Noch keine. Druck geht nur mit etwas, das dir andere gegeben haben.</p>`
      : `<ul>${s.verhoer.leverage.map((l) => `<li>#${l.id} gegen <b>${escape(name(l.against))}</b> (${LEV_DE[l.kind]}, von ${escape(name(l.from))})${s.verhoer.usedLeverage.has(l.id) ? " · benutzt" : ""}: ${escape(l.text)}</li>`).join("")}</ul>`;

  const what = (a: Action) =>
    a.kind === "ask" ? `${name(a.who)} · ${QUESTION_DE[a.occasion] ?? a.occasion}` : a.kind === "press" ? `${name(a.who)} · Druck mit #${a.leverage}` : a.kind === "search" ? `Durchsuchen: ${s.evidence.places.find((p) => p.id === a.place)?.name ?? a.place}` : a.kind === "read" ? `${name(a.reader)} deutet ${a.trace}` : a.kind === "accuse" ? `Anklage gegen ${name(a.who)}${a.church ? " (in der Kirche)" : ""}` : a.kind === "drop" ? "Fall aufgeben" : a.kind === "buy" ? `Markt: ${GIFTS.find((g) => g.id === a.gift)?.name ?? a.gift}` : a.kind === "pay" ? `${name(a.who)} bezahlen (${payLabel(a.with)})` : a.kind === "sell" ? `Spur ${a.trace} an ${name(a.to)} verkaufen` : a.kind === "check" ? `${name(a.who)} · ${CHECK_DE[a.check]}` : a.kind === "expose" ? `${name(a.who)} als Mitglied von ${sectName(a.sect)} entlarven` : a.kind === "appease" ? `Gefallen für ${sectName(a.sect)}` : a.kind === "bribe" ? (a.accept ? "Bestechung angenommen" : "Bestechung abgelehnt") : a.until === "evening" ? "Warten" : "Schlafen";
  const log =
    s.log.length === 0
      ? `<p class="muted">Noch nichts getan.</p>`
      : `<ol class="log">${s.log.map((e) => `<li><span class="who">${time(e.t)} · ${escape(what(e.action))}${e.ownVoice === true ? ' · <span title="Signatursatz dieser Person">✦ eigene Stimme</span>' : ""}</span>${escape(e.text)}${e.check !== undefined ? `<p class="fx">Schwierigkeit ${e.check.difficulty} (${escape(e.check.difficultyWhy.map((f) => `${f.label} ${f.value}`).join(", "))}) · Anhaltspunkte ${e.check.total}${e.check.factors.length > 0 ? ` (${escape(e.check.factors.map((f) => `${f.label} ${f.value > 0 ? "+" : ""}${f.value}`).join(", "))})` : " (keine)"}</p>` : ""}${e.effects.map((f) => `<p class="fx">${escape(f)}</p>`).join("")}</li>`).join("")}</ol>`;

  // Spielleitung.
  const culprits = s.cast.participants.filter((p) => p.role === "culprit").map((p) => name(p.id));
  const status = (t: Trace) => (s.destroyed.has(t.id) ? "vernichtet" : s.found.has(t.id) ? "gefunden" : t.decaysAt !== null && s.t >= t.decaysAt ? "verfallen" : "liegt");
  const source = (t: Trace) => (t.source.kind === "crime" ? `Tat, Kette ${t.chain}` : t.source.kind === "secret" ? `Nebenspur: Geheimnis „${t.source.secretId}“ von ${name(t.source.person)}` : `gefälscht von ${name(t.source.by)}`);
  const gm = `<details class="card gm"><summary>Spielleitung</summary>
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

  const caseLinks = Array.from({ length: o.cases }, (_, i) => (i + 1 === o.caseIndex ? `<b>Fall ${i + 1}</b>` : `<a href="${href(o, [], i + 1)}">Fall ${i + 1}</a>`)).join(" · ");
  const back = `/dorf/run?seed=${o.seed}${o.padded ? "&fuellen=1" : ""}#fall-${o.caseIndex}`;
  return layout(
    `Ermittlung · Fall ${o.caseIndex} · Run ${o.seed}`,
    `<header class="topbar"><a class="home" href="${back}"><span aria-hidden="true">←</span> Run ${o.seed}</a><div class="case-title"><p class="kicker">Ermittlung · Run ${o.seed} · Fall ${o.caseIndex} · ${escape(PHASE_DE[phaseOf(s.t)])}</p><h1>${escape(o.title)}</h1></div></header>
<main class="manual village ermittlung">
<section class="card"><p>${caseLinks} · <a href="${href(o, [])}">Von vorn</a></p></section>
${head}
<section class="card"><h2>Orte</h2><ul>${places}</ul></section>
<section class="card"><h2>Spuren</h2>${traces}</section>
<h2>Notizbuch</h2>
<div class="grid">${people}</div>
<section class="card"><h2>Deine Druckmittel</h2>${lev}</section>
<section class="card"><h2>Sekten</h2><ul>${s.village.sects
    .map((x) => {
      const f = s.favour.get(x.id) ?? 0;
      return `<li><b>${escape(x.name)}</b>: ${escape(BAND_DE[bandOf(f)])}${s.sectsKnown.has(x.id) ? ` · ihr Zeichen: ${escape(x.sign)}` : ""}${f < 0 && s.ended === null ? ` ${btn({ kind: "appease", sect: x.id }, "Gefallen tun (3 Std.)")}` : ""}</li>`;
    })
    .join("")}</ul><p class="muted">Wer ein Mitglied entlarvt, macht sich die Sekte zum Feind und ihre Feinde zu Freunden. Vor einem Mord kommt immer eine Warnung.</p></section>
<section class="card"><h2>Verlauf</h2>${log}</section>
${gm}
</main>`,
    "",
    STYLE,
  );
}
