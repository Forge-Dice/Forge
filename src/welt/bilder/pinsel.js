// Malwerkzeug für die Grafik der Weltkarte (Stil „Gemalt“, von Seb gewählt am 27.12.): Pinselstriche, Flächen, Schatten.
// Läuft nur beim Bauen in Node (@napi-rs/canvas), nie im Browser. Alles ist deterministisch.
// Maße in Welteinheiten: eine Kachel ist 16, ein Pinselstrich 5 bis 15 lang.
import { createCanvas, Path2D } from '@napi-rs/canvas';
export { Path2D };
import { hash2 } from '../engine/kacheln.js';

/** Leinwand über den Weltausschnitt [x0, y0, w, h] mit k Bildpunkten je Einheit. */
export function malgrund([x0, y0, w, h], k) {
  const c = createCanvas(Math.round(w * k), Math.round(h * k));
  const g = c.getContext('2d');
  g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k);
  g.lineJoin = 'round';
  return g;
}
/** Fester Startwert aus einem Text. */
export const saat = (text) => { let h = 7; for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0; return Math.abs(h) % 1000003; };
/** Zufall einer Kachel oder Zelle: gleich, egal in welchem Kartenstück sie gemalt wird. */
export const zellZufall = (x, y, s) => zufall(1 + Math.floor(hash2(x, y, s) * 1e6));

export function zufall(seed) {
  let a = (seed * 2654435761) >>> 0;
  const r = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.von = (lo, hi) => lo + r() * (hi - lo);
  r.aus = (liste) => liste[Math.floor(r() * liste.length)];
  return r;
}

/** Weiches Rauschen 0..1 (Welteinheiten / feld). */
export function rauschen(x, y, seed = 0) {
  const h = (i, j) => { let n = (i * 374761393 + j * 668265263 + seed * 1274126177) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const s = (t) => t * t * (3 - 2 * t);
  const [fx, fy] = [s(x - ix), s(y - iy)];
  const a = h(ix, iy) + (h(ix + 1, iy) - h(ix, iy)) * fx;
  const b = h(ix, iy + 1) + (h(ix + 1, iy + 1) - h(ix, iy + 1)) * fx;
  return a + (b - a) * fy;
}

export function vieleck(punkte) {
  const p = new Path2D();
  punkte.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}

export function kreis(g, x, y, r, r2 = r) { g.beginPath(); g.ellipse(x, y, r, r2, 0, 0, Math.PI * 2); g.fill(); }

export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const [p, q] = [rgb(a), rgb(b)]; return `#${p.map((v, i) => Math.round(Math.min(255, Math.max(0, v + (q[i] - v) * t))).toString(16).padStart(2, '0')).join('')}`; };
export const hell = (c, t) => mix(c, '#ffe9bd', t); // Licht ist warm
export const tief = (c, t) => mix(c, '#141a30', t); // Schatten ist kalt

/** Ein Pinselstrich: mehrere Borsten nebeneinander, jede etwas anders getönt. */
export function strich(g, x, y, winkel, laenge, breite, farbe, r, deck = 0.85) {
  const n = Math.max(2, Math.round(breite * 1.7));
  const [c, s] = [Math.cos(winkel), Math.sin(winkel)];
  const bogen = r.von(-0.12, 0.12) * laenge;
  const ton = r.von(-0.1, 0.1);
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const q = (i / (n - 1) - 0.5) * breite;
    const v = ton + r.von(-0.08, 0.08);
    const [a, b] = [-laenge * r.von(0.38, 0.52), laenge * r.von(0.36, 0.54)];
    g.strokeStyle = v > 0 ? hell(farbe, v) : tief(farbe, -v * 1.4);
    g.globalAlpha = deck * r.von(0.65, 1);
    g.lineWidth = breite / n * r.von(1.1, 1.8);
    g.beginPath();
    g.moveTo(x + c * a - s * q, y + s * a + c * q);
    g.quadraticCurveTo(x - s * (q + bogen), y + c * (q + bogen), x + c * b - s * q, y + s * b + c * q);
    g.stroke();
  }
  g.globalAlpha = 1;
}
export const kasten = (p) => [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))];

