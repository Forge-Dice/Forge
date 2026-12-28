// Boden der Weltkarte: Wiese, Wege, Pflaster, Fels, Wasser, Planken und alles Flache oder Niedrige darauf (Gräber,
// Gruben, Zäune, Kisten, Schilf, Beete) samt den Schatten der Häuser. Jedes Kartenstück wird für sich gemalt; alle
// Striche hängen nur an ihrer Stelle auf der Karte, deshalb passen die Stücke ohne Naht aneinander.
import { hash2 } from '../engine/kacheln.js';
import { F, Path2D, hauch, hell, kreis, male, malgrund, mix, rauschen, relief, schatten, strich, tief, tonung, vieleck, zellZufall, zug } from './pinsel.js';

const T = 16;
const HAUS = 'RWD#';

/** Grundart jeder Kachel: g Wiese, s Fels, p Weg, . Pflaster, ~ Wasser, P Planken, f Feld. */
export function grundarten(dorf) {
  const { rows } = dorf;
  const [W, H] = [rows[0].length, rows.length];
  const geb = Array.from({ length: H }, () => Array(W).fill(null));
  for (const g of Object.values(dorf.gebiete)) { const [x0, y0, x1, y1] = g.rect; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) geb[y][x] = g; }
  const flaeche = Array.from({ length: H }, () => Array(W).fill(null));
  for (const f of dorf.flaechen) { const [x0, y0, w, h] = f.rect; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) flaeche[y][x] = f; }
  const gleis = (x, y) => rows[y][x] === 'P' && geb[y][x]?.bodenArt !== 'wasser' && !flaeche[y][x] && y === geb[y][x]?.rect[3] - 3;
  const art = (x, y) => {
    const c = rows[y][x];
    const b = geb[y][x]?.bodenArt;
    if (gleis(x, y)) return 'g';
    if ('gp.~Ps'.includes(c)) return c;
    if (c === '=') return 'P';
    if (HAUS.includes(c)) return b === 'wasser' ? 'P' : b === 'stein' ? 's' : 'g';
    if (c === 'Q') return flaeche[y][x]?.art === 'platz' ? '.' : 'P';
    if ('CV'.includes(c)) return flaeche[y][x]?.art === 'anleger' ? 'P' : 'g';
    if ('Kr'.includes(c)) return 's';
    return 'g';
  };
  const arten = rows.map((z, y) => [...z].map((_, x) => art(x, y)));
  // Der Brunnentrog ist Wasser im Platz: Darunter liegt Pflaster, der Brunnen kommt obendrauf
  for (const f of dorf.flaechen) if (f.brunnen) for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) arten[f.brunnen[1] + y][f.brunnen[0] + x] = '.';
  // Wasser läuft unter Stegen und Brücken durch, wenn daneben Wasser ist
  const nass = arten.map((z, y) => z.map((a, x) => a === '~' || (a === 'P' && [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dy]) => arten[y + dy]?.[x + dx] === '~'))));
  return { W, H, rows, geb, flaeche, arten, nass, gleis };
}

