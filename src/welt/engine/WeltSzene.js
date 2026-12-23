// Weltszene: eine Karte (draußen das ganze Dorf oder drinnen ein Gebäude), Laufen (Tastatur, Gamepad, Tippen), Kamera,
// Laternen, Tag/Nacht-Licht, Nebel, Bewohner nach Tagesplan, Türen rein und raus.
// Aufbau nach dem Muster der Nebelakten-WorldScene, neu und schlank geschrieben; Lighting, lichtPlan und TapMove
// sind aus Nebelakten übernommen. Keine Grafik aus Nebelakten: alles kommt aus platzhalter.js.
import Phaser from 'phaser';
import { TILE, TILE_INDEX, SOLID_KEYS, TEX_SCALE, TILE_RAND, createTextures, createCharacterSheet } from './platzhalter.js';
import { tileIndexFor, pruefeKarte } from './tiles.js';
import { Lighting, DEPTH } from './Lighting.js';
import { lichtLage } from './lichtPlan.js';
import { isNightAt, DAY_SECONDS } from './clock.js';
import { TapMove } from './TapMove.js';
import { Einwohner } from './Einwohner.js';
import { innenraum } from '../dorf/plan.js';
import { abschnitt } from '../dorf/tagesplan.js';

/**
 * Bildausschnitt in Welteinheiten: kurze Seite 270, die lange nach dem Fenster (Handy hochkant oder Bildschirm quer).
 * r: Bildpunkte je Welteinheit. Die Leinwand ist r-mal so fein wie der Ausschnitt, die Kamera zoomt um r. So ist das
 * Bild so scharf wie der Bildschirm, gedeckelt auf `hoechstens` (mehr sieht man kaum, es kostet aber Akku).
 */
export const VIEW = { w: 480, h: 270, r: 1, css: 2 };
/** Schriftgröße in Welteinheiten für Schilder auf der Karte: auf jedem Bildschirm etwa so groß wie die Schrift der Tafel. */
const schrift = (punkte = 13) => `${Math.min(9, Math.max(4, punkte / VIEW.css)).toFixed(1)}px`;
export const FEINHEIT = 3;
export const leinwand = () => [Math.floor(VIEW.w * VIEW.r), Math.floor(VIEW.h * VIEW.r)];
export function passeAusschnittAn(breite, hoehe, punkte = 1, hoechstens = FEINHEIT) {
  const lang = Math.round(270 * Math.min(2.2, Math.max(breite, hoehe) / Math.min(breite, hoehe)));
  const [w, h] = breite >= hoehe ? [lang, 270] : [270, lang];
  const r = Math.max(1, Math.min(hoechstens, Math.min(breite, hoehe) * punkte / 270));
  const neu = w !== VIEW.w || h !== VIEW.h || r !== VIEW.r;
  VIEW.r = r;
  VIEW.css = Math.min(breite, hoehe) / 270;
  VIEW.w = w;
  VIEW.h = h;
  return neu;
}
const SPEED = 72;
const DIRS = ['down', 'left', 'right', 'up'];

/** Tageszeit der Szene aus der Falluhr (Minuten seit Mitternacht vor Tag 1). */
export const spielzeitAus = (t) => ((((t - 360) % 1440) + 1440) % 1440) / 1440 * DAY_SECONDS;

/** Stunde (0-23) aus der Spielzeit: ein Spieltag (10 Minuten) beginnt um 06:00. */
export function stundeAus(playTime) {
  return Math.floor((6 + ((playTime % DAY_SECONDS) / DAY_SECONDS) * 24) % 24);
}

const istAbends = (playTime) => ['abend', 'nacht'].includes(abschnitt(stundeAus(playTime)));

export class WeltSzene extends Phaser.Scene {
  constructor() { super('welt'); }

