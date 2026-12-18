// Einstieg der Hagsend-Weltkarte (eigene Seite neben dem Fall-Tester).
import Phaser from 'phaser';
import hagsendInput from 'virtual:hagsend';
import { parseVillage } from '../village/register.ts';
import { WeltSzene, VIEW_W, VIEW_H } from './engine/WeltSzene.js';
import orte from '../../content/dorf/hagsend/orte.json';
import { baueDorf } from './dorf/karte.js';
import { tagesplan } from './dorf/tagesplan.js';
import { faelleDesRuns, fallAufKarte, nichtMehrDa } from './dorf/faelle.js';
import { gespraeche, ladeBank } from './dorf/gespraech.js';

const params = new URLSearchParams(location.search);
const village = parseVillage(hagsendInput);
const bewohnerListe = village.villagers.map((v) => ({ id: v.id, name: v.name, home: v.home, trade: v.trade, age: v.age, sex: v.sex, faction: v.faction }));
const dorf = baueDorf(bewohnerListe, orte);
const plaene = new Map(dorf.bewohner.map((b) => [b.id, tagesplan(dorf, b)]));

// Run und Fall: derselbe Seed wie im Fall-Tester liefert dieselben Fälle. Ohne Seed wird einer gewürfelt und in die Adresse geschrieben.
let seed = Number(params.get('seed'));
if (!/^[0-9]{1,9}$/.test(params.get('seed') ?? '')) {
  seed = Math.floor(Math.random() * 1_000_000);
  params.set('seed', String(seed));
  history.replaceState(null, '', `?${params}`);
}
const faelle = faelleDesRuns(village, seed);
const fallNr = Math.min(Math.max(1, Number(params.get('fall') ?? 1)), faelle.length);
const fall = faelle[fallNr - 1] ? fallAufKarte(dorf, faelle[fallNr - 1]) : null;
const weg = fall ? nichtMehrDa(faelle[fallNr - 1]) : new Set();
const aktive = dorf.bewohner.filter((b) => !weg.has(b.id));
const link = (n) => { const q = new URLSearchParams(params); q.set('fall', String(n)); q.set('ohneIntro', '1'); return `?${q}`; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// Gespräche: die Textbank kommt beim ersten Ansprechen (stimmen.json), danach redet jeder aus ihr.
let reden = null;
const redenLaden = () => ladeBank().then((bank) => (reden ??= gespraeche(bank, village, faelle[fallNr - 1] ?? null)));
const LAGER = { 'faction:kirchspiel': 'Kirchspiel', 'faction:muehle': 'Mühle', 'faction:moorleute': 'Moorleute', 'faction:bahnleute': 'Bahnleute' };

const hud = document.getElementById('hud');
const tafel = document.getElementById('tafel');
const ortsText = document.getElementById('ortstext');
const ui = {
  offen: () => !tafel.hidden,
  schliessen: () => { tafel.hidden = true; tafel.onclick = null; delete tafel.dataset.person; },
  hud: (t) => { hud.textContent = t; },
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
    const haus = dorf.gebaeude.find((h) => h.id === b.haus);
    const erster = b.trade === 'Wachtmeister' && fall
      ? `<p class="fall"><b>${fall.index === 1 ? 'Erster Fall' : `Fall ${fall.index}`}: ${esc(fall.verbrechen)}.</b> „${fall.index === 1 ? 'Sie sind also der Neue vom Kreisrichter. ' : ''}${esc(fall.bericht)}“</p>
         <p>Tatort: <b>${esc(fall.tatort.name)}</b> (auf der Karte rot markiert). ${fall.spuren.length} Spuren liegen irgendwo im Dorf.${fall.bekannt.length ? ` Bekannt: ${esc(fall.bekannt.join(', '))}.` : ''}</p>
         <p class="klein"><a href="../#/dorf/ermittlung?seed=${seed}&fall=${fall.index}">Diesen Fall im Fall-Tester ermitteln</a>${fall.index < faelle.length ? ` · <a href="${link(fall.index + 1)}">Nächster Fall</a>` : ''}${fall.index > 1 ? ` · <a href="${link(fall.index - 1)}">Vorheriger Fall</a>` : ''}</p>`
      : '';
    const kopf = `<h2>${esc(b.name)}</h2><p class="klein">${esc(b.trade)} · ${esc(LAGER[b.faction] ?? '')} · ${b.age} Jahre · wohnt: ${esc(b.home)}${haus && haus.name !== b.home ? ` (${esc(haus.name)})` : ''}</p>${erster}`;
    tafel.dataset.person = b.id;
    tafel.innerHTML = `${kopf}<p class="klein">…</p>`;
    tafel.hidden = false;
    redenLaden()
      .then((r) => {
        if (tafel.dataset.person !== b.id) return;
        r.ansprechen(b.id);
        zeigeGespraech(b, kopf);
      })
      .catch((err) => { tafel.innerHTML = `${kopf}<p class="klein">Die Textbank ließ sich nicht laden: ${esc(err.message)}</p>`; });
  },
};
/** Gespräch auf der Tafel: Verlauf als Sprechblasen, darunter Fragen, „Was hältst du von …?“ und Druckmittel. */
function zeigeGespraech(b, kopf) {
  const st = reden.stand(b.id);
  const blasen = st.verlauf.slice(-6).map((z) => `<li class="du">${esc(z.frage)}</li><li class="sie${z.eigen ? ' eigen' : ''}">${esc(z.text)}${z.abschied ? `</li><li class="sie">${esc(z.abschied)}` : ''}${z.notizen.map((n) => `<span class="notiz">${esc(n)}</span>`).join('')}</li>`).join('');
  const knopf = (data, label, nochmal) => `<button type="button" ${data}>${esc(label)}${nochmal ? ' (nachhaken)' : ''}</button>`;
  let unten = '';
  if (st.befragbar && !st.geschlossen) {
    unten = `<p class="klein">Geduld ${st.geduld[0]}/${st.geduld[1]}${st.gestanden ? ' · hat gestanden' : ''}</p>
      ${st.antworten.length ? `<p class="klein">Auf die Gegenfrage antworten</p><div class="knoepfe">${st.antworten.map((a) => knopf(`data-antwort="${a.how}"`, a.label, false)).join('')}</div>` : ''}
      <div class="knoepfe">${st.fragen.map((f) => knopf(`data-frage="${f.occasion}"`, f.label, f.nochmal)).join('')}</div>
      ${st.ueber.length ? `<p class="klein">Was hältst du von …?</p><div class="knoepfe">${st.ueber.map((u) => knopf(`data-ueber="${esc(u.about)}"`, u.label, u.nochmal)).join('')}</div>` : ''}
      ${st.druck.length ? `<p class="klein">Druck machen</p><div class="knoepfe">${st.druck.map((d) => knopf(`data-druck="${d.id}" title="${esc(d.text)}"`, d.label, false)).join('')}</div>` : ''}`;
  } else if (st.geschlossen) unten = `<p class="klein">Redet in diesem Fall nicht mehr mit dir.</p>`;
  else unten = `<p class="klein">Mehr als ein paar Worte gibt es hier gerade nicht.</p>`;
  tafel.innerHTML = `${kopf}<ol class="gespraech">${blasen}</ol>${unten}${st.druckmittel.length ? `<details class="klein"><summary>Druckmittel (${st.druckmittel.length})</summary>${st.druckmittel.map((t) => `<div>${esc(t)}</div>`).join('')}</details>` : ''}`;
  tafel.scrollTop = tafel.scrollHeight;
  tafel.onclick = (e) => {
    const k = e.target.closest('button');
    if (!k) return;
    e.stopPropagation();
    if (k.dataset.frage) reden.fragen(b.id, k.dataset.frage);
    else if (k.dataset.ueber) reden.fragen(b.id, 'about_person', k.dataset.ueber);
    else if (k.dataset.druck) reden.druck(b.id, Number(k.dataset.druck));
    else if (k.dataset.antwort) reden.antworten(b.id, k.dataset.antwort);
    zeigeGespraech(b, kopf);
  };
}
ui.spur = (t, gefunden) => {
  tafel.innerHTML = `<h2>${esc(t.art)}</h2><p>${esc(t.text)}</p>
    <p class="klein">Fundort: ${esc(t.ortName)} · Gewicht ${t.gewicht}${t.deuten.length ? ` · Deuten können: ${esc(t.deuten.slice(0, 4).join(', '))}${t.deuten.length > 4 ? ' …' : ''}` : ' · spricht für sich'}</p>
    ${t.verfall ? '<p class="klein">Vergänglich: diese Spur hält nicht lange.</p>' : ''}<p class="klein">Spuren gefunden: ${gefunden} von ${fall.spuren.length}</p>`;
  tafel.hidden = false;
};
ui.leiche = (l) => {
  tafel.innerHTML = `<h2>${esc(l.name)}</h2><p>Tot. Jemand hat die Augen nicht zugedrückt.</p><p class="klein">Die Leiche liegt noch am Tatort. Spuren am Körper findest du daneben.</p>`;
  tafel.hidden = false;
};
tafel.addEventListener('click', (e) => { if (!e.target.closest('a, button, details')) ui.schliessen(); });