/** Umriss aller Kacheln, für die drin(x, y) gilt, mit weichem, unruhigem Rand (Höhenlinie eines Felds). fenster in Einheiten. */
export function umriss(drin, [fx, fy, fw, fh], { weit = 0, wild = 5, seed = 1 } = {}) {
  const q = 2;
  const [i0, j0] = [Math.floor(fx / q), Math.floor(fy / q)];
  const [nx, ny] = [Math.ceil(fw / q) + 1, Math.ceil(fh / q) + 1];
  const wert = (x, y) => {
    const [a, b] = [x / T - 0.5, y / T - 0.5];
    const [i, j] = [Math.floor(a), Math.floor(b)];
    const [u, v] = [a - i, b - j];
    const f = (drin(i, j) * (1 - u) + drin(i + 1, j) * u) * (1 - v) + (drin(i, j + 1) * (1 - u) + drin(i + 1, j + 1) * u) * v;
    const ruhe = 1 - Math.abs(2 * f - 1) ** 3;
    return f - 0.5 + weit / T + ruhe * ((rauschen(x / 13, y / 13, seed) - 0.5) * wild * 0.11 + (rauschen(x / 4.5, y / 4.5, seed + 1) - 0.5) * wild * 0.035);
  };
  const n = nx + 1;
  const feld = new Float32Array(n * (ny + 1)).fill(-1);
  let etwas = false;
  for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) { const w = wert((i0 + i) * q, (j0 + j) * q); feld[j * n + i] = w; etwas ||= w > 0; }
  const p = new Path2D();
  if (!etwas) return null;
  const weiter = new Map();
  const punkt = new Map();
  const kante = (i, j, k, l) => {
    const name = (j * n + i) * 2 + (k === i ? 1 : 0);
    if (!punkt.has(name)) { const [a, b] = [feld[j * n + i], feld[l * n + k]]; const t = a / (a - b); punkt.set(name, [(i0 + i + (k - i) * t) * q, (j0 + j + (l - j) * t) * q]); }
    return name;
  };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = (feld[j * n + i] > 0) * 8 + (feld[j * n + i + 1] > 0) * 4 + (feld[(j + 1) * n + i + 1] > 0) * 2 + (feld[(j + 1) * n + i] > 0);
    if (k === 0 || k === 15) continue;
    const O = () => kante(i, j, i + 1, j);
    const R = () => kante(i + 1, j, i + 1, j + 1);
    const U = () => kante(i, j + 1, i + 1, j + 1);
    const L = () => kante(i, j, i, j + 1);
    // Die Innenseite liegt immer auf derselben Seite der Linie
    const linien = { 1: [[U, L]], 2: [[R, U]], 3: [[R, L]], 4: [[O, R]], 5: [[O, L], [U, R]], 6: [[O, U]], 7: [[O, L]], 8: [[L, O]], 9: [[U, O]], 10: [[L, U], [R, O]], 11: [[R, O]], 12: [[L, R]], 13: [[U, R]], 14: [[L, U]] }[k];
    for (const [von, nach] of linien) weiter.set(von(), nach());
  }
  while (weiter.size) {
    let [m] = weiter.keys();
    p.moveTo(...punkt.get(m));
    while (weiter.has(m)) { const z = weiter.get(m); weiter.delete(m); m = z; p.lineTo(...punkt.get(m)); }
    p.closePath();
  }
  return p;
}

/** Striche in einem festen Raster von Zellen, jede mit eigenem Zufall: über Stückgrenzen hinweg gleich. */
function zellen([fx, fy, fw, fh], weite, seed, tu) {
  for (let j = Math.floor(fy / weite); j <= (fy + fh) / weite; j++) for (let i = Math.floor(fx / weite); i <= (fx + fw) / weite; i++) {
    const r = zellZufall(i, j, seed);
    tu((i + r()) * weite, (j + r()) * weite, r, i, j);
  }
}
const stufen = (farben, n) => { const v = Math.min(0.999, Math.max(0, n)) * (farben.length - 1); const i = Math.floor(v); return mix(farben[i], farben[i + 1], v - i); };

const WIESE = {
  gras: ['#2f4038', '#3f4c37', '#55603c', '#6e7145'], pflaster: ['#34432f', '#46542f', '#5d6838', '#777842'], moor: ['#2b3831', '#434a33', '#5e5a38', '#75683f'], wasser: ['#27362f', '#3b4a33', '#525a37', '#6b6a3e'], stein: ['#4d4c48', '#6a665c', '#837c6a', '#978b70'],
};
const FELS = ['#55545a', '#706c69', '#8b8473', '#a09374'];

