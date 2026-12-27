// Stil 1: Tusche auf altem Papier. Krumme Federlinien, Schraffur statt Schatten, dünne Lavierungen, eine Akzentfarbe (Rot).
import { BILD, LICHTER } from './szene.js';
import { korn, kreis, leinwand, maske, nachtlicht, rauschen, vieleck, zufall } from './werkzeug.js';

const F = { papier: '#ddd0b2', tinte: '#1d1a20', gras: '#a7a67f', weg: '#c9b48c', stein: '#c5b99c', wasser: '#5f7480', holz: '#a98a60', dach: '#6b6f80', dachrot: '#94584a', stroh: '#b59a5f', putz: '#e3d7ba', rot: '#a32a22', ocker: '#d79a35' };

/** Federstrich mit an- und abschwellender Breite entlang einer Linie. */
function feder(g, punkte, w = 0.8, r = Math.random, { farbe = F.tinte, wild = 0.35, spitz = true } = {}) {
  const pfad = [];
  for (let i = 0; i < punkte.length - 1; i++) {
    const [a, b] = [punkte[i], punkte[i + 1]];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5));
    for (let j = i ? 1 : 0; j <= n; j++) {
      const z = (j === 0 || j === n) ? wild * 0.4 : wild;
      pfad.push([a[0] + (b[0] - a[0]) * j / n + (r() - 0.5) * z * 2, a[1] + (b[1] - a[1]) * j / n + (r() - 0.5) * z * 2]);
    }
  }
  const [li, re] = [[], []];
  pfad.forEach((p, i) => {
    const v = pfad[Math.max(0, i - 1)];
    const n = pfad[Math.min(pfad.length - 1, i + 1)];
    const l = Math.hypot(n[0] - v[0], n[1] - v[1]) || 1;
    const t = i / (pfad.length - 1 || 1);
    const br = w * 0.5 * (0.7 + r() * 0.6) * (spitz ? 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, Math.max(0, t * 0.9 + 0.08))) : 1);
    const [nx, ny] = [-(n[1] - v[1]) / l * br, (n[0] - v[0]) / l * br];
    li.push([p[0] + nx, p[1] + ny]);
    re.push([p[0] - nx, p[1] - ny]);
  });
  g.fillStyle = farbe;
  g.fill(vieleck([...li, ...re.reverse()]));
}
const umriss = (g, p, w, r, o) => { for (let i = 0; i < p.length; i++) feder(g, [p[i], p[(i + 1) % p.length]], w, r, { spitz: false, ...o }); };

/** Schraffur in einer Fläche. */
function schraffur(g, form, [x0, y0, x1, y1], r, { winkel = -0.9, abstand = 2.2, w = 0.45, luecke = 0.12, farbe = F.tinte } = {}) {
  g.save();
  g.clip(form);
  const [mx, my, R] = [(x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0) / 2];
  const [c, s] = [Math.cos(winkel), Math.sin(winkel)];
  for (let d = -R; d < R; d += abstand * (0.8 + r() * 0.4)) {
    if (r() < luecke) continue;
    const [a, b] = [-R * (0.8 + r() * 0.2), R * (0.8 + r() * 0.2)];
    feder(g, [[mx + c * a - s * d, my + s * a + c * d], [mx + c * b - s * d, my + s * b + c * d]], w, r, { farbe, wild: 0.2 });
  }
  g.restore();
}

/** Lavierung: Farbe mit Flecken und dunklerem Rand, wie eingetrocknet. */
function lasur(ctx, form, farbe, { deck = 0.8, rand = 0.35, seed = 1, kasten = [0, 0, BILD.w, BILD.h] } = {}) {
  const r = zufall(seed);
  const [x0, y0, x1, y1] = kasten;
  ctx.save();
  ctx.clip(form);
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = deck;
  ctx.fillStyle = farbe;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  const n = Math.ceil((x1 - x0) * (y1 - y0) / 500);
  for (let i = 0; i < n; i++) {
    const [x, y, R] = [r.von(x0, x1), r.von(y0, y1), r.von(6, 26)];
    const v = ctx.createRadialGradient(x, y, 0, x, y, R);
    v.addColorStop(0, farbe); v.addColorStop(0.8, farbe); v.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = deck * r.von(0.05, 0.28);
    ctx.fillStyle = v;
    ctx.fillRect(x - R, y - R, R * 2, R * 2);
  }
  ctx.restore();
  if (rand) {
    ctx.save(); ctx.clip(form); ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = rand; ctx.strokeStyle = farbe; ctx.lineWidth = 2.4; ctx.stroke(form); ctx.restore();
  }
}
/** Lavierter Körper: erst deckend Papier, damit nichts durchscheint. */
function koerper(ctx, p, farbe, seed, o = {}) {
  const form = vieleck(p);
  const xs = p.map((q) => q[0]);
  const ys = p.map((q) => q[1]);
  ctx.fillStyle = o.grund ?? F.papier;
  ctx.fill(form);
  lasur(ctx, form, farbe, { seed, kasten: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], ...o });
  return form;
}
const kastenVon = (p) => [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))];

/** Rand einer Bodenfläche als Tuschelinie: Maske etwas größer in Tinte, dann die Fläche darüber. */
function flaeche(ctx, zeichen, farbe, { seed, linie = 0.7, deck, wild = 3 } = {}) {
  const form = maske(zeichen, { seed, wild });
  if (linie) { ctx.save(); ctx.strokeStyle = F.tinte; ctx.lineWidth = linie * 2; ctx.stroke(form); ctx.restore(); }
  const [c, g] = leinwand(ctx);
  g.fillStyle = F.papier; g.fill(form);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c, 0, 0); ctx.restore();
  lasur(ctx, form, farbe, { seed, deck, rand: 0 });
  return form;
}

