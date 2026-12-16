// Weltszene: Karte aus Textraster, Laufen (Tastatur, Gamepad, Tippen), Kamera, Laternen, Tag/Nacht-Licht, Nebel, Einwohner.
// Aufbau nach dem Muster der Nebelakten-WorldScene, aber neu und schlank geschrieben; Lighting, lichtPlan und TapMove
// sind aus Nebelakten übernommen. Keine Grafik aus Nebelakten: alles kommt aus platzhalter.js.
import Phaser from 'phaser';
import { TILE, TILE_INDEX, SOLID_KEYS, TEX_SCALE, createTextures, createCharacterSheet } from './platzhalter.js';
import { tileIndexFor, pruefeKarte } from './tiles.js';
import { Lighting, DEPTH } from './Lighting.js';
import { lichtLage } from './lichtPlan.js';
import { isNightAt, uhrzeit } from './clock.js';
import { TapMove } from './TapMove.js';
import { Einwohner } from './Einwohner.js';

export const VIEW_W = 480;
export const VIEW_H = 270;
const SPEED = 72;
const DIRS = ['down', 'left', 'right', 'up'];

export class WeltSzene extends Phaser.Scene {
  constructor() { super('welt'); }

  init({ karte, startZeit = 60, zeitFaktor = 1 }) {
    this.mapDef = karte;
    this.playTime = startZeit; // Sekunden Spielzeit
    this.zeitFaktor = zeitFaktor;
    // Schnittstellen, die TapMove erwartet
    this.ui = { isBlocking: () => false };
    this.state = { spiritVision: false };
    this.interactables = [];
    this.facing = 'down';
  }

  isNight() { return isNightAt(this.playTime); }

  create() {
    const fehler = pruefeKarte(this.mapDef);
    if (fehler.length) throw new Error(`Karte ${this.mapDef.id}: ${fehler.join('; ')}`);
    createTextures(this);
    this.blockers = this.physics.add.staticGroup();
    this.buildMap();
    this.buildLights();
    this.buildPlayer();
    this.einwohner = new Einwohner(this, this.mapDef.einwohner);
    this.buildAtmosphere();
    this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,N');
    this.input.keyboard.on('keydown-N', () => { this.playTime += 150; }); // Testhilfe: eine halbe Phase vorspulen
    this.tap = new TapMove(this);
    this.hud = this.add.text(4, 4, '', { fontFamily: 'monospace', fontSize: '10px', color: '#e8dcc0', backgroundColor: '#0009', padding: { x: 3, y: 2 } }).setScrollFactor(0).setDepth(3000);
    this.grid = this.blockedGrid();
  }

  buildMap() {
    const rows = this.mapDef.rows;
    this.mapW = rows[0].length * TILE;
    this.mapH = rows.length * TILE;
    const data = rows.map((row, y) => [...row].map((_, x) => tileIndexFor(rows, x, y)));
    const S = TILE / TEX_SCALE;
    const map = this.make.tilemap({ data, tileWidth: S, tileHeight: S });
    const tileset = map.addTilesetImage('tiles', 'tiles', S, S, 0, 0);
    this.groundLayer = map.createLayer(0, tileset, 0, 0).setDepth(0).setScale(TEX_SCALE);
    this.groundLayer.setCollision(SOLID_KEYS.map((k) => TILE_INDEX[k]));
    this.physics.world.setBounds(0, 0, this.mapW, this.mapH);
  }

  forEachTile(chars, fn) {
    this.mapDef.rows.forEach((row, ty) => [...row].forEach((ch, tx) => { if (chars.includes(ch)) fn(tx, ty, ch); }));
  }

  addBlocker(x, y, w, h) {
    const b = this.add.zone(x, y, w, h);
    this.physics.add.existing(b, true);
    this.blockers.add(b);
    return b;
  }

  buildLights() {
    this.lighting = new Lighting(this, { width: VIEW_W, height: VIEW_H });
    for (const l of this.mapDef.lights ?? []) {
      const [tx, ty] = l.tile;
      this.lighting.add({ x: tx * TILE + 8, y: ty * TILE + 8, radius: l.radius ?? 60, intensity: l.intensity ?? 0.6,
        color: Number.parseInt((l.color ?? '#6a9ad0').slice(1), 16), glowAlpha: l.glow ?? 0.2, flicker: l.flicker ?? 0.06 });
    }
    this.forEachTile(['L'], (tx, ty) => {
      const x = tx * TILE + 8;
      const y = ty * TILE + 15;
      this.add.image(x, y + 1, 'lampe').setOrigin(0.5, 1).setScale(TEX_SCALE).setDepth(100 + y);
      this.addBlocker(x, y - 2, 6, 4);
      this.lighting.add({ x, y: y - 36, radius: 78, intensity: 1, color: 0xffb860, glowAlpha: 0.32, flicker: 0.12 });
    });
    // Fenster leuchten nachts
    this.forEachTile(['W'], (tx, ty) => {
      this.lighting.add({ x: tx * TILE + 8, y: ty * TILE + 10, radius: 30, intensity: 0.6, color: 0xffc070, glowAlpha: 0.18, flicker: 0.04, nacht: 1 });
    });
  }

