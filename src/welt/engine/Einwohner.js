// Bewohner in der Szene: jede Person folgt ihrem Tagesplan (dorf/tagesplan.js). Sichtbar ist nur, wer gerade am Ort
// der Szene ist (draußen oder im Gebäude). Wer den Ort wechselt, läuft zur Tür und verschwindet; wer ankommt,
// erscheint an der Tür und läuft zu seinem Platz. Wegsuche auf dem Kachelraster, gedrosselt auf wenige Wege pro Bild.
// Nach dem Muster der Nebelakten-Roamers (src/world/Roamers.js), neu geschrieben, ohne Kampf, Furcht und Beute.
import Phaser from 'phaser';
import { ding, figurFertig, figurKey, figurMasse, lade, standbild } from './bilder.js';
import { TILE } from './kacheln.js';

const SPEED = 34;
const SICHT = 90; // so weit vor dem Bildrand wird das Bild einer Person geladen
const WEGE_PRO_BILD = 6;

/** Breitensuche auf dem Kachelraster (8 Richtungen, keine Ecken schneiden). grid: 1 = zu. */
export function wegsuche(grid, w, h, [sx, sy], [zx, zy]) {
  const start = sy * w + sx;
  const ziel = zy * w + zx;
  const prev = new Int32Array(w * h).fill(-1);
  prev[start] = start;
  const queue = [start];
  for (let qi = 0; qi < queue.length; qi++) {
    const i = queue[qi];
    if (i === ziel) break;
    const tx = i % w;
    const ty = (i - tx) / w;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        if (!ox && !oy) continue;
        const nx = tx + ox;
        const ny = ty + oy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        if (prev[j] !== -1 || (grid[j] && j !== ziel)) continue;
        if (ox && oy && (grid[ty * w + nx] || grid[ny * w + tx])) continue;
        prev[j] = i;
        queue.push(j);
      }
    }
  }
  if (prev[ziel] === -1) return null;
  const out = [];
  for (let i = ziel; i !== start; i = prev[i]) out.push([i % w, Math.floor(i / w)]);
  return out.reverse();
}

export class Einwohner {
  /**
   * welt: { dorf, aufenthalt(b, Abschnitt) -> { ort, kachel? }, wo: Map(id -> Ort), aktive, imGespraech, bekannt(id) } (bleibt über Szenenwechsel erhalten)
   * ort: 'aussen' oder Gebäude-Id dieser Szene; tueren: Ort -> Kachel, an der man diesen Ort betritt/verlässt;
   * plaetze: freie Kacheln drinnen.
   */
  constructor(scene, welt, ort, { tueren, plaetze = [] }) {
    this.scene = scene;
    this.welt = welt;
    this.ort = ort;
    this.tueren = tueren;
    this.plaetze = plaetze;
    this.list = new Map();
    this.wegeQueue = [];
  }

  /** Kachel, an der jemand diesen Ort Richtung `ziel` verlässt (oder von dort kommend betritt). */
  tuerFuer(anderer) {
    return this.tueren(anderer);
  }

  platzFuer(id) {
    if (!this.plaetze.length) return null;
    return this.plaetze[Math.floor(Math.abs(hashId(id)) % this.plaetze.length)];
  }

  zielKachel(id, a) {
    if (a.ort !== this.ort) return this.tuerFuer(a.ort);
    return a.kachel ?? this.platzFuer(id);
  }

  spawn(b, kachel) {
    const s = this.scene;
    const key = figurKey(b.id);
    const [tx, ty] = kachel;
    const spr = figurMasse(s.physics.add.sprite(tx * TILE + 8, ty * TILE + 15, 'figur-leer', 0));
    s.physics.add.collider(spr, s.groundLayer);
    const e = { b, spr, key, path: [], pause: 0, ziel: null, geht: false, blick: 'down', bild: false };
    if (this.scene.abschnitt === 'abend' && this.welt.echo?.fackeln.has(b.id)) this.fackel(e);
    this.list.set(b.id, e);
    s.interactables.push({ kind: 'npc', get x() { return spr.x; }, get y() { return spr.y - 3; }, reach: 22, get active() { return spr.active; }, person: b });
    return e;
  }