function boden(ctx) {
  const r = zufall(3);
  ctx.fillStyle = F.papier;
  ctx.fillRect(0, 0, BILD.w, BILD.h);
  lasur(ctx, vieleck([[0, 0], [BILD.w, 0], [BILD.w, BILD.h], [0, BILD.h]]), F.gras, { seed: 2, deck: 0.7, rand: 0 });
  // Grasbüschel in Nestern
  for (let i = 0; i < 1100; i++) {
    const [x, y] = [r.von(0, BILD.w), r.von(0, BILD.h)];
    if (rauschen(x / 26, y / 26, 4) < 0.56) continue;
    for (let j = -1; j <= 1; j++) feder(ctx, [[x + j * 1.3, y], [x + j * 2.3 + r.von(-0.5, 0.5), y - r.von(2, 4.5)]], 0.5, r);
  }
  flaeche(ctx, 'p', F.weg, { seed: 5, linie: 0.5, wild: 4 });
  const weg = maske('p', { weit: -2, seed: 5 });
  ctx.save(); ctx.clip(weg);
  for (let i = 0; i < 420; i++) { const [x, y] = [r.von(0, BILD.w), r.von(0, BILD.h)]; feder(ctx, [[x, y], [x + r.von(2, 7), y + r.von(-0.4, 0.4)]], 0.4, r); }
  ctx.restore();
  // Pflaster: Steine nur in Nestern ausgezeichnet, der Rest bleibt Papier
  const pf = flaeche(ctx, '.', F.stein, { seed: 8, deck: 0.75, linie: 0.7 });
  ctx.save(); ctx.clip(pf);
  let zeile = 0;
  for (let y = 238; y < 404; y += 5.2, zeile++) for (let x = -6 + (zeile % 2) * 4; x < BILD.w + 6; x += 8.4) {
    const n = rauschen(x / 30, y / 24, 9);
    if (n < 0.4 && r() < 0.86) continue;
    const [w, h] = [r.von(5.6, 7.6), r.von(3.6, 4.6)];
    const [a, b] = [x + r.von(-0.8, 0.8), y + r.von(-0.5, 0.5)];
    const p = [[a + 1, b], [a + w - 1, b + r.von(-0.4, 0.4)], [a + w, b + h * 0.5], [a + w - 1.2, b + h], [a + 1, b + h], [a, b + h * 0.5]];
    if (r() < 0.22) { ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = r() < 0.5 ? '#6c6456' : '#8b7a92'; ctx.fill(vieleck(p)); ctx.restore(); }
    if (n > 0.55) umriss(ctx, p, 0.5, r, { wild: 0.2 }); else feder(ctx, [p[2], p[3], p[4], p[5]], 0.55, r, { wild: 0.2 });
  }
  ctx.restore();
  // Moorwasser: dunkle Lavierung, waagrechte Linien, Uferschraffur
  const w = flaeche(ctx, '~', F.wasser, { seed: 12, deck: 0.95, linie: 1.1, wild: 5 });
  ctx.save(); ctx.clip(w);
  for (let i = 0; i < 430; i++) {
    const [x, y] = [r.von(-10, BILD.w), r.von(495, BILD.h)];
    if (rauschen(x / 40, y / 9, 15) < 0.45) continue;
    feder(ctx, [[x, y], [x + r.von(6, 26), y + r.von(-0.4, 0.4)]], r.von(0.35, 0.8), r, { wild: 0.25 });
  }
  for (let i = 0; i < 60; i++) { const [x, y] = [r.von(0, BILD.w), r.von(500, BILD.h)]; feder(ctx, [[x, y], [x + r.von(5, 16), y]], 0.7, r, { farbe: '#cfd3c4', wild: 0.2 }); }
  ctx.strokeStyle = 'rgba(29,26,32,0.5)'; ctx.lineWidth = 7; ctx.stroke(w);
  ctx.restore();
  // Steg
  const steg = maske('P', { seed: 14, wild: 0, weit: 1 });
  ctx.save(); ctx.translate(0, 3); ctx.fillStyle = F.tinte; ctx.fill(steg); ctx.restore();
  flaeche(ctx, 'P', F.holz, { seed: 14, linie: 0.8, wild: 0.4 });
  ctx.save(); ctx.clip(steg);
  for (let y = 480; y < BILD.h + 4; y += 3.6) feder(ctx, [[140, y + r.von(-0.5, 0.5)], [246, y + r.von(-0.5, 0.5)]], 0.6, r, { spitz: false });
  ctx.restore();
}

const schatten = (ctx, x, y, a, b, r) => schraffur(ctx, (() => { const p = new Path2D(); p.ellipse(x, y, a, b, 0, 0, 7); return p; })(), [x - a, y - b, x + a, y + b], r, { winkel: -0.15, abstand: 1.5, w: 0.6, luecke: 0 });

