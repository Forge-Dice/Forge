// Einwohner mit Tagesablauf: tagsüber und nachts je ein Ort, dazwischen laufen sie per Wegsuche hin
// und schlendern vor Ort. Nach dem Muster der Nebelakten-Roamers (src/world/Roamers.js), ohne Kampf, Furcht und Beute.
import Phaser from 'phaser';
import { TILE, TEX_SCALE, createCharacterSheet } from './platzhalter.js';

const SPEED = 34;
const DIRS = ['down', 'left', 'right', 'up'];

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
        if (prev[j] !== -1 || grid[j]) continue;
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
  /** defs: [{ id, name, palette, tag: [x, y], nacht: [x, y] }] aus der Karte. */
  constructor(scene, defs) {
    this.scene = scene;
    this.list = [];
    for (const d of defs ?? []) {
      const key = `einw_${d.id}`;
      createCharacterSheet(scene, key, d.palette);
      for (const [row, dir] of DIRS.entries()) {
        if (!scene.anims.exists(`${key}-walk-${dir}`)) scene.anims.create({ key: `${key}-walk-${dir}`, frames: scene.anims.generateFrameNumbers(key, { start: row * 4, end: row * 4 + 3 }), frameRate: 6, repeat: -1 });
      }
      const [tx, ty] = scene.isNight() ? d.nacht : d.tag;
      const spr = scene.physics.add.sprite(tx * TILE + 8, ty * TILE + 15, key, 0).setOrigin(0.5, 1).setScale(TEX_SCALE);
      const R = 1 / TEX_SCALE;
      spr.body.setSize(10 * R, 6 * R).setOffset(3 * R, 26 * R);
      scene.physics.add.collider(spr, scene.groundLayer);
      const label = scene.add.text(spr.x, spr.y - 34, d.name, { fontFamily: 'monospace', fontSize: '8px', color: '#e8dcc0', backgroundColor: '#0008', padding: { x: 2, y: 1 } }).setOrigin(0.5, 1).setDepth(2400).setVisible(false);
      this.list.push({ def: d, spr, key, label, path: [], pause: 0, phase: null });
    }
  }

  update(delta, grid, w, h, night, player) {
    for (const e of this.list) {
      const phase = night ? 'nacht' : 'tag';
      if (e.phase !== phase) { e.phase = phase; e.path = this.route(e, e.def[phase], grid, w, h); }
      if (!e.path.length) {
        e.pause -= delta;
        if (e.pause <= 0) {
          // vor Ort schlendern: eine freie Nachbarkachel im Umkreis von 2
          const [hx, hy] = e.def[phase];
          const z = [hx + Phaser.Math.Between(-2, 2), hy + Phaser.Math.Between(-2, 2)];
          e.path = z[0] >= 0 && z[1] >= 0 && z[0] < w && z[1] < h && !grid[z[1] * w + z[0]] ? this.route(e, z, grid, w, h) : [];
          e.pause = Phaser.Math.Between(1500, 4000);
        }
      }
      this.step(e);
      const near = Phaser.Math.Distance.Between(player.x, player.y, e.spr.x, e.spr.y) < 40;
      e.label.setVisible(near).setPosition(e.spr.x, e.spr.y - 34);
    }
  }

  route(e, [zx, zy], grid, w, h) {
    const sx = Phaser.Math.Clamp(Math.floor(e.spr.x / TILE), 0, w - 1);
    const sy = Phaser.Math.Clamp(Math.floor((e.spr.y - 3) / TILE), 0, h - 1);
    return (wegsuche(grid, w, h, [sx, sy], [zx, zy]) ?? []).map(([x, y]) => ({ x: x * TILE + 8, y: y * TILE + 11 }));
  }

  step(e) {
    const s = e.spr;
    const wp = e.path[0];
    if (!wp) { s.setVelocity(0, 0); s.anims.stop(); s.setDepth(100 + s.y); return; }
    const dx = wp.x - s.x;
    const dy = wp.y - (s.y - 3);
    if (Math.hypot(dx, dy) < 2) { e.path.shift(); return; }
    const v = new Phaser.Math.Vector2(dx, dy).normalize().scale(SPEED);
    s.setVelocity(v.x, v.y);
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    s.anims.play(`${e.key}-walk-${dir}`, true);
    s.setDepth(100 + s.y);
  }
}
