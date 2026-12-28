// Einstieg der Hagsend-Weltkarte: ein ganzer Run, begehbar. Fall-Logik und Spielstand kommen aus src/village
// (dorf/sitzung.js), hier werden Karte, Tafel und Spielstand verbunden.
import Phaser from 'phaser';
import hagsendInput from 'virtual:hagsend';
import { parseVillage } from '../village/register.ts';
import { clockText } from '../village/clock.ts';
import { FEINHEIT, VIEW, WeltSzene, leinwand, passeAusschnittAn, spielzeitAus, stundeAus } from './engine/WeltSzene.js';
import orte from '../../content/dorf/hagsend/orte.json';
import { baueDorf } from './dorf/karte.js';
import { abschnitt, aufenthalt, tagesplan } from './dorf/tagesplan.js';
import { aufenthaltMit, echo, galgenplatz } from './dorf/echo.js';
import { fallAufKarte, marktOrt } from './dorf/faelle.js';
import { gruesse, ladeBank } from './dorf/gespraech.js';
import { sitzung, standAusLink } from './dorf/sitzung.js';
import { letzterRun, merkeBerichte, merkeRun, neuerRun } from './dorf/speicher.js';
import { Tafel, begruendung, esc } from './dorf/tafel.js';

const params = new URLSearchParams(location.search);
const village = parseVillage(hagsendInput);
const dorf = baueDorf(village.villagers.map((v) => ({ id: v.id, name: v.name, home: v.home, trade: v.trade, age: v.age, sex: v.sex, faction: v.faction })), orte);
const plaene = new Map(dorf.bewohner.map((b) => [b.id, tagesplan(dorf, b)]));

const $ = (id) => document.getElementById(id);
const hud = $('hud');
const ortsText = $('ortstext');
const knoepfe = $('knoepfe');

let bank = null;
let run = null; // Sitzung des laufenden Falls
let gruss = () => '';
let game = null;
let liegt = null; // welcher geplante Fall gerade auf der Karte liegt

const welt = {
  dorf, plaene, wo: new Map(), aktive: dorf.bewohner, playTime: 25, zielZeit: 25, fall: null, markt: marktOrt(dorf), ziel: null, imGespraech: null, szene: null,
  bekannt: (id) => run?.s.known.has(id) ?? false,
  echo: null, galgenplatz: null,
  /** Wo jemand in einem Tagesabschnitt ist: sein Tagesplan, und was der Run daraus macht. */
  aufenthalt: (b, ab) => aufenthaltMit(welt.echo, b, ab, aufenthalt(plaene.get(b.id), ab), welt.galgenplatz.ringsum),
  gesucht: (id) => run?.s.log.some((e) => e.action.kind === 'search' && e.action.place === id && !e.text.startsWith('(')) ?? false,
};

/** Wo jemand gerade ist: Ort der Karte und lesbarer Name. */
function aufenthaltVon(id) {
  const a = welt.aufenthalt(dorf.bewohner.find((b) => b.id === id), abschnitt(stundeAus(welt.zielZeit)));
  if (a.ort !== 'aussen') return { haus: a.ort, name: dorf.gebaeude.find((g) => g.id === a.ort)?.name ?? a.ort };
  const f = dorf.flaechen.find(({ rect: [x, y, w, h] }) => a.kachel[0] >= x && a.kachel[0] < x + w && a.kachel[1] >= y && a.kachel[1] < y + h);
  const g = dorf.gebiete[plaene.get(id)[abschnitt(stundeAus(welt.zielZeit))].gebiet];
  return { kachel: a.kachel, name: f?.name ?? `draußen, ${g?.name ?? 'im Dorf'}` };
}

/** 'person:<id>', 'ort:<suchort>' oder 'markt' als Ziel des Wegweisers. */
function zielAus(text) {
  if (text === 'markt') return { ort: { kachel: welt.markt.kachel } };
  if (text.startsWith('person:')) return { person: text.slice(7) };
  const o = welt.fall.suchorte.find((x) => x.id === text.slice(4));
  return { ort: o.ort, suchort: o.id };
}