function fenster(ctx, x, y, w, h, r, nacht, bogen = false) {
  const p = bogen ? [[x, y], [x + w * 0.12, y - h * 0.24], [x + w / 2, y - h * 0.42], [x + w * 0.88, y - h * 0.24], [x + w, y], [x + w, y + h], [x, y + h]] : [[x, y], [x + w, y + 0.4], [x + w - 0.3, y + h], [x + 0.3, y + h]];
  ctx.fillStyle = nacht ? '#ffce63' : '#3a3c48';
  ctx.fill(vieleck(p));
  if (!nacht) { ctx.fillStyle = 'rgba(221,208,178,0.45)'; ctx.fill(vieleck([[x + 1, y + h * 0.6], [x + w * 0.7, y + 0.5], [x + w - 1, y + 0.8], [x + 1, y + h - 0.6]])); }
  umriss(ctx, p, 1.1, r, { wild: 0.15 });
  feder(ctx, [[x + w / 2, y - (bogen ? h * 0.4 : 0)], [x + w / 2, y + h]], 0.7, r, { wild: 0.1, spitz: false });
  feder(ctx, [[x, y + h * 0.45], [x + w, y + h * 0.45]], 0.7, r, { wild: 0.1, spitz: false });
  feder(ctx, [[x - 1.5, y + h + 1], [x + w + 1.5, y + h + 1]], 1.3, r, { spitz: false });
}
function tuer(ctx, x, y, w, h, r, farbe, bogen) {
  const p = bogen ? [[x, y], [x, y - h * 0.7], [x + w * 0.2, y - h * 0.9], [x + w / 2, y - h], [x + w * 0.8, y - h * 0.9], [x + w, y - h * 0.7], [x + w, y]] : [[x, y], [x, y - h], [x + w, y - h], [x + w, y]];
  koerper(ctx, p, farbe, 7, { deck: 1 });
  schraffur(ctx, vieleck(p), kastenVon(p), r, { winkel: Math.PI / 2, abstand: 1.7, w: 0.5, luecke: 0 });
  umriss(ctx, p, 1.2, r, { wild: 0.2 });
  ctx.fillStyle = F.tinte; kreis(ctx, x + w - 2, y - h * 0.45, 0.8);
  koerper(ctx, [[x - 2, y - 0.5], [x + w + 2, y - 0.5], [x + w + 3, y + 2.5], [x - 3, y + 2.5]], F.stein, 5);
  umriss(ctx, [[x - 2, y - 0.5], [x + w + 2, y - 0.5], [x + w + 3, y + 2.5], [x - 3, y + 2.5]], 0.7, r);
}
/** Dachfläche mit Schindeln (bogenförmig) oder Stroh. */
function dach(ctx, p, farbe, r, seed, stroh = false) {
  const form = koerper(ctx, p, farbe, seed, { deck: 0.95 });
  const [x0, y0, x1, y1] = kastenVon(p);
  ctx.save(); ctx.clip(form);
  if (stroh) for (let i = 0; i < (x1 - x0) * 3.4; i++) { const [x, y] = [r.von(x0, x1), r.von(y0 - 4, y1)]; feder(ctx, [[x, y], [x + r.von(-1.5, 1.5), y + r.von(4, 11)]], 0.45, r); }
  else {
    let j = 0;
    for (let y = y0 + 4; y < y1 + 3; y += 4.2, j++) for (let x = x0 - 3 + (j % 2) * 2.4; x < x1; x += 4.8) {
      if (rauschen(x / 17, y / 12, seed) < 0.38 && r() < 0.75) continue;
      feder(ctx, [[x, y - 3], [x + 0.6, y - 0.4], [x + 2.4, y + 0.4], [x + 4.2, y - 0.4], [x + 4.8, y - 3]], 0.55, r, { wild: 0.15 });
    }
  }
  ctx.restore();
  schraffur(ctx, vieleck([[x1 - (x1 - x0) * 0.24, y0], [x1, y0], [x1, y1], [x1 - (x1 - x0) * 0.14, y1]].map(([a, b]) => [a, b])), [x1 - (x1 - x0) * 0.24, y0, x1 - 1, y1], r, { abstand: 1.9, w: 0.5 });
  umriss(ctx, p, 1.4, r, { wild: 0.5 });
  feder(ctx, [[p[p.length - 1][0], p[p.length - 1][1] + 1.2], [p[p.length - 2][0], p[p.length - 2][1] + 1.2]], 1.8, r, { spitz: false });
}
function schornstein(ctx, x, y, r) {
  const p = [[x - 3.5, y], [x - 3, y - 17], [x + 4, y - 17.5], [x + 4, y]];
  koerper(ctx, p, '#8e6a5a', 3);
  schraffur(ctx, vieleck(p), kastenVon(p), r, { winkel: 0, abstand: 2.4, w: 0.45, luecke: 0 });
  umriss(ctx, p, 1, r);
  feder(ctx, [[x - 4.6, y - 17.4], [x + 5.2, y - 17.8]], 2, r, { spitz: false });
  // Rauch als Kringel
  let [a, b] = [x, y - 20];
  for (let i = 0; i < 4; i++) {
    const R = 3 + i * 1.5;
    const pts = [];
    for (let t = 0; t < 6.5; t += 0.5) pts.push([a + Math.cos(t + i) * R * (1 - t / 13), b + Math.sin(t + i) * R * 0.75 * (1 - t / 13)]);
    feder(ctx, pts, 0.65, r, { wild: 0.2 });
    a += 6; b -= 5;
  }
}
function wand(ctx, x0, y0, x1, y1, r, seed, { fachwerk = false, stein = false } = {}) {
  const p = [[x0, y0], [x1, y0], [x1 + 0.5, y1], [x0 - 0.5, y1]];
  const form = koerper(ctx, p, stein ? '#b9b2a2' : F.putz, seed, { deck: 0.7 });
  if (stein) {
    ctx.save(); ctx.clip(form);
    let j = 0;
    for (let y = y0; y < y1; y += 4.4, j++) for (let x = x0 - (j % 2) * 4; x < x1; x += r.von(6, 10)) if (r() < 0.62) feder(ctx, [[x, y], [x, y + 4.2], [x + r.von(3, 7), y + 4.4]], 0.45, r, { wild: 0.2 });
    ctx.restore();
  }
  if (fachwerk) for (const [a, b, c, d] of fachwerk) { feder(ctx, [[a, b], [c, d]], 3, r, { farbe: '#4a3a30', spitz: false }); feder(ctx, [[a + 1.4, b], [c + 1.4, d]], 0.6, r, { spitz: false }); }
  schraffur(ctx, vieleck([[x0, y0], [x1, y0], [x1, y0 + 6], [x0, y0 + 5]]), [x0, y0, x1, y0 + 6], r, { winkel: -1.1, abstand: 1.3, w: 0.6, luecke: 0 });
  schraffur(ctx, vieleck([[x1 - 9, y0], [x1, y0], [x1, y1], [x1 - 6, y1]]), [x1 - 10, y0, x1, y1], r, { abstand: 1.9, w: 0.45 });
  umriss(ctx, p, 1.2, r);
}

