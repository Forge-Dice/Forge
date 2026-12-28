// Die gemalten Bilder im Browser: Adressen, Laden auf Zuruf, Figurenblätter mit Laufbildern, Kleinkram vom Bogen und
// die kleinen Hilfstexturen für Licht und Nebel. Gemalt wird beim Bauen (bilder/), hier wird nur geladen.
import { DINGE, DING_FUSS, DING_PLATZ, FEIN, FIGUR } from '../bilder/masse.js';
import { hash2, TILE, TILE_KEYS } from './kacheln.js';

const DIRS = ['down', 'left', 'right', 'up'];
export const MASS = 1 / FEIN;
/* global __BILDER_FASSUNG__ */
const fassung = typeof __BILDER_FASSUNG__ === 'undefined' ? '' : __BILDER_FASSUNG__; // in Tests gibt es keine Bilder
export const adresse = (name) => `bilder/${name}?v=${fassung}`;
export const figurKey = (id) => `figur-${id.replace('villager:', '')}`;

const unterwegs = new Map();

/** Lädt ein Bild nach, wenn es fehlt, und ruft dann `fertig` auf. Ein Fehler lässt die Stelle leer; der nächste Aufruf versucht es wieder. */
export function lade(textures, key, fertig) {
  if (textures.exists(key)) { fertig(); return; }
  if (unterwegs.has(key)) { unterwegs.get(key).push(fertig); return; }
  unterwegs.set(key, [fertig]);
  const img = new Image();
  img.src = adresse(`${key}.webp`);
  img.decode().then(() => {
    if (!textures.exists(key)) textures.addImage(key, img);
    const warten = unterwegs.get(key);
    unterwegs.delete(key);
    for (const f of warten) f();
  }, () => unterwegs.delete(key));
}

/** Schneidet das Blatt einer Figur in Bilder (je Richtung Stand, Schritt, Schritt) und legt die Laufbewegungen an. */
export function figurFertig(scene, key) {
  const t = scene.textures.get(key);
  if (!t.has('0')) for (let z = 0; z < FIGUR.zeilen; z++) for (let s = 0; s < FIGUR.spalten; s++) t.add(z * FIGUR.spalten + s, 0, s * FIGUR.w * FEIN, z * FIGUR.h * FEIN, FIGUR.w * FEIN, FIGUR.h * FEIN);
  DIRS.forEach((dir, z) => {
    if (!scene.anims.exists(`${key}-walk-${dir}`)) scene.anims.create({ key: `${key}-walk-${dir}`, frames: [1, 0, 2, 0].map((f) => ({ key, frame: z * FIGUR.spalten + f })), frameRate: 7, repeat: -1 });
  });
}
export const standbild = (dir) => DIRS.indexOf(dir) * FIGUR.spalten;

/** Maße einer Figur: Fußpunkt als Ursprung, ein kleiner Körper zu ihren Füßen. */
export function figurMasse(sprite, groesse = 1) {
  sprite.setOrigin(0.5, (FIGUR.h - FIGUR.fuss) / FIGUR.h).setScale(MASS * groesse);
  sprite.body?.setSize(10 * FEIN, 6 * FEIN).setOffset((FIGUR.w - 10) / 2 * FEIN, (FIGUR.h - FIGUR.fuss - 6) * FEIN);
  return sprite;
}

/** Ein Ding vom Bogen, der Fußpunkt steht bei (x, y). */
export function ding(scene, name, x, y) {
  const h = DINGE[name][1];
  return scene.add.image(x, y, 'dinge', name).setOrigin(0.5, (h - DING_FUSS) / h).setScale(MASS).setDepth(100 + y);
}

/** Vor dem Aufbau der Szene: was sofort gebraucht wird, in die Ladeliste. */
export function vorladen(scene, keys) {
  for (const key of new Set(['dinge', 'figur-ermittler', ...keys])) if (!scene.textures.exists(key)) scene.load.image(key, adresse(`${key}.webp`));
  if (!scene.cache.json.exists('katalog')) scene.load.json('katalog', adresse('katalog.json'));
}

function radial(scene, key, size, stops) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, size, size);
  const ctx = tex.getContext();
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  tex.refresh();
}

/** Nebel: weiche Flecken aus zufällig gesetzten Kreisverläufen, nahtlos kachelbar. */
function nebel(scene, key, seed) {
  if (scene.textures.exists(key)) return;
  const size = 256;
  const tex = scene.textures.createCanvas(key, size, size);
  const ctx = tex.getContext();
  for (let i = 0; i < 18; i++) {
    const x = hash2(i, 1, seed) * size;
    const y = hash2(i, 2, seed) * size;
    const r = 30 + hash2(i, 3, seed) * 60;
    for (const [dx, dy] of [[0, 0], [size, 0], [-size, 0], [0, size], [0, -size]]) {
      const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      g.addColorStop(0, 'rgba(160,172,195,0.22)');
      g.addColorStop(1, 'rgba(160,172,195,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
  tex.refresh();
}

/** Hilfstexturen: leere Kacheln (die Karte darunter regelt nur, wo man laufen kann), leeres Figurenblatt, Licht, Nebel. */
export function hilfsTexturen(scene) {
  if (!scene.textures.exists('tiles')) scene.textures.createCanvas('tiles', TILE_KEYS.length * TILE, TILE);
  if (!scene.textures.exists('figur-leer')) scene.textures.createCanvas('figur-leer', FIGUR.w * FIGUR.spalten * FEIN, FIGUR.h * FIGUR.zeilen * FEIN);
  figurFertig(scene, 'figur-leer');
  figurFertig(scene, 'figur-ermittler');
  const d = scene.textures.get('dinge');
  if (!d.has('lampe')) for (const n of Object.keys(DINGE)) { const p = DING_PLATZ[n]; d.add(n, 0, p.x * FEIN, p.y * FEIN, p.w * FEIN, p.h * FEIN); }
  radial(scene, 'light', 128, [[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(255,255,255,0.75)'], [1, 'rgba(255,255,255,0)']]);
  radial(scene, 'glow', 64, [[0, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]);
  nebel(scene, 'fog_a', 7);
  nebel(scene, 'fog_b', 19);
}