/** Fläche ausmalen. farbe: Funktion (u, v, x, y) -> Farbe, u und v laufen von 0 bis 1 über den Kasten. */
export function male(g, punkte, farbe, r, { winkel = 0, laenge = 8, breite = 2.4, dicht = 1.7, streu = 0.25, deck = 0.85, form = vieleck(punkte), box = kasten(punkte) } = {}) {
  const [x0, y0, x1, y1] = box;
  const f = typeof farbe === 'function' ? farbe : () => farbe;
  g.save();
  g.clip(form);
  g.fillStyle = f(0.5, 0.5, (x0 + x1) / 2, (y0 + y1) / 2);
  g.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2);
  const n = Math.ceil((x1 - x0) * (y1 - y0) / (laenge * breite) * dicht);
  for (let i = 0; i < n; i++) {
    const [u, v] = [r(), r()];
    const [x, y] = [x0 + (x1 - x0) * u, y0 + (y1 - y0) * v];
    strich(g, x, y, (typeof winkel === 'function' ? winkel(x, y) : winkel) + r.von(-streu, streu), laenge * r.von(0.6, 1.3), breite * r.von(0.7, 1.3), f(u, v, x, y), r, deck);
  }
  g.restore();
}
/** Weicher gemalter Schatten oder Schein. */
export function hauch(g, x, y, a, b, farbe, deck) {
  g.save(); g.translate(x, y); g.scale(1, b / a);
  const v = g.createRadialGradient(0, 0, 0, 0, 0, a);
  const [p, q, s] = rgb(farbe);
  v.addColorStop(0, `rgba(${p},${q},${s},${deck})`); v.addColorStop(0.55, `rgba(${p},${q},${s},${deck * 0.7})`); v.addColorStop(1, `rgba(${p},${q},${s},0)`);
  g.fillStyle = v; g.fillRect(-a, -a, a * 2, a * 2); g.restore();
}
export const schatten = (g, x, y, a, b, deck = 0.6) => hauch(g, x + a * 0.25, y, a, b, '#12162a', deck);
/** Linie aus kurzen Strichen, für Lichtkanten und Balken. */
export function zug(g, a, b, breite, farbe, r, deck = 0.9) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(l / 7));
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; strich(g, a[0] + (b[0] - a[0]) * t + r.von(-0.3, 0.3), a[1] + (b[1] - a[1]) * t + r.von(-0.3, 0.3), Math.atan2(b[1] - a[1], b[0] - a[0]), l / n * 1.35, breite, farbe, r, deck); }
}

export const F = { gras: ['#3f4c37', '#55603c', '#6e7145', '#2f4038'], weg: ['#7a6146', '#93774f', '#5d4a3b'], stein: ['#6f6c78', '#858088', '#9b917f', '#565769'], wasser: ['#1c2f38', '#2a4650', '#48686a', '#13212b'], putz: '#bfa983', naturstein: '#8c8781', schiefer: '#46566a', ziegel: '#8f4030', stroh: '#a27c3c', holz: '#6d4c33', dunkel: '#241c1e', balken: '#3a2a26' };

/** Reliefkante wie bei dicker Farbe: jeder Punkt gegen seinen Nachbarn links oben. */
export function relief(ctx, staerke) {
  const { width: w, height: h } = ctx.canvas;
  const bild = ctx.getImageData(0, 0, w, h);
  const d = bild.data;
  const v = Math.max(1, Math.round(ctx.getTransform().a / 3));
  const hell2 = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) hell2[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
  for (let y = v; y < h; y++) for (let x = v; x < w; x++) {
    const i = y * w + x;
    const k = Math.max(-16, Math.min(16, (hell2[i] - hell2[i - v * w - v]) * staerke));
    if (!d[i * 4 + 3]) continue;
    d[i * 4] += k; d[i * 4 + 1] += k; d[i * 4 + 2] += k;
  }
  ctx.putImageData(bild, 0, 0);
}


/** Warmes Licht über allem, wie in der Stilprobe: hebt die Farben etwas an. */
export function tonung(g) {
  const { width: w, height: h } = g.canvas;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'soft-light';
  g.fillStyle = 'rgba(255,214,150,0.24)';
  const maske = createCanvas(w, h);
  const m = maske.getContext('2d');
  m.drawImage(g.canvas, 0, 0);
  m.globalCompositeOperation = 'source-in';
  m.fillStyle = 'rgba(255,214,150,1)';
  m.fillRect(0, 0, w, h);
  g.globalAlpha = 0.26;
  g.drawImage(maske, 0, 0);
  g.restore();
}
