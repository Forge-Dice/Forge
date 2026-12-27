// Gemeinsames Handwerkszeug der Stilproben: fester Zufall, Bodenmasken, Pfade, Licht.
import { BODEN, T, BILD } from './szene.js';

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

/**
 * Fläche aller Kacheln mit einem der Zeichen als geschlossene Umrisse (keine Kanten im Inneren).
 * wild: wie unruhig der Rand ist, 0 = gerade Kachelkanten. weit: so viele Einheiten größer oder kleiner.
 */
export function maske(zeichen, { weit = 0, wild = 3, seed = 1 } = {}) {
  const p = new Path2D();
  const drin = (i, j) => (zeichen.includes(BODEN[Math.min(BODEN.length - 1, Math.max(0, j))][Math.min(BODEN[0].length - 1, Math.max(0, i))]) ? 1 : 0);
  if (!wild) {
    BODEN.forEach((zeile, j) => [...zeile].forEach((c, i) => {
      if (!drin(i, j)) return;
      const [l, r, o, u] = [drin(i - 1, j) ? 0.5 : weit, drin(i + 1, j) ? 0.5 : weit, drin(i, j - 1) ? 0.5 : weit, drin(i, j + 1) ? 0.5 : weit];
      p.rect((i - 1) * T - l, (j - 1) * T - o, T + l + r, T + o + u);
    }));
    return p;
  }
  // Höhenfeld: Kacheln weich überblendet, dazu Rauschen; der Umriss ist die Linie bei 0,5
  const q = 2;
  const [x0, y0] = [-T, -T];
  const [nx, ny] = [(BILD.w + 2 * T) / q, (BILD.h + 2 * T) / q].map(Math.ceil);
  const wert = (x, y) => {
    const [a, b] = [x / T + 0.5, y / T + 0.5];
    const [i, j] = [Math.floor(a), Math.floor(b)];
    const [u, v] = [a - i, b - j];
    const f = (drin(i, j) * (1 - u) + drin(i + 1, j) * u) * (1 - v) + (drin(i, j + 1) * (1 - u) + drin(i + 1, j + 1) * u) * v;
    // Nur am Rand unruhig, sonst entstehen Löcher und Inseln; tief eingerückte Lagen leben dagegen vom Rauschen
    const ruhe = weit < -4 ? 1 : 1 - Math.abs(2 * f - 1) ** 3;
    return f - 0.5 + weit / T + ruhe * ((rauschen(x / 13, y / 13, seed) - 0.5) * wild * 0.11 + (rauschen(x / 4.5, y / 4.5, seed + 1) - 0.5) * wild * 0.035);
  };
  const feld = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) feld.push(i === 0 || j === 0 || i === nx || j === ny ? -1 : wert(x0 + i * q, y0 + j * q));
  const an = (i, j) => feld[j * (nx + 1) + i];
  const weiter = new Map();
  const punkte = new Map();
  const kante = (i, j, k, l) => {
    const name = [i, j, k, l].join();
    if (!punkte.has(name)) { const [a, b] = [an(i, j), an(k, l)]; const t = a / (a - b); punkte.set(name, [x0 + (i + (k - i) * t) * q, y0 + (j + (l - j) * t) * q]); }
    return name;
  };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const [a, b, c, d] = [an(i, j) > 0, an(i + 1, j) > 0, an(i + 1, j + 1) > 0, an(i, j + 1) > 0];
    const k = a * 8 + b * 4 + c * 2 + d;
    if (k === 0 || k === 15) continue;
    const O = () => kante(i, j, i + 1, j);
    const R = () => kante(i + 1, j, i + 1, j + 1);
    const U = () => kante(i, j + 1, i + 1, j + 1);
    const L = () => kante(i, j, i, j + 1);
    // Innenseite liegt immer rechts der Linie
    const linien = { 1: [[U, L]], 2: [[R, U]], 3: [[R, L]], 4: [[O, R]], 5: [[O, L], [U, R]], 6: [[O, U]], 7: [[O, L]], 8: [[L, O]], 9: [[U, O]], 10: [[L, U], [R, O]], 11: [[R, O]], 12: [[L, R]], 13: [[U, R]], 14: [[L, U]] }[k];
    for (const [von, nach] of linien) weiter.set(von(), nach());
  }
  while (weiter.size) {
    const [start] = weiter.keys();
    let n = start;
    p.moveTo(...punkte.get(n));
    while (weiter.has(n)) { const m = weiter.get(n); weiter.delete(n); n = m; p.lineTo(...punkte.get(n)); }
    p.closePath();
  }
  return p;
}

export function vieleck(punkte) {
  const p = new Path2D();
  punkte.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}

export function leinwand(ctx) {
  const c = document.createElement('canvas');
  c.width = ctx.canvas.width;
  c.height = ctx.canvas.height;
  const g = c.getContext('2d');
  g.setTransform(ctx.getTransform());
  return [c, g];
}

export function kreis(g, x, y, r, r2 = r) { g.beginPath(); g.ellipse(x, y, r, r2, 0, 0, Math.PI * 2); g.fill(); }

/** Papier- oder Leinwandkorn über das ganze Bild. */
export function korn(ctx, staerke, seed = 5, grob = 1) {
  const n = 256;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  const d = g.createImageData(n, n);
  const r = zufall(seed);
  for (let i = 0; i < n * n; i++) { const v = 128 + (r() + r() - 1) * 127 * staerke; d.data.set([v, v, v, 255], i * 4); }
  g.putImageData(d, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  const m = ctx.createPattern(c, 'repeat');
  m.setTransform(new DOMMatrix().scale(0.25 * grob));
  ctx.fillStyle = m;
  ctx.fillRect(0, 0, BILD.w, BILD.h);
  ctx.restore();
}

/** Nacht: Farbe multiplizieren, Lichter ausnehmen, danach warmer Schimmer. */
export function nachtlicht(ctx, lichter, { farbe, warm, hof = 0.5, stufen = null }) {
  const [c, g] = leinwand(ctx);
  g.fillStyle = farbe;
  g.fillRect(0, 0, BILD.w, BILD.h);
  g.globalCompositeOperation = 'lighter';
  for (const l of lichter) {
    const v = g.createRadialGradient(l.x, l.y + 8, 0, l.x, l.y + 8, l.r);
    if (stufen) stufen.forEach(([o, a]) => v.addColorStop(o, `rgba(${warm},${a * l.kraft})`));
    else { v.addColorStop(0, `rgba(${warm},${l.kraft})`); v.addColorStop(0.35, `rgba(${warm},${0.55 * l.kraft})`); v.addColorStop(1, `rgba(${warm},0)`); }
    g.fillStyle = v;
    g.fillRect(l.x - l.r, l.y + 8 - l.r, l.r * 2, l.r * 2);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(c, 0, 0);
  ctx.restore();
  if (!hof) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const l of lichter) {
    const v = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * 0.5);
    v.addColorStop(0, `rgba(${warm},${hof * l.kraft})`);
    v.addColorStop(1, `rgba(${warm},0)`);
    ctx.fillStyle = v;
    ctx.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
  }
  ctx.restore();
}