  /**
   * welt: { dorf, plaene, wo, playTime, zielZeit, fall, markt, ziel, ui } (bleibt über Szenenwechsel), ort: 'aussen' oder Gebäude-Id,
   * spawn: Kachel, an der der Spieler steht. bei: Ziel des Wegweisers, neben dem er steht und das er gleich anspricht.
   */
  init({ welt, ort = 'aussen', spawn, bei = null }) {
    this.bei = bei;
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
    this.welt.szene = this;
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
    this.buildEcho();
    this.wegweiser = this.add.graphics().setPosition(...this.bildEcke()).setScrollFactor(0).setDepth(2600);
    this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,E,B,M,ESC,SPACE');
    this.input.keyboard.on('keydown-B', () => this.welt.ui?.buch?.());
    this.input.keyboard.on('keydown-ESC', () => this.welt.ui?.schliessen?.());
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
    this.schildNah = this.schild(0, 0, '', '#fff2d0').setDepth(2460).setVisible(false);
    this.welt.ui?.ort?.(this.ortsName(), this.haus);
    if (this.bei) this.stelleDaneben(this.bei);
  }

  /** „Hingehen“: neben die Person oder den Suchort stellen und gleich ansprechen. */
  stelleDaneben(ziel) {
    const it = this.interactables.find((i) => (ziel.person ? i.person?.id === ziel.person : ziel.suchort ? i.suchort?.id === ziel.suchort : i.kind === 'markt'));
    if (!it) return;
    const { grid, w, h } = this.grid;
    const [zx, zy] = [Math.floor(it.x / TILE), Math.floor(it.y / TILE)];
    const frei = [[0, 1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, 2], [0, -1]].map(([dx, dy]) => [zx + dx, zy + dy])
      .find(([x, y]) => x >= 0 && y >= 0 && x < w && y < h && !grid[y * w + x]);
    if (frei) {
      this.player.setPosition(frei[0] * TILE + 8, frei[1] * TILE + 11);
      this.facing = frei[1] > zy ? 'up' : frei[1] < zy ? 'down' : frei[0] < zx ? 'right' : 'left';
    }
    this.sprechen(it);
  }

  /** Linke obere Bildecke für Dinge mit scrollFactor 0: Die Kamera zoomt um die Bildmitte. */
  bildEcke() {
    const cam = this.cameras.main;
    return [(cam.width - VIEW.w) / 2, (cam.height - VIEW.h) / 2];
  }