/** Alles, was die Karte vom Fall wissen muss, aus der Sitzung übernehmen. */
function uebernimm() {
  // Nach dem letzten Fall wartet das Dorf auf Neumond: Auf der Karte bleibt es Nacht.
  welt.zielZeit = spielzeitAus(run.s.night ? 23 * 60 : run.s.t);
  const fort = run.fort();
  welt.aktive = dorf.bewohner.filter((b) => !fort.has(b.id));
  welt.galgenplatz ??= galgenplatz(dorf, welt.markt.kachel);
  welt.echo = echo(run, dorf);
  if (liegt !== run.geplant) {
    liegt = run.geplant;
    welt.fall = fallAufKarte(dorf, run.geplant);
    welt.ziel = null;
    return true;
  }
  return false;
}

function sichern() {
  history.replaceState(null, '', `?${run.stand()}`);
  merkeRun(run.stand(), `Run ${run.seed}, Fall ${run.fallNr}: ${run.titel}`, run.vorbei);
  merkeBerichte(run.berichte());
}

/** Ist die alte Akte zu Ende, liegt wieder der laufende Fall auf der Karte: das Urteil bleibt trotzdem lesbar. */
const altesUrteil = (alt) => `<h2>${esc(run.altTitel)}</h2><p>${esc(alt.ended.text)}</p>${begruendung(alt)}<ul>${alt.log.at(-1).effects.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p class="klein">Vor dir liegt wieder der laufende Fall: ${esc(run.titel)}.</p>`;

const tafel = new Tafel($('tafel'), {
  sitzung: () => run,
  gruss: (id) => gruss(id),
  echo: () => welt.echo,
  wo: (id) => aufenthaltVon(id).name,
  tu(action) {
    const vorher = run.s;
    const endete = run.s.ended;
    const gelesen = action.kind === 'night' ? run.nacht?.lines.length : 0;
    run.tu(action);
    const neuerFall = uebernimm();
    sichern();
    const fertig = vorher.ended !== null && endete === null;
    if (action.kind === 'night') tafel.zeige({ art: 'nacht', gelesen });
    else if (fertig && neuerFall) tafel.text(altesUrteil(vorher));
    else if (fertig) tafel.zeige({ art: 'ende' });
    else if (action.kind === 'file') { tafel.blatt = 'fall'; tafel.zeige({ art: 'buch' }); } else tafel.zeichne();
    if (neuerFall) welt.szene?.neuAufbauen();
    else welt.szene?.nachHandlung();
  },
  zeigeWeg(ziel) { welt.ziel = zielAus(ziel); },
  geheHin(ziel) {
    const z = zielAus(ziel);
    welt.ziel = z;
    const o = z.person ? aufenthaltVon(z.person) : z.ort;
    welt.szene?.neuAufbauen(o.haus ? { ort: o.haus, spawn: null, bei: z } : { ort: 'aussen', spawn: danebenFrei(o.kachel), bei: z });
  },
  weiter() {
    tafel.text('<p>Ein paar Tage vergehen …</p>');
    setTimeout(() => {
      const n = run.weiter();
      if (!n) { tafel.text('<p>Hagsend gibt keinen weiteren Fall her: Es leben zu wenige, die noch etwas anstellen könnten.</p><div class="knoepfe"><button type="button" data-neu>Neuer Run</button></div>'); return; }
      oeffne(n);
      welt.szene.neuAufbauen({ ort: 'aussen', spawn: dorf.start });
      ankunft();
    }, 50);
  },
  neu() { tafel.welt.starte(neuerRun()); },
  starte(link) { starte(new URLSearchParams(link)); },
});