function haus(ctx, h, nacht) {
  const r = zufall(h.seed);
  const [l, re, y] = [h.x - h.w / 2, h.x + h.w / 2, h.y];
  schraffur(ctx, vieleck([[re - 2, y - 24], [re + 14, y - 8], [re + 12, y + 3], [l + 4, y + 4], [l + 2, y - 2]]), [l, y - 26, re + 14, y + 4], r, { winkel: -0.5, abstand: 1.7, w: 0.55, luecke: 0 });
  if (h.typ === 'kirche') {
    const m = l + 26;
    dach(ctx, [[m, y - 82], [re - 8, y - 82], [re + 4, y - 38], [m, y - 38]], F.dach, r, 21);
    wand(ctx, m, y - 38, re, y, r, 22, { stein: true });
    for (const x of [m + 30, m + 47, m + 64]) fenster(ctx, x, y - 22, 7, 13, r, nacht, true);
    // Turm
    wand(ctx, l, y - 92, l + 36, y, r, 23, { stein: true });
    dach(ctx, [[l + 18.5, y - 128], [l + 40, y - 90], [l - 4, y - 90]], F.dach, r, 24);
    feder(ctx, [[l + 18.5, y - 128], [l + 18, y - 139]], 1.2, r); feder(ctx, [[l + 14.5, y - 135], [l + 22, y - 135]], 1.2, r);
    fenster(ctx, l + 12.5, y - 73, 11, 14, r, false, true);
    ctx.fillStyle = F.papier; kreis(ctx, l + 18, y - 47, 6.5); umriss(ctx, Array.from({ length: 12 }, (_, i) => [l + 18 + 6.5 * Math.cos(i * 0.524), y - 47 + 6.5 * Math.sin(i * 0.524)]), 1, r, { wild: 0.1 });
    feder(ctx, [[l + 18, y - 47], [l + 18, y - 52]], 0.9, r); feder(ctx, [[l + 18, y - 47], [l + 21, y - 45]], 0.9, r);
    tuer(ctx, l + 9.5, y, 17, 28, r, '#6d4a36', true);
  } else if (h.typ === 'taverne') {
    schornstein(ctx, re - 24, y - 66, r);
    dach(ctx, [[l + 6, y - 76], [re - 8, y - 73], [re + 5, y - 34], [l - 5, y - 35]], F.dachrot, r, 31);
    wand(ctx, l, y - 35, re, y, r, 32, { fachwerk: [[l + 1.5, y - 34, l + 1.5, y], [l + 41, y - 34, l + 41, y], [l + 66, y - 34, l + 66, y], [re - 2, y - 34, re - 2, y], [l, y - 13, l + 41, y - 13], [l + 66, y - 13, re, y - 13], [l + 5, y - 12, l + 12, y], [re - 6, y - 12, re - 14, y]] });
    for (const x of [l + 13, l + 78, l + 98]) fenster(ctx, x, y - 27, 13, 11, r, nacht);
    // Gauben
    for (const x of [l + 26, l + 84]) { koerper(ctx, [[x, y - 62], [x + 16, y - 62], [x + 16, y - 46], [x, y - 46]], F.putz, 4); fenster(ctx, x + 4, y - 58, 8, 9, r, nacht); umriss(ctx, [[x, y - 62], [x + 16, y - 62], [x + 16, y - 46], [x, y - 46]], 0.9, r); dach(ctx, [[x + 8, y - 73], [x + 20, y - 60], [x - 4, y - 60]], F.dachrot, r, 35); }
    tuer(ctx, l + 46, y, 15, 27, r, '#5a3c2c');
    // Schild: der ersoffene Hund
    feder(ctx, [[l + 64, y - 31], [l + 64, y - 41], [l + 76, y - 41]], 1.2, r, { spitz: false });
    const s = [[l + 65, y - 38], [l + 79, y - 38], [l + 79, y - 27], [l + 65, y - 27]];
    koerper(ctx, s, F.ocker, 6); umriss(ctx, s, 1, r);
    feder(ctx, [[l + 67.5, y - 31], [l + 71, y - 33], [l + 75, y - 32], [l + 77, y - 34.5]], 1.8, r); feder(ctx, [[l + 66.5, y - 29.4], [l + 69, y - 30], [l + 72, y - 29.2], [l + 77.5, y - 29.8]], 0.8, r, { farbe: '#38505c' });
  } else if (h.typ === 'laden') {
    schornstein(ctx, re - 14, y - 60, r);
    dach(ctx, [[l + 6, y - 70], [re - 6, y - 72], [re + 4, y - 36], [l - 4, y - 36]], F.dach, r, 41);
    wand(ctx, l, y - 37, re, y, r, 42);
    const g = [[l + 10, y - 36], [l + 47, y - 85], [l + 84, y - 36]];
    koerper(ctx, g, F.putz, 43, { deck: 0.7 });
    for (const [a, b, c, d] of [[l + 47, y - 82, l + 47, y - 37], [l + 28, y - 60, l + 66, y - 60], [l + 30, y - 58, l + 44, y - 38], [l + 64, y - 58, l + 50, y - 38]]) feder(ctx, [[a, b], [c, d]], 2.8, r, { farbe: '#4a3a30', spitz: false });
    fenster(ctx, l + 41, y - 56, 12, 12, r, nacht);
    feder(ctx, [[l + 4, y - 31], [l + 47, y - 88], [l + 90, y - 31]], 3.6, r, { spitz: false, farbe: '#4b4d5c' }); feder(ctx, [[l + 2, y - 30], [l + 47, y - 90], [l + 92, y - 30]], 1.1, r, { spitz: false });
    fenster(ctx, l + 8, y - 25, 34, 17, r, nacht);
    feder(ctx, [[l + 16.5, y - 25], [l + 16.5, y - 8]], 0.6, r); feder(ctx, [[l + 33, y - 25], [l + 33, y - 8]], 0.6, r);
    const m = [];
    for (let i = 0; i <= 8; i++) m.push([l + 4 + i * 5.4, y - 22 + (i % 2) * 2.4]);
    const mk = [[l + 6, y - 33], [l + 45, y - 33], ...m.reverse()];
    koerper(ctx, mk, F.putz, 9); for (let i = 0; i < 4; i++) { ctx.fillStyle = F.rot; ctx.globalAlpha = 0.85; ctx.fill(vieleck([[l + 8 + i * 10, y - 33], [l + 12.6 + i * 10, y - 33], [l + 12 + i * 10.6, y - 21.5], [l + 6.6 + i * 10.6, y - 21.5]])); ctx.globalAlpha = 1; } umriss(ctx, mk, 0.9, r);
    tuer(ctx, l + 56, y, 14, 26, r, '#3f5a56');
    fenster(ctx, l + 77, y - 25, 11, 12, r, nacht);
  } else {
    schornstein(ctx, l + 22, y - 56, r);
    dach(ctx, [[l + 9, y - 62], [l + 40, y - 65], [re - 9, y - 61], [re + 6, y - 24], [l + 46, y - 21], [l - 7, y - 25]], F.stroh, r, 51, true);
    wand(ctx, l + 2, y - 25, re - 2, y, r, 52, { stein: true });
    dach(ctx, [[l + 9, y - 62], [l + 40, y - 65], [re - 9, y - 61], [re + 6, y - 24], [l + 46, y - 21], [l - 7, y - 25]], F.stroh, r, 51, true);
    fenster(ctx, l + 14, y - 17, 11, 10, r, nacht); fenster(ctx, l + 70, y - 17, 11, 10, r, false);
    tuer(ctx, l + 42, y, 13, 21, r, '#5a4a34');
    // Vernageltes Fenster und Pferdeschädel überm Eingang
    feder(ctx, [[l + 67, y - 18], [l + 84, y - 7]], 2.6, r, { farbe: '#8a6c48', spitz: false }); feder(ctx, [[l + 67, y - 8], [l + 84, y - 17]], 2.6, r, { farbe: '#9a7a52', spitz: false });
  }
}