  buildMap() {
    const rows = this.mapDef.rows;
    this.mapW = rows[0].length * TILE;
    this.mapH = rows.length * TILE;
    const data = rows.map((row, y) => [...row].map((_, x) => tileIndexFor(rows, x, y)));
    const S = TILE / TEX_SCALE;
    const map = this.make.tilemap({ data, tileWidth: S, tileHeight: S });
    const tileset = map.addTilesetImage('tiles', 'tiles', S, S, TILE_RAND, 2 * TILE_RAND);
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
    this.lighting = new Lighting(this, { width: VIEW.w, height: VIEW.h });
    this.lighting.darkness.setPosition(...this.bildEcke());
    this.forEachTile(['L'], (tx, ty) => {
      const x = tx * TILE + 8;
      const y = ty * TILE + 15;
      this.add.image(x, y + 1, 'lampe').setOrigin(0.5, 1).setScale(TEX_SCALE).setDepth(100 + y);
      this.addBlocker(x, y - 2, 6, 4);
      this.lighting.add({ x, y: y - 36, radius: 78, intensity: 1, color: 0xffb860, glowAlpha: 0.32, flicker: 0.12 });
    });
    // Fenster leuchten nachts
    const dunkel = this.leereHaeuser();
    this.forEachTile(['W'], (tx, ty) => {
      if (dunkel.some((h) => ty === h.tuer[1] && tx >= h.x && tx < h.x + h.w)) return;
      this.lighting.add({ x: tx * TILE + 8, y: ty * TILE + 10, radius: 30, intensity: 0.6, color: 0xffc070, glowAlpha: 0.18, flicker: 0.04, nacht: 1 });
    });
    if (this.innen && this.welt.echo?.haeuser.get(this.ort) !== 'leer') {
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
    cam.setZoom(VIEW.r);
    // Ist die Karte in einer Richtung kleiner als das Bild, steht sie dort mittig; in der anderen folgt die Kamera.
    const breit = Math.max(this.mapW, VIEW.w);
    const hoch = Math.max(this.mapH, VIEW.h);
    cam.setBounds((this.mapW - breit) / 2, (this.mapH - hoch) / 2, breit, hoch);
    cam.startFollow(this.player, true, 0.15, 0.15);
    cam.setBackgroundColor('#06070d');
    this.lighting.add({ follow: this.player, offsetX: 0, offsetY: -14, radius: 46, intensity: 0.6, color: 0xffc888, glowAlpha: 0.12, flicker: 0.06 });
  }

  buildAtmosphere() {
    const fog = this.innen ? 0 : this.mapDef.ambient?.fog ?? 0.4;
    const ecke = this.bildEcke();
    this.fogA = this.add.tileSprite(...ecke, VIEW.w, VIEW.h, 'fog_a').setOrigin(0).setScrollFactor(0).setDepth(DEPTH.fog).setAlpha(fog);
    this.fogB = this.add.tileSprite(...ecke, VIEW.w, VIEW.h, 'fog_b').setOrigin(0).setScrollFactor(0).setDepth(DEPTH.fog).setAlpha(fog * 0.6);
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

  /** Tatort, Leiche, Suchorte und Markt, soweit sie an diesem Ort liegen. */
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
      this.insBild(this.schild(x, y - 26, `Tatort: ${t.name}`, '#ffb0a0').setFontSize(schrift(15)));
    }
    // Leiche
    const belegt = new Set();
    if (tk && this.innen) belegt.add(tk.join());
    for (const l of fall.leiche) {
      if (!hier(l.ort)) continue;
      const [x, y] = mitte(this.freierPlatz(`leiche:${l.id}`, belegt));
      createCharacterSheet(this, 'leiche', { coat: '#4a4a52', skin: '#a8a8a0' });
      this.add.sprite(x, y + 2, 'leiche', 0).setScale(TEX_SCALE).setAngle(90).setDepth(90).setTint(0xb0b0b0);
      this.interactables.push({ kind: 'leiche', x, y, reach: 20, active: true, leiche: l });
    }
    // Suchorte: ein Schimmer am Boden, matt, wenn hier schon gesucht wurde. Liegt einer in einem Haus, schimmert die Tür.
    this.suchPlatz = new Map();
    const tueren = new Set();
    for (const o of fall.suchorte) {
      const gesucht = () => this.welt.gesucht?.(o.id) === true;
      if (!hier(o.ort)) {
        if (!this.innen && !gesucht() && !tueren.has(o.ort.haus)) {
          tueren.add(o.ort.haus);
          this.schimmer(...mitte(this.dorf.gebaeude.find((g) => g.id === o.ort.haus).tuer), false, 0.6);
        }
        continue;
      }
      const [x, y] = mitte(o.id === 'tatort' ? tk : o.ort.kachel ?? this.freierPlatz(`ort:${o.id}`, belegt));
      this.suchPlatz.set(o.id, [x, y]);
      let bild = this.schimmer(x, y, gesucht());
      if (o.id !== 'tatort') this.insBild(this.schild(x, y - 16, o.name, '#f0e0b0'));
      const auffrischen = () => { bild.destroy(); bild = this.schimmer(x, y, gesucht()); };
      this.interactables.push({ kind: 'suchort', x, y, reach: 18, active: true, suchort: o, auffrischen });
    }
    if (!this.innen && this.welt.markt) this.buildMarkt(mitte(this.welt.markt.kachel));
  }

  leereHaeuser() {
    return this.innen ? [] : this.dorf.gebaeude.filter((h) => this.welt.echo?.haeuser.get(h.id) === 'leer');
  }