/** Freie Kachel unter oder neben einer anderen. */
function danebenFrei([x, y]) {
  for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, 2], [1, 1], [-1, 1], [0, -1]]) if ('.,pgsP'.includes(dorf.rows[y + dy]?.[x + dx] ?? '#')) return [x + dx, y + dy];
  return [x, y];
}

const ui = {
  offen: () => tafel.offen,
  schliessen: () => { tafel.schliessen(); welt.imGespraech = null; },
  buch: () => (tafel.offen && tafel.seite?.art === 'buch' ? tafel.schliessen() : tafel.zeige({ art: 'buch' })),
  hud(ort, leute) {
    if (run) hud.textContent = `${ort} · ${run.s.night ? 'Neumond' : clockText(run.s.t)} · ${leute === 1 ? '1 Person' : `${leute} Leute`} hier`;
  },
  ort(name, haus) {
    // Beim Betreten: Beschreibung des Orts aus orte.json kurz einblenden
    clearTimeout(ortsText.timer);
    ortsText.hidden = !haus?.beschreibung;
    if (haus?.beschreibung) {
      ortsText.innerHTML = `<b>${esc(name)}</b> ${esc(haus.beschreibung)}`;
      ortsText.timer = setTimeout(() => { ortsText.hidden = true; }, 9000);
    }
  },
  person(b) {
    welt.imGespraech = b.id;
    if (welt.ziel?.person === b.id) welt.ziel = null;
    tafel.zeige({ art: 'person', id: b.id });
  },
  suchort(o) {
    if (welt.ziel?.suchort === o.id) welt.ziel = null;
    tafel.zeige({ art: 'ort', id: o.id });
  },
  markt() { welt.ziel = null; tafel.zeige({ art: 'markt' }); },
  echo: (it) => tafel.zeige({ art: it.kind, ding: it.grab ?? it.galgen ?? it.rivale }),
  leiche: (l) => tafel.zeige({ art: 'leiche', name: l.name }),
};
welt.ui = ui;

function oeffne(s) {
  run = s;
  gruss = gruesse(bank, run.geplant);
  uebernimm();
  welt.playTime = welt.zielZeit;
  tafel.blatt = 'fall';
  sichern();
}