export function maleBoden(dorf, welt, feld, k) {
  const { W, H, rows, geb, flaeche, arten, nass, gleis } = welt;
  const rand = 14;
  const f = [feld[0] - rand, feld[1] - rand, feld[2] + 2 * rand, feld[3] + 2 * rand];
  const g = malgrund(f, k);
  const klemm = (v, n) => Math.min(n - 1, Math.max(0, v));
  const artAn = (x, y) => arten[klemm(y, H)][klemm(x, W)];
  const mask = (test, opt) => umriss((x, y) => (test(klemm(x, W), klemm(y, H)) ? 1 : 0), [f[0] - 8, f[1] - 8, f[2] + 16, f[3] + 16], opt);
  const imClip = (form, tu) => { if (!form) return; g.save(); g.clip(form); tu(); g.restore(); };
  const saum = (form, farbe, breite) => { if (!form) return; g.save(); g.globalAlpha = 0.5; g.strokeStyle = farbe; g.lineWidth = breite; g.stroke(form); g.restore(); };

  // Wiese, je nach Gebiet anders getönt
  const wiese = (x, y) => {
    const b = geb[klemm(Math.floor(y / T), H)][klemm(Math.floor(x / T), W)]?.bodenArt ?? 'gras';
    return stufen(WIESE[b === 'stein' ? 'gras' : b], (rauschen(x / 34, y / 22, 3) * 0.7 + rauschen(x / 9, y / 7, 5) * 0.3) * 1.5 - 0.25);
  };
  g.fillStyle = '#46502f'; g.fillRect(...f);
  zellen(f, 5, 11, (x, y, r) => strich(g, x, y, -0.35 + rauschen(x / 60, y / 60, 8) * 0.9 + r.von(-0.25, 0.25), r.von(9, 17), r.von(3.6, 5.6), wiese(x, y), r));
  zellen(f, 7, 12, (x, y, r) => { if (rauschen(x / 20, y / 16, 12) > 0.42) strich(g, x, y, -1.57 + r.von(-0.4, 0.4), r.von(3, 6.5), 1.1, hell(wiese(x, y), r.von(0, 0.22)), r, 0.7); });

  // Fels und Schutt
  const fels = mask((x, y) => artAn(x, y) === 's', { seed: 41, wild: 7 });
  saum(fels, '#3a3a34', 6);
  imClip(fels, () => {
    g.fillStyle = FELS[1]; g.fillRect(...f);
    zellen(f, 6, 42, (x, y, r) => strich(g, x, y, r.von(-0.5, 0.5), r.von(7, 13), r.von(3.5, 6), stufen(FELS, rauschen(x / 26, y / 18, 43) * 1.4 - 0.2), r));
    zellen(f, 13, 44, (x, y, r) => { if (r() < 0.55) { const c = stufen(FELS, r()); strich(g, x, y + 1.4, 0, 6, 1.4, tief(c, 0.5), r); strich(g, x, y, r.von(-0.2, 0.2), r.von(3, 6), r.von(2, 3.4), hell(c, 0.18), r); } });
  });

  // Wege
  const weg = mask((x, y) => artAn(x, y) === 'p', { seed: 5, wild: 7, weit: -0.5 });
  saum(weg, '#4c4531', 6);
  imClip(weg, () => {
    g.fillStyle = F.weg[0]; g.fillRect(...f);
    zellen(f, 4.6, 21, (x, y, r) => strich(g, x, y, r.von(-0.5, 0.5), r.von(6, 12), r.von(2.4, 4), stufen([F.weg[2], F.weg[0], F.weg[1]], rauschen(x / 14, y / 10, 21) * 0.7 + rauschen(x / 70, y / 50, 23) * 0.5 - 0.1), r));
    zellen(f, 8, 22, (x, y, r) => strich(g, x, y, r.von(-0.3, 0.3), r.von(1.5, 4), 1.2, r() < 0.5 ? '#a98c62' : '#4b3b30', r, 0.7));
    // Grasinseln in breiten Wegen
    zellen(f, 24, 24, (x, y, r) => { if (rauschen(x / 45, y / 45, 25) > 0.6) for (let i = 0; i < 7; i++) strich(g, x + r.von(-6, 6), y + r.von(-3, 3), -1.57 + r.von(-0.6, 0.6), r.von(3, 6), 1.3, r.aus(['#55603c', '#6e7145', '#4b5634']), r, 0.8); });
  });

  // Pflaster: jeder Stein ein Tupfer mit Lichtkante
  const pflaster = mask((x, y) => artAn(x, y) === '.', { seed: 8, wild: 4 });
  saum(pflaster, '#3c3a35', 5);
  imClip(pflaster, () => {
    g.fillStyle = '#504e5a'; g.fillRect(...f);
    for (let z = Math.floor(f[1] / 5.6); z <= (f[1] + f[3]) / 5.6; z++) for (let s = Math.floor(f[0] / 8.8) - 1; s <= (f[0] + f[2]) / 8.8; s++) {
      const r = zellZufall(s, z, 9);
      const [x, y] = [s * 8.8 + (Math.abs(z) % 2) * 4.4 + r.von(-0.8, 0.8) + 4, z * 5.6 + r.von(-0.5, 0.5)];
      const c = stufen([F.stein[3], F.stein[0], F.stein[1], F.stein[2]], rauschen(x / 38, y / 28, 9) * 0.6 + r() * 0.4);
      strich(g, x, y, r.von(-0.12, 0.12), r.von(5.6, 7), r.von(4, 5), c, r, 0.95);
      if (r() < 0.6) strich(g, x - 0.6, y - 1.5, r.von(-0.15, 0.1), r.von(2.5, 5), 0.9, hell(c, 0.34), r, 0.75);
    }
    // Pfützen, in denen der Himmel liegt
    zellen(f, 96, 31, (x, y, r) => {
      if (r() < 0.45) return;
      const [a, b] = [r.von(10, 21), r.von(3, 4.8)];
      g.save(); g.globalAlpha = 0.85; g.fillStyle = '#4d5b6c'; kreis(g, x, y, a, b); g.restore();
      for (let i = 0; i < 9; i++) strich(g, x + r.von(-a, a) * 0.6, y + r.von(-b, b) * 0.6, 0, r.von(6, 14), 1, r() < 0.5 ? '#a8b4b8' : '#36435a', r, 0.7);
    });
  });

  // Wasser
  const wasser = mask((x, y) => nass[y][x], { seed: 12, wild: 7, weit: 1 });
  saum(wasser, '#1d211d', 9);
  imClip(wasser, () => {
    g.fillStyle = F.wasser[0]; g.fillRect(...f);
    zellen(f, 4.4, 32, (x, y, r) => strich(g, x, y, r.von(-0.04, 0.04), r.von(12, 25), r.von(1.7, 3), stufen([F.wasser[3], F.wasser[0], F.wasser[1], F.wasser[2]], rauschen(x / 50, y / 8, 31) * 1.35 - 0.2), r));
    zellen(f, 14, 33, (x, y, r) => strich(g, x, y, 0, r.von(5, 18), 0.9, r() < 0.3 ? '#a9b7a6' : '#5f8080', r, 0.5));
    zellen(f, 30, 34, (x, y, r) => { if (r() < 0.5) for (let j = 0; j < 5; j++) strich(g, x + r.von(-6, 6), y + r.von(-2, 2), 0, 4, 2.2, j % 2 ? '#5d6b38' : '#46552f', r, 0.8); });
  });

  const [tx0, ty0, tx1, ty1] = [Math.max(0, Math.floor(f[0] / T) - 2), Math.max(0, Math.floor(f[1] / T) - 2), Math.min(W - 1, Math.ceil((f[0] + f[2]) / T) + 2), Math.min(H - 1, Math.ceil((f[1] + f[3]) / T) + 2)];
  const jede = (tu) => { for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) tu(x, y, rows[y][x], zellZufall(x, y, 77)); };
  const ist = (x, y, a) => artAn(x, y) === a;

  // Planken: Bretter quer zur Laufrichtung, an der Kante ein Schatten auf dem Wasser
  jede((x, y) => { if (ist(x, y, 'P') && !ist(x, y + 1, 'P')) { g.fillStyle = 'rgba(12,14,26,0.55)'; g.fillRect(x * T, (y + 1) * T - 1, T, 6); } });
  jede((x, y, c, r) => {
    if (!ist(x, y, 'P')) return;
    const quer = (ist(x - 1, y, 'P') || ist(x + 1, y, 'P')) && !(ist(x, y - 1, 'P') && ist(x, y + 1, 'P') && !(ist(x - 1, y, 'P') && ist(x + 1, y, 'P')));
    const [px, py] = [x * T, y * T];
    g.fillStyle = '#2a201b'; g.fillRect(px - 0.4, py - 0.4, T + 0.8, T + 0.8);
    for (let i = 0; i < 3; i++) {
      const m = i * 5.4 + 2.7;
      // Ein Brett läuft über mehrere Kacheln: Farbe je Reihe, nicht je Kachel
      const brett = zellZufall(quer ? x * 3 + i : Math.floor((x + (y * 3 + i) * 2) / 5), quer ? Math.floor((y + (x * 3 + i) * 2) / 5) : y * 3 + i, 79);
      const farbe = brett.aus(['#6f5640', '#775d45', '#665040', '#7a644c', '#6c5a48']);
      if (quer) { strich(g, px + m, py + 8 + r.von(-0.8, 0.8), 1.57, 17, 4.6, farbe, r, 1); strich(g, px + m - 1.7, py + 7, 1.57, 12, 0.8, hell(farbe, 0.32), r, 0.6); } else { strich(g, px + 8 + r.von(-0.8, 0.8), py + m, r.von(-0.02, 0.02), 17.4, 4.6, farbe, r, 1); strich(g, px + 7, py + m - 1.7, 0, 13, 0.8, hell(farbe, 0.32), r, 0.6); }
    }
    if (rows[y][x] === '=' && (!ist(x, y - 1, 'P') || !ist(x, y + 1, 'P'))) { const ky = ist(x, y - 1, 'P') ? py + T - 1 : py + 1; zug(g, [px, ky - 6], [px + T, ky - 6], 1.6, '#4a3527', r); zug(g, [px + 3, ky], [px + 3, ky - 8], 1.8, '#4a3527', r); }
  });
  // Gleise am Bahnhof
  jede((x, y, c, r) => {
    if (!gleis(x, y)) return;
    const [px, py] = [x * T, y * T];
    for (let i = 0; i < 9; i++) strich(g, px + r() * T, py + 2 + r() * 13, r.von(-0.5, 0.5), 4, 3, r.aus(['#5c5854', '#726b62', '#48464a']), r);
    for (const i of [3, 11]) { strich(g, px + i, py + 9.5, 1.57, 14, 3.8, '#3d2d23', r, 1); strich(g, px + i - 1, py + 8, 1.57, 10, 0.8, '#836348', r, 0.6); }
  });
  jede((x, y, c, r) => { if (gleis(x, y)) for (const d of [4.5, 13]) { zug(g, [x * T, y * T + d + 1], [x * T + T, y * T + d + 1], 1.4, '#1f1c22', r, 1); zug(g, [x * T, y * T + d], [x * T + T, y * T + d], 1.1, '#a7a29a', r, 1); } });

  // Schatten der Häuser auf dem Boden
  for (const h of dorf.gebaeude) {
    const [l, re, u] = [h.x * T, (h.x + h.w) * T, (h.y + 4) * T];
    if (re + 40 < f[0] || l - 20 > f[0] + f[2] || u + 20 < f[1] || u - 80 > f[1] + f[3]) continue;
    g.save();
    g.filter = `blur(${2.2 * k}px)`;
    g.fillStyle = 'rgba(16,20,40,0.55)';
    g.fill(vieleck([[l + 3, u - 12], [re - 3, u - 30], [re + 17, u - 17], [re + 16, u + 3], [l + 10, u + 7]]));
    g.restore();
    if (h.ortArt !== 'wrack' && h.ortArt !== 'ruine') { const [vx, vy] = [h.vor[0] * T + 8, u + 4]; const r = zellZufall(h.vor[0], h.vor[1], 78); for (let i = 0; i < 7; i++) strich(g, vx + r.von(-7, 7), vy + r.von(-1, 6), r.von(-0.2, 0.2), r.von(5, 9), 3, r.aus(['#8a8173', '#6e675f', '#9c907b']), r, 0.8); }
  }

  // Niedriges, von hinten nach vorn
  jede((x, y, c, r) => {
    const [px, py] = [x * T + 8, (y + 1) * T];
    const fl = flaeche[y][x];
    if (c === 'G') maleGrab(g, px, py - 2, r);
    else if (c === 'U') maleGrube(g, px, py, r, fl?.art === 'torfstich');
    else if (c === 'f') maleZaun(g, x, y, rows, r, fl?.art === 'friedhof');
    else if (c === 'C') maleKiste(g, px, py - 2, r);
    else if (c === 'V') maleFass(g, px, py - 1.5, r);
    else if (c === 'r') maleSchutt(g, px, py, r);
    else if (c === 'K') { schatten(g, px + 2, py - 3, 8, 3); male(g, [[px - 7, py - 3], [px - 4, py - 9], [px + 2, py - 11], [px + 7, py - 5], [px + 5, py - 1], [px - 5, py - 1]], (u, v) => (v < 0.4 ? '#a89d84' : u > 0.6 ? '#5b5960' : '#7d776c'), r, { laenge: 5, dicht: 2.4 }); }
    else if (c === 'Q' && fl?.art !== 'platz') { male(g, [[px - 8.3, py - T], [px + 8.3, py - T], [px + 8.3, py], [px - 8.3, py]], (u, v) => (v < 0.4 ? '#8d877b' : '#5a5860'), r, { laenge: 6, breite: 3.4, streu: 0.08 }); for (const [a, b] of [[0, -8], [-4, -4], [4, -4]]) zug(g, [px + a, py + b - 4], [px + a, py + b + 1], 0.8, '#3a3a44', r, 0.7); zug(g, [px - 8, py - T + 1], [px + 8, py - T + 1], 1.4, '#b7ad97', r, 0.8); }
    else if (c === '~' && !(fl?.brunnen) && hash2(x, y, 51) < 0.3 && [[1, 0], [-1, 0], [0, -1]].some(([dx, dy]) => ist(x + dx, y + dy, 'g'))) maleSchilf(g, px + r.von(-3, 3), py - r.von(1, 6), r);
    else if (c === 'g' && !fl) maleWildwuchs(g, x, y, px, py, r, rows, geb[y][x]?.bodenArt);
    else if (fl?.art === 'feld' && c === 'g') for (let i = 0; i < 6; i++) { const [a, b] = [px - 7 + i * 2.8, py - 5 + r.von(-1.5, 1.5)]; strich(g, a, b, -1.57 + r.von(-0.25, 0.25), r.von(6, 10), 1.5, r.aus(['#9a8440', '#b39a4e', '#6f6d38', '#86803f']), r); }
    if (c === 'L' || c === 'Y') schatten(g, px + 2, py - 1, c === 'Y' ? 15 : 6, c === 'Y' ? 4.6 : 2.2);
  });
  for (const fl of dorf.flaechen) if (fl.brunnen) { const [bx, by] = [(fl.brunnen[0] + 2) * T, (fl.brunnen[1] + 3) * T - 3]; if (bx + 60 > f[0] && bx - 60 < f[0] + f[2] && by + 30 > f[1] && by - 90 < f[1] + f[3]) maleBrunnen(g, bx, by, zellZufall(bx, by, 5), fl.id === 'markt'); }

  relief(g, 0.35);
  tonung(g);
  // Rand abschneiden
  const aus = malgrund([0, 0, feld[2], feld[3]], k);
  aus.drawImage(g.canvas, -rand, -rand, f[2], f[3]);
  return aus.canvas;
}

