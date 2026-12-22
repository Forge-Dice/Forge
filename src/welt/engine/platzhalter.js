// Platzhalter-Grafik für die Weltkarte, selbst gebaut (keine Nebelakten-Grafik).
// Bewusst stilneutral: flache Farbflächen mit einfachen Formen. Ob Hagsend später Pixelart, Vektor oder
// gemalte Kacheln bekommt, ist offen (Seb 2026-12-16). Echte Grafik ersetzt nur diese Datei: die Engine kennt
// lediglich Texturschlüssel ('tiles', '<figur>' als 4x4-Blatt, 'lampe', 'light', 'glow', 'fog_a', 'fog_b').

/** Weltmaß einer Kachel in Einheiten. Figuren sind 1 Kachel breit und 2 hoch. */
export const TILE = 16;
/** Auflösung, mit der die Platzhalter gezeichnet werden (2 = doppelt so fein wie das Weltmaß). */
const RES = 4;

// Reihenfolge = Tile-Index im Tileset. Jeder Eintrag: [Grundfarbe, Zeichen-Funktion oder null, fest?]
const KACHELN = {
  boden: ['#5b5a5e', null, false],
  boden2: ['#56555a', null, false],
  gehweg: ['#6e6a66', 'rand', false],
  mauer: ['#4a3a36', 'fugen', true],
  fenster: ['#4a3a36', 'fenster', true],
  tuer: ['#4a3a36', 'tuer', true],
  dach: ['#30364a', 'streifen', true],
  zaun: ['#6e6a66', 'zaun', true],
  wasser: ['#1f3e4a', 'welle', true],
  bruecke: ['#6a5238', 'streifen', false],
  holz: ['#5a4430', 'streifen', false],
  innenwand: ['#2a2832', null, true],
  innentuer: ['#2a2832', 'tuer', true],
  tisch: ['#5a4430', 'kasten', true],
  regal: ['#3a2a20', 'kasten', true],
  gitter: ['#5a4430', 'gitter', true],
  gras: ['#36503a', null, false],
  gras2: ['#344c38', null, false],
  weg: ['#5a4c3a', null, false],
  grab: ['#36503a', 'stein', true],
  grube: ['#36503a', 'loch', true],
  asche: ['#2e2a28', null, false],
  schutt: ['#2e2a28', 'kasten', true],
  baum: ['#36503a', 'baum', true],
  stein: ['#46464e', null, false],
  gruft: ['#24242c', 'fugen', true],
  altar: ['#46464e', 'kasten', true],
  planken: ['#5a4630', 'streifen', false],
  kai: ['#46484e', 'rand', true],
  kiste: ['#5a4630', 'kasten', true],
  fass: ['#5a4630', 'rund', true],
};
export const TILE_KEYS = Object.keys(KACHELN);
export const TILE_INDEX = Object.fromEntries(TILE_KEYS.map((k, i) => [k, i]));
export const SOLID_KEYS = TILE_KEYS.filter((k) => KACHELN[k][2]);