function ast(ctx, x, y, w, laenge, winkel, tiefe, r) {
  const [x2, y2] = [x + Math.cos(winkel) * laenge, y + Math.sin(winkel) * laenge];
  const [mx, my] = [(x + x2) / 2 + r.von(-2, 2), (y + y2) / 2 + r.von(-2, 2)];
  feder(ctx, [[x, y], [mx, my], [x2, y2]], w, r, { spitz: false, wild: 0.6 });
  if (!tiefe) return;
  for (let i = 0; i < (tiefe > 2 ? 2 : r() < 0.5 ? 3 : 2); i++) ast(ctx, x2, y2, w * 0.62, laenge * r.von(0.55, 0.82), winkel + r.von(-0.95, 0.95), tiefe - 1, r);
  if (tiefe > 1) ast(ctx, mx, my, w * 0.45, laenge * 0.6, winkel + (r() < 0.5 ? -1 : 1) * r.von(0.7, 1.2), tiefe - 2, r);
}

const LEUTE = {
  ermittler: { mantel: '#7d6546', hut: 'melone', akzent: F.ocker }, witwe: { mantel: '#3b3842', hut: 'schleier', rock: true }, magd: { mantel: '#8d93a0', hut: 'haube', rock: true, schuerze: true },
  wirt: { mantel: '#8a5a48', dick: true, schuerze: true }, wachtmeister: { mantel: '#3d4c66', hut: 'helm', knoepfe: true }, kind: { mantel: '#96745a', klein: true, hut: 'kappe' },
  moormann: { mantel: '#5c6446', hut: 'krempe', laterne: true, bart: true }, dame: { mantel: '#8b3b3b', hut: 'feder', rock: true },
};
function figur(ctx, d, nacht) {
  const r = zufall(d.seed);
  const L = LEUTE[d.wer];
  schatten(ctx, d.x + 3, d.y - 0.5, 8, 2.4, r);
  ctx.save();
  ctx.translate(d.x, d.y);
  const m = L.klein ? 0.72 : 1.06;
  ctx.scale(m * d.blick, m);
  const b = L.dick ? 7.5 : L.rock ? 7.4 : 5.4;
  if (!L.rock) { feder(ctx, [[-2.2, -7], [-2.4, -0.5], [0.4, -0.3]], 2, r, { spitz: false }); feder(ctx, [[2, -7], [2.2, -0.5], [5, -0.3]], 2, r, { spitz: false }); }
  const s = L.rock ? -0.5 : -5.5;
  const p = L.rock ? [[-3, -19], [3, -19], [3.4, -13], [b, s], [0, s + 0.8], [-b, s], [-3.4, -13]] : [[-3.6, -19.4], [3.4, -19.4], [L.dick ? 7 : 4.4, -13], [b, s], [0.6, s + 0.6], [-b, s], [L.dick ? -6 : -4.4, -13]];
  const form = koerper(ctx, p, L.mantel, d.seed, { deck: 1 });
  schraffur(ctx, form, [-8, -20, 0, 0], r, { winkel: 1.35, abstand: 1.35, w: 0.42 });
  if (L.schuerze) { const q = [[-0.5, -14], [3.6, -14], [4.6, s - 0.8], [-0.2, s - 0.4]]; koerper(ctx, q, F.putz, 2); umriss(ctx, q, 0.5, r); }
  umriss(ctx, p, 0.95, r, { wild: 0.25 });
  feder(ctx, [[1, -18.4], [3.2, -13.5], [L.laterne ? 7 : 5, L.laterne ? -12.5 : -9.5]], 1.5, r, { spitz: false });
  if (L.knoepfe) for (let i = 0; i < 3; i++) { ctx.fillStyle = F.ocker; kreis(ctx, 1.2, -17 + i * 3, 0.65); }
  if (L.akzent) { ctx.fillStyle = F.rot; ctx.fill(vieleck([[-3.4, -20], [3.6, -20], [3, -17.8], [-1.6, -17.6], [-3.6, -13], [-5.4, -13.4]])); }
  // Kopf
  const kopf = [[-3, -24], [-2.4, -26.6], [0.8, -27], [3, -25.6], [3.2, -23.6], [4, -22.8], [3, -21.8], [1.6, -19.8], [-1.6, -20]];
  ctx.fillStyle = '#efe0c2'; ctx.fill(vieleck(kopf)); umriss(ctx, kopf, 0.7, r, { wild: 0.12 });
  ctx.fillStyle = F.tinte; kreis(ctx, 1.9, -23.8, 0.55);
  if (L.bart) schraffur(ctx, vieleck([[-1, -22], [3.4, -22], [2, -17.6], [0, -18]]), [-1, -22, 4, -17], r, { winkel: 1.5, abstand: 0.8, w: 0.6, luecke: 0 });
  const H = { melone: [[-5, -25.6], [5, -25.6], [3.4, -27], [2.8, -31], [-2.6, -31], [-3.4, -27]], krempe: [[-7, -25.4], [7, -25.6], [3.4, -27.2], [1.6, -30.4], [-2.4, -30], [-3.2, -27]], helm: [[-4, -24.8], [4.6, -24.8], [3.4, -29.4], [0.6, -32.6], [-2.6, -29.6]], kappe: [[-3.6, -25.4], [5, -25], [2.6, -28], [-2.6, -28]], haube: [[-4, -22], [-4.4, -27], [0, -29.2], [3, -27], [-1.4, -25]], schleier: [[-4.6, -15], [-4.4, -26], [0, -29], [3.4, -27], [-0.6, -25], [-1.4, -17]], feder: [[-6, -25.4], [6, -26.4], [2.6, -28], [1, -30.6], [-3, -30]] }[L.hut];
  if (H) { ctx.fillStyle = { haube: '#efe6d0', feder: '#6b2426' }[L.hut] ?? '#25222a'; ctx.fill(vieleck(H)); umriss(ctx, H, 0.8, r, { wild: 0.15 }); } else feder(ctx, [[-3, -23], [-2.6, -27], [1, -27.4]], 1.4, r);
  if (L.hut === 'feder') feder(ctx, [[-2, -30], [-6, -33], [-9, -30]], 1.4, r, { farbe: F.rot });
  if (L.laterne) { ctx.fillStyle = nacht ? '#ffd977' : F.ocker; ctx.fillRect(5.6, -12, 3.4, 4.6); umriss(ctx, [[5.6, -12], [9, -12], [9, -7.4], [5.6, -7.4]], 0.8, r, { wild: 0.1 }); feder(ctx, [[-6, -23], [-4.6, 0.6]], 1.1, r); }
  ctx.restore();
}

