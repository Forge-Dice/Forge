// Einstieg der Hagsend-Weltkarte (eigene Seite neben dem Fall-Tester).
import Phaser from 'phaser';
import hagsendInput from 'virtual:hagsend';
import { parseVillage } from '../village/register.ts';
import { WeltSzene, VIEW_W, VIEW_H } from './engine/WeltSzene.js';
import orte from '../../content/dorf/hagsend/orte.json';
import { baueDorf } from './dorf/karte.js';
import { tagesplan } from './dorf/tagesplan.js';
import { faelleDesRuns, fallAufKarte, nichtMehrDa } from './dorf/faelle.js';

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
const LAGER = { 'faction:kirchspiel': 'Kirchspiel', 'faction:muehle': 'Mühle', 'faction:moorleute': 'Moorleute', 'faction:bahnleute': 'Bahnleute' };

const hud = document.getElementById('hud');
const tafel = document.getElementById('tafel');
const ortsText = document.getElementById('ortstext');
const ui = {
  offen: () => !tafel.hidden,
  schliessen: () => { tafel.hidden = true; },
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
    tafel.innerHTML = `<h2>${esc(b.name)}</h2><p>${esc(b.trade)} · ${esc(LAGER[b.faction] ?? '')} · ${b.age} Jahre</p>
      <p class="klein">Wohnt: ${esc(b.home)}${haus && haus.name !== b.home ? ` (${esc(haus.name)})` : ''}</p>${erster}
      <p class="klein">Gespräche kommen mit dem Fallsystem. E oder Klick schließt.</p>`;
    tafel.hidden = false;
  },
};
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
tafel.addEventListener('click', (e) => { if (e.target.tagName !== 'A') ui.schliessen(); });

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

if (!params.has('ohneIntro')) {
  tafel.innerHTML = `<h2>Hagsend</h2><p>Die Postkutsche hält am Kutschenhalt vor der Wachstube. Der Kutscher wirft deinen Koffer in den Schlamm und fährt, ohne zu wenden.</p>
    <p>Neben der Wachstube wartet der Wachtmeister. Er hat deinen ersten Fall.</p>
    <p class="klein">Run ${seed}. Der Fall ist derselbe wie im Fall-Tester mit diesem Seed.</p>
    <p class="klein">Laufen: WASD/Pfeile, Gamepad oder Tippen. E/Leertaste: ansprechen. Türen: davor nach oben laufen oder antippen. M: ganze Karte. N: Zeit vorspulen.</p>`;
  tafel.hidden = false;
}