  /** Das eigene Bild einer Person kommt, sobald sie ins Blickfeld läuft. Bis dahin ist sie unsichtbar. */
  ankleiden(e, v) {
    const { x, y } = e.spr;
    if (e.bild || x < v.x - SICHT || x > v.right + SICHT || y < v.y - SICHT || y > v.bottom + SICHT + 40) return;
    e.bild = true;
    lade(this.scene.textures, e.key, () => {
      if (!e.spr.active) return;
      figurFertig(e.spr.scene, e.key);
      e.spr.setTexture(e.key, standbild(e.blick));
    });
  }

  /** Abschnittswechsel (und Start): Ziele neu setzen, Personen auftauchen oder gehen lassen. */
  planen(ab, sofort) {
    const { dorf, wo } = this.welt;
    for (const b of this.welt.aktive ?? dorf.bewohner) {
      const a = this.welt.aufenthalt(b, ab);
      const e = this.list.get(b.id);
      const war = wo.get(b.id);
      if (sofort) {
        wo.set(b.id, a.ort);
        if (a.ort === this.ort) { const k = this.zielKachel(b.id, a); if (k) this.spawn(b, k); }
        continue;
      }
      if (a.ort === this.ort && !e) {
        // kommt an: erscheint an der Tür, durch die es von seinem bisherigen Ort kommt
        const von = war && war !== this.ort ? this.tuerFuer(war) : this.zielKachel(b.id, a);
        if (!von) continue;
        const ne = this.spawn(b, von);
        ne.ziel = this.zielKachel(b.id, a);
        this.wegeQueue.push(ne);
      } else if (e) {
        e.ziel = this.zielKachel(b.id, a);
        e.geht = a.ort !== this.ort;
        const traegt = ab === 'abend' && this.welt.echo?.fackeln.has(b.id);
        if (traegt && !e.fackel) this.fackel(e);
        else if (!traegt && e.fackel) this.loesche(e);
        this.wegeQueue.push(e);
      }
      wo.set(b.id, a.ort);
    }
  }

  /** Eine Fackel in der Hand: ein Licht, das mitläuft. */
  fackel(e) {
    e.fackel = ding(this.scene, 'fackel', 0, 0);
    e.licht = this.scene.lighting.add({ follow: e.spr, offsetX: 6, offsetY: -20, radius: 40, intensity: 0.85, color: 0xff9040, glowAlpha: 0.16, flicker: 0.35 });
  }

  loesche(e) {
    e.fackel?.destroy();
    if (e.licht) this.scene.lighting.remove(e.licht);
    e.fackel = e.licht = null;
  }

  /** Sätze im Vorbeigehen: Wer nah ist, murmelt etwas, aber nie zwei auf einmal und jeder nur ab und zu. */
  murmeln(delta, player) {
    this.stille = (this.stille ?? 1500) - delta;
    if (this.spricht) {
      const { e, text } = this.spricht;
      this.spricht.rest -= delta;
      if (this.spricht.rest <= 0 || !e.spr.active || this.welt.imGespraech) { text.destroy(); this.spricht = null; return; }
      this.scene.insBild(text.setPosition(e.spr.x, e.spr.y - (e.schild ? 42 : 34)));
      return;
    }
    if (this.stille > 0 || this.welt.imGespraech || !this.welt.echo || this.welt.ui?.offen?.()) return;
    let wer = null;
    let best = 52;
    for (const e of this.list.values()) {
      const d = Math.hypot(e.spr.x - player.x, e.spr.y - player.y);
      if (d < best && !e.gemurmelt) { best = d; wer = e; }
    }
    if (!wer) return;
    wer.gemurmelt = true;
    const n = this.welt.gemurmelt = (this.welt.gemurmelt ?? 0) + 1;
    const satz = this.welt.echo.murmeln(wer.b.id, this.scene.abschnitt, n);
    if (!satz || this.welt.zuletztGemurmelt === satz) return;
    this.welt.zuletztGemurmelt = satz;
    const text = this.scene.blase(satz);
    this.spricht = { e: wer, text, rest: 2200 + satz.length * 45 };
    this.stille = this.spricht.rest + 5000;
  }

