// Weltszene: eine Karte (draußen das ganze Dorf oder drinnen ein Gebäude), Laufen (Tastatur, Gamepad, Tippen), Kamera,
// Laternen, Tag/Nacht-Licht, Nebel, Bewohner nach Tagesplan, Türen rein und raus.
// Aufbau nach dem Muster der Nebelakten-WorldScene, neu und schlank geschrieben; Lighting, lichtPlan und TapMove
// sind aus Nebelakten übernommen. Keine Grafik aus Nebelakten: alles kommt aus platzhalter.js.
import Phaser from 'phaser';
import { TILE, TILE_INDEX, SOLID_KEYS, TEX_SCALE, createTextures, createCharacterSheet } from './platzhalter.js';
import { tileIndexFor, pruefeKarte } from './tiles.js';
import { Lighting, DEPTH } from './Lighting.js';
import { lichtLage } from './lichtPlan.js';
import { isNightAt, uhrzeit, DAY_SECONDS } from './clock.js';
import { TapMove } from './TapMove.js';
import { Einwohner } from './Einwohner.js';
import { innenraum } from '../dorf/plan.js';
import { abschnitt } from '../dorf/tagesplan.js';

export const VIEW_W = 480;
export const VIEW_H = 270;
const SPEED = 72;
const DIRS = ['down', 'left', 'right', 'up'];

/** Stunde (0-23) aus der Spielzeit: ein Spieltag (10 Minuten) beginnt um 06:00. */
export function stundeAus(playTime) {
  return Math.floor((6 + ((playTime % DAY_SECONDS) / DAY_SECONDS) * 24) % 24);
}

export class WeltSzene extends Phaser.Scene {
  constructor() { super('welt'); }

  /**
   * welt: { dorf, plaene, wo, playTime, ui } (bleibt über Szenenwechsel), ort: 'aussen' oder Gebäude-Id,
   * spawn: Kachel, an der der Spieler steht.
   */
  init({ welt, ort = 'aussen', spawn }) {
    this.welt = welt;
    this.ort = ort;
    this.dorf = welt.dorf;
    this.haus = ort === 'aussen' ? null : this.dorf.gebaeude.find((h) => h.id === ort);
    this.innen = this.haus ? innenraum(this.haus) : null;
    this.mapDef = this.innen ?? { id: 'hagsend', name: 'Hagsend', rows: this.dorf.rows, ambient: { night: 0.86, fog: 0.4 } };
    this.spawnKachel = spawn ?? (this.innen ? this.innen.eingang : this.dorf.start);
    this.ui = { isBlocking: () => welt.ui?.offen?.() ?? false, holdClicks: () => {} };
    this.state = { spiritVision: false };
    this.interactables = [];
    this.facing = this.innen ? 'up' : 'down';
    this.wechselt = false;
  }

  get playTime() { return this.welt.playTime; }
  isNight() { return isNightAt(this.playTime); }

  create() {
    const fehler = pruefeKarte({ rows: this.mapDef.rows });
    if (fehler.length) throw new Error(`Karte ${this.mapDef.id}: ${fehler.slice(0, 5).join('; ')}`);
    createTextures(this);
    this.blockers = this.physics.add.staticGroup();
    this.buildMap();
    this.buildLights();
    this.buildPlayer();
    this.buildAtmosphere();
    this.buildTueren();
    this.buildFall();
    this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,E,N,M,SPACE');
    this.input.keyboard.on('keydown-N', () => { this.welt.playTime += 150; }); // Testhilfe: halbe Phase vorspulen
    this.input.keyboard.on('keydown-M', () => this.uebersicht());
    this.input.keyboard.on('keydown-E', () => this.sprechen());
    this.input.keyboard.on('keydown-SPACE', () => this.sprechen());
    this.tap = new TapMove(this);
    this.grid = this.tap.blockedGrid();
    this.einwohner = new Einwohner(this, this.welt, this.ort, {
      tueren: (anderer) => (this.innen ? this.innen.eingang : this.dorf.gebaeude.find((h) => h.id === anderer)?.vor ?? null),
      plaetze: this.innen?.plaetze ?? [],
    });
    this.abschnitt = abschnitt(stundeAus(this.playTime));
    this.einwohner.planen(this.abschnitt, true);
    this.welt.ui?.ort?.(this.ortsName(), this.haus);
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
    if (this.innen) {
      const w = this.mapDef.rows[0].length;
      const h = this.mapDef.rows.length;
      for (const [fx, fy] of [[0.3, 0.4], [0.7, 0.4], [0.5, 0.75]]) {
        this.lighting.add({ x: w * TILE * fx, y: h * TILE * fy, radius: 70, intensity: 0.9, color: 0xffb060, glowAlpha: 0.2, flicker: 0.08 });
      }
    }
  }