const ZEICHNE = {
  haus, figur,
  baum(ctx, d) { const r = zufall(d.seed); schatten(ctx, d.x + 5, d.y, 13, 3.4, r); ast(ctx, d.x, d.y + 1, 7, d.hoch * 0.34, -1.6, 4, r); for (const s of [-5, 5]) feder(ctx, [[d.x + s * 0.3, d.y - 5], [d.x + s, d.y + 2]], 3, r); },
  grab(ctx, d) {
    const r = zufall(d.seed);
    const { x, y } = d;
    if (d.frisch) { const p = [[x - 8, y + 2], [x - 5, y - 1], [x + 5, y - 1], [x + 8, y + 3], [x + 5, y + 8], [x - 6, y + 8]]; koerper(ctx, p, '#6e5138', 3, { deck: 1 }); schraffur(ctx, vieleck(p), kastenVon(p), r, { winkel: 0.3, abstand: 1.4 }); umriss(ctx, p, 0.9, r); }
    if (d.form === 2) { feder(ctx, [[x, y], [x + 0.6, y - 18]], 2.6, r, { spitz: false }); feder(ctx, [[x - 5, y - 12.4], [x + 6, y - 13]], 2.4, r, { spitz: false }); if (d.frisch) { ctx.fillStyle = F.rot; for (const [a, b] of [[-2, 0], [2, 1], [0, 2.6]]) kreis(ctx, x + a, y + b, 1.3); } } else {
      const n = d.form ? 1.2 : -1;
      const p = d.form ? [[x - 5.5, y], [x - 5 + n, y - 13], [x - 2 + n, y - 16], [x + 2 + n, y - 16], [x + 5 + n, y - 13], [x + 5.5, y]] : [[x - 5, y], [x - 5 + n, y - 14], [x + n, y - 18], [x + 5 + n, y - 13.4], [x + 5, y]];
      koerper(ctx, p, '#a8a59c', d.seed); schraffur(ctx, vieleck([[x + 1, y - 18], [x + 7, y - 18], [x + 6, y], [x + 2, y]]), [x, y - 14, x + 5, y], r, { abstand: 1.4 }); umriss(ctx, p, 1.1, r);
      for (let i = 0; i < 3; i++) feder(ctx, [[x - 2.4 + n, y - 11 + i * 2.4], [x + 2 + n, y - 11 + i * 2.4]], 0.5, r);
    }
    for (let i = -6; i < 7; i += 3) feder(ctx, [[x + i, y + 1], [x + i + r.von(-1, 1), y - 3]], 0.5, r);
  },
  zaun(ctx, d) { const r = zufall(d.seed); for (const h of [4, 11]) feder(ctx, [[d.x - d.w / 2, d.y - h], [d.x + d.w / 2, d.y - h]], 1.1, r, { spitz: false }); for (let x = -d.w / 2; x < d.w / 2; x += 4.6) { const n = r.von(-0.7, 0.7); feder(ctx, [[d.x + x, d.y], [d.x + x + n, d.y - 15]], 1, r, { spitz: false }); ctx.fillStyle = F.tinte; ctx.fill(vieleck([[d.x + x + n - 1.2, d.y - 14.4], [d.x + x + n, d.y - 18], [d.x + x + n + 1.2, d.y - 14.4]])); } },
  lampe(ctx, d, nacht) {
    const r = zufall(d.seed);
    const { x, y } = d;
    schatten(ctx, x + 2, y, 5, 1.6, r);
    feder(ctx, [[x, y], [x, y - 33]], 1.9, r, { spitz: false, wild: 0.2 }); feder(ctx, [[x - 3, y], [x + 3, y]], 2.4, r); feder(ctx, [[x - 4, y - 28], [x + 4, y - 28]], 1, r);
    const p = [[x - 2.6, y - 33], [x + 2.6, y - 33], [x + 4.2, y - 42], [x - 4.2, y - 42]];
    ctx.fillStyle = nacht ? '#ffe28a' : '#e6c67c'; ctx.fill(vieleck(p)); umriss(ctx, p, 1, r, { wild: 0.1 });
    ctx.fillStyle = F.tinte; ctx.fill(vieleck([[x - 5.4, y - 42], [x + 5.4, y - 42], [x + 1.4, y - 46.4], [x, y - 49], [x - 1.4, y - 46.4]]));
  },
  brunnen(ctx, d) {
    const r = zufall(d.seed);
    const { x, y, r: R } = d;
    const oval = (cx, cy, a, b, n = 22) => Array.from({ length: n }, (_, i) => [cx + a * Math.cos(i / n * 6.283), cy + b * Math.sin(i / n * 6.283)]);
    schatten(ctx, x + 6, y - 5, R + 6, 11, r);
    const p = [...oval(x, y - 10, R, 10).slice(0, 12), [x - R, y - 20], ...oval(x, y - 20, R, 10).slice(12), [x + R, y - 20]];
    koerper(ctx, p, '#b0a794', 4); koerper(ctx, oval(x, y - 20, R, 10), '#c4bba6', 5); koerper(ctx, oval(x, y - 20, R - 4, 7.2), '#4e626c', 6, { deck: 1 });
    for (let i = 0; i < 9; i++) feder(ctx, [[x - 14 + i * 1.5, y - 25 + i * 1.3], [x + 2 + i * 1.4, y - 25 + i * 1.3]], 0.5, r);
    umriss(ctx, oval(x, y - 20, R, 10), 0.9, r, { wild: 0.2 }); umriss(ctx, oval(x, y - 20, R - 4, 7.2), 0.9, r, { wild: 0.2 }); umriss(ctx, p.slice(0, 13), 1.1, r, { wild: 0.2 });
    for (let i = 1; i < 11; i++) { const [a, b] = oval(x, y - 10, R, 10)[i]; feder(ctx, [[a, b], [a, b - 9]], 0.6, r); }
    // Säule mit wasserspeiendem Hund
    const s = [[x - 3.4, y - 18], [x - 2.6, y - 40], [x + 2.6, y - 40], [x + 3.4, y - 18]];
    koerper(ctx, s, '#a59c8a', 7); schraffur(ctx, vieleck(s), kastenVon(s), r, { abstand: 1.5 }); umriss(ctx, s, 1, r);
    const t = [[x - 6, y - 40], [x + 6, y - 40], [x + 4, y - 44], [x + 5, y - 50], [x, y - 54], [x - 5, y - 50], [x - 4, y - 44]];
    koerper(ctx, t, '#a59c8a', 8); umriss(ctx, t, 1, r); ctx.fillStyle = F.tinte; kreis(ctx, x - 1.8, y - 49, 0.8); kreis(ctx, x + 1.8, y - 49, 0.8);
    feder(ctx, [[x, y - 45], [x + 5, y - 42], [x + 8, y - 24]], 0.8, r, { farbe: '#dfe4da' });
  },
  galgen(ctx, d) {
    const r = zufall(d.seed);
    const { x, y } = d;
    schatten(ctx, x + 4, y, 27, 6, r);
    const v = [[x - 23, y - 9], [x + 23, y - 9], [x + 23, y], [x - 23, y]];
    const o = [[x - 21, y - 18], [x + 21, y - 18], [x + 23, y - 9], [x - 23, y - 9]];
    koerper(ctx, v, '#7a5c3e', 3, { deck: 1 }); koerper(ctx, o, F.holz, 4);
    for (let i = -18; i < 22; i += 6) feder(ctx, [[x + i * 0.92, y - 18], [x + i, y - 9], [x + i, y]], 0.6, r);
    umriss(ctx, o, 1, r); umriss(ctx, v, 1.1, r); schraffur(ctx, vieleck(v), kastenVon(v), r, { abstand: 2 });
    const balken = (a, b, c, e) => { feder(ctx, [[a, b], [c, e]], 4.6, r, { spitz: false }); feder(ctx, [[a, b], [c, e]], 2.8, r, { spitz: false, farbe: '#8d6c49' }); };
    balken(x - 14, y - 13, x - 14, y - 74); balken(x - 17, y - 73, x + 14, y - 74); balken(x - 13, y - 60, x - 1, y - 72);
    feder(ctx, [[x + 9, y - 72], [x + 9, y - 52]], 1, r, { spitz: false, farbe: F.rot });
    umriss(ctx, Array.from({ length: 10 }, (_, i) => [x + 9 + 3.4 * Math.cos(i * 0.628), y - 46.5 + 5.4 * Math.sin(i * 0.628)]), 1.2, r, { wild: 0.1, farbe: F.rot });
    // Krähe
    ctx.fillStyle = F.tinte; ctx.fill(vieleck([[x - 8, y - 77], [x - 4, y - 82], [x + 1, y - 84], [x + 5, y - 82.4], [x + 1.4, y - 81], [x - 1, y - 76.6], [x - 5, y - 76]]));
  },
  stand(ctx, d) {
    const r = zufall(d.seed);
    const { x, y } = d;
    schatten(ctx, x + 4, y, 27, 5, r);
    const t = [[x - 21, y - 16], [x + 21, y - 16], [x + 21, y], [x - 21, y]];
    koerper(ctx, t, F.holz, 3); schraffur(ctx, vieleck(t), kastenVon(t), r, { winkel: 1.57, abstand: 5, w: 0.7 }); umriss(ctx, t, 1, r);
    for (let i = 0; i < 13; i++) { const [a, b] = [x - 18 + i * 3, y - 17 - (i % 2) * 2.2]; ctx.fillStyle = [F.rot, F.ocker, '#7d8755'][i % 3]; kreis(ctx, a, b, 2.1); umriss(ctx, Array.from({ length: 7 }, (_, j) => [a + 2.1 * Math.cos(j * 0.9), b + 2.1 * Math.sin(j * 0.9)]), 0.5, r, { wild: 0.05 }); }
    for (const s of [-20, 20]) feder(ctx, [[x + s, y], [x + s, y - 42]], 1.8, r, { spitz: false });
    const u = [];
    for (let i = 0; i <= 10; i++) u.push([x + 26 - i * 5.2, y - 33 + (i % 2) * 3]);
    const p = [[x - 20, y - 50], [x + 20, y - 51], ...u];
    koerper(ctx, p, F.putz, 5); for (let i = 0; i < 5; i++) { ctx.save(); ctx.globalAlpha = 0.8; ctx.fillStyle = '#6d7a62'; ctx.fill(vieleck([[x - 20 + i * 8, y - 50], [x - 16 + i * 8, y - 50], [x - 20.6 + i * 10.4, y - 31], [x - 26 + i * 10.4, y - 32]])); ctx.restore(); } umriss(ctx, p, 1.1, r);
  },
  fass(ctx, d) { const r = zufall(d.seed); const { x, y } = d; const p = [[x - 5, y], [x - 6.4, y - 7], [x - 5, y - 14], [x + 5, y - 14], [x + 6.4, y - 7], [x + 5, y]]; schatten(ctx, x + 3, y, 7, 2, r); koerper(ctx, p, F.holz, 2); schraffur(ctx, vieleck(p), kastenVon(p), r, { winkel: 1.57, abstand: 2.4 }); umriss(ctx, p, 1.1, r); for (const h of [4, 10]) feder(ctx, [[x - 6, y - h], [x + 6, y - h]], 1.3, r, { spitz: false }); },
  kiste(ctx, d) { const r = zufall(d.seed); const { x, y } = d; const p = [[x - 7, y], [x - 7, y - 12], [x + 7, y - 12], [x + 7, y]]; schatten(ctx, x + 3, y, 9, 2, r); koerper(ctx, p, F.holz, 2); umriss(ctx, p, 1.2, r); feder(ctx, [[x - 6, y - 1], [x + 6, y - 11]], 1.2, r); feder(ctx, [[x - 6, y - 11], [x + 6, y - 1]], 1.2, r); },
  torf(ctx, d) { const r = zufall(d.seed); schatten(ctx, d.x + 3, d.y, 13, 3, r); for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - j; i++) { const [x, y] = [d.x - 11 + i * 6 + j * 3, d.y - j * 4]; const p = [[x, y], [x, y - 4], [x + 5.6, y - 4.2], [x + 5.8, y]]; koerper(ctx, p, '#5b4433', i + j, { deck: 1 }); umriss(ctx, p, 0.7, r); } },
  schilf(ctx, d) { const r = zufall(d.seed); for (let i = 0; i < 11; i++) { const x = d.x + r.von(-9, 9); const [n, h] = [r.von(-4, 4), r.von(10, 23)]; feder(ctx, [[x, d.y], [x + n * 0.4, d.y - h * 0.6], [x + n, d.y - h]], 0.8, r); if (r() < 0.45) feder(ctx, [[x + n, d.y - h + 1], [x + n * 1.15, d.y - h - 5]], 2.2, r); } },
  boot(ctx, d) {
    const r = zufall(d.seed);
    const { x, y } = d;
    const p = [[x - 27, y - 9], [x - 18, y - 2], [x + 14, y - 1], [x + 27, y - 10], [x + 14, y - 13], [x - 16, y - 13]];
    schatten(ctx, x, y, 26, 4, r); koerper(ctx, p, F.holz, 3); koerper(ctx, [[x - 21, y - 9], [x - 14, y - 5.6], [x + 12, y - 5], [x + 20, y - 9.6], [x + 12, y - 11.4], [x - 14, y - 11.4]], '#4d3c30', 4, { deck: 1 });
    umriss(ctx, p, 1.2, r); feder(ctx, [[x - 21, y - 9], [x - 14, y - 5.6], [x + 12, y - 5], [x + 20, y - 9.6]], 0.8, r); feder(ctx, [[x + 2, y - 5], [x + 3, y - 12]], 2, r, { farbe: '#a98a60' }); feder(ctx, [[x - 6, y - 8], [x + 32, y - 21]], 1.3, r);
  },
};