  buildPlayer() {
    createCharacterSheet(this, 'spieler', { coat: '#6a5a48', skin: '#e0b894' });
    for (const [row, dir] of DIRS.entries()) {
      this.anims.create({ key: `spieler-walk-${dir}`, frames: this.anims.generateFrameNumbers('spieler', { start: row * 4, end: row * 4 + 3 }), frameRate: 8, repeat: -1 });
    }
    const [sx, sy] = this.mapDef.spawns?.default ?? [1, 1];
    this.player = this.physics.add.sprite(sx * TILE + 8, sy * TILE + 15, 'spieler', 0).setOrigin(0.5, 1).setScale(TEX_SCALE);
    const R = 1 / TEX_SCALE;
    this.player.body.setSize(10 * R, 6 * R).setOffset(3 * R, 26 * R);
    this.player.setCollideWorldBounds(true);
    this.physics.add.collider(this.player, this.groundLayer);
    this.physics.add.collider(this.player, this.blockers);
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.mapW, this.mapH);
    cam.startFollow(this.player, true, 0.15, 0.15);
    cam.setBackgroundColor('#06070d');
    this.lighting.add({ follow: this.player, offsetX: 0, offsetY: -14, radius: 46, intensity: 0.6, color: 0xffc888, glowAlpha: 0.12, flicker: 0.06 });
  }

  buildAtmosphere() {
    const fog = this.mapDef.ambient?.fog ?? 0.4;
    this.fogA = this.add.tileSprite(0, 0, VIEW_W, VIEW_H, 'fog_a').setOrigin(0).setScrollFactor(0).setDepth(DEPTH.fog).setAlpha(fog);
    this.fogB = this.add.tileSprite(0, 0, VIEW_W, VIEW_H, 'fog_b').setOrigin(0).setScrollFactor(0).setDepth(DEPTH.fog).setAlpha(fog * 0.6);
  }

  /** Raster der gesperrten Kacheln (Kachel-Kollision + Hindernisse) für Wegsuche der Einwohner. */
  blockedGrid() {
    return this.tap.blockedGrid();
  }

  padDir() {
    const pad = this.input.gamepad?.pad1;
    if (!pad) return [0, 0];
    const x = Math.abs(pad.leftStick.x) > 0.3 ? Math.sign(pad.leftStick.x) : (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
    const y = Math.abs(pad.leftStick.y) > 0.3 ? Math.sign(pad.leftStick.y) : (pad.down ? 1 : 0) - (pad.up ? 1 : 0);
    return [x, y];
  }

  update(time, delta) {
    this.playTime += (delta / 1000) * this.zeitFaktor;
    const k = this.keys;
    let vx = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
    let vy = (k.DOWN.isDown || k.S.isDown ? 1 : 0) - (k.UP.isDown || k.W.isDown ? 1 : 0);
    if (!vx && !vy) [vx, vy] = this.padDir();
    if (vx || vy) this.tap.cancel();
    else if (this.tap.active) [vx, vy] = this.tap.steer(delta) ?? [0, 0];
    const v = new Phaser.Math.Vector2(vx, vy).normalize().scale(SPEED);
    this.player.setVelocity(v.x, v.y);
    if (vx || vy) {
      this.facing = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up';
      this.player.anims.play(`spieler-walk-${this.facing}`, true);
    } else {
      this.player.anims.stop();
      this.player.setFrame(DIRS.indexOf(this.facing) * 4);
    }
    this.player.setDepth(100 + this.player.y);
    this.pending = null; // Interaktionen (Gespräche, Spuren) kommen später aus dem Fallsystem

    this.einwohner.update(delta, this.grid.grid, this.grid.w, this.grid.h, this.isNight(), this.player);

    const cam = this.cameras.main;
    this.fogA.setTilePosition(cam.scrollX * 0.9 + time * 0.006, cam.scrollY * 0.9 + time * 0.002);
    this.fogB.setTilePosition(cam.scrollX * 1.1 - time * 0.004, cam.scrollY * 1.1);
    this.lighting.setLage(lichtLage({ nacht: this.mapDef.ambient?.night ?? 0.86, outdoor: true, playTime: this.playTime }));
    this.lighting.update(time);
    this.hud.setText(`${this.mapDef.name}  ·  ${uhrzeit(this.playTime)} ${this.isNight() ? 'Nacht' : 'Tag'}  ·  N = vorspulen`);
  }
}