  buildPlayer() {
    createCharacterSheet(this, 'spieler', { coat: '#7a6040', skin: '#e0b894' });
    for (const [row, dir] of DIRS.entries()) {
      if (!this.anims.exists(`spieler-walk-${dir}`)) this.anims.create({ key: `spieler-walk-${dir}`, frames: this.anims.generateFrameNumbers('spieler', { start: row * 4, end: row * 4 + 3 }), frameRate: 8, repeat: -1 });
    }
    const [sx, sy] = this.spawnKachel;
    this.player = this.physics.add.sprite(sx * TILE + 8, sy * TILE + 15, 'spieler', DIRS.indexOf(this.facing) * 4).setOrigin(0.5, 1).setScale(TEX_SCALE);
    const R = 1 / TEX_SCALE;
    this.player.body.setSize(10 * R, 6 * R).setOffset(3 * R, 26 * R);
    this.player.setCollideWorldBounds(true);
    this.physics.add.collider(this.player, this.groundLayer);
    this.physics.add.collider(this.player, this.blockers);
    const cam = this.cameras.main;
    cam.setBounds(0, 0, Math.max(this.mapW, VIEW_W), Math.max(this.mapH, VIEW_H));
    if (this.mapW < VIEW_W || this.mapH < VIEW_H) cam.centerOn(this.mapW / 2, this.mapH / 2);
    else cam.startFollow(this.player, true, 0.15, 0.15);
    if (this.mapW < VIEW_W || this.mapH < VIEW_H) cam.setBounds((this.mapW - VIEW_W) / 2, (this.mapH - VIEW_H) / 2, VIEW_W, VIEW_H);
    cam.setBackgroundColor('#06070d');
    this.lighting.add({ follow: this.player, offsetX: 0, offsetY: -14, radius: 46, intensity: 0.6, color: 0xffc888, glowAlpha: 0.12, flicker: 0.06 });
  }

  buildAtmosphere() {
    const fog = this.innen ? 0 : this.mapDef.ambient?.fog ?? 0.4;
    this.fogA = this.add.tileSprite(0, 0, VIEW_W, VIEW_H, 'fog_a').setOrigin(0).setScrollFactor(0).setDepth(DEPTH.fog).setAlpha(fog);
    this.fogB = this.add.tileSprite(0, 0, VIEW_W, VIEW_H, 'fog_b').setOrigin(0).setScrollFactor(0).setDepth(DEPTH.fog).setAlpha(fog * 0.6);
  }

  /** Türen als antippbare Ziele: draußen jede Haustür, drinnen der Ausgang. */
  buildTueren() {
    const tueren = this.innen
      ? [{ kachel: this.innen.ausgang, vor: this.innen.eingang, ziel: 'aussen', name: 'Hinaus' }]
      : this.dorf.gebaeude.map((h) => ({ kachel: h.tuer, vor: h.vor, ziel: h.id, name: h.name }));
    this.tuerListe = tueren;
    for (const t of tueren) {
      const [tx, ty] = t.kachel;
      this.interactables.push({ kind: 'tuer', x: tx * TILE + 8, y: ty * TILE + (this.innen ? 4 : 14), reach: 16, active: true, tuer: t });
    }
  }

  /** Platz drinnen für ein Fall-Ding (Spur, Leiche, Tatort), fest je Kennung. */
  platzDrinnen(key) {
    const p = this.innen.plaetze;
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
    return p[Math.abs(h) % p.length];
  }