  /** Wer im Notizbuch steht, trägt seinen Namen über dem Kopf. Die anderen erkennt man erst aus der Nähe. */
  beschriften(e) {
    if (!e.schild && this.welt.bekannt?.(e.b.id)) e.schild = this.scene.schild(0, 0, e.b.name, '#f0e0b0');
    e.schild?.setPosition(e.spr.x, e.spr.y - 36);
  }

  update(delta, grid, w, h, player) {
    for (let i = 0; i < WEGE_PRO_BILD && this.wegeQueue.length; i++) {
      const e = this.wegeQueue.shift();
      if (e.spr.active && e.ziel) e.path = this.route(e, e.ziel, grid, w, h);
    }
    this.murmeln(delta, player);
    const v = this.scene.cameras.main.worldView;
    for (const e of this.list.values()) {
      if (!e.spr.active) continue;
      this.ankleiden(e, v);
      this.beschriften(e);
      e.fackel?.setPosition(e.spr.x + 6, e.spr.y - 9).setDepth(101 + e.spr.y);
      // Mit wem man redet, der bleibt stehen.
      if (e.b.id === this.welt.imGespraech) { this.steht(e); continue; }
      if (!e.path.length) {
        if (e.geht) { this.weg(e); continue; }
        // vor Ort schlendern: drinnen und auf Plätzen draußen ab und zu ein paar Schritte
        e.pause -= delta;
        if (e.pause <= 0 && e.ziel) {
          const [hx, hy] = e.ziel;
          const z = [hx + Phaser.Math.Between(-1, 1), hy + Phaser.Math.Between(-1, 1)];
          e.path = z[0] >= 0 && z[1] >= 0 && z[0] < w && z[1] < h && !grid[z[1] * w + z[0]] ? this.route(e, z, grid, w, h) : [];
          e.pause = Phaser.Math.Between(2500, 7000);
        }
      }
      this.step(e);
    }
  }

  /** Wer nicht mehr im Dorf ist (tot, verhaftet, geflohen), verschwindet. */
  aussortieren() {
    const da = new Set((this.welt.aktive ?? this.welt.dorf.bewohner).map((b) => b.id));
    for (const e of [...this.list.values()]) if (!da.has(e.b.id)) this.weg(e);
  }

  weg(e) {
    e.spr.destroy();
    e.schild?.destroy();
    this.loesche(e);
    this.list.delete(e.b.id);
    const i = this.scene.interactables.findIndex((it) => it.person === e.b);
    if (i >= 0) this.scene.interactables.splice(i, 1);
  }

  route(e, [zx, zy], grid, w, h) {
    const sx = Phaser.Math.Clamp(Math.floor(e.spr.x / TILE), 0, w - 1);
    const sy = Phaser.Math.Clamp(Math.floor((e.spr.y - 3) / TILE), 0, h - 1);
    return (wegsuche(grid, w, h, [sx, sy], [zx, zy]) ?? []).map(([x, y]) => ({ x: x * TILE + 8, y: y * TILE + 11 }));
  }

  steht(e) {
    e.spr.setVelocity(0, 0).setDepth(100 + e.spr.y);
    e.spr.anims.stop();
    e.spr.setFrame(standbild(e.blick));
  }

  step(e) {
    const s = e.spr;
    const wp = e.path[0];
    if (!wp) { this.steht(e); return; }
    const dx = wp.x - s.x;
    const dy = wp.y - (s.y - 3);
    if (Math.hypot(dx, dy) < 2) { e.path.shift(); return; }
    const v = new Phaser.Math.Vector2(dx, dy).normalize().scale(SPEED);
    s.setVelocity(v.x, v.y);
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    e.blick = dir;
    s.anims.play(`${s.texture.key}-walk-${dir}`, true);
    s.setDepth(100 + s.y);
  }
}

function hashId(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}
