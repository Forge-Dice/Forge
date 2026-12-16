// Einstieg der Hagsend-Weltkarte (eigene Seite neben dem Fall-Tester).
import Phaser from 'phaser';
import bewohnerListe from 'virtual:bewohner';
import { WeltSzene, VIEW_W, VIEW_H } from './engine/WeltSzene.js';
import { baueDorf } from './dorf/plan.js';
import { tagesplan } from './dorf/tagesplan.js';

const params = new URLSearchParams(location.search);
const dorf = baueDorf(bewohnerListe);
const plaene = new Map(dorf.bewohner.map((b) => [b.id, tagesplan(dorf, b)]));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const LAGER = { 'faction:kirchspiel': 'Kirchspiel', 'faction:muehle': 'Mühle', 'faction:moorleute': 'Moorleute', 'faction:bahnleute': 'Bahnleute' };

const hud = document.getElementById('hud');
const tafel = document.getElementById('tafel');
const ui = {
  offen: () => !tafel.hidden,
  schliessen: () => { tafel.hidden = true; },
  hud: (t) => { hud.textContent = t; },
  ort: () => {},
  person(b) {
    const haus = dorf.gebaeude.find((h) => h.id === b.haus);
    const erster = b.trade === 'Wachtmeister'
      ? `<p class="fall"><b>Erster Fall.</b> „Sie sind also der Neue vom Kreisrichter. Kommen Sie mit rein, wir haben eine Leiche, und keiner hat was gesehen. Wie immer.“</p>
         <p><a href="../">Fall im Fall-Tester öffnen (Neuen Run starten)</a></p>`
      : '';
    tafel.innerHTML = `<h2>${esc(b.name)}</h2><p>${esc(b.trade)} · ${esc(LAGER[b.faction] ?? '')} · ${b.age} Jahre</p>
      <p class="klein">Wohnt: ${esc(b.home)}${haus && haus.name !== b.home ? ` (${esc(haus.name)})` : ''}</p>${erster}
      <p class="klein">Gespräche kommen mit dem Fallsystem. E oder Klick schließt.</p>`;
    tafel.hidden = false;
  },
};
tafel.addEventListener('click', (e) => { if (e.target.tagName !== 'A') ui.schliessen(); });

const welt = { dorf, plaene, wo: new Map(), playTime: Number(params.get('zeit') ?? 30), ui };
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
    <p class="klein">Laufen: WASD/Pfeile, Gamepad oder Tippen. E/Leertaste: ansprechen. Türen: davor nach oben laufen oder antippen. M: ganze Karte. N: Zeit vorspulen.</p>`;
  tafel.hidden = false;
}