  /** Tatort, Leiche und Spuren des laufenden Falls, soweit sie an diesem Ort liegen. */
  buildFall() {
    const fall = this.welt.fall;
    if (!fall) return;
    const hier = (ort) => (this.innen ? ort.haus === this.ort : !!ort.kachel);
    const mitte = (k) => [k[0] * TILE + 8, k[1] * TILE + 8];
    const t = fall.tatort;
    // Tatort: roter Ring am Boden; liegt er in einem Haus, markiert draußen ein roter Ring die Tür
    let tk = null;
    if (hier(t)) tk = t.kachel ?? this.platzDrinnen('tatort');
    else if (!this.innen && t.haus) tk = this.dorf.gebaeude.find((g) => g.id === t.haus)?.vor;
    if (tk) {
      const [x, y] = mitte(tk);
      const ring = this.add.graphics().setDepth(60);
      ring.lineStyle(2, 0xc03020, 0.9).strokeEllipse(x, y + 4, 28, 12);
      this.tweens.add({ targets: ring, alpha: 0.35, duration: 900, yoyo: true, repeat: -1 });
      this.add.text(x, y - 26, `Tatort: ${t.name}`, { fontFamily: 'Georgia, serif', fontSize: '9px', color: '#ffb0a0', backgroundColor: '#000a', padding: { x: 3, y: 1 } }).setOrigin(0.5).setDepth(2450);
    }
    // Leiche
    for (const l of fall.leiche) {
      if (!hier(l.ort)) continue;
      const k = l.ort.kachel ?? this.platzDrinnen(`leiche:${l.id}`);
      const [x, y] = mitte(k);
      createCharacterSheet(this, 'leiche', { coat: '#4a4a52', skin: '#a8a8a0' });
      const spr = this.add.sprite(x, y + 2, 'leiche', 0).setScale(TEX_SCALE).setAngle(90).setDepth(90).setTint(0xb0b0b0);
      this.interactables.push({ kind: 'leiche', x, y, reach: 20, active: true, leiche: l, spr });
    }
    // Spuren: ein schwaches Glitzern, gefundene bleiben matt sichtbar
    for (const sp of fall.spuren) {
      if (!hier(sp.ort)) continue;
      const k = sp.ort.kachel ?? this.platzDrinnen(`spur:${sp.id}`);
      const [x, y] = mitte(k);
      const g = this.add.graphics().setDepth(95);
      const zeichne = (gefunden) => {
        g.clear();
        const c = gefunden ? 0x8a9aa8 : 0xfff2c8;
        g.fillStyle(c, gefunden ? 0.5 : 0.95).fillRect(x - 0.5, y - 4, 1, 8).fillRect(x - 4, y - 0.5, 8, 1);
        g.fillStyle(c, 0.5).fillRect(x - 1.5, y - 1.5, 3, 3);
      };
      zeichne(this.welt.gefunden.has(sp.id));
      if (!this.welt.gefunden.has(sp.id)) this.tweens.add({ targets: g, alpha: 0.3, duration: 700 + (x % 300), yoyo: true, repeat: -1 });
      this.interactables.push({ kind: 'spur', x, y, reach: 16, active: true, spur: sp, zeichne, g });
    }
  }