function maleGrab(g, x, y, r) {
  schatten(g, x + 2, y, 8, 2.8);
  const form = r();
  if (form < 0.3) { const n = r.von(-1, 1.4); zug(g, [x, y], [x + n, y - 16], 2.8, '#4d3a30', r, 1); zug(g, [x - 5 + n, y - 11], [x + 5.4 + n, y - 11.4], 2.5, '#4d3a30', r, 1); zug(g, [x - 1, y - 1], [x - 0.8 + n, y - 15], 0.8, '#a08567', r); } else {
    const n = r.von(-1.4, 1.4);
    male(g, form < 0.65 ? [[x - 5, y], [x - 4.8 + n, y - 10], [x - 2.6 + n, y - 13.6], [x + 2.6 + n, y - 13.6], [x + 5 + n, y - 10], [x + 5, y]] : [[x - 4.6, y], [x - 5 + n, y - 11], [x + n, y - 15], [x + 4.6 + n, y - 11], [x + 5, y]], (u, v) => (u < 0.3 ? '#b0a994' : v > 0.75 ? '#5b6546' : u > 0.66 ? '#55565f' : '#85827f'), r, { breite: 2.2, laenge: 5, winkel: 1.3, dicht: 2.6 });
    for (let i = 0; i < 3; i++) strich(g, x + n * 0.6, y - 10 + i * 2.4, 0, 4.4, 0.8, '#494850', r, 0.8);
  }
  for (let i = -6; i < 7; i += 2) strich(g, x + i, y, -1.57 + r.von(-0.4, 0.4), 4.4, 1.2, r.aus(F.gras), r);
}
function maleGrube(g, x, y, r, torf) {
  male(g, [[x - 8, y - 2], [x - 7, y - 14], [x + 7, y - 14.6], [x + 8, y - 1], [x, y + 0.6]], '#4a3729', r, { breite: 2.6, laenge: 6, streu: 0.6 });
  male(g, [[x - 5.6, y - 3.4], [x - 5, y - 12], [x + 5.4, y - 12.4], [x + 5.8, y - 3]], (u, v) => (torf && v > 0.5 ? (r() < 0.3 ? '#4d6468' : '#1d2a30') : v < 0.35 ? '#2a1c17' : '#120e10'), r, { breite: 2, laenge: 7, streu: 0.1 });
  if (torf) for (let i = 0; i < 3; i++) { strich(g, x + 6 - i * 4, y - 14.5, 0, 3.6, 2.8, r.aus(['#4a3429', '#3b2a24']), r, 1); strich(g, x + 6 - i * 4, y - 15.6, 0, 3, 0.7, '#8d6a4b', r, 0.7); } else for (let i = 0; i < 6; i++) strich(g, x + r.von(4, 9), y - r.von(2, 10), 0.4, 4, 2.6, r.aus(['#7d5a3e', '#5a4030', '#8a6848']), r);
}
function maleZaun(g, x, y, rows, r, eisen) {
  const [px, py] = [x * T, (y + 1) * T - 3];
  const farbe = eisen ? '#1f1c22' : '#5b4531';
  const rechts = rows[y][x + 1] === 'f';
  const links = rows[y][x - 1] === 'f';
  const hoch = eisen ? 15 : 11;
  const [a, b] = [links ? px : px + 6, rechts ? px + T : px + 10];
  if (rechts || links) {
    schatten(g, px + 8, py + 0.5, 9, 1.8, 0.4);
    for (const h of [hoch * 0.3, hoch * 0.76]) { zug(g, [a, py - h], [b, py - h + (eisen ? 0 : r.von(-0.6, 0.6))], eisen ? 1.2 : 2, farbe, r, 1); if (!eisen) zug(g, [a, py - h - 0.7], [b, py - h - 0.7], 0.6, '#a58a66', r, 0.6); }
    if (eisen) for (let i = a + 1; i < b; i += 4) { strich(g, i, py - hoch / 2, 1.57, hoch + 2, 1.2, farbe, r, 1); strich(g, i - 0.4, py - hoch * 0.7, 1.57, 5, 0.5, '#8d8a86', r, 0.6); }
  }
  if (rows[y + 1]?.[x] === 'f' && !eisen) for (const d of [3, 9]) zug(g, [px + 8, py - d], [px + 8, py - d + T], 1.6, farbe, r, 1);
  if (rows[y + 1]?.[x] === 'f' && eisen) for (let i = 0; i < 4; i++) strich(g, px + 8, py - 7 + i * 4, 1.57, hoch, 1.2, farbe, r, 1);
  if (!eisen) { strich(g, px + 8, py - hoch / 2, 1.57 + r.von(-0.08, 0.08), hoch + 2.5, 2.8, farbe, r, 1); strich(g, px + 7.2, py - hoch / 2 - 1, 1.57, hoch - 2, 0.8, '#a58a66', r, 0.7); }
}
export function maleKiste(g, x, y, r) {
  schatten(g, x + 3, y, 11, 3.2);
  male(g, [[x - 7, y - 12], [x + 7, y - 12], [x + 7, y], [x - 7, y]], (u, v) => (u < 0.2 || v < 0.15 ? '#9d8058' : u > 0.7 ? '#4c3a30' : '#7f5d3e'), r, { breite: 2.2 });
  zug(g, [x - 6, y - 1.6], [x + 6, y - 10.6], 2, '#9d774f', r, 1);
  for (const s of [-6.2, 6.2]) zug(g, [x + s, y - 12], [x + s, y], 1.8, '#5a4130', r);
}
export function maleFass(g, x, y, r) {
  schatten(g, x + 3, y, 9, 3);
  male(g, [[x - 5, y], [x - 6.4, y - 6.6], [x - 5, y - 13], [x + 5, y - 13], [x + 6.4, y - 6.6], [x + 5, y]], (u) => (u < 0.35 ? '#a37a4e' : u > 0.65 ? '#40291f' : '#74523a'), r, { winkel: 1.57, breite: 2 });
  for (const h of [3.4, 9.6]) zug(g, [x - 6, y - h], [x + 6, y - h], 1.3, '#2d2a30', r, 1);
  male(g, [[x - 5, y - 13], [x, y - 15], [x + 5, y - 13], [x, y - 11.2]], '#a5835a', r, { breite: 1.2 });
}
export function maleSchutt(g, x, y, r) {
  schatten(g, x + 1, y - 3, 9, 3);
  for (let i = 0; i < 9; i++) { const [a, b] = [x + r.von(-6, 6), y - 2 - r() * 8 * (1 - i / 14)]; const c = r.aus(['#8a8371', '#6d6962', '#5a5860', '#9b8f76']); strich(g, a, b + 1.2, 0, 5, 1.4, '#2f2e36', r, 0.8); strich(g, a, b, r.von(-0.5, 0.5), r.von(3, 5.4), r.von(2.4, 3.8), c, r, 1); }
}
export function maleSchilf(g, x, y, r) {
  for (let i = 0; i < 15; i++) { const a = x + r.von(-7, 7); const [n, h] = [r.von(-0.25, 0.25), r.von(8, 20)]; strich(g, a + n * h * 0.5, y - h / 2, -1.57 + n, h, 1.2, r.aus(['#5f6a38', '#8b8447', '#3c4a30', '#a89a5a']), r); if (i % 5 === 0) strich(g, a + n * h, y - h, -1.57 + n, 4.4, 2, '#4a2f22', r, 1); }
}
/** Büsche, Beete, Blumen, Pilze, Farn: Kleinzeug auf freier Wiese, meist nah an Häusern. */
function maleWildwuchs(g, x, y, px, py, r, rows, boden) {
  const w = r();
  const nahHaus = [[0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => 'WD#R'.includes(rows[y + dy]?.[x + dx] ?? '~'));
  const gross = rauschen(x / 5, y / 4, 61);
  if (nahHaus && w < 0.1 && 'gRWD#'.includes(rows[y][x - 1])) {
    // Gemüsebeet
    male(g, [[px - 8, py - 11], [px + 8, py - 11], [px + 8, py - 1], [px - 8, py - 1]], '#4b382b', r, { breite: 2.4, streu: 0.1 });
    for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) for (let n = 0; n < 4; n++) strich(g, px - 6 + i * 4 + r.von(-1, 1), py - 8.4 + j * 5 + r.von(-1, 1), r.von(0, 3.1), 2.6, 1.7, r.aus(['#6e8a48', '#8aa05a', '#4f6b3a']), r);
  } else if (nahHaus && w < 0.18) {
    // Holzstoß
    schatten(g, px + 1, py - 2, 8, 2.4);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) { const [a, b] = [px - 5.4 + i * 3.6 + j * 1.8, py - 3.4 - j * 3]; g.fillStyle = '#3d2c22'; kreis(g, a, b, 1.9); g.fillStyle = '#b18f62'; kreis(g, a - 0.2, b - 0.2, 1.3); }
  } else if (gross > 0.62 && w < 0.4) {
    // Busch
    const c = boden === 'moor' || boden === 'wasser' ? ['#4b4b30', '#6d6038', '#3a3f30'] : ['#3f5a3a', '#5c7442', '#2f4634'];
    schatten(g, px + 1, py - 2, 9, 3);
    for (let i = 0; i < 34; i++) { const [a, b] = [r.von(-1, 1), r()]; const [bx, by] = [px + a * 7.6 * (1 - b * 0.4), py - 2 - b * 9]; strich(g, bx, by, r.von(0, 3.1), 3, 2, b > 0.62 && a < 0.3 ? hell(c[1], 0.15) : b < 0.3 ? c[2] : r.aus(c), r); }
    if (w < 0.08) for (let i = 0; i < 5; i++) { g.fillStyle = r.aus(['#b5463a', '#c9a35a']); kreis(g, px + r.von(-6, 6), py - r.von(3, 10), 0.8); }
  } else if (w > 0.965) for (let i = 0; i < 6; i++) { const [a, b] = [px + r.von(-6, 6), py - r.von(2, 12)]; strich(g, a, b + 1.6, 1.57, 3, 0.8, '#55703f', r); g.fillStyle = r.aus(['#d8c9a8', '#b88a9a', '#c9a35a']); kreis(g, a, b, 1); }
}
function maleBrunnen(g, x, y, r, hund) {
  const R = 27;
  const oval = (cy, a, b) => Array.from({ length: 26 }, (_, i) => [x + a * Math.cos(i / 26 * 6.283), cy + b * Math.sin(i / 26 * 6.283)]);
  schatten(g, x + 5, y - 5, R + 11, 14, 0.7);
  male(g, [...oval(y - 12, R, 12).slice(0, 14), [x - R, y - 22], [x + R, y - 22]], (u) => (u < 0.35 ? '#a39a86' : u > 0.7 ? '#4d4e5b' : '#7d7873'), r, { breite: 3.4, laenge: 6 });
  for (let i = 1; i < 13; i++) { const t = i / 13 * Math.PI; strich(g, x - R * Math.cos(t), y - 16 + 12 * Math.sin(t) - 1, 1.57, 8, 0.8, '#3e3e48', r, 0.6); }
  male(g, oval(y - 22, R + 1.4, 12.6), (u) => (u < 0.5 ? '#bdb19a' : '#8a8583'), r, { breite: 2.4, laenge: 7 });
  male(g, oval(y - 21.6, R - 3.8, 9), (u, v) => (v < 0.35 ? '#16242d' : v > 0.7 ? '#5d8083' : '#2c4a54'), r, { breite: 1.4, laenge: 11, streu: 0.05, dicht: 3 });
  male(g, [[x - 4.6, y - 19], [x - 2.8, y - 43], [x + 2.8, y - 43], [x + 4.6, y - 19]], (u) => (u < 0.35 ? '#b3a78f' : u > 0.6 ? '#55545e' : '#827c76'), r, { winkel: 1.57, breite: 1.8 });
  if (!hund) { male(g, [[x - 6, y - 41], [x - 4, y - 48], [x, y - 51], [x + 4, y - 48], [x + 6, y - 41]], (u) => (u < 0.4 ? '#a9a08c' : '#5c5c62'), r, { breite: 1.8, laenge: 5 }); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) strich(g, x + s * (4 + i * 1.6), y - 42 + i * 3.6, 1.57 - s * 0.35, 4.4, 1, '#cbd8d6', r, 0.7); return; }
  male(g, [[x - 6, y - 42], [x - 6, y - 50], [x - 2, y - 53], [x - 1, y - 58], [x + 2, y - 55], [x + 7, y - 53], [x + 7, y - 50.4], [x + 4, y - 49], [x + 4.6, y - 42]], (u) => (u < 0.4 ? '#7f8a7c' : '#3c4a4a'), r, { breite: 1.8, laenge: 5, winkel: 1.2, dicht: 2.6 });
  for (let i = 0; i < 7; i++) strich(g, x + 7.6 + Math.sin(i / 6 * 1.57) * 4, y - 50 + i * 4, 1.57 - 0.5 * (1 - i / 6), 5, 1.2, '#cbd8d6', r, 0.8);
  for (let i = 0; i < 5; i++) strich(g, x + 11 + r.von(-3, 3), y - 21 + r.von(-1, 1), 0, 3.4, 0.8, '#dfe7e0', r);
  hauch(g, x, y - 20, 8, 3, '#dfe7e0', 0.12);
}