/** Nebel als freigelassenes Papier mit ein paar Federschwüngen. */
function nebel(ctx, nacht) {
  const r = zufall(88);
  const ton = nacht ? '150,160,175' : '221,208,178';
  for (let i = 0; i < 26; i++) {
    const [x, y, a] = [r.von(-20, BILD.w), i < 18 ? r.von(495, 585) : r.von(20, 110), r.von(34, 80)];
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.17);
    const v = ctx.createRadialGradient(0, 0, 0, 0, 0, a);
    v.addColorStop(0, `rgba(${ton},0.42)`); v.addColorStop(1, `rgba(${ton},0)`);
    ctx.fillStyle = v; ctx.fillRect(-a, -a, a * 2, a * 2); ctx.restore();
  }
}

export default function tusche(ctx, { nacht, dinge }) {
  boden(ctx);
  for (const d of dinge) ZEICHNE[d.art](ctx, d, nacht);
  nebel(ctx, nacht);
  if (nacht) nachtlicht(ctx, LICHTER, { farbe: 'rgb(66,74,104)', warm: '255,214,138', hof: 0.16, stufen: [[0, 0.95], [0.5, 0.7], [0.62, 0.38], [0.8, 0.2], [1, 0]] });
  korn(ctx, 0.28, 5, 1.4);
  // Vergilbter Rand
  const v = ctx.createRadialGradient(BILD.w / 2, BILD.h / 2, 190, BILD.w / 2, BILD.h / 2, 345);
  v.addColorStop(0, 'rgba(90,60,30,0)'); v.addColorStop(1, nacht ? 'rgba(5,5,14,0.45)' : 'rgba(90,60,30,0.32)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, BILD.w, BILD.h);
}