  /** Betritt ein Gebäude oder geht hinaus. */
  wechseln(t) {
    if (this.wechselt) return;
    this.wechselt = true;
    const spawn = t.ziel === 'aussen' ? this.dorf.gebaeude.find((h) => h.id === this.ort).vor : null;
    this.cameras.main.fadeOut(180, 6, 7, 13);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart({ welt: this.welt, ort: t.ziel, spawn }));
  }

  ortsName() {
    if (this.haus) return this.haus.name;
    const tx = Math.floor(this.player.x / TILE);
    const ty = Math.floor((this.player.y - 3) / TILE);
    for (const f of this.dorf.flaechen ?? []) {
      const [x0, y0, w, h] = f.rect;
      if (tx >= x0 && tx < x0 + w && ty >= y0 && ty < y0 + h) return f.name;
    }
    for (const g of Object.values(this.dorf.gebiete)) {
      const [x0, y0, x1, y1] = g.rect;
      if (tx >= x0 && tx < x1 && ty >= y0 && ty < y1) return g.name;
    }
    return 'Hauptweg';
  }

  /** Spricht die nächste Person an (E/Leertaste) oder nimmt die Tür, vor der man steht. */
  sprechen(ziel) {
    if (this.welt.ui?.offen?.()) { this.welt.ui.schliessen(); return; }
    const p = this.player;
    const it = ziel ?? this.interactables
      .filter((i) => i.active && Phaser.Math.Distance.Between(p.x, p.y - 3, i.x, i.y) < i.reach + 6)
      .sort((a, b) => Phaser.Math.Distance.Between(p.x, p.y, a.x, a.y) - Phaser.Math.Distance.Between(p.x, p.y, b.x, b.y))[0];
    if (!it) return;
    if (it.kind === 'tuer') this.wechseln(it.tuer);
    else if (it.kind === 'spur') {
      if (!this.welt.gefunden.has(it.spur.id)) { this.welt.gefunden.add(it.spur.id); this.tweens.killTweensOf(it.g); it.g.setAlpha(1); it.zeichne(true); }
      this.welt.ui?.spur?.(it.spur, this.welt.gefunden.size);
    } else if (it.kind === 'leiche') this.welt.ui?.leiche?.(it.leiche);
    else this.welt.ui?.person?.(it.person, this.welt);
  }

  /** M: ganze Karte zeigen und zurück. */
  uebersicht() {
    const cam = this.cameras.main;
    if (this.uebersichtAn) {
      this.uebersichtAn = false;
      cam.setZoom(1);
      cam.setBounds(0, 0, this.mapW, this.mapH);
      cam.startFollow(this.player, true, 0.15, 0.15);
      this.fogA.setVisible(true);
      this.fogB.setVisible(true);
      this.gebietsNamen?.forEach((t) => t.destroy());
      return;
    }
    if (this.innen) return;
    this.uebersichtAn = true;
    cam.stopFollow();
    cam.removeBounds();
    this.lighting.darkness.setVisible(false);
    for (const l of this.lighting.lights) l.glow.setVisible(false);
    this.fogA.setVisible(false);
    this.fogB.setVisible(false);
    cam.setZoom(Math.min(VIEW_W / this.mapW, VIEW_H / this.mapH));
    cam.centerOn(this.mapW / 2, this.mapH / 2);
    this.gebietsNamen = Object.values(this.dorf.gebiete).map((g) => {
      const [x0, y0, x1, y1] = g.rect;
      return this.add.text((x0 + x1) / 2 * TILE, (y0 + y1) / 2 * TILE, g.name, { fontFamily: 'Georgia, serif', fontSize: '120px', color: '#f0e0b0', stroke: '#000', strokeThickness: 16 }).setOrigin(0.5).setDepth(5000);
    });
  }

  padDir() {
    const pad = this.input.gamepad?.pad1;
    if (!pad) return [0, 0];
    const x = Math.abs(pad.leftStick.x) > 0.3 ? Math.sign(pad.leftStick.x) : (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
    const y = Math.abs(pad.leftStick.y) > 0.3 ? Math.sign(pad.leftStick.y) : (pad.down ? 1 : 0) - (pad.up ? 1 : 0);
    return [x, y];
  }

  update(time, delta) {
    this.welt.playTime += delta / 1000;
    const blocked = this.wechselt || this.uebersichtAn || this.welt.ui?.offen?.();
    const k = this.keys;
    let vx = 0;
    let vy = 0;
    if (!blocked) {
      vx = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
      vy = (k.DOWN.isDown || k.S.isDown ? 1 : 0) - (k.UP.isDown || k.W.isDown ? 1 : 0);
      if (!vx && !vy) [vx, vy] = this.padDir();
      if (vx || vy) this.tap.cancel();
      else if (this.tap.active) [vx, vy] = this.tap.steer(delta) ?? [0, 0];
    } else this.tap.cancel();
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

    // Türen: draußen vor der Tür nach oben laufen, drinnen am Ausgang nach unten
    const tx = Math.floor(this.player.x / TILE);
    const ty = Math.floor((this.player.y - 3) / TILE);
    if (!blocked) {
      for (const t of this.tuerListe) {
        if (t.vor[0] === tx && t.vor[1] === ty && ((!this.innen && vy < 0) || (this.innen && vy > 0))) { this.wechseln(t); break; }
      }
    }
    // Tippen auf Person oder Tür: TapMove meldet pending='interact' mit focus
    if (this.pending === 'interact') { this.pending = null; if (this.focus) this.sprechen(this.focus); }

    const ab = abschnitt(stundeAus(this.playTime));
    if (ab !== this.abschnitt) { this.abschnitt = ab; this.einwohner.planen(ab, false); }
    this.einwohner.update(delta, this.grid.grid, this.grid.w, this.grid.h, this.player);

    const cam = this.cameras.main;
    this.fogA.setTilePosition(cam.scrollX * 0.9 + time * 0.006, cam.scrollY * 0.9 + time * 0.002);
    this.fogB.setTilePosition(cam.scrollX * 1.1 - time * 0.004, cam.scrollY * 1.1);
    this.lighting.setLage(lichtLage({ nacht: this.mapDef.ambient?.night ?? 0.86, outdoor: !this.innen, playTime: this.playTime }));
    if (!this.uebersichtAn) this.lighting.update(time);
    if (time > (this.hudZeit ?? 0)) {
      this.hudZeit = time + 250;
      const da = this.einwohner.list.size;
      const f = this.welt.fall;
      const fallText = f ? `  ·  Fall ${f.index} · Spuren ${this.welt.gefunden.size}/${f.spuren.length}` : '';
      this.welt.ui?.hud?.(`${this.ortsName()}  ·  ${uhrzeit(this.playTime)} (${ab})  ·  ${da} Leute hier${fallText}`);
    }
  }
}