  /** Was der Run hinterlassen hat (dorf/echo.js): Gräber, Galgen, Tücher und Bretter an Türen, der Rivale. */
  buildEcho() {
    const e = this.welt.echo;
    this.echoStand = e?.schluessel;
    if (!e) return;
    if (e.rivale) this.buildRivale(e.rivale);
    if (this.innen) return;
    for (const g of e.graeber) {
      const [x, y] = [g.kachel[0] * TILE + 8, g.kachel[1] * TILE + 8];
      const b = this.add.graphics({ x, y }).setDepth(62);
      b.fillStyle(0x3a2a1c).fillEllipse(0, 3, 14, 9).fillStyle(0x4c3826).fillEllipse(0, 2, 11, 6);
      // Gehenkte bekommen ein Brett, die anderen ein Kreuz und etwas Grünes.
      if (g.gehenkt) b.fillStyle(0x6a5a44).fillRect(-3, -7, 6, 8);
      else b.fillStyle(0xb8a888).fillRect(-1, -9, 2, 11).fillRect(-4, -6, 8, 2).fillStyle(0x5a7a48).fillCircle(-4, 4, 1.6).fillCircle(4, 4, 1.6).fillStyle(0xd8d0c0).fillCircle(0, 5, 1.4);
      this.interactables.push({ kind: 'grab', x, y: y + 6, reach: 20, active: true, name: `Grab: ${g.name}`, grab: g });
    }
    for (const [id, art] of e.haeuser) {
      const h = this.dorf.gebaeude.find((g) => g.id === id);
      const b = this.add.graphics({ x: h.tuer[0] * TILE + 8, y: h.tuer[1] * TILE + 8 }).setDepth(61);
      if (art === 'trauer') b.fillStyle(0x08080c).fillRect(-7, -8, 14, 3).fillTriangle(-7, -5, -2, -5, -6, 5).fillTriangle(7, -5, 2, -5, 6, 5);
      else {
        b.lineStyle(2.4, 0x7a6448).lineBetween(-7, -5, 7, 3).lineBetween(-7, 3, 7, -5);
        for (let x = h.x; x < h.x + h.w; x++) if (this.mapDef.rows[h.tuer[1]][x] === 'W') b.fillStyle(0x14141c).fillRect((x - h.tuer[0]) * TILE - 5.5, -5.5, 11, 11);
      }
    }
    if (e.galgen) this.buildGalgen(e.galgen);
  }

  /** Galgen auf dem Markt (Platzhalter: Podest, Pfosten, abgeschnittenes Seil). */
  buildGalgen(g) {
    const [tx, ty] = this.welt.galgenplatz.kachel;
    const [x, y] = [tx * TILE + 8, ty * TILE + 12];
    const b = this.add.graphics({ x, y }).setDepth(100 + y);
    b.fillStyle(0x4a3826).fillRect(-18, -6, 36, 8).fillStyle(0x33261a).fillRect(-18, 0, 36, 2);
    b.fillStyle(0x5c4630).fillRect(-14, -50, 3, 46).fillRect(-14, -50, 24, 3).lineStyle(1.6, 0x5c4630).lineBetween(-12, -40, -4, -48);
    b.lineStyle(1.2, 0xc8b890).lineBetween(6, -47, 6, -34);
    this.addBlocker(x, y - 2, 36, 8);
    this.interactables.push({ kind: 'galgen', x, y, reach: 30, active: true, name: 'Galgen', galgen: g });
  }

  /** Der Rivale: tagsüber auf dem Markt, abends und nachts in der Taverne. */
  buildRivale(name) {
    const abends = istAbends(this.playTime);
    this.rivaleAbends = abends;
    if (abends ? this.ort !== 'taverne' : !!this.innen) return;
    const [tx, ty] = abends ? this.platzDrinnen('rivale') : this.welt.galgenplatz.ringsum.at(-1);
    const [x, y] = [tx * TILE + 8, ty * TILE + 15];
    createCharacterSheet(this, 'rivale', { coat: '#1e4a44', skin: '#dcc0a4' });
    this.add.sprite(x, y, 'rivale', 0).setOrigin(0.5, 1).setScale(TEX_SCALE).setDepth(100 + y);
    this.interactables.push({ kind: 'rivale', x, y: y - 3, reach: 22, active: true, name, rivale: name });
  }

  /** Sprechblase für Gemurmel im Vorbeigehen. */
  blase(text) {
    return this.add.text(0, 0, text, { fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: schrift(), color: '#1c1610', backgroundColor: '#e6dcc4', padding: { x: 4, y: 3 }, align: 'center', wordWrap: { width: 130 }, resolution: VIEW.r }).setOrigin(0.5, 1).setDepth(2470);
  }