/** Deterministischer Hash (Kachelvarianten). */
export function hash2(x, y, seed = 0) {
  let h = (x * 73856093) ^ (y * 19349663) ^ (seed * 83492791);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function leinwand(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') };
}

function dunkler(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.round(v * k);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

const S = TILE * RES;
const MUSTER = {
  rand: (g, f) => { g.fillStyle = dunkler(f, 0.8); g.fillRect(0, S - 3, S, 3); },
  fugen: (g, f) => { g.strokeStyle = dunkler(f, 0.7); g.lineWidth = 2; for (let y = 0; y < S; y += S / 4) { g.strokeRect(0, y, S, S / 4); } },
  fenster: (g) => { g.fillStyle = '#e8c070'; g.fillRect(S * 0.2, S * 0.2, S * 0.6, S * 0.6); },
  tuer: (g) => { g.fillStyle = '#2a1c14'; g.fillRect(S * 0.2, S * 0.1, S * 0.6, S * 0.9); },
  streifen: (g, f) => { g.fillStyle = dunkler(f, 0.75); for (let y = 0; y < S; y += S / 4) g.fillRect(0, y, S, 2); },
  zaun: (g) => { g.fillStyle = '#2a2a30'; g.fillRect(0, S * 0.3, S, 4); for (let x = 4; x < S; x += S / 4) g.fillRect(x, S * 0.2, 4, S * 0.6); },
  welle: (g, f) => { g.strokeStyle = dunkler(f, 1.5); g.lineWidth = 2; g.beginPath(); g.moveTo(S * 0.2, S * 0.4); g.lineTo(S * 0.5, S * 0.4); g.moveTo(S * 0.5, S * 0.7); g.lineTo(S * 0.8, S * 0.7); g.stroke(); },
  kasten: (g, f) => { g.fillStyle = dunkler(f, 1.3); g.fillRect(S * 0.1, S * 0.15, S * 0.8, S * 0.7); g.strokeStyle = dunkler(f, 0.6); g.lineWidth = 2; g.strokeRect(S * 0.1, S * 0.15, S * 0.8, S * 0.7); },
  gitter: (g) => { g.fillStyle = '#2a2a30'; for (let x = 4; x < S; x += S / 5) g.fillRect(x, 0, 3, S); },
  stein: (g) => { g.fillStyle = '#6a6a72'; g.fillRect(S * 0.3, S * 0.2, S * 0.4, S * 0.65); },
  loch: (g) => { g.fillStyle = '#120e0c'; g.fillRect(S * 0.15, S * 0.2, S * 0.7, S * 0.6); },
  baum: (g) => { g.fillStyle = '#2a2018'; g.fillRect(S * 0.45, S * 0.3, S * 0.1, S * 0.65); g.fillStyle = '#1e3020'; g.beginPath(); g.arc(S / 2, S * 0.3, S * 0.3, 0, Math.PI * 2); g.fill(); },
  rund: (g, f) => { g.fillStyle = dunkler(f, 1.3); g.beginPath(); g.arc(S / 2, S / 2, S * 0.38, 0, Math.PI * 2); g.fill(); },
};

/** Figurenblatt: 4 Richtungen (Zeilen: unten, links, rechts, oben) x 4 Schritte, je TILE x 2*TILE. */
export function createCharacterSheet(scene, key, palette = {}) {
  if (scene.textures.exists(key)) return;
  const W = S;
  const H = S * 2;
  const { c, ctx } = leinwand(W * 4, H * 4);
  const koerper = palette.coat ?? '#7a6a58';
  const kopf = palette.skin ?? '#d8b894';
  const blick = { 0: [0, 1], 1: [-1, 0], 2: [1, 0], 3: [0, -1] };
  for (let row = 0; row < 4; row++) {
    for (let f = 0; f < 4; f++) {
      const ox = f * W;
      const oy = row * H;
      const hub = f % 2 ? -2 : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(ox + W / 2, oy + H - 4, W * 0.32, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = koerper;
      ctx.beginPath(); ctx.roundRect(ox + W * 0.22, oy + H * 0.42 + hub, W * 0.56, H * 0.52, 10); ctx.fill();
      ctx.fillStyle = kopf;
      ctx.beginPath(); ctx.arc(ox + W / 2, oy + H * 0.32 + hub, W * 0.22, 0, Math.PI * 2); ctx.fill();
      const [bx, by] = blick[row];
      if (row !== 3) {
        ctx.fillStyle = '#1a1c2c';
        ctx.beginPath(); ctx.arc(ox + W / 2 + bx * W * 0.12, oy + H * 0.32 + hub + by * 3, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  scene.textures.addSpriteSheet(key, c, { frameWidth: W, frameHeight: H });
}

function radial(scene, key, size, stops) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, size, size);
  const ctx = tex.getContext();
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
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

/** Rand um jede Kachel im Tileset, mit ihren eigenen Randpunkten gefüllt: sonst scheint beim Zoomen die Nachbarkachel durch. */
export const TILE_RAND = 4;

/** Legt alle Platzhalter-Texturen an. */
export function createTextures(scene) {
  if (!scene.textures.exists('tiles')) {
    const { c, ctx } = leinwand(TILE_KEYS.length * (S + 2 * TILE_RAND), S + 2 * TILE_RAND);
    TILE_KEYS.forEach((k, i) => {
      const [farbe, muster] = KACHELN[k];
      const { c: kachel, ctx: k2 } = leinwand(S, S);
      k2.fillStyle = farbe;
      k2.fillRect(0, 0, S, S);
      if (muster) MUSTER[muster](k2, farbe);
      const R = TILE_RAND;
      const x = i * (S + 2 * R);
      // Erst die Randpunkte nach außen ziehen (Ecken inbegriffen), dann die Kachel selbst.
      for (const [sx, dx, w, dw] of [[0, 0, 1, R], [0, R, S, S], [S - 1, R + S, 1, R]]) {
        for (const [sy, dy, h, dh] of [[0, 0, 1, R], [0, R, S, S], [S - 1, R + S, 1, R]]) ctx.drawImage(kachel, sx, sy, w, h, x + dx, dy, dw, dh);
      }
    });
    scene.textures.addCanvas('tiles', c);
  }
  if (!scene.textures.exists('lampe')) {
    const { c, ctx } = leinwand(S, S * 3);
    ctx.fillStyle = '#2a2c34';
    ctx.fillRect(S * 0.44, S * 0.8, S * 0.12, S * 2.1);
    ctx.fillRect(S * 0.3, S * 2.85, S * 0.4, S * 0.15);
    ctx.fillStyle = '#ffd890';
    ctx.beginPath(); ctx.roundRect(S * 0.28, S * 0.3, S * 0.44, S * 0.55, 6); ctx.fill();
    scene.textures.addCanvas('lampe', c);
  }
  radial(scene, 'light', 128, [[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(255,255,255,0.75)'], [1, 'rgba(255,255,255,0)']]);
  radial(scene, 'glow', 64, [[0, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]);
  nebel(scene, 'fog_a', 7);
  nebel(scene, 'fog_b', 19);
}

/** Maßstab, mit dem Platzhalter-Texturen auf das Weltmaß verkleinert werden. */
export const TEX_SCALE = 1 / RES;
