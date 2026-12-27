// Die Tafel der Weltkarte: Gespräche, Suchorte, Markt, Notizbuch und Urteil als HTML über der Karte. Was gerade
// möglich ist, sagt src/village/angebot.ts (dasselbe Angebot wie im Fall-Tester); jeder Knopf trägt die Handlung als
// Kürzel des Spielstands (encodeInvestigation) und gibt sie an `welt.tu` weiter. Keine Fall-Logik hier.
import { MOOR_NOTE, moorOffers, waterOffers, accuseView, kindOf, fitLines, foundTraces, looksOf, LEVERAGE_DE, nightRows, openOffers, personView, sectNameOf, sectView, secondOffers, sellOffers, showOffers, TALK_STATE_DE, talkLines, talkOffers, TOO_YOUNG, tooYoung, traceView } from '../../village/angebot.ts';
import { clockText, moonOn, phaseOf } from '../../village/clock.ts';
import { KIND_DE } from '../../village/evidence.ts';
import { signsOfRun } from '../../village/finale.ts';
import { carryOut, decodeInvestigation, DIGEST_AT, encodeInvestigation, exhausted, formulasHere, placeOpen, searchedOut, searchMinutes } from '../../village/investigation.ts';
import { PATHS } from '../../village/paths.ts';
import { FRAGMENTS } from '../../village/plot.ts';
import { bagName, GIFTS } from '../../village/purse.ts';
import { SCHWERE_DE } from '../../village/schwere.ts';
import { BAND_DE, bandOf } from '../../village/sects.ts';
import { courtInfo } from '../../village/trial.ts';
import { STIMMUNG } from './echo.js';
import { marken, setzeMarke } from './speicher.js';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ESC[c]);
const LAGER = (s, id) => s.village.factions.find((f) => f.id === id)?.name ?? '';
const zeit = (t) => `Tag ${Math.floor(t / 1440) + 1}, ${String(Math.floor((t % 1440) / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
const absatz = (kl, text) => (text ? `<p class="${kl}">${text}</p>` : '');

/** Knopf für eine Handlung. `sicher`: erst der zweite Druck zählt (nicht rückgängig zu machen). */
const tat = (action, label, { sicher = false, hint = '', leise = false } = {}) =>
  `<button type="button" data-tat="${esc(encodeInvestigation([action]))}"${sicher ? ' data-sicher' : ''}${hint ? ` title="${esc(hint)}"` : ''}${leise ? ' class="leise"' : ''}>${esc(label)}</button>`;
const reihe = (offers, opt) => (offers.length ? `<div class="knoepfe">${offers.map((o) => tat(o.action, o.label, { hint: o.hint, ...opt })).join('')}</div>` : '');
const gruppe = (titel, offers, opt) => (offers?.length ? `<h4>${titel}</h4>${reihe(offers, opt)}` : '');
const klapp = (titel, inhalt) => (inhalt ? `<details><summary>${titel}</summary>${inhalt}</details>` : '');
/** Wegweiser zu einer Person oder einem Suchort: Pfeil auf der Karte, oder gleich dort sein. */
const wegweiser = (ziel) => `<span class="weg"><button type="button" class="leise" data-weg="${esc(ziel)}">Weg zeigen</button><button type="button" class="leise" data-hin="${esc(ziel)}">Hingehen</button></span>`;

export class Tafel {
  /**
   * welt: { sitzung(), tu(action), wo(id) -> Ortsname, gruss(id), zeigeWeg(ziel), geheHin(ziel), weiter(), neu() }
   */
  constructor(el, welt) {
    this.el = el;
    this.welt = welt;
    this.seite = null;
    this.blatt = 'fall';
    el.addEventListener('click', (e) => this.klick(e));
  }

  get offen() { return !this.el.hidden; }

  zeige(seite) {
    this.seite = seite;
    this.zeichne(true);
  }

  schliessen() {
    this.el.hidden = true;
    this.seite = null;
  }

  /** Freier Text (Ankunft, Laden, Fehler). */
  text(html) {
    this.seite = { art: 'text' };
    this.rahmen(html, 'karte');
  }

  rahmen(html, klasse) {
    this.el.className = klasse;
    this.el.innerHTML = `<button type="button" class="zu" data-zu aria-label="Schließen">×</button>${html}`;
    this.el.hidden = false;
  }

  zeichne(neu = false) {
    const p = this.seite;
    if (!p || p.art === 'text') return;
    const auf = new Set([...this.el.querySelectorAll('details[open] > summary')].map((x) => x.textContent));
    const oben = this.el.scrollTop;
    if (p.art === 'person') this.rahmen(this.person(p.id), 'karte');
    else if (p.art === 'ort') this.rahmen(this.suchort(p.id), 'karte');
    else if (p.art === 'markt') this.rahmen(this.markt(), 'karte');
    else if (p.art === 'grab') this.rahmen(this.grab(p.ding), 'karte');
    else if (p.art === 'galgen') this.rahmen(`<h2>Galgen</h2><p>Hier hing ${esc(p.ding.name)}. Das Seil ist abgeschnitten, und zwar mehrmals. So etwas hebt man in Hagsend auf.</p>`, 'karte');
    else if (p.art === 'rivale') this.rahmen(this.rivale(p.ding), 'karte');
    else if (p.art === 'leiche') this.rahmen(`<h2>${esc(p.name)}</h2><p>Tot. Jemand hat die Augen nicht zugedrückt.</p><p class="klein">Wer die Leiche genauer ansehen will, sucht daneben.</p>`, 'karte');
    else if (p.art === 'nacht') this.rahmen(this.nacht(), 'buch');
    else if (p.art === 'ende') this.rahmen(this.ende(), 'karte');
    else this.rahmen(this.notizbuch(), 'buch');
    if (!neu) for (const d of this.el.querySelectorAll('details')) if (auf.has(d.querySelector('summary').textContent)) d.open = true;
    this.el.scrollTop = neu ? 0 : oben;
    if (p.art === 'person') this.zuletztGesagt();
  }

  /** Im Gespräch steht oben, was zuletzt gesagt wurde, darunter die Knöpfe. */
  zuletztGesagt() {
    const l = [...this.el.querySelectorAll('.gespraech > .du, .gespraech > .tat')].at(-1);
    if (l) this.el.scrollTop = Math.max(0, l.offsetTop - 34);
  }

  klick(e) {
    const k = e.target.closest('button');
    if (!k) return;
    e.stopPropagation();
    k.blur();
    const d = k.dataset;
    if ('zu' in d) return this.schliessen();
    if (d.blatt) { this.blatt = d.blatt; return this.zeichne(true); }
    if (d.marke) { setzeMarke(this.markenKey(), d.wer, d.marke); return this.zeichne(); }
    if (d.weg) { this.schliessen(); return this.welt.zeigeWeg(d.weg); }
    if (d.hin) { this.schliessen(); return this.welt.geheHin(d.hin); }
    if (d.seite) return this.zeige(JSON.parse(d.seite));
    if ('weiter' in d) return this.welt.weiter();
    if ('neu' in d) return this.welt.neu();
    if (d.start) return this.welt.starte(d.start);
    if (d.tat) {
      if ('sicher' in d && !k.classList.contains('scharf')) {
        // Nur ein Knopf ist scharf: sonst trifft das zweite Tippen den falschen.
        for (const x of k.getRootNode().querySelectorAll('.scharf')) {
          x.classList.remove('scharf');
          x.textContent = x.textContent.replace('Sicher? ', '');
        }
        k.classList.add('scharf');
        k.textContent = `Sicher? ${k.textContent}`;
        return undefined;
      }
      const [action] = decodeInvestigation(d.tat);
      if (action) this.welt.tu(action);
    }
    return undefined;
  }

  markenKey() { const w = this.welt.sitzung(); return `${w.seed}:${w.alt ? `${w.fallNr}:akte` : w.fallNr}`; }

  // --- Gespräch ------------------------------------------------------------------

  person(id) {
    const { s } = this.welt.sitzung();
    const v = s.village.villagers.find((x) => x.id === id);
    const kopf = `<h2>${esc(v.name)}</h2><p class="klein">${esc(v.trade)} · ${esc(LAGER(s, v.faction))} · ${v.age} Jahre · wohnt: ${esc(v.home)} · ${esc(looksOf(v))}</p>`;
    const bote = v.trade === 'Wachtmeister' ? `<p class="fall">${esc(s.evidence.report.text)}</p><div class="knoepfe"><button type="button" data-seite='{"art":"buch"}'>Notizbuch aufschlagen</button></div>` : '';
    const verlauf = this.verlauf(s, id);
    const kundig = [...secondOffers(s, id)];
    if (!s.known.has(id) || !s.verhoer.reactions.has(id)) {
      const zeigen = gruppe('Spur zeigen (1 Std.)', showOffers(s, id)) + gruppe('Zweite Meinung zu einer Spur (1 Std.)', kundig);
      const gruss = this.seite.gruss ??= this.welt.gruss(id);
      return `${kopf}${bote}${verlauf || `<ol class="gespraech"><li class="sie">${esc(gruss)}</li></ol>`}${zeigen || (verlauf ? '' : '<p class="klein">Bisher hat niemand diesen Namen im Zusammenhang mit dem Fall genannt.</p>')}`;
    }
    const p = personView(s, id);
    const status = `<p class="klein"><span class="chip ${p.state}">${esc(p.closed ? p.status : TALK_STATE_DE[p.state])}</span>${p.closed ? '' : ` ${esc(p.status)}`}</p>`;
    // Eine Spur erklären auch Leute, die gerade nicht reden oder nicht mehr reden wollen (wie im Fall-Tester).
    const fach = gruppe('Spur zeigen (1 Std.)', showOffers(s, id)) + gruppe('Zweite Meinung zu einer Spur (1 Std.)', kundig);
    const rest = `${p.talking ? '' : fach}${this.wasser(s, id)}${this.sekte(s, id)}${this.anklage(s, id)}`;
    if (p.closed) return `${kopf}${status}${bote}${verlauf}${rest}`;
    if (!p.talking) {
      const o = openOffers(s, id);
      return `${kopf}${status}${bote}${verlauf}${o.first && o.offers.length ? '<h4>Ansprechen, im Ton</h4>' : ''}${reihe(o.offers)}${rest}`;
    }
    const t = talkOffers(s, id);
    const verkauf = sellOffers(s, id) ?? [];
    return `${kopf}${status}${bote}${verlauf}
      ${gruppe('Auf die Gegenfrage antworten', t.replies)}${gruppe('Auf den Ton eingehen', t.remarks)}${gruppe('Fragen', t.questions)}
      ${gruppe('Was hältst du von …?', t.about)}${gruppe('Stimmt das mit … in der Nacht? (15 Min.)', t.confirm)}${this.druck(t.press)}
      ${gruppe(`Spur zeigen (${t.showMinutes} Min.)`, t.show)}${gruppe('Zweite Meinung zu einer Spur (1 Std.)', kundig)}
      ${t.farewell ? `<div class="knoepfe">${tat(t.farewell.action, t.farewell.label, { leise: true })}</div>` : ''}
      ${klapp('Proben', t.checks.map((c) => `<p class="klein">${tat(c.action, c.label)} ${esc(c.hint)}</p>`).join(''))}
      ${klapp('Bezahlen', `<p class="klein">Börse: ${s.purse} Schilling</p>${reihe(t.pay)}`)}
      ${klapp('Eine Spur leise verkaufen', verkauf.length ? `<p class="klein">Wert hat sie nur für den, dem sie schadet. Danach zählt sie vor Gericht nicht mehr.</p>${reihe(verkauf, { sicher: true })}` : '')}
      ${rest}`;
  }

  wasser(s, id) {
    return waterOffers(s, id).map((o) => `<p class="klein">${tat(o.action, o.label)} ${esc(o.hint)}</p>`).join('');
  }

  moorrand(s) {
    if (s.ended) return '';
    const { draw, call, note } = moorOffers(s);
    const zuletzt = s.log.filter((e) => ['draw', 'call'].includes(e.action.kind)).map((e) => `<p class="fund"><span class="klein">${zeit(e.t)}</span> ${esc(e.text)}${e.effects.map((f) => `<span class="notiz">${esc(f)}</span>`).join('')}</p>`).join('');
    return `<section class="mensch"><b>Am Moorrand</b><p class="klein">${esc(MOOR_NOTE)}${note ? ` ${esc(note)}` : ''}</p>${zuletzt}<div class="knoepfe">${draw ? tat(draw.action, draw.label) : ''}${call ? tat(call.action, call.label, { sicher: true }) : ''}</div></section>`;
  }

  druck(press) {
    return press.length ? `<h4>Druck machen</h4>${press.map((o) => `<p class="klein">${tat(o.action, o.label)} ${esc(o.hint)}</p>`).join('')}` : '';
  }

  verlauf(s, id) {
    const zeilen = talkLines(s, id).map(({ entry: e, said, story }) => {
      const notizen = `${e.effects.map((x) => `<span class="notiz">${esc(x)}</span>`).join('')}${e.check ? `<span class="notiz">Schwierigkeit ${e.check.difficulty} (${esc(e.check.difficultyWhy.map((f) => `${f.label} ${f.value}`).join(', '))}), Anhaltspunkte ${e.check.total}${e.check.factors.length ? ` (${esc(e.check.factors.map((f) => `${f.label} ${f.value > 0 ? '+' : ''}${f.value}`).join(', '))})` : ''}</span>` : ''}`;
      if (said === null) return `<li class="tat">${esc(story)} ${esc(e.text)}${notizen}</li>`;
      return `<li class="du">${esc(said)}</li><li class="sie${e.ownVoice ? ' eigen' : ''}">${esc(e.text)}${e.closing ? '' : notizen}</li>${e.closing ? `<li class="sie">${esc(e.closing)}${notizen}</li>` : ''}`;
    });
    if (!zeilen.length) return '';
    const alt = zeilen.slice(0, -4);
    return `${alt.length ? klapp('Früher gesagt', `<ol class="gespraech">${alt.join('')}</ol>`) : ''}<ol class="gespraech">${zeilen.slice(-4).join('')}</ol>`;
  }

  sekte(s, id) {
    const v = sectView(s, id);
    if (v.exposed !== null) return absatz('klein', `Entlarvt: ${esc(v.exposed)}`);
    return `${v.sign !== null ? absatz('klein', `Zeichen: ${esc(v.sign)}`) : ''}${v.offers.length ? klapp('Öffentlich entlarven als …', reihe(v.offers, { sicher: true })) : ''}`;
  }

  anklage(s, id) {
    const a = accuseView(s, id);
    if (tooYoung(s, id)) return absatz('klein', TOO_YOUNG);
    return a ? klapp('Anklagen', `<p class="klein">Gericht: ${esc(a.name)}. ${esc(a.counts)}</p><p class="klein"><b>${esc(a.proof)}</b></p>${a.church ? absatz('klein', esc(a.church)) : ''}${reihe(a.offers, { sicher: true })}`) : '';
  }

  // --- Suchorte, Spuren, Markt ------------------------------------------------------

  sucheKnopf(s, p) {
    if (s.ended) return '';
    const zu = placeOpen(s, p);
    if (zu !== null) return absatz('klein', `Gerade nicht: ${esc(zu)}`);
    if (searchedOut(s, p.id)) return absatz('klein', 'Hier hast du alles gesehen.');
    const schon = s.log.some((e) => e.action.kind === 'search' && e.action.place === p.id);
    return `<div class="knoepfe">${tat({ kind: 'search', place: p.id }, `${schon ? 'Nochmal durchsuchen' : 'Durchsuchen'} (${searchMinutes(s, p)} Min.)`)}</div>`;
  }

  /** Was die Suchen hier ergeben haben. `spuren`: diese stehen ohnehin als Karten darunter, hier nur der Rest. */
  gesucht(s, id, spuren = []) {
    return s.log.filter((e) => e.action.kind === 'search' && e.action.place === id).map((e) => {
      const teile = e.text.split(' · ');
      const rest = teile.filter((x) => !spuren.some((t) => x.startsWith(t.text)));
      const n = teile.length - rest.length;
      const text = [n ? `${n === 1 ? 'Eine Spur' : `${n} Spuren`} gefunden.` : '', ...rest].filter(Boolean).join(' ');
      return `<p class="fund"><span class="klein">${zeit(e.t)}</span> ${esc(text)}${e.effects.map((f) => `<span class="notiz">${esc(f)}</span>`).join('')}</p>`;
    }).join('');
  }

  suchort(id) {
    const { s } = this.welt.sitzung();
    const p = s.evidence.places.find((x) => x.id === id);
    const spuren = foundTraces(s).filter((t) => t.place === id && t.at === undefined);
    return `<h2>${esc(p.name)}</h2><p class="klein">${esc(p.note)}</p>${this.gesucht(s, id, spuren)}${this.sucheKnopf(s, p)}${spuren.length ? `<h4>Hier gefunden</h4>${spuren.map((t) => this.spur(s, t)).join('')}` : ''}`;
  }

  spur(s, t) {
    const v = traceView(s, t);
    const name = (id) => s.village.villagers.find((x) => x.id === id)?.name ?? id;
    let was;
    if (v.reading) {
      was = `<p class="deutung">${esc(v.reading.text)}${v.reading.names.length ? ` Genannt: ${esc(v.reading.names.map(name).join(', '))}.` : ''}${v.reading.reader ? ` <span class="klein">(erklärt von ${esc(name(v.reading.reader))}; wer den Täter deckt, kann lügen)</span>` : ''}${v.torn ? ' <b class="warn">Der Faden reißt: diese Erklärung passt nicht zu dem, was die Spur zeigt.</b>' : ''}</p>`
        + v.seconds.map((r) => `<p class="deutung">Zweite Meinung von ${esc(name(r.reader))}: ${r.names.length ? `genannt: ${esc(r.names.map(name).join(', '))}.` : 'niemand genannt.'}</p>`).join('');
    } else was = '<p class="klein">Was heißt das? Zeig sie jemandem, der sich damit auskennt:</p>';
    const wer = v.ask.map((o) => `<div class="kundig"><span>${esc(name(o.reader))}, ${esc(s.village.villagers.find((x) => x.id === o.reader)?.trade ?? '')} <span class="klein">(${esc(this.welt.wo(o.reader))})</span></span>${wegweiser(`person:${o.reader}`)}</div>`).join('');
    return `<div class="spur ${t.kind}"><span class="klein">${esc(KIND_DE[t.kind])} · ${esc(v.placeName)} · ${zeit(s.found.get(t.id))}</span><p>${esc(t.text)}</p>${was}${v.reading && wer ? klapp('Zweite Meinung einholen', wer) : wer}${v.explainedBy ? absatz('klein', `<b>Erklärt:</b> Das gehört zu dem, was ${esc(name(v.explainedBy))} zugegeben hat. Mit der Tat hat es wohl nichts zu tun.`) : ''}</div>`;
  }

  markt() {
    const { s } = this.welt.sitzung();
    const auf = phaseOf(s.t) === 'morning' && !s.ended;
    const letzte = s.log.at(-1);
    return `<h2>Marktstand</h2><p class="klein">Börse: ${s.purse} Schilling${tasche(s)}</p>${letzte?.action.kind === 'buy' ? absatz('fund', esc(letzte.text)) : ''}${auf ? reihe(GIFTS.map((g) => ({ action: { kind: 'buy', gift: g.id }, label: `${g.name} (${g.price})` }))) : '<p>Die Planen sind zugezogen. Markt ist nur morgens.</p>'}<p class="klein">Mit der richtigen Gabe hat jemand wieder Geduld mit dir.</p>`;
  }

  // --- Spuren des Runs (echo.js) -----------------------------------------------------

  grab(g) {
    const w = this.welt.sitzung();
    const besuch = [...(this.welt.echo()?.trauer ?? [])].filter(([, t]) => t.grab === g.id).map(([id]) => w.s.village.villagers.find((v) => v.id === id)?.name);
    return `<h2>${esc(g.name)}</h2><p class="klein">${esc(g.beruf)} · ${g.alter} Jahre</p><p>${g.gehenkt ? 'Gehenkt. Statt eines Steins steckt ein Brett in der Erde, am Rand, wo keiner gießt.' : 'Die Erde ist noch dunkel. Jemand hat das Kreuz gerade gerückt.'}</p>${besuch.length ? `<p class="klein">Abends hier: ${esc(besuch.join(', '))}</p>` : ''}`;
  }

  rivale(name) {
    const { s } = this.welt.sitzung();
    return `<h2>${esc(name)}</h2><p class="klein">Pfadgänger des Kreisgerichts, wie du</p><p>„Lass dir Zeit. Ich brauch nur bis zum Abend von Tag ${s.rivalEvening + 1}. Dann hat der Kreisrichter einen Namen von mir.“</p>`;
  }

  // --- Notizbuch ------------------------------------------------------------------

  notizbuch() {
    const w = this.welt.sitzung();
    const { s } = w;
    const blaetter = { fall: 'Fall', leute: `Leute (${s.known.size})`, spuren: `Spuren (${foundTraces(s).length})`, orte: 'Orte', nacht: 'Wer war wo?', druck: 'Druck', akte: 'Hauptakte' };
    const inhalt = { fall: () => this.blattFall(w), leute: () => this.blattLeute(s), spuren: () => this.blattSpuren(s), orte: () => this.blattOrte(s), nacht: () => this.blattNacht(s), druck: () => this.blattDruck(s), akte: () => this.blattAkte(s) }[this.blatt]();
    return `<h2>${w.alt ? `Alte Akte, Fall ${w.altNr}: ${esc(w.altTitel)}` : `Fall ${w.fallNr}: ${esc(w.titel)}`}</h2><nav>${Object.entries(blaetter).map(([k, t]) => `<button type="button" data-blatt="${k}"${k === this.blatt ? ' aria-current="page"' : ''}>${t}</button>`).join('')}</nav>${inhalt}`;
  }

  blattFall(w) {
    const { s } = w;
    const phase = phaseOf(s.t);
    const mond = Array.from({ length: 7 }, (_, i) => `<span title="Tag ${i + 1}">${moonOn(s.moonAge, s.runDay + i).symbol}</span>`).join(' ');
    const letzte = s.log.at(-1);
    // Was die Akte damals geschlossen hat, ist beim Wiederaufschlagen keine Neuigkeit mehr.
    const alteNachricht = s.reopened && letzte?.effects.includes(s.reopened.text);
    const gehenkt = s.reopened && s.village.villagers.find((x) => x.id === s.reopened.rivalHanged);
    const ereignis = letzte && !alteNachricht && ['wait', 'bribe', 'appease', 'plot', 'path', 'scout', 'draw', 'call'].includes(letzte.action.kind) ? `<div class="fund">${esc(letzte.text)}${letzte.effects.map((f) => `<span class="notiz">${esc(f)}</span>`).join('')}</div>` : '';
    const pfad = PATHS.find((x) => x.id === s.path);
    const formeln = s.path === null && !s.ended && formulasHere(s)
      ? `<div class="spur supernatural"><p><b>Ein Paket ohne Absender.</b> In der Postkutsche lag ein Bündel Formeln und Zutaten. Für einen Trank reicht es. Wer ihn trinkt, betritt einen Pfad und kommt nicht mehr zurück.</p>${PATHS.filter((x) => s.open.includes(x.id)).map((x) => `<p class="klein">${tat({ kind: 'path', path: x.id }, `${x.title} (1 Std.)`, { sicher: true })} ${esc(x.does)}</p>`).join('')}</div>` : '';
    const totennacht = s.evidence.places.some((p) => p.id === 'totennacht' && placeOpen(s, p) !== 'vorbei');
    return `${s.ended ? `<p><b>${esc(s.ended.text)}</b></p><div class="knoepfe"><button type="button" data-seite='{"art":"ende"}'>Urteil und Folgen</button>${this.nachtKnopf(w)}</div>` : ''}
      <p><b>${esc(clockText(s.t))}</b>${exhausted(s) ? ' · <b class="warn">übermüdet</b>' : ''}${s.wounded ? ' · <b class="warn">verletzt</b>' : ''} · Mond: ${mond}</p>
      <p class="klein">${esc(STIMMUNG[this.welt.echo()?.stimmung ?? 0])}</p>
      ${ereignis}
      ${s.leaving && !s.ended ? '<p class="warn"><b>Heute Nacht reist jemand ab.</b> Danach ist der Fall verloren.</p>' : ''}
      <p class="fall">${esc(s.evidence.report.text)}</p>
      <p class="klein">Der Fall gilt als <b>${esc(SCHWERE_DE[s.schwere])}</b>.${s.rival && !s.ended && !s.reopened ? ` Rivale im Dorf: ${esc(s.rival)}. Am Abend von Tag ${s.rivalEvening + 1} (20 Uhr) meldet er selbst einen Namen.` : ''}</p>
      ${gehenkt ? `<p><b>${esc(gehenkt.name)} ist unschuldig gehenkt worden.</b> Der Täter ist noch im Dorf und fühlt sich sicher. Klagst du den Richtigen an, wird das Urteil von ${esc(s.rival ?? 'damals')} aufgehoben, und dein Ruf steigt.</p><p class="klein">Jede Stunde an dieser Akte fehlt dir im laufenden Fall.</p>` : ''}
      ${!s.reopened && s.carried.length ? `<h4>Aus früheren Fällen</h4><ul>${s.carried.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
      ${s.bribe !== null && !s.ended ? `<p><b>Ein Umschlag mit ${s.bribe} Schilling: „Lass es.“</b></p><div class="knoepfe">${tat({ kind: 'bribe', accept: true }, 'Annehmen (der Fall ist dann vorbei)', { sicher: true })}${tat({ kind: 'bribe', accept: false }, 'Verbrennen')}</div>` : ''}
      ${formeln}
      ${pfad ? `<p class="klein"><b>${esc(pfad.title)}, Sequenz ${s.seq}</b>${s.seq > 7 ? ` (verdaut ${s.digest}/${DIGEST_AT[s.seq - 1]})` : ''}: ${esc(pfad.does)}</p>` : ''}
      <p class="klein">Börse: <b>${s.purse} Schilling</b>${s.debt > 0 ? ` · Schulden beim Kreisrichter: ${s.debt}` : ''}${tasche(s)}</p>
      ${s.ended ? '' : `<h4>Zeit vergehen lassen</h4><div class="knoepfe">${tat({ kind: 'scout' }, 'Im Dorf herumfragen (1 Std.)')}${phase !== 'evening' ? tat({ kind: 'wait', until: 'evening' }, 'Warten bis Abend') : ''}${phase !== 'night' && totennacht ? tat({ kind: 'wait', until: 'night' }, 'Wach bleiben bis 22 Uhr') : ''}${tat({ kind: 'wait', until: 'sleep' }, 'Schlafen bis 6 Uhr')}</div>
      <p class="klein">Laufen kostet keine Zeit. Fragen (30 Min.), Suchen, Zeigen und Warten schon.</p>`}
      ${this.alteAkte(w)}
      ${s.ended || s.reopened ? '' : klapp('Fall aufgeben', `<p class="klein">Kein Honorar, und dein Ruf sinkt bei allen Lagern.</p><div class="knoepfe">${tat({ kind: 'drop' }, 'Niemanden anklagen', { sicher: true })}</div>`)}
      <p class="klein"><a href="../#/dorf/ermittlung?${esc(w.stand())}">Diesen Stand im Fall-Tester öffnen</a></p>`;
  }

  alteAkte(w) {
    const { desk } = w;
    if (!desk.old) return '';
    const neues = desk.news.filter((n) => n.where === (w.alt ? 'current' : 'old')).slice(-3).map((n) => `<li>${esc(n.text)}</li>`).join('');
    if (w.alt) return `<h4>Der laufende Fall</h4><p class="klein">${esc(w.titel)}, dort ist es ${esc(clockText(desk.current.t))}. Die Zeit läuft dort mit.</p>${neues ? `<ul class="klein">${neues}</ul>` : ''}<div class="knoepfe">${tat({ kind: 'file', open: false }, 'Alte Akte weglegen')}</div>`;
    if (!w.altOffen) return desk.old.ended ? `<h4>Alte Akte: Fall ${w.altNr}</h4><p>${esc(desk.old.ended.text)}</p>` : '';
    const wer = (desk.old.reopened ?? desk.old.ended)?.rivalHanged;
    return `<h4>Alte Akte: Fall ${w.altNr}</h4><p class="klein">${esc(w.altTitel)}. ${esc(desk.old.rival ?? 'Der Rivale')} hat ${esc(desk.old.village.villagers.find((v) => v.id === wer)?.name ?? 'jemanden')} hängen lassen, unschuldig. Beide Fälle laufen auf derselben Uhr.</p>${neues ? `<ul class="klein">${neues}</ul>` : ''}${desk.current.ended?.kind === 'murdered' ? '' : `<div class="knoepfe">${tat({ kind: 'file', open: true }, desk.old.reopened ? 'Weiter an der alten Akte' : 'Akte wieder aufschlagen')}</div>`}`;
  }

  blattLeute(s) {
    const m = marken(this.markenKey());
    const knopf = (id, wert, zeichen, titel) => `<button type="button" class="marke ${wert}" data-marke="${wert}" data-wer="${esc(id)}" title="${titel}" aria-pressed="${m[id] === wert}">${zeichen}</button>`;
    return `<p class="klein">✓ ✗ ? sind deine eigenen Markierungen, nur zum Merken.</p>${[...s.known].map((id) => {
      const p = personView(s, id);
      const da = !p.dead;
      return `<section class="mensch ${p.state}"><div class="marken">${knopf(id, 'ja', '✓', 'passt')}${knopf(id, 'nein', '✗', 'passt nicht')}${knopf(id, 'frage', '?', 'unklar')}</div><b>${esc(p.person.name)}</b> <span class="chip ${p.state}">${esc(p.dead ? p.status : TALK_STATE_DE[p.state])}</span>
        <p class="klein">${esc(p.person.trade)} · ${kindOf(p.person)}, ${p.person.age} · ${esc(LAGER(s, p.person.faction))} · wohnt: ${esc(p.person.home)} · ${esc(looksOf(p.person))}${p.dead ? '' : ` · ${esc(p.status)}`}</p>
        ${da ? `<div class="kundig"><span class="klein">Gerade: ${esc(this.welt.wo(id))}</span>${wegweiser(`person:${id}`)}</div>` : ''}
        ${this.passend(s, id)}${klapp(`Gespräch mit ${esc(p.person.name)}`, this.verlauf(s, id))}${da ? this.sekte(s, id) + this.anklage(s, id) : ''}</section>`;
    }).join('')}`;
  }

  /** Welche gefundenen Spuren auf diese Person passen. Gezählt und gewertet wird nichts. */
  passend(s, id) {
    const zeilen = fitLines(s, id);
    return zeilen.length ? klapp(`Spuren, die auf ${esc(personView(s, id).person.name)} passen (${zeilen.length})`, `<ul class="klein">${zeilen.map((l) => `<li>${esc(l.text)}${l.note ? ` (${esc(l.note)})` : ''}</li>`).join('')}</ul>`) : '';
  }

  blattSpuren(s) {
    const f = foundTraces(s);
    return f.length ? [...f].reverse().map((t) => this.spur(s, t)).join('') : '<p>Noch nichts gefunden. Der Tatort ist nur am ersten Tag frisch.</p>';
  }

  blattOrte(s) {
    return `${s.evidence.places.map((p) => `<section class="mensch"><b>${esc(p.name)}</b><p class="klein">${searchMinutes(s, p)} Min. · ${esc(p.note)}${placeOpen(s, p) !== null ? ` · gerade nicht: ${esc(placeOpen(s, p))}` : ''}</p>${this.gesucht(s, p.id, foundTraces(s).filter((t) => t.place === p.id))}<div class="kundig"><span></span>${wegweiser(`ort:${p.id}`)}</div></section>`).join('')}
      <section class="mensch"><b>Marktstand</b><p class="klein">Nur morgens. Gaben für Leute, die keine Geduld mehr haben.</p><div class="kundig"><span></span>${wegweiser('markt')}</div></section>${this.moorrand(s)}`;
  }

  /** Was über die Tatnacht gesagt wurde, Person für Person. Bewertet wird nichts. */
  blattNacht(s) {
    const zeilen = nightRows(s);
    if (!zeilen.length) return '<p>Noch nichts. Frag die Leute, wo sie waren und wen sie gesehen haben. Dann kannst du bei anderen nachprüfen, ob es stimmt.</p>';
    return `${zeilen.map((r) => `<section class="mensch"><b>${esc(r.name)}</b><p>${r.claim ? esc(r.claim) : '<span class="klein">hat selbst noch nichts gesagt</span>'}</p>${r.backed.length ? absatz('klein', `✓ Bestätigt von ${esc(r.backed.join(', '))}`) : ''}${r.against.map((x) => absatz(x.breaks ? 'klein warn' : 'klein', `${esc(x.name)}: ${esc(x.text)}`)).join('')}${r.cleared ? absatz('klein', esc(r.cleared)) : ''}${s.dead.has(r.id) ? '' : `<div class="kundig"><span class="klein">Gerade: ${esc(this.welt.wo(r.id))}</span>${wegweiser(`person:${r.id}`)}</div>`}</section>`).join('')}<p class="klein">Wer lügt, hat nicht unbedingt die Tat zu verbergen. Und auch eine Bestätigung kann gelogen sein.</p>`;
  }

  blattDruck(s) {
    const name = (id) => s.village.villagers.find((x) => x.id === id)?.name ?? id;
    const l = s.verhoer.leverage;
    return l.length ? `<ul>${l.map((x) => `<li>#${x.id} gegen <b>${esc(name(x.against))}</b> (${LEVERAGE_DE[x.kind]}, von ${esc(name(x.from))})${s.verhoer.usedLeverage.has(x.id) ? ' · benutzt' : ''}${s.verhoer.forgotten.has(x.id) ? ' · vergessen, zählt vor Gericht nicht' : ''}: ${esc(x.text)}</li>`).join('')}</ul>` : '<p>Noch keine Druckmittel. Druck geht nur mit etwas, das dir andere gegeben haben.</p>';
  }

  blattAkte(s) {
    const p = s.plot;
    const teile = p ? (FRAGMENTS[p.sect] ?? []) : [];
    const liste = [...s.plotFound].sort((a, b) => a - b).map((i) => `<li><b>Fall ${i}:</b> ${esc(teile[Math.min(teile.length - 1, i - 1)])}</li>`).join('');
    const zeichen = signsOfRun(s, carryOut(s));
    const melden = !s.ended && s.named === null && s.plotFound.length >= 2 && s.finale === null;
    return `<p class="klein">Etwas zieht sich durch alle Fälle dieses Runs. Eine der fünf Sekten hat einen Plan, und nach dem letzten Fall ist das Finale.</p>
      ${p && p.caseIndex === p.cases && !s.ended ? '<p><b>Letzter Fall.</b> Sobald er vorbei ist, kommt die Neumondnacht, und du bist dabei.</p>' : ''}
      ${liste ? `<ul>${liste}</ul>` : '<p>Noch kein Bruchstück. In jedem Fall vor dem letzten liegt eins an einem der Suchorte.</p>'}
      ${s.named !== null ? `<p>Gemeldet: <b>${esc(sectNameOf(s, s.named))}</b>.${s.finale === null ? ' Ob du recht hast, zeigt sich nach dem letzten Fall bei Neumond.' : ''}</p>` : melden ? `<h4>Dem Kreisrichter melden, wer dahintersteckt</h4><p class="klein">Nur einmal pro Run. Richtig gemeldet, stehen im Finale Konstabler neben dir; falsch gemeldet, suchen sie woanders.</p>${reihe(s.village.sects.map((x) => ({ action: { kind: 'plot', sect: x.id }, label: x.name })), { sicher: true })}` : '<p class="klein">Ab zwei Bruchstücken kannst du dem Kreisrichter melden, welche Sekte dahintersteckt.</p>'}
      ${zeichen.length ? `<h4>Zeichen, die du in diesem Run gesehen hast</h4><ul>${zeichen.map((x) => `<li><b>${esc(x.name)}</b>${x.away ? ' (tot oder fort)' : ''}: ${esc(x.sign)}</li>`).join('')}</ul>` : ''}
      ${s.night ? '' : klapp('Was im Finale zählt', '<p class="klein">Nach dem letzten Fall entscheidest du, wohin du gehst, wen du mitnimmst und was du tust: verhindern, verändern oder mitmachen. Es helfen Bruchstücke, eine richtige Meldung, richtig gelöste Fälle, erkannte Zeichen und Leute, mit denen du dich gut verstanden hast. Es schaden gehenkte Unschuldige, Wunden und Käuflichkeit.</p>')}
      <h4>Sekten</h4><ul>${s.village.sects.map((x) => { const f = s.favour.get(x.id) ?? 0; return `<li><b>${esc(x.name)}</b>: ${esc(BAND_DE[bandOf(f)])}${s.sectsKnown.has(x.id) ? ` · ihr Zeichen: ${esc(x.sign)}` : ''}${f < 0 && !s.ended ? ` ${tat({ kind: 'appease', sect: x.id }, 'Gefallen tun (3 Std.)', { leise: true })}` : ''}</li>`; }).join('')}</ul>`;
  }

  // --- Finale ----------------------------------------------------------------------

  nachtKnopf(w) {
    return w.s.night ? `<button type="button" class="stark" data-seite='{"art":"nacht"}'>${w.s.finale === null ? 'Zur Neumondnacht' : 'Zum Ende des Runs'}</button>` : '';
  }

  /** Die Neumondnacht nach dem letzten Fall und danach der Abschlussbericht; Texte und Auswahl aus finale.ts. */
  nacht() {
    const w = this.welt.sitzung();
    const { s } = w;
    const v = w.nacht;
    // Was vor der letzten Entscheidung geschah, ist schon gelesen und bleibt zugeklappt.
    const alt = this.seite.gelesen ?? 0;
    const absaetze = (l) => l.map((x) => `<p>${esc(x)}</p>`).join('');
    const teile = v.stage === 'ort' && s.plotFound.length ? `<ul>${[...s.plotFound].sort((a, b) => a - b).map((i) => `<li>${esc(FRAGMENTS[s.plot.sect]?.[i - 1])}</li>`).join('')}</ul>` : '';
    const st = v.strength;
    const waage = st ? `<div class="spur supernatural"><p><b>Wenn du dazwischengehst: ${st.total} von ${st.need}.</b> ${esc(st.forecast)}</p><ul>${st.factors.map((f) => `<li><b>${f.value > 0 ? '+' : '−'}${Math.abs(f.value)}</b> ${esc(f.label)}</li>`).join('')}</ul></div>` : '';
    const wort = (c) => ({ ort: 'Dorthin gehen', begleitung: c.choice === 'allein' ? 'Allein gehen' : 'Mitnehmen', tat: 'Das tust du' })[v.stage];
    const wahl = v.question ? `<h4>${esc(v.question)}</h4>${v.options.map((c) => `<section class="mensch"><b>${esc(c.label)}</b><p class="klein">${esc(c.note)}</p>${c.blocked === null ? tat({ kind: 'night', choice: c.choice }, wort(c), { sicher: true }) : `<p class="klein warn">${esc(c.blocked)}</p>`}</section>`).join('')}` : '';
    const r = v.report;
    const bericht = r ? `<h4>Abschlussbericht an den Kreisrichter</h4><ul>${r.cases.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p><b>Hauptakte:</b> ${esc(r.finale)}</p><p>${esc(r.verdict)}</p>${r.left === null ? '' : `<p>${esc(r.left)}</p>`}<div class="knoepfe"><button type="button" class="stark" data-neu>Neuer Run</button><a class="knopf" href="../">Chronik ansehen</a></div>` : '';
    return `<h2>${v.stage === 'vorbei' ? 'Ende des Runs' : 'Die Neumondnacht'}</h2>${alt ? klapp('Bisher in dieser Nacht', absaetze(v.lines.slice(0, alt))) : ''}${absaetze(v.lines.slice(alt))}${teile}${waage}${wahl}${bericht}`;
  }

  // --- Ende ------------------------------------------------------------------------

  ende() {
    const w = this.welt.sitzung();
    const { s } = w;
    // War der Rivale schneller, ist der Fall zu: Drohungen vom selben Abend gehen ins Leere.
    const effekte = s.ended.kind === 'rival' ? [] : (s.log.at(-1)?.effects ?? []);
    const urteil = begruendung(s);
    const danach = w.alt ? '' : s.night ? `<div class="knoepfe">${this.nachtKnopf(w)}</div>` : w.vorbei
      ? `<p><b>${s.ended.kind === 'murdered' ? 'Der Run ist vorbei.' : 'Das war der letzte Fall dieses Runs.'}</b></p><div class="knoepfe"><button type="button" data-neu>Neuer Run</button><a class="knopf" href="../">Chronik ansehen</a></div>`
      : `<div class="knoepfe"><button type="button" class="stark" data-weiter>Weiter zu Fall ${w.fallNr + 1}, mit allen Folgen</button></div>`;
    return `<h2>${esc(w.alt ? w.altTitel : w.titel)}</h2><p>${esc(s.ended.text)}</p>${urteil}${effekte.filter((x) => x !== s.ended.text).length ? `<ul>${effekte.filter((x) => x !== s.ended.text).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${danach}`;
  }
}

/** Der Grund der Tat (nur wenn der Täter selbst verurteilt ist) und was vor Gericht gezählt hat. */
export const begruendung = (s) => {
  const v = s.ended.verdict;
  if (!v) return '';
  const taeter = v.right && s.cast.participants.some((p) => p.id === v.accused && p.culpritRole === 'direct_actor');
  return `${taeter ? `<p><b>Der Grund:</b> ${esc(s.cast.motive.reason)}</p>` : ''}
      ${klapp(`Vorgelegt (Beweiskraft ${v.weight}, ${{ high: 'hoch', medium: 'mittel', low: 'niedrig' }[v.level]})`, `<p class="klein">${esc(courtInfo(s, v.court, v.accused).counts)}</p><ul>${v.exhibits.map((e) => `<li>${esc(e.what)} (${e.weight}${e.counted ? '' : ', zählt hier nicht'})</li>`).join('')}</ul>`)}`;
};

const tasche = (s) => {
  const g = [...s.bag].filter(([, n]) => n > 0).map(([id, n]) => `${n}× ${bagName(id)}`);
  return g.length ? ` · In der Tasche: ${esc(g.join(', '))}` : '';
};