  schild(x, y, text, color) {
    return this.add.text(x, y, text, { fontFamily: 'Georgia, serif', fontSize: schrift(), color, backgroundColor: '#000a', padding: { x: 3, y: 1 }, resolution: VIEW.r }).setOrigin(0.5).setDepth(2450);
  }

  /** Schiebt ein Schild so weit zur Seite, dass es am Kartenrand nicht abgeschnitten wird. */
  insBild(t) {
    const breit = Math.max(this.mapW, VIEW.w);
    const links = (this.mapW - breit) / 2;
    return t.setX(Phaser.Math.Clamp(t.x, links + t.width / 2 + 2, links + breit - t.width / 2 - 2));
  }

  /** Wie platzDrinnen, aber jeder Platz nur einmal. */
  freierPlatz(key, belegt) {
    const p = this.innen.plaetze;
    const start = p.indexOf(this.platzDrinnen(key));
    for (let i = 0; i < p.length; i++) {
      const k = p[(start + i) % p.length];
      if (belegt.has(k.join())) continue;
      belegt.add(k.join());
      return k;
    }
    return p[start];
  }

  schimmer(x, y, matt, groesse = 1) {
    const g = this.add.graphics({ x, y }).setDepth(2250).setScale(groesse);
    const c = matt ? 0x8a9aa8 : 0xfff2c8;
    g.fillStyle(c, matt ? 0.5 : 0.95).fillRect(-0.5, -5, 1, 10).fillRect(-5, -0.5, 10, 1);
    g.fillStyle(c, 0.5).fillRect(-2, -2, 4, 4);
    if (!matt) this.tweens.add({ targets: g, alpha: 0.35, duration: 700 + (x % 300), yoyo: true, repeat: -1 });
    return g;
  }

  /** Marktstand (Platzhalter: Tisch mit gestreifter Plane). */
  buildMarkt([x, y]) {
    const g = this.add.graphics({ x, y }).setDepth(100 + y);
    g.fillStyle(0x5a4430).fillRect(-14, -8, 28, 10);
    for (let i = 0; i < 7; i++) g.fillStyle(i % 2 ? 0x8a3a30 : 0xd8c8a0).fillRect(-14 + i * 4, -22, 4, 6);
    g.fillStyle(0x3a2a20).fillRect(-14, -16, 1.5, 18).fillRect(12.5, -16, 1.5, 18);
    this.addBlocker(x, y - 3, 28, 8);
    this.interactables.push({ kind: 'markt', x, y, reach: 26, active: true });
  }

  /** Betritt ein Gebäude oder geht hinaus. */
  wechseln(t) {
    if (this.wechselt) return;
    this.wechselt = true;
    const spawn = t.ziel === 'aussen' ? this.dorf.gebaeude.find((h) => h.id === this.ort).vor : null;
    this.cameras.main.fadeOut(180, 6, 7, 13);
    this.cameras.main.once('camerafadeoutcomplete', () => this.neustart({ ort: t.ziel, spawn }));
  }

