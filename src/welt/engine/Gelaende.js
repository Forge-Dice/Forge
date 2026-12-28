// Das gemalte Dorf rund um die Kamera: Bodenstücke, Bäume, Häuser mit Nachtfenstern und Rauch. Was näher kommt, wird
// geladen, was weit weg ist, fliegt aus dem Speicher. So hält ein Handy nur gut ein Dutzend Bodenstücke auf einmal.
import { baumSorte, hausFeld, STUECK, STUECK_E } from '../bilder/masse.js';
import { ding, lade, MASS } from './bilder.js';
import { hash2, TILE } from './kacheln.js';

const NAH = 110; // so weit vor dem Bildrand wird geladen
const FERN = 420; // ab hier wird vergessen
const VERDECKT = 82; // so weit ragt ein Dach über die Grundlinie, dahinter sieht man niemanden

const trifft = (f, v, rand) => f.x < v.right + rand && f.x + f.w > v.x - rand && f.y < v.bottom + rand && f.y + f.h > v.y - rand;

/** Alle Bodenstücke und Häuser mit ihrem Platz. */
function stuecke(dorf) {
  const out = [];
  for (let y = 0; y * STUECK < dorf.rows.length; y++) for (let x = 0; x * STUECK < dorf.rows[0].length; x++) out.push({ key: `boden-${x}-${y}`, x: x * STUECK_E, y: y * STUECK_E, w: STUECK_E, h: STUECK_E, kx: x, ky: y });
  for (const h of dorf.gebaeude) out.push({ key: `haus-${h.id}`, ...hausFeld(h), haus: h });
  return out;
}
/** Texturen, die eine Szene mit diesem Bildausschnitt gleich zu Beginn braucht. */
export const texturenBei = (dorf, sicht) => stuecke(dorf).filter((s) => trifft(s, sicht, 20)).map((s) => s.key);

export class Gelaende {
  constructor(scene, dorf, leer) {
    this.scene = scene;
    this.dorf = dorf;
    this.leer = new Set(leer.map((h) => h.id));
    this.katalog = scene.cache.json.get('katalog') ?? {};
    this.stuecke = stuecke(dorf);
    this.da = new Map(); // key -> { teile, licht, haus }
    this.zuletzt = null;
    this.nacht = 0;
  }

  update(player, grad) {
    const v = this.scene.cameras.main.worldView;
    if (!this.zuletzt || Math.hypot(v.x - this.zuletzt[0], v.y - this.zuletzt[1]) > 24) { this.zuletzt = [v.x, v.y]; this.umsehen(v); }
    for (const s of this.da.values()) {
      if (!s.haus) continue;
      s.licht?.setAlpha(grad).setVisible(grad > 0.02);
      // Steht man hinter dem Haus, wird es durchscheinend
      const f = s.stueck;
      const unten = (s.haus.y + 4) * TILE;
      const dahinter = player.y < unten - 6 && player.y > unten - VERDECKT && player.x > f.x + 20 && player.x < f.x + f.w - 20;
      const ziel = dahinter ? 0.42 : 1;
      if (s.bild.alpha !== ziel) s.bild.setAlpha(Math.abs(s.bild.alpha - ziel) < 0.05 ? ziel : s.bild.alpha + Math.sign(ziel - s.bild.alpha) * 0.05);
    }
  }

  umsehen(v) {
    const { textures } = this.scene;
    for (const s of this.stuecke) {
      const da = this.da.get(s.key);
      if (!da && trifft(s, v, NAH)) {
        lade(textures, s.key, () => { if (this.scene && !this.da.has(s.key) && trifft(s, this.scene.cameras.main.worldView, FERN)) this.zeige(s); });
        if (s.haus && !this.leer.has(s.haus.id) && this.katalog[s.haus.id]?.licht) lade(textures, `licht-${s.haus.id}`, () => { if (this.scene) this.anzuenden(this.da.get(s.key)); });
      } else if (!trifft(s, v, FERN)) {
        if (da) { for (const t of da.teile) t.destroy(); this.da.delete(s.key); }
        for (const key of s.haus ? [s.key, `licht-${s.haus.id}`] : [s.key]) if (textures.exists(key)) textures.remove(key);
      }
    }
  }

  zeige(s) {
    const { scene } = this;
    const bild = scene.add.image(s.x, s.y, s.key).setOrigin(0);
    const da = { stueck: s, bild, teile: [bild], haus: s.haus, licht: null };
    this.da.set(s.key, da);
    if (!s.haus) { bild.setDisplaySize(s.w, s.h).setDepth(0); this.baeume(s, da); return; }
    const tief = 100 + (s.haus.y + 4) * TILE;
    bild.setScale(MASS).setDepth(tief);
    this.anzuenden(da);
    const rauch = this.katalog[s.haus.id]?.rauch;
    if (rauch && !this.leer.has(s.haus.id)) {
      da.teile.push(scene.add.particles(rauch[0], rauch[1], 'dinge', {
        frame: 'rauch', lifespan: 5200, frequency: 720, speedY: { min: -9, max: -6 }, speedX: { min: 2, max: 6 },
        scale: { start: MASS * 0.35, end: MASS * 1.5 }, alpha: { start: 0.7, end: 0 }, advance: 5000,
      }).setDepth(tief + 0.3));
    }
  }

  anzuenden(da) {
    const key = da && `licht-${da.haus.id}`;
    if (!da || da.licht || this.leer.has(da.haus.id) || !this.scene.textures.exists(key)) return;
    da.licht = this.scene.add.image(da.stueck.x, da.stueck.y, key).setOrigin(0).setScale(MASS).setDepth(da.bild.depth + 0.1).setAlpha(0);
    da.teile.push(da.licht);
  }

  baeume(s, da) {
    for (let ty = s.ky * STUECK; ty < (s.ky + 1) * STUECK; ty++) for (let tx = s.kx * STUECK; tx < (s.kx + 1) * STUECK; tx++) {
      if (this.dorf.rows[ty]?.[tx] !== 'Y') continue;
      da.teile.push(ding(this.scene, baumSorte(hash2(tx, ty, 61), this.dorf.gebietAn(tx, ty)?.bodenArt === 'moor'), tx * TILE + 8, ty * TILE + 15));
    }
  }

  /** Beim Szenenwechsel: Die Bilder räumt Phaser weg, geladene Texturen bleiben für die Rückkehr. */
  ende() { this.scene = null; }
}
