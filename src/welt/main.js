// Einstieg der Hagsend-Weltkarte (eigene Seite neben dem Fall-Tester).
import Phaser from 'phaser';
import { WeltSzene, VIEW_W, VIEW_H } from './engine/WeltSzene.js';
import platz from './karten/hagsend-platz.json';

const params = new URLSearchParams(location.search);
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
game.scene.add('welt', WeltSzene, true, { karte: platz, startZeit: Number(params.get('zeit') ?? 60) });
window.__welt = game;