  /** Baut die Szene mit kurzer Blende neu auf: nach langer Zeit, einem neuen Fall oder um an einen Ort zu springen. */
  neuAufbauen({ ort = this.ort, spawn = ort === this.ort ? this.kachel() : null, bei = null } = {}) {
    this.naechste = { ort, spawn, bei };
    if (this.wechselt) return;
    this.wechselt = true;
    this.cameras.main.fadeOut(260, 6, 7, 13);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.welt.playTime = this.welt.zielZeit;
      this.neustart(this.naechste);
    });
  }

  /** Eine neue Bildgröße (welt.umbau) gilt erst hier, bei schwarzem Bild: Vorher passte die alte Szene nicht zur neuen Leinwand. */
  neustart(args) {
    this.welt.umbau?.();
    this.welt.umbau = null;
    this.scene.restart({ welt: this.welt, ...args });
  }

  kachel() { return [Math.floor(this.player.x / TILE), Math.floor((this.player.y - 3) / TILE)]; }

  /** Nach einer Handlung: Uhr nachziehen, Suchorte auffrischen, wer fort ist, verschwindet. */
  nachHandlung() {
    const vor = this.welt.zielZeit - this.welt.playTime;
    if (vor < 0 || vor > DAY_SECONDS / 6 || this.echoStand !== this.welt.echo?.schluessel || (this.welt.echo?.rivale && this.rivaleAbends !== istAbends(this.welt.zielZeit))) { this.neuAufbauen(); return; }
    for (const i of this.interactables) i.auffrischen?.();
    this.einwohner.aussortieren();
  }

  /** Punkt in dieser Szene, der zum Ziel des Wegweisers führt: die Person selbst, der Suchort oder die nächste Tür. */
  zielPunkt(ziel) {
    const mitte = (k) => [k[0] * TILE + 8, k[1] * TILE + 8];
    const tuer = (haus) => mitte(haus === this.ort ? this.innen.eingang : this.innen ? this.innen.ausgang : this.dorf.gebaeude.find((g) => g.id === haus).vor);
    if (ziel.person) {
      const e = this.einwohner.list.get(ziel.person);
      if (e?.spr.active) return [e.spr.x, e.spr.y - 14];
      const ort = this.welt.wo.get(ziel.person);
      if (!ort) return null;
      return ort === 'aussen' ? (this.innen ? mitte(this.innen.ausgang) : null) : tuer(ort);
    }
    if (ziel.ort.haus) return (ziel.ort.haus === this.ort && this.suchPlatz?.get(ziel.suchort)) || tuer(ziel.ort.haus);
    return mitte(this.innen ? this.innen.ausgang : ziel.ort.kachel);
  }

  /** Goldener Pfeil: über dem Ziel, wenn es im Bild ist, sonst am Bildrand in seine Richtung. */
  zeichneWegweiser(time) {
    const g = this.wegweiser.clear();
    const z = this.welt.ziel && !this.uebersichtAn ? this.zielPunkt(this.welt.ziel) : null;
    if (!z) return;
    const v = this.cameras.main.worldView;
    const x = z[0] - v.x;
    const y = z[1] - v.y;
    g.fillStyle(0xf0c860, 0.95).lineStyle(1, 0x1a1408, 0.9);
    const pfeil = (px, py, w) => {
      const p = [[7, 0], [-4, -5], [-4, 5]].map(([a, b]) => ({ x: px + a * Math.cos(w) - b * Math.sin(w), y: py + a * Math.sin(w) + b * Math.cos(w) }));
      g.fillPoints(p, true).strokePoints(p, true, true);
    };
    const rand = 16;
    const oben = 46; // darüber liegen Uhr und Knöpfe
    if (x > rand && x < VIEW.w - rand && y > oben && y < VIEW.h - rand) { pfeil(x, y - 16 + Math.sin(time * 0.006) * 2.5, Math.PI / 2); return; }
    const mx = VIEW.w / 2;
    const my = VIEW.h / 2;
    const w = Math.atan2(y - my, x - mx);
    const k = Math.min((mx - rand) / Math.abs(Math.cos(w) || 1e-6), (Math.sin(w) < 0 ? my - oben : my - rand) / Math.abs(Math.sin(w) || 1e-6));
    pfeil(mx + Math.cos(w) * k, my + Math.sin(w) * k, w);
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

  /** Was gerade in Reichweite ist, das Nächste zuerst. */
  inReichweite() {
    const p = this.player;
    return this.interactables
      .filter((i) => i.active && Phaser.Math.Distance.Between(p.x, p.y - 3, i.x, i.y) < i.reach + 6)
      .sort((a, b) => Phaser.Math.Distance.Between(p.x, p.y, a.x, a.y) - Phaser.Math.Distance.Between(p.x, p.y, b.x, b.y))[0];
  }

  /** Schild über dem, was E oder ein Tippen jetzt tun würde: Name der Person, des Hauses oder „Hier suchen“. */
  zeichneNah(frei) {
    const nah = frei ? this.inReichweite() : null;
    const it = nah?.person && nah.person === this.einwohner.spricht?.e.b ? null : nah; // die Sprechblase geht vor
    const text = !it ? '' : it.kind === 'tuer' ? it.tuer.name : it.kind === 'suchort' ? 'Hier suchen' : it.kind === 'markt' ? 'Marktstand' : it.kind === 'leiche' ? it.leiche.name : it.name ? it.name : this.welt.bekannt?.(it.person.id) ? '' : it.person.name;
    this.schildNah.setVisible(text !== '');
    if (text === '') return;
    if (this.schildNah.text !== text) this.schildNah.setText(text);
    this.insBild(this.schildNah.setPosition(it.x, it.y + (it.kind === 'suchort' ? 12 : -32)));
  }

  /** Spricht die nächste Person an (E/Leertaste) oder nimmt die Tür, vor der man steht. */
  sprechen(ziel) {
    if (this.welt.ui?.offen?.()) { this.welt.ui.schliessen(); return; }
    const it = ziel ?? this.inReichweite();
    if (!it) return;
    if (it.kind === 'tuer') this.wechseln(it.tuer);
    else if (it.kind === 'suchort') this.welt.ui?.suchort?.(it.suchort);
    else if (it.kind === 'markt') this.welt.ui?.markt?.();
    else if (it.name) this.welt.ui?.echo?.(it);
    else if (it.kind === 'leiche') this.welt.ui?.leiche?.(it.leiche);
    else this.welt.ui?.person?.(it.person, this.welt);
  }

  /** M: ganze Karte zeigen und zurück. */
  uebersicht() {
    const cam = this.cameras.main;
    if (this.uebersichtAn) {
      this.uebersichtAn = false;
      cam.setZoom(VIEW.r);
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
    const klein = Math.min(VIEW.w / this.mapW, VIEW.h / this.mapH);
    cam.setZoom(VIEW.r * klein);
    cam.centerOn(this.mapW / 2, this.mapH / 2);
    this.gebietsNamen = Object.values(this.dorf.gebiete).map((g) => {
      const [x0, y0, x1, y1] = g.rect;
      // In Bildgröße gezeichnet und mit der Karte gegengezoomt, damit die Schrift scharf bleibt.
      return this.add.text((x0 + x1) / 2 * TILE, (y0 + y1) / 2 * TILE, g.name, { fontFamily: 'Georgia, serif', fontSize: '10px', color: '#f0e0b0', stroke: '#000', strokeThickness: 2, align: 'center', wordWrap: { width: (x1 - x0) * TILE * klein }, resolution: VIEW.r }).setOrigin(0.5).setScale(1 / klein).setDepth(5000);
    });
    // Wo man selbst steht
    this.gebietsNamen.push(this.add.circle(this.player.x, this.player.y, 3 / klein, 0xf0c860).setStrokeStyle(1 / klein, 0x1a1408).setDepth(5001));
  }

  padDir() {
    const pad = this.input.gamepad?.pad1;
    if (!pad) return [0, 0];
    const x = Math.abs(pad.leftStick.x) > 0.3 ? Math.sign(pad.leftStick.x) : (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
    const y = Math.abs(pad.leftStick.y) > 0.3 ? Math.sign(pad.leftStick.y) : (pad.down ? 1 : 0) - (pad.up ? 1 : 0);
    return [x, y];
  }

  update(time, delta) {
    // Die Falluhr führt: Laufen kostet keine Zeit, nach einer Handlung zieht das Licht in ein bis zwei Sekunden nach.
    const rest = this.welt.zielZeit - this.welt.playTime;
    if (rest > 0) this.welt.playTime = Math.min(this.welt.zielZeit, this.welt.playTime + (delta / 1000) * Math.max(8, rest * 2.5));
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

    this.zeichneNah(!blocked);
    this.zeichneWegweiser(time);
    const cam = this.cameras.main;
    this.fogA.setTilePosition(cam.scrollX * 0.9 + time * 0.006, cam.scrollY * 0.9 + time * 0.002);
    this.fogB.setTilePosition(cam.scrollX * 1.1 - time * 0.004, cam.scrollY * 1.1);
    this.lighting.setLage(lichtLage({ nacht: this.mapDef.ambient?.night ?? 0.86, outdoor: !this.innen, playTime: this.playTime }));
    if (!this.uebersichtAn) this.lighting.update(time);
    if (time > (this.hudZeit ?? 0)) {
      this.hudZeit = time + 250;
      this.welt.ui?.hud?.(this.ortsName(), this.einwohner.list.size);
    }
  }
}