const welt = { dorf, aktive, plaene, wo: new Map(), playTime: Number(params.get('zeit') ?? 30), ui, fall, gefunden: new Set() };
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'spiel',
  width: VIEW_W,
  height: VIEW_H,
  backgroundColor: '#06070d',
  pixelArt: false,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade', arcade: { debug: params.has('debug') } },
  input: { gamepad: true },
  scene: [],
});
game.scene.add('welt', WeltSzene, true, { welt });
window.__welt = game;
// Für Tests und Konsole: Tafel und Fall von außen erreichbar.
window.__hagsend = { ui, fall: faelle[fallNr - 1] ?? null, dorf };

if (!params.has('ohneIntro')) {
  tafel.innerHTML = `<h2>Hagsend</h2><p>Die Postkutsche hält am Kutschenhalt vor der Wachstube. Der Kutscher wirft deinen Koffer in den Schlamm und fährt, ohne zu wenden.</p>
    <p>Neben der Wachstube wartet der Wachtmeister. Er hat deinen ersten Fall.</p>
    <p class="klein">Run ${seed}. Der Fall ist derselbe wie im Fall-Tester mit diesem Seed.</p>
    <p class="klein">Laufen: WASD/Pfeile, Gamepad oder Tippen. E/Leertaste: ansprechen. Türen: davor nach oben laufen oder antippen. M: ganze Karte. N: Zeit vorspulen.</p>`;
  tafel.hidden = false;
}