/** Was der Spieler sieht, wenn ein Fall beginnt oder weitergeht. */
function ankunft() {
  const { s, fallNr } = run;
  const frisch = s.log.length === 0;
  if (!frisch || run.alt) { tafel.zeige({ art: s.night ? 'nacht' : s.ended ? 'ende' : 'buch' }); return; }
  tafel.text(`<h2>${fallNr === 1 ? 'Hagsend' : `Fall ${fallNr}: ${esc(run.titel)}`}</h2>
    ${fallNr === 1 ? '<p>Die Postkutsche hält am Kutschenhalt vor der Wachstube. Der Kutscher wirft deinen Koffer in den Schlamm und fährt, ohne zu wenden. Jemand drückt dir einen Zettel in die Hand:</p>' : ''}
    <p class="fall">${esc(s.evidence.report.text)}</p>
    ${s.carried.length ? `<ul>${s.carried.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
    <div class="knoepfe"><button type="button" class="stark" data-zu>Losgehen</button><button type="button" data-seite='{"art":"buch"}'>Notizbuch</button></div>
    ${fallNr === 1 ? `<p class="klein">${matchMedia('(pointer: coarse)').matches ? 'Tippe dorthin, wo du hinwillst, und tippe Leute und Fundstellen an.' : 'Tippen oder WASD zum Laufen, E oder Antippen zum Ansprechen und Suchen, B Notizbuch, M ganze Karte.'} Im Notizbuch steht, wen du kennst und wo du suchen kannst; „Hingehen“ bringt dich gleich dorthin.</p>` : ''}`);
}

async function starte(q) {
  const stand = standAusLink(q);
  tafel.text('<p>Hagsend wacht auf …</p>');
  try {
    bank ??= await ladeBank();
    await new Promise((r) => { setTimeout(r, 30); }); // erst zeichnen, dann rechnen
    const s = sitzung(village, bank, stand);
    if (!s) throw new Error('Diesen Fall gibt es in diesem Run nicht.');
    oeffne(s);
  } catch (err) {
    tafel.text(`<h2>Das hat nicht geklappt</h2><p>${esc(err.message)}</p><div class="knoepfe"><button type="button" data-start="${esc(q.toString())}">Nochmal versuchen</button><button type="button" data-neu>Neuer Run</button></div>`);
    return;
  }
  knoepfe.hidden = false;
  if (welt.szene) welt.szene.neuAufbauen({ ort: 'aussen', spawn: dorf.start });
  else spielStarten();
  if (params.has('ohneIntro')) tafel.schliessen(); else ankunft();
}

function spielStarten() {
  let feinheit = FEINHEIT;
  const passeAn = () => passeAusschnittAn(innerWidth, innerHeight, devicePixelRatio || 1, feinheit);
  passeAn();
  const [breite, hoehe] = leinwand();
  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'spiel',
    width: breite,
    height: hoehe,
    backgroundColor: '#06070d',
    pixelArt: false,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { debug: params.has('debug') } },
    input: { gamepad: true },
    scene: [],
  });
  game.scene.add('welt', WeltSzene, true, { welt });
  window.__welt = game;
  const neuEinpassen = () => {
    const alt = { ...VIEW };
    if (!passeAn()) return;
    const neu = { ...VIEW };
    const umbau = () => { Object.assign(VIEW, neu); game.scale.setGameSize(...leinwand()); };
    if (!welt.szene) { umbau(); return; }
    Object.assign(VIEW, alt);
    welt.umbau = umbau;
    welt.szene.neuAufbauen();
  };
  // Handy gedreht oder Fenster verändert: Ausschnitt anpassen und die Szene an derselben Stelle neu aufbauen.
  let spaeter = 0;
  addEventListener('resize', () => {
    clearTimeout(spaeter);
    spaeter = setTimeout(() => {
      neuEinpassen();
    }, 250);
  });
  // Ruckelt es, wird das Bild einmal gröber. Hilft das nicht (der Energiesparmodus deckelt oft auf 30 Bilder),
  // liegt es nicht an der Auflösung, und das scharfe Bild kommt zurück.
  let vorher = 0;
  const waechter = setInterval(() => {
    if (document.hidden || tafel.offen || welt.szene?.wechselt || welt.szene?.uebersichtAn) return;
    const bilder = game.loop.actualFps;
    if (!vorher && bilder >= 40) return;
    if (vorher) {
      clearInterval(waechter);
      if (bilder > vorher * 1.2) return;
      feinheit = FEINHEIT;
    } else {
      vorher = bilder;
      feinheit = 1.7;
    }
    neuEinpassen();
  }, 6000);
}

// Neben die Tafel tippen schließt sie.
$('spiel').addEventListener('pointerdown', () => { if (tafel.offen && run) ui.schliessen(); });
$('tafel').addEventListener('click', () => { if (!tafel.offen) welt.imGespraech = null; });
$('buch').addEventListener('click', (e) => { e.currentTarget.blur(); ui.buch(); });
$('karte').addEventListener('click', (e) => { e.currentTarget.blur(); ui.schliessen(); welt.szene?.uebersicht(); });

// Für Tests und Konsole.
window.__hagsend = { welt, tafel, dorf, get run() { return run; } };

if (standAusLink(params)) starte(params);
else {
  const alt = letzterRun();
  tafel.text(`<h2>Hagsend</h2><p>Ein Moordorf, zweihundert Leute, fünf Fälle.</p><div class="knoepfe">${alt && !alt.vorbei ? `<button type="button" class="stark" data-start="${esc(alt.link)}">Weiterspielen (${esc(alt.titel)})</button>` : ''}<button type="button"${alt && !alt.vorbei ? '' : ' class="stark"'} data-neu>Neuer Run</button></div>`);
}
