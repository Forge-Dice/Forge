// Stil 2: gemalt wie mit Gouache. Keine Umrisse, alles entsteht aus Pinselstrichen; Licht und Schatten tragen das Bild.
import { BILD, LICHTER } from './szene.js';
import { kreis, leinwand, maske, nachtlicht, rauschen, vieleck, zufall } from './werkzeug.js';

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const [p, q] = [rgb(a), rgb(b)]; return `#${p.map((v, i) => Math.round(Math.min(255, Math.max(0, v + (q[i] - v) * t))).toString(16).padStart(2, '0')).join('')}`; };
const hell = (c, t) => mix(c, '#ffe9bd', t); // Licht ist warm
const tief = (c, t) => mix(c, '#141a30', t); // Schatten ist kalt

/** Ein Pinselstrich: mehrere Borsten nebeneinander, jede etwas anders getönt. */
function strich(g, x, y, winkel, laenge, breite, farbe, r, deck = 0.85) {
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
const kasten = (p) => [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))];

/** Fläche ausmalen. farbe: Funktion (u, v, x, y) -> Farbe, u und v laufen von 0 bis 1 über den Kasten. */
function male(g, punkte, farbe, r, { winkel = 0, laenge = 8, breite = 2.4, dicht = 1.7, streu = 0.25, deck = 0.85, form = vieleck(punkte), box = kasten(punkte) } = {}) {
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
function hauch(g, x, y, a, b, farbe, deck) {
  g.save(); g.translate(x, y); g.scale(1, b / a);
  const v = g.createRadialGradient(0, 0, 0, 0, 0, a);
  const [p, q, s] = rgb(farbe);
  v.addColorStop(0, `rgba(${p},${q},${s},${deck})`); v.addColorStop(0.55, `rgba(${p},${q},${s},${deck * 0.7})`); v.addColorStop(1, `rgba(${p},${q},${s},0)`);
  g.fillStyle = v; g.fillRect(-a, -a, a * 2, a * 2); g.restore();
}
const schatten = (g, x, y, a, b, deck = 0.6) => hauch(g, x + a * 0.25, y, a, b, '#12162a', deck);
/** Linie aus kurzen Strichen, für Lichtkanten und Balken. */
function zug(g, a, b, breite, farbe, r, deck = 0.9) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(l / 7));
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; strich(g, a[0] + (b[0] - a[0]) * t + r.von(-0.3, 0.3), a[1] + (b[1] - a[1]) * t + r.von(-0.3, 0.3), Math.atan2(b[1] - a[1], b[0] - a[0]), l / n * 1.35, breite, farbe, r, deck); }
}

const F = { gras: ['#3f4c37', '#55603c', '#6e7145', '#2f4038'], weg: ['#7a6146', '#93774f', '#5d4a3b'], stein: ['#6f6c78', '#858088', '#9b917f', '#565769'], wasser: ['#1c2f38', '#2a4650', '#48686a', '#13212b'], putz: '#bfa983', naturstein: '#8c8781', schiefer: '#46566a', ziegel: '#8f4030', stroh: '#a27c3c', holz: '#6d4c33', dunkel: '#241c1e', balken: '#3a2a26' };

function boden(ctx) {
  const r = zufall(6);
  const ganz = [[-4, -4], [BILD.w + 4, -4], [BILD.w + 4, BILD.h + 4], [-4, BILD.h + 4]];
  const wiese = (u, v, x, y) => { const n = rauschen(x / 34, y / 22, 3) * 0.7 + rauschen(x / 9, y / 7, 5) * 0.3; const c = n < 0.38 ? mix(F.gras[3], F.gras[0], n / 0.38) : n < 0.62 ? mix(F.gras[0], F.gras[1], (n - 0.38) / 0.24) : mix(F.gras[1], F.gras[2], Math.min(1, (n - 0.62) / 0.2)); return c; };
  male(ctx, ganz, wiese, r, { laenge: 13, breite: 4.5, winkel: (x, y) => -0.35 + rauschen(x / 60, y / 60, 8) * 0.9, dicht: 1.6 });
  // Grashalme als kurze senkrechte Tupfer
  for (let i = 0; i < 2600; i++) { const [x, y] = [r.von(0, BILD.w), r.von(0, BILD.h)]; const n = rauschen(x / 20, y / 16, 12); if (n < 0.42) continue; strich(ctx, x, y, -1.57 + r.von(-0.4, 0.4), r.von(3, 6.5), 1.1, hell(wiese(0, 0, x, y), r.von(0, 0.22)), r, 0.7); }
  // Wege: ausgetreten, Rand franst aus
  const rand = (form, farbe, w) => { ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = farbe; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.stroke(form); ctx.restore(); };
  const w = maske('p', { seed: 5, wild: 7, weit: -1 });
  rand(w, '#4c4531', 6);
  male(ctx, ganz, (u, v, x, y) => { const n = rauschen(x / 14, y / 10, 21); return n < 0.5 ? mix(F.weg[2], F.weg[0], n * 2) : mix(F.weg[0], F.weg[1], n * 2 - 1); }, r, { form: w, laenge: 9, breite: 3, dicht: 1.5, streu: 0.5 });
  for (let i = 0; i < 500; i++) { const [x, y] = [r.von(0, BILD.w), r.von(0, 500)]; if (!ctx.isPointInPath(w, x * ctx.getTransform().a, y * ctx.getTransform().a)) continue; strich(ctx, x, y, r.von(-0.3, 0.3), r.von(1.5, 4), 1.2, r() < 0.5 ? '#a98c62' : '#4b3b30', r, 0.7); }
  // Pflaster: jeder Stein ein Tupfer mit Lichtkante
  const pf = maske('.', { seed: 8, wild: 4 });
  rand(pf, '#3c3a35', 5);
  ctx.save(); ctx.clip(pf);
  ctx.fillStyle = '#504e5a'; ctx.fillRect(0, 225, BILD.w, 190);
  for (let y = 236, z = 0; y < 412; y += 5.6, z++) for (let x = -6 + (z % 2) * 4.4; x < BILD.w + 6; x += 8.8) {
    const n = rauschen(x / 38, y / 28, 9) * 0.6 + r() * 0.4;
    const c = n < 0.4 ? mix(F.stein[3], F.stein[0], n / 0.4) : n < 0.7 ? mix(F.stein[0], F.stein[1], (n - 0.4) / 0.3) : mix(F.stein[1], F.stein[2], (n - 0.7) / 0.3);
    const [a, b] = [x + r.von(-0.8, 0.8) + 4, y + r.von(-0.5, 0.5)];
    strich(ctx, a, b, r.von(-0.12, 0.12), r.von(5.6, 7), r.von(4, 5), c, r, 0.95);
    if (r() < 0.6) strich(ctx, a - 0.6, b - 1.5, r.von(-0.15, 0.1), r.von(2.5, 5), 0.9, hell(c, 0.34), r, 0.75);
  }
  // Pfützen, in denen der Himmel liegt
  for (const [x, y, a, b] of [[66, 372, 17, 4.6], [196, 366, 22, 4.4], [104, 266, 13, 3], [250, 300, 14, 4]]) { ctx.save(); ctx.globalAlpha = 0.85; ctx.fillStyle = '#4d5b6c'; kreis(ctx, x, y, a, b); ctx.restore(); for (let i = 0; i < 9; i++) strich(ctx, x + r.von(-a, a) * 0.6, y + r.von(-b, b) * 0.6, 0, r.von(6, 14), 1, r() < 0.5 ? '#a8b4b8' : '#36435a', r, 0.7); }
  ctx.restore();
  // Moorwasser
  const wa = maske('~', { seed: 12, wild: 8, weit: 2 });
  rand(wa, '#1d211d', 9);
  male(ctx, ganz, (u, v, x, y) => { const n = rauschen(x / 50, y / 8, 31); return n < 0.45 ? mix(F.wasser[3], F.wasser[0], n / 0.45) : n < 0.7 ? mix(F.wasser[0], F.wasser[1], (n - 0.45) / 0.25) : mix(F.wasser[1], F.wasser[2], Math.min(1, (n - 0.7) / 0.2)); }, r, { form: wa, box: [-4, 490, BILD.w + 4, BILD.h + 4], laenge: 19, breite: 2.3, streu: 0.04, dicht: 2.2 });
  ctx.save(); ctx.clip(wa);
  for (let i = 0; i < 90; i++) { const [x, y] = [r.von(0, BILD.w), r.von(505, BILD.h)]; strich(ctx, x, y, 0, r.von(5, 18), 0.9, r() < 0.3 ? '#a9b7a6' : '#5f8080', r, 0.55); }
  for (let i = 0; i < 26; i++) { const [x, y] = [r.von(0, BILD.w), r.von(515, BILD.h)]; for (let j = 0; j < 4; j++) strich(ctx, x + r.von(-6, 6), y + r.von(-2, 2), 0, 4, 2.2, j % 2 ? '#5d6b38' : '#46552f', r, 0.8); }
  ctx.restore();
  // Steg
  schatten(ctx, 142, 540, 26, 56, 0.45);
  for (let y = 481; y < 592; y += 5.6) { const c = r.aus(['#77593d', '#8b6b48', '#664a35', '#7d6650']); strich(ctx, 144 + r.von(-1, 1), y + 3.4, 0, 33, 1.6, '#1b1613', r); strich(ctx, 144 + r.von(-1.4, 1.4), y + 1, r.von(-0.03, 0.03), 32, 4.6, c, r, 1); strich(ctx, 142, y - 0.9, 0, 24, 0.9, hell(c, 0.35), r, 0.7); }
  for (let x = 163; x < 224; x += 5.8) { const [ym, l] = x < 190 ? [568.5, 16] : [577, 32]; const c = r.aus(['#77593d', '#8b6b48', '#664a35']); strich(ctx, x + 3, ym + 1, 1.57, l, 1.6, '#1b1613', r); strich(ctx, x, ym, 1.57, l, 4.8, c, r, 1); strich(ctx, x - 1.6, ym - 1, 1.57, l * 0.7, 0.8, hell(c, 0.3), r, 0.6); }
}

function fenster(ctx, x, y, w, h, r, an, bogen = false) {
  const p = bogen ? [[x, y + h], [x, y], [x + w * 0.2, y - w * 0.4], [x + w / 2, y - w * 0.65], [x + w * 0.8, y - w * 0.4], [x + w, y], [x + w, y + h]] : [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  male(ctx, p.map(([a, b]) => [x + w / 2 + (a - x - w / 2) * 1.22, y + h / 2 + (b - y - h / 2) * 1.15]), '#3b2e2a', r, { breite: 1.5, laenge: 6 });
  male(ctx, p, an ? (u, v) => (v < 0.55 ? mix('#ffd57a', '#fff0b8', r() * 0.8) : mix('#f0963c', '#ffc863', r())) : (u, v) => (u + v < 0.8 ? '#8295a0' : r() < 0.4 ? '#2b3846' : '#42535f'), r, { winkel: 1.2, breite: 1.6, laenge: 5, dicht: 2.4 });
  zug(ctx, [x + w / 2, y - (bogen ? w * 0.5 : 0)], [x + w / 2, y + h], 0.9, '#30262a', r); zug(ctx, [x, y + h * 0.45], [x + w, y + h * 0.45], 0.9, '#30262a', r);
  zug(ctx, [x - 2, y + h + 1.4], [x + w + 2, y + h + 1.4], 1.7, '#a8977b', r);
}
function tuer(ctx, x, y, w, h, r, farbe, bogen) {
  const p = bogen ? [[x, y], [x, y - h * 0.65], [x + w * 0.2, y - h * 0.9], [x + w / 2, y - h], [x + w * 0.8, y - h * 0.9], [x + w, y - h * 0.65], [x + w, y]] : [[x, y], [x, y - h], [x + w, y - h], [x + w, y]];
  male(ctx, p.map(([a, b]) => [x + w / 2 + (a - x - w / 2) * 1.25, y + (b - y) * 1.08]), '#2c2322', r, { breite: 2 });
  male(ctx, p, (u, v) => tief(farbe, v < 0.2 ? 0.4 : u > 0.75 ? 0.3 : 0.05), r, { winkel: 1.57, breite: 2.3, laenge: 12 });
  zug(ctx, [x + 1, y - h * 0.8], [x + 1, y - 2], 0.8, hell(farbe, 0.3), r, 0.7);
  ctx.fillStyle = '#d9b25c'; kreis(ctx, x + w - 2.6, y - h * 0.45, 0.9);
  male(ctx, [[x - 3, y - 0.5], [x + w + 3, y - 0.5], [x + w + 4, y + 2.8], [x - 4, y + 2.8]], (u, v) => (v < 0.4 ? '#a59c8d' : '#6a6468'), r, { breite: 1.4 });
}
/** Dach: Strichreihen, oben hell, unten im Schatten, Moosflecken. */
function dach(ctx, p, farbe, r, { stroh = false, seed = 1 } = {}) {
  const [x0, y0, x1, y1] = kasten(p);
  const ton = (u, v, x, y) => { let c = v < 0.35 ? hell(farbe, 0.2 * (1 - v / 0.35)) : tief(farbe, (v - 0.35) * 0.35); if (u > 0.72) c = tief(c, (u - 0.72) * 1.2); if (rauschen(x / 11, y / 8, seed) > 0.72) c = mix(c, '#66703a', 0.55); return c; };
  male(ctx, p, ton, r, stroh ? { winkel: 1.5, laenge: 13, breite: 2.4, dicht: 2.4, streu: 0.16 } : { winkel: 0, laenge: 7, breite: 3, dicht: 1.3, streu: 0.06 });
  ctx.save(); ctx.clip(vieleck(p));
  if (!stroh) for (let y = y0 + 3, z = 0; y < y1; y += 4.4, z++) for (let x = x0 + (z % 2) * 2.6; x < x1; x += 5.2) { const c = ton((x - x0) / (x1 - x0), (y - y0) / (y1 - y0), x, y); strich(ctx, x, y + 1.6, 0, 4.6, 0.9, tief(c, 0.5), r, 0.75); if (r() < 0.62) strich(ctx, x + r.von(-0.5, 0.5), y, r.von(-0.1, 0.1), 4, 2, hell(c, r.von(0, 0.2)), r, 0.8); }
  ctx.restore();
  zug(ctx, p[0], p[1], 1.8, hell(farbe, 0.45), r);
  zug(ctx, p[0], p[p.length - 1], 1.3, hell(farbe, 0.25), r, 0.7);
  zug(ctx, [p[p.length - 1][0], p[p.length - 1][1] - 0.6], [p[2][0], p[2][1] - 0.6], 1.6, tief(farbe, 0.6), r);
}
function wand(ctx, x0, y0, x1, y1, r, farbe, stein) {
  const f = (u, v) => { let c = u < 0.5 ? hell(farbe, 0.18 * (1 - u * 2)) : tief(farbe, (u - 0.5) * 0.45); if ((y1 - y0) * v < 7) c = tief(c, 0.45); if (v > 0.8) c = mix(c, '#56603f', 0.35); return c; };
  male(ctx, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], f, r, stein ? { laenge: 6, breite: 3.4, streu: 0.12, dicht: 1.5 } : { laenge: 8, breite: 3.6, winkel: 0.5, streu: 0.8, dicht: 1.6 });
  if (stein) for (let i = 0; i < (x1 - x0) * (y1 - y0) / 26; i++) { const [u, v] = [r(), r()]; const [x, y] = [x0 + 3 + (x1 - x0 - 6) * u, y0 + 4 + (y1 - y0 - 6) * v]; const c = f(u, v); strich(ctx, x, y + 1.4, 0, 6, 0.8, tief(c, 0.5), r, 0.7); strich(ctx, x, y, r.von(-0.05, 0.05), 5, 2.4, r() < 0.5 ? hell(c, 0.18) : mix(c, '#7c6f86', 0.3), r, 0.85); }
  zug(ctx, [x0 + 0.6, y0 + 4], [x0 + 0.6, y1], 1.1, hell(farbe, 0.4), r, 0.8);
  for (let x = x0; x < x1; x += 3) strich(ctx, x, y1 + r.von(-1, 1), -1.4 + r.von(-0.4, 0.4), 4.5, 1.2, r.aus(F.gras), r, 0.8);
}
function schornstein(ctx, x, y, r, nacht) {
  male(ctx, [[x - 4, y], [x - 4, y - 18], [x + 4, y - 18], [x + 4, y]], (u) => (u < 0.4 ? '#9a6a52' : '#543a38'), r, { breite: 1.9, laenge: 5 });
  zug(ctx, [x - 5, y - 18.6], [x + 5, y - 18.6], 2.4, '#2c2426', r);
  for (let i = 0; i < 16; i++) hauch(ctx, x + i * 2.4 + r.von(-3, 3), y - 21 - i * 2.1 + r.von(-2, 2), 4 + i * 0.75, 3 + i * 0.6, nacht ? '#7f87a0' : '#d3cfc6', 0.3 * (1 - i / 17));
}

function haus(ctx, h, nacht) {
  const r = zufall(h.seed);
  const [l, re, y] = [h.x - h.w / 2, h.x + h.w / 2, h.y];
  // Schlagschatten nach rechts unten
  ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = '#12162a'; ctx.filter = 'blur(6px)'; ctx.fill(vieleck([[l + 4, y - 6], [re, y - 34], [re + 17, y - 12], [re + 15, y + 6], [l + 8, y + 7]])); ctx.restore();
  if (h.typ === 'kirche') {
    const m = l + 24;
    wand(ctx, m, y - 40, re, y, r, F.naturstein, true);
    dach(ctx, [[m, y - 86], [re - 9, y - 85], [re + 5, y - 37], [m, y - 37]], F.schiefer, r, { seed: 2 });
    for (const x of [m + 31, m + 48, m + 65]) fenster(ctx, x, y - 21, 7, 13, r, nacht, true);
    for (const x of [m + 24, m + 42.5, m + 59.5, m + 76]) male(ctx, [[x, y - 30], [x + 3, y - 30], [x + 5, y], [x - 1, y]], (u) => (u < 0.5 ? '#a39b8c' : '#5f5e68'), r, { breite: 1.6, winkel: 1.57 });
    wand(ctx, l, y - 94, l + 36, y, r, mix(F.naturstein, '#a99b80', 0.4), true);
    dach(ctx, [[l + 17.6, y - 134], [l + 18.6, y - 134], [l + 40, y - 91], [l - 4, y - 91]], F.schiefer, r, { seed: 3 });
    zug(ctx, [l + 18, y - 133], [l + 18, y - 145], 1.3, '#8c7440', r); zug(ctx, [l + 14.6, y - 140.5], [l + 21.6, y - 140.5], 1.2, '#8c7440', r);
    fenster(ctx, l + 13, y - 74, 10, 13, r, false, true);
    ctx.fillStyle = '#3b3029'; kreis(ctx, l + 18, y - 46, 7.6); ctx.fillStyle = nacht ? '#ffe5a0' : '#d8cba8'; kreis(ctx, l + 18, y - 46, 6); ctx.fillStyle = 'rgba(80,60,40,0.3)'; kreis(ctx, l + 19.4, y - 45, 4.4);
    zug(ctx, [l + 18, y - 46], [l + 18, y - 51], 0.9, '#241c1e', r); zug(ctx, [l + 18, y - 46], [l + 21, y - 44], 0.9, '#241c1e', r);
    tuer(ctx, l + 9.5, y, 17, 28, r, '#5d3a28', true);
  } else if (h.typ === 'taverne') {
    schornstein(ctx, re - 25, y - 66, r, nacht);
    wand(ctx, l, y - 38, re, y, r, F.putz);
    for (const [a, b] of [[[l + 2, y - 36], [l + 2, y]], [[l + 41, y - 36], [l + 41, y]], [[l + 66, y - 36], [l + 66, y]], [[re - 2, y - 36], [re - 2, y]], [[l, y - 11], [l + 41, y - 11]], [[l + 66, y - 11], [re, y - 11]], [[l + 5, y - 10], [l + 14, y]], [[re - 6, y - 10], [re - 15, y]]]) { zug(ctx, a, b, 3.2, F.balken, r, 1); zug(ctx, [a[0] - 1, a[1] - 0.8], [b[0] - 1, b[1] - 0.8], 0.7, '#7c5d48', r, 0.6); }
    dach(ctx, [[l + 8, y - 79], [re - 9, y - 77], [re + 6, y - 34], [l - 6, y - 35]], F.ziegel, r, { seed: 4 });
    for (const x of [l + 13, l + 78, l + 99]) fenster(ctx, x, y - 27, 12, 11, r, nacht);
    for (const x of [l + 23, l + 83]) { wand(ctx, x, y - 62, x + 17, y - 46, r, tief(F.putz, 0.1)); fenster(ctx, x + 4.5, y - 58, 8, 9, r, nacht); dach(ctx, [[x + 8, y - 76], [x + 9.4, y - 76], [x + 22, y - 60], [x - 4, y - 60]], F.ziegel, r, { seed: 5 }); }
    tuer(ctx, l + 46.5, y, 15, 27, r, '#4c5a48');
    zug(ctx, [l + 66, y - 44], [l + 80, y - 44], 1.5, F.dunkel, r);
    male(ctx, [[l + 68, y - 42], [l + 82, y - 42], [l + 82, y - 30], [l + 68, y - 30]], (u, v) => (v < 0.6 ? '#b98f43' : '#3f5f66'), r, { breite: 2 });
    for (const [a, b, w] of [[72, 36, 2.6], [76, 36, 2.4], [79, 38.4, 1.9]]) strich(ctx, l + a, y - b, 0, 4, w, F.dunkel, r);
  } else if (h.typ === 'laden') {
    schornstein(ctx, re - 13, y - 60, r, nacht);
    wand(ctx, l, y - 39, re, y, r, mix(F.putz, '#8f9a8a', 0.4));
    dach(ctx, [[l + 6, y - 76], [re - 6, y - 76], [re + 5, y - 35], [l - 5, y - 35]], '#54505e', r, { seed: 6 });
    male(ctx, [[l + 9, y - 36], [l + 40, y - 88], [l + 71, y - 36]], (u) => (u < 0.5 ? hell(F.putz, 0.14) : tief(F.putz, 0.18)), r, { winkel: 0.6, streu: 0.8, breite: 3.4 });
    for (const [a, b] of [[[l + 40, y - 84], [l + 40, y - 37]], [[l + 24, y - 58], [l + 56, y - 58]], [[l + 11, y - 37], [l + 70, y - 37]]]) zug(ctx, a, b, 2.8, F.balken, r, 1);
    fenster(ctx, l + 34.5, y - 55, 11, 12, r, nacht);
    zug(ctx, [l + 3, y - 31], [l + 40, y - 91], 5, '#5d5a69', r, 1); zug(ctx, [l + 77, y - 31], [l + 40, y - 91], 5, '#373745', r, 1); zug(ctx, [l + 1.5, y - 33], [l + 39, y - 94], 1.3, '#aaa496', r);
    fenster(ctx, l + 9, y - 25, 34, 17, r, nacht); for (const x of [l + 17.5, l + 34.5]) zug(ctx, [x, y - 25], [x, y - 8], 0.9, '#30262a', r);
    for (const x of [14, 22, 30, 38]) strich(ctx, l + x, y - 11, 1.57, 5, 3, nacht ? '#8c4d22' : '#1d2530', r);
    for (let i = 0; i < 8; i++) male(ctx, [[l + 7 + i * 4.8, y - 35], [l + 11.8 + i * 4.8, y - 35], [l + 11.2 + i * 5.2, y - 22 + (i % 2)], [l + 6 + i * 5.2, y - 22 + (i % 2)]], (u, v) => tief(i % 2 ? '#d3c3a0' : '#9c3a30', v * 0.35), r, { winkel: 1.57, breite: 2 });
    tuer(ctx, l + 57, y, 14, 26, r, '#3d5d5c'); fenster(ctx, l + 79, y - 25, 10, 12, r, nacht);
  } else {
    schornstein(ctx, l + 22, y - 54, r, nacht);
    wand(ctx, l + 3, y - 28, re - 3, y, r, '#8f8674', true);
    fenster(ctx, l + 15, y - 17, 10, 10, r, nacht); fenster(ctx, l + 71, y - 17, 10, 10, r, false);
    zug(ctx, [l + 67, y - 18], [l + 85, y - 7], 2.8, '#7d5f42', r, 1); zug(ctx, [l + 67, y - 7], [l + 85, y - 17], 2.8, '#8e6e4c', r, 1);
    tuer(ctx, l + 41, y, 13, 21, r, '#5b4430');
    dach(ctx, [[l + 12, y - 63], [re - 12, y - 64], [re + 7, y - 24], [re - 20, y - 21], [l + 48, y - 23], [l + 20, y - 20], [l - 8, y - 24]], F.stroh, r, { stroh: true, seed: 7 });
    for (let x = l - 6; x < re + 6; x += 1.7) strich(ctx, x, y - 22 + r.von(-1.5, 2), 1.5 + r.von(-0.2, 0.2), 6, 1.2, r.aus(['#5d4524', '#8b6930', '#3e3020', '#b58f4c']), r);
  }
}

const LEUTE = {
  ermittler: { mantel: '#8a6a3e', hut: 'hut', schal: 1 }, witwe: { mantel: '#26242e', hut: 'schleier', rock: 1 }, magd: { mantel: '#5f7486', hut: 'haube', rock: 1, schuerze: 1 }, wirt: { mantel: '#7a4a38', dick: 1, schuerze: 1 },
  wachtmeister: { mantel: '#2c3b5c', hut: 'helm', knoepfe: 1 }, kind: { mantel: '#8a5b3e', klein: 1, hut: 'kappe' }, moormann: { mantel: '#4c5638', hut: 'krempe', laterne: 1, bart: 1 }, dame: { mantel: '#8e2f30', hut: 'feder', rock: 1 },
};
function figur(ctx, d) {
  const r = zufall(d.seed);
  const L = LEUTE[d.wer];
  schatten(ctx, d.x + 1, d.y - 0.5, 9, 3.2, 0.75);
  ctx.save();
  ctx.translate(d.x, d.y);
  const m = L.klein ? 0.72 : 1.06;
  ctx.scale(m, m);
  // Licht kommt immer von links, deshalb spiegelt nur die Form, nicht der Ton
  const s = d.blick;
  const M = L.mantel;
  const sp = (p) => p.map(([a, b]) => [a * s, b]);
  if (!L.rock) for (const x of [-2.4, 2.2]) { strich(ctx, x, -4, 1.57, 8, 2.8, '#25212a', r, 1); strich(ctx, x + s * 0.9, -0.6, 0, 3.6, 1.9, '#17141a', r, 1); }
  const b = L.dick ? 7.4 : L.rock ? 7.2 : 5.6;
  const u0 = L.rock ? -0.4 : -5;
  const ton = (u, v) => (u < 0.3 ? hell(M, 0.24) : u > 0.62 ? tief(M, 0.42) : tief(M, v * 0.12));
  male(ctx, sp(L.rock ? [[-3.2, -19], [3, -19], [3.4, -13], [b, u0], [-b, u0], [-3.6, -13]] : [[-3.6, -19.6], [3.6, -19.6], [L.dick ? 7.6 : 4.8, -13], [b, u0], [-b, u0 - 0.4], [L.dick ? -7 : -4.8, -13]]), ton, r, { winkel: 1.5, laenge: 8, breite: 2, dicht: 3.4, streu: 0.16, deck: 1 });
  if (L.schuerze) male(ctx, sp([[0, -14], [3.6, -14], [b - 2.4, u0 - 1], [0.2, u0 - 1]]), (u) => (u < 0.6 ? '#cfc3a8' : '#9a917f'), r, { winkel: 1.57, breite: 1.4, dicht: 2.6 });
  zug(ctx, [1.6 * s, -17.6], [(L.laterne ? 7.4 : 4.6) * s, L.laterne ? -12.4 : -9.4], 2.4, s > 0 ? tief(M, 0.3) : hell(M, 0.18), r, 1);
  ctx.fillStyle = '#c99e7a'; kreis(ctx, (L.laterne ? 7.8 : 4.8) * s, L.laterne ? -12 : -8.6, 1.2);
  if (L.knoepfe) { ctx.fillStyle = '#e0b95c'; for (let i = 0; i < 3; i++) kreis(ctx, 0.8 * s, -17 + i * 3, 0.7); zug(ctx, [-4, -10.6], [4, -10.6], 1.1, '#17141a', r); }
  // Kopf
  const haut = '#d8aa84';
  ctx.fillStyle = tief(haut, 0.32); kreis(ctx, 0.4, -23, 3.7, 4.2); ctx.fillStyle = haut; kreis(ctx, -0.3, -23.3, 3.1, 3.8); ctx.fillStyle = hell(haut, 0.4); kreis(ctx, -1.3, -24, 1.5, 1.9);
  ctx.fillStyle = tief(haut, 0.12); kreis(ctx, 3.5 * s, -22.6, 0.9);
  ctx.fillStyle = '#2a1d1e'; kreis(ctx, 1.9 * s, -23.6, 0.6);
  if (L.bart) male(ctx, sp([[-1.6, -21.8], [3.6, -21.8], [2, -16.6], [-0.4, -17]]), '#8a8378', r, { winkel: 1.57, breite: 1, laenge: 3, dicht: 3 });
  if (L.schal) { zug(ctx, [-3.4, -19.4], [3.6, -19.4], 2.3, '#a92c25', r, 1); zug(ctx, [-2.6 * s, -18.6], [-5 * s, -12.4], 2, '#8c211f', r, 1); }
  const D = '#231f29';
  const oben = (p, c = D) => male(ctx, sp(p), (u) => (u < 0.35 ? hell(c, 0.22) : c), r, { breite: 1.3, laenge: 5, dicht: 3, deck: 1 });
  if (L.hut === 'hut') { oben([[-3.6, -26], [-3, -31], [3, -31], [3.6, -26]]); zug(ctx, [-5.8, -26.2], [5.8, -26.2], 1.6, D, r, 1); } else if (L.hut === 'krempe') { oben([[-3.4, -26], [-2, -31], [2.4, -30], [3.4, -26]], '#4a3b2c'); zug(ctx, [-7.4, -25.6], [7.4, -26], 1.7, '#3a2e24', r, 1); } else if (L.hut === 'helm') { oben([[-4.2, -25.4], [-3, -30], [0, -33], [3, -30], [4.4, -25.4]], '#1f2a44'); ctx.fillStyle = '#e0b95c'; kreis(ctx, 1.6 * s, -28, 0.9); } else if (L.hut === 'kappe') oben([[-3.8, -25.4], [-2.8, -28.4], [2.6, -28.4], [5.4, -25.2]], '#4d4238');
  else if (L.hut === 'haube') oben([[-3.6, -20], [-4.8, -25], [-3, -28.6], [2.4, -28.4], [3, -26.4], [-0.6, -25.6], [-1.6, -20]], '#d9cfb8'); else if (L.hut === 'schleier') oben([[-5.4, -13], [-4.6, -25], [-2.6, -28.6], [2.4, -28.4], [3.2, -26.2], [-0.8, -25.4], [-1.8, -15]], '#1a181f'); else if (L.hut === 'feder') { oben([[-3, -26.4], [-2.6, -30], [2.4, -30], [3, -26.4]], '#4a1a22'); zug(ctx, [-6, -26.4], [6, -27], 1.5, '#4a1a22', r, 1); zug(ctx, [-2 * s, -29.6], [-7.4 * s, -33], 1.9, '#d9c9a0', r); } else oben([[-3.6, -22], [-3.8, -26], [-1, -28], [2.6, -27.2], [2.4, -26], [-1.6, -25]], '#4a3226');
  if (L.laterne) { zug(ctx, [-6 * s, -23], [-5 * s, 0], 1.4, '#4b3726', r); ctx.fillStyle = '#251d1b'; ctx.fillRect(7.8 * s - 2.4, -11.6, 4.8, 6.4); ctx.fillStyle = '#ffd87c'; ctx.fillRect(7.8 * s - 1.4, -10.4, 2.8, 4); }
  ctx.restore();
}

function ast(ctx, x, y, w, l, winkel, tiefe, r) {
  let [a, b, wi] = [x, y, winkel];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const br = w * (1 - i / n * 0.55);
    const [c, e] = [a + Math.cos(wi) * l / n, b + Math.sin(wi) * l / n];
    strich(ctx, (a + c) / 2, (b + e) / 2, wi, l / n * 1.4, br, '#2d2527', r, 1);
    if (br > 1.2) strich(ctx, (a + c) / 2 - br * 0.3, (b + e) / 2, wi, l / n * 1.1, br * 0.28, '#8a7763', r, 0.7);
    [a, b] = [c, e]; wi += r.von(-0.28, 0.28);
    if (tiefe && i > 1 && r() < 0.75) ast(ctx, a, b, w * 0.5, l * r.von(0.45, 0.7), wi + (i % 2 ? 1 : -1) * r.von(0.5, 1.1), tiefe - 1, r);
  }
  if (tiefe) ast(ctx, a, b, w * 0.45, l * 0.6, wi + r.von(-0.4, 0.4), tiefe - 1, r);
}

const kiste = (ctx, x0, y0, x1, y1, r, farbe, o = {}) => male(ctx, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], (u, v) => (u < 0.2 || v < 0.15 ? hell(farbe, 0.25) : u > 0.7 ? tief(farbe, 0.35) : farbe), r, { breite: 2.2, ...o });
const ZEICHNE = {
  haus, figur,
  baum(ctx, d) { const r = zufall(d.seed); schatten(ctx, d.x + 4, d.y, 18, 5); ast(ctx, d.x, d.y + 1, 6.4, d.hoch * 0.62, -1.6, 3, r); for (const s of [-1, 1]) zug(ctx, [d.x + s, d.y - 5], [d.x + s * 7, d.y + 2], 2.6, '#2d2527', r, 1); },
  grab(ctx, d) {
    const r = zufall(d.seed);
    const { x, y } = d;
    schatten(ctx, x + 2, y, 9, 3);
    if (d.frisch) { male(ctx, [[x - 10, y + 5], [x - 6, y - 1], [x + 6, y - 1], [x + 10, y + 5], [x + 6, y + 10], [x - 7, y + 10]], (u, v) => (v < 0.4 ? '#7d5a3e' : '#432f28'), r, { breite: 2.4, laenge: 6, streu: 0.6 }); for (const [a, b] of [[-3, 3], [1, 4.4], [4, 2.6]]) strich(ctx, x + a, y + b, 0.4, 1.6, 2.6, '#b5332b', r, 1); }
    if (d.form === 2) { zug(ctx, [x, y], [x + 0.5, y - 19], 3, '#4d3a30', r, 1); zug(ctx, [x - 6, y - 13], [x + 6, y - 13.4], 2.8, '#4d3a30', r, 1); zug(ctx, [x - 1, y - 1], [x - 0.6, y - 18], 0.8, '#a08567', r); } else {
      male(ctx, d.form ? [[x - 5.6, y], [x - 5.4, y - 12], [x - 3, y - 16], [x + 3, y - 16], [x + 5.6, y - 12], [x + 5.6, y]] : [[x - 5, y], [x - 6, y - 14], [x, y - 18.4], [x + 5, y - 13], [x + 5.6, y]], (u, v) => (u < 0.3 ? '#b0a994' : v > 0.75 ? '#5b6546' : u > 0.66 ? '#55565f' : '#85827f'), r, { breite: 2.2, laenge: 5, winkel: 1.3, dicht: 2.6 });
      for (let i = 0; i < 3; i++) strich(ctx, x, y - 12 + i * 2.6, 0, 5, 0.8, '#494850', r, 0.8);
    }
    for (let i = -7; i < 8; i += 1.8) strich(ctx, x + i, y, -1.57 + r.von(-0.4, 0.4), 5, 1.2, r.aus(F.gras), r);
  },
  zaun(ctx, d) { const r = zufall(d.seed); schatten(ctx, d.x, d.y, d.w / 2, 3, 0.4); for (const h of [4.5, 12]) zug(ctx, [d.x - d.w / 2, d.y - h], [d.x + d.w / 2, d.y - h], 1.3, '#1f1c22', r, 1); for (let x = -d.w / 2; x < d.w / 2; x += 5) { strich(ctx, d.x + x, d.y - 8.6, 1.57 + r.von(-0.05, 0.05), 18, 1.4, '#1f1c22', r, 1); strich(ctx, d.x + x - 0.5, d.y - 11, 1.57, 8, 0.5, '#8d8a86', r, 0.6); } },
  lampe(ctx, d, nacht) {
    const r = zufall(d.seed);
    const { x, y } = d;
    schatten(ctx, x + 2, y, 7, 2.4);
    zug(ctx, [x, y], [x, y - 34], 2.2, '#201d24', r, 1); zug(ctx, [x - 0.8, y - 4], [x - 0.8, y - 32], 0.6, '#8f8b84', r, 0.7); zug(ctx, [x - 3, y - 0.4], [x + 3, y - 0.4], 2.6, '#201d24', r, 1); zug(ctx, [x - 4, y - 28], [x + 4, y - 28], 1, '#201d24', r, 1);
    male(ctx, [[x - 2.8, y - 33], [x + 2.8, y - 33], [x + 4.4, y - 42], [x - 4.4, y - 42]], nacht ? () => mix('#ffd070', '#fff6cf', r()) : () => mix('#d9b872', '#8d7b5a', r()), r, { breite: 1.4, laenge: 5, winkel: 1.57, dicht: 3 });
    male(ctx, [[x - 6, y - 41.6], [x + 6, y - 41.6], [x + 1, y - 48.6], [x - 1, y - 48.6]], (u) => (u < 0.4 ? '#4f4a4e' : '#1c191f'), r, { breite: 1.4, laenge: 5, dicht: 3 }); zug(ctx, [x, y - 33], [x, y - 42], 0.6, '#201d24', r);
  },
  brunnen(ctx, d) {
    const r = zufall(d.seed);
    const { x, y, r: R } = d;
    const oval = (cy, a, b) => Array.from({ length: 24 }, (_, i) => [x + a * Math.cos(i / 24 * 6.283), cy + b * Math.sin(i / 24 * 6.283)]);
    schatten(ctx, x + 5, y - 5, R + 11, 13, 0.7);
    male(ctx, [...oval(y - 11, R, 10.5).slice(0, 13), [x - R, y - 21], [x + R, y - 21]], (u, v) => (u < 0.35 ? '#a39a86' : u > 0.7 ? '#4d4e5b' : '#7d7873'), r, { breite: 3.4, laenge: 6 });
    male(ctx, oval(y - 21, R + 1.4, 11), (u) => (u < 0.5 ? '#bdb19a' : '#8a8583'), r, { breite: 2.4, laenge: 7 });
    male(ctx, oval(y - 20.6, R - 3.6, 7.6), (u, v) => (v < 0.35 ? '#16242d' : v > 0.7 ? '#5d8083' : '#2c4a54'), r, { breite: 1.4, laenge: 11, streu: 0.05, dicht: 3 });
    male(ctx, [[x - 4.6, y - 18], [x - 2.8, y - 42], [x + 2.8, y - 42], [x + 4.6, y - 18]], (u) => (u < 0.35 ? '#b3a78f' : u > 0.6 ? '#55545e' : '#827c76'), r, { winkel: 1.57, breite: 1.8 });
    male(ctx, [[x - 6, y - 41], [x - 6, y - 49], [x - 2, y - 52], [x - 1, y - 57], [x + 2, y - 54], [x + 7, y - 52], [x + 7, y - 49.4], [x + 4, y - 48], [x + 4.6, y - 41]], (u) => (u < 0.4 ? '#7f8a7c' : '#3c4a4a'), r, { breite: 1.8, laenge: 5, winkel: 1.2, dicht: 2.6 });
    for (let i = 0; i < 7; i++) strich(ctx, x + 7.6 + Math.sin(i / 6 * 1.57) * 4, y - 49 + i * 4, 1.57 - 0.5 * (1 - i / 6), 5, 1.2, '#cbd8d6', r, 0.8);
    for (let i = 0; i < 5; i++) strich(ctx, x + 11 + r.von(-3, 3), y - 20 + r.von(-1, 1), 0, 3.4, 0.8, '#dfe7e0', r);
  },
  galgen(ctx, d) {
    const r = zufall(d.seed);
    const { x, y } = d;
    schatten(ctx, x + 5, y - 1, 34, 9, 0.75);
    kiste(ctx, x - 24, y - 10, x + 24, y, r, '#4e3827'); kiste(ctx, x - 24, y - 19, x + 24, y - 9.6, r, '#8a6643', { winkel: 1.57, laenge: 9, breite: 4 });
    for (let i = -18; i < 24; i += 6) zug(ctx, [x + i, y - 19], [x + i, y - 1], 0.8, '#2a1f1a', r, 0.8);
    const balken = (a, b, w = 5) => { zug(ctx, a, b, w, '#4a3527', r, 1); zug(ctx, [a[0] - w * 0.3, a[1] - w * 0.25], [b[0] - w * 0.3, b[1] - w * 0.25], w * 0.28, '#b18c62', r, 0.85); };
    balken([x - 14, y - 13], [x - 14, y - 77]); balken([x - 1, y - 73], [x - 13, y - 60], 3.4); balken([x - 19, y - 75], [x + 16, y - 75]);
    zug(ctx, [x + 10, y - 73], [x + 10, y - 54], 1.3, '#c9b283', r, 1); ctx.strokeStyle = '#c9b283'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x + 10, y - 48.4, 3.6, 5.6, 0, 0, 7); ctx.stroke();
    male(ctx, [[x - 9, y - 78], [x - 5, y - 84], [x, y - 87], [x + 6, y - 85], [x + 2, y - 83], [x - 1, y - 78]], (u, v) => (v < 0.3 ? '#4c4f66' : '#15141b'), r, { breite: 1.6, laenge: 4, dicht: 3, winkel: -0.6 });
  },
  stand(ctx, d) {
    const r = zufall(d.seed);
    const { x, y } = d;
    schatten(ctx, x + 5, y - 1, 32, 8, 0.7);
    for (const s of [-20, 20]) zug(ctx, [x + s, y], [x + s, y - 42], 2.4, '#3f2d24', r, 1);
    kiste(ctx, x - 22, y - 17, x + 22, y, r, '#76553a', { winkel: 1.57, laenge: 10, breite: 4 });
    for (let i = 0; i < 26; i++) { const [a, b] = [x - 19 + i * 1.55, y - 18 - (i % 3) * 1.8]; const c = ['#a8382c', '#c98d35', '#6e7a3c', '#8a4a5e'][Math.floor(i / 7)]; ctx.fillStyle = tief(c, 0.3); kreis(ctx, a, b, 2.2); ctx.fillStyle = hell(c, 0.15); kreis(ctx, a - 0.5, b - 0.6, 1.3); }
    hauch(ctx, x, y - 26, 22, 7, '#12162a', 0.45);
    for (let i = 0; i < 6; i++) male(ctx, [[x - 20 + i * 6.7, y - 53], [x - 13.3 + i * 6.7, y - 53], [x - 17.4 + i * 8.8, y - 32 + (i % 2)], [x - 26.2 + i * 8.8, y - 32 + (i % 2)]], (u, v) => (v > 0.75 ? tief(i % 2 ? '#cbbb95' : '#4f6b5c', 0.35) : hell(i % 2 ? '#cbbb95' : '#4f6b5c', 0.15 * (1 - v))), r, { winkel: 1.57, breite: 2.4, laenge: 9 });
  },
  fass(ctx, d) { const r = zufall(d.seed); const { x, y } = d; schatten(ctx, x + 3, y, 10, 3.4); male(ctx, [[x - 5, y], [x - 6.6, y - 7], [x - 5, y - 15], [x + 5, y - 15], [x + 6.6, y - 7], [x + 5, y]], (u) => (u < 0.35 ? '#a37a4e' : u > 0.65 ? '#40291f' : '#74523a'), r, { winkel: 1.57, breite: 2 }); for (const h of [4, 11]) zug(ctx, [x - 6.2, y - h], [x + 6.2, y - h], 1.3, '#2d2a30', r, 1); male(ctx, [[x - 5, y - 15], [x, y - 17], [x + 5, y - 15], [x, y - 13]], '#a5835a', r, { breite: 1.2 }); },
  kiste(ctx, d) { const r = zufall(d.seed); const { x, y } = d; schatten(ctx, x + 3, y, 12, 3.4); kiste(ctx, x - 8, y - 13, x + 8, y, r, '#7f5d3e'); zug(ctx, [x - 7, y - 1.6], [x + 7, y - 11.6], 2.2, '#9d774f', r, 1); for (const s of [-7, 7]) zug(ctx, [x + s, y - 13], [x + s, y], 2, '#5a4130', r); },
  torf(ctx, d) { const r = zufall(d.seed); schatten(ctx, d.x + 3, d.y, 18, 4.6); for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - j; i++) { const [x, y] = [d.x - 9 + i * 6.4 + j * 3.2, d.y - 2 - j * 4.6]; strich(ctx, x, y, r.von(-0.06, 0.06), 5.4, 4.6, r.aus(['#4a3429', '#3b2a24', '#5a4030']), r, 1); strich(ctx, x - 0.4, y - 1.8, 0, 4.4, 0.9, '#8d6a4b', r, 0.7); } },
  schilf(ctx, d) { const r = zufall(d.seed); for (let i = 0; i < 24; i++) { const x = d.x + r.von(-10, 10); const [n, h] = [r.von(-0.25, 0.25), r.von(9, 24)]; strich(ctx, x + n * h * 0.5, d.y - h / 2, -1.57 + n, h, 1.2, r.aus(['#5f6a38', '#8b8447', '#3c4a30', '#a89a5a']), r); if (i % 5 === 0) strich(ctx, x + n * h, d.y - h, -1.57 + n, 5, 2.2, '#4a2f22', r, 1); } },
  boot(ctx, d) {
    const r = zufall(d.seed);
    const { x, y } = d;
    schatten(ctx, x - 4, y + 1, 34, 7, 0.8);
    male(ctx, [[x - 29, y - 13], [x - 18, y - 1], [x + 14, y], [x + 29, y - 14], [x + 14, y - 15], [x - 15, y - 15]], (u, v) => (v < 0.4 ? '#93704a' : '#51392a'), r, { breite: 2.4, laenge: 13 });
    male(ctx, [[x - 23, y - 12], [x - 15, y - 7], [x + 12, y - 6.4], [x + 22, y - 12.6], [x + 12, y - 13.4], [x - 14, y - 13.4]], '#2b2020', r, { breite: 2, laenge: 9 });
    zug(ctx, [x + 1, y - 7], [x + 1, y - 13], 3, '#7d5e40', r, 1); zug(ctx, [x - 28, y - 13], [x - 16, y - 7], 1.1, '#c3a074', r); zug(ctx, [x - 16, y - 7], [x + 13, y - 6.4], 1.1, '#c3a074', r); zug(ctx, [x - 8, y - 9], [x + 33, y - 23], 1.6, '#a8875c', r, 1);
  },
};

function nebel(ctx, nacht) {
  const r = zufall(90);
  for (let i = 0; i < 70; i++) { const unten = i < 50; hauch(ctx, r.von(-20, BILD.w + 20), unten ? r.von(492, 585) : r.von(-5, 100), r.von(35, 80), r.von(5, 11), nacht ? '#8390ab' : '#c9cbc2', unten ? 0.13 : 0.09); }
}

/** Reliefkante wie bei dicker Farbe: jeder Punkt gegen seinen Nachbarn links oben. */
function relief(ctx, staerke) {
  const { width: w, height: h } = ctx.canvas;
  const bild = ctx.getImageData(0, 0, w, h);
  const d = bild.data;
  const v = Math.max(1, Math.round(ctx.getTransform().a / 3));
  const hell2 = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) hell2[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
  for (let y = v; y < h; y++) for (let x = v; x < w; x++) {
    const i = y * w + x;
    const k = Math.max(-16, Math.min(16, (hell2[i] - hell2[i - v * w - v]) * staerke));
    d[i * 4] += k; d[i * 4 + 1] += k; d[i * 4 + 2] += k;
  }
  ctx.putImageData(bild, 0, 0);
}

export default function gouache(ctx, { nacht, dinge }) {
  boden(ctx);
  for (const d of dinge) ZEICHNE[d.art](ctx, d, nacht);
  nebel(ctx, nacht);
  relief(ctx, 0.35);
  // Tag: tief stehendes, warmes Licht von links oben. Nacht: blau, mit weichen Lichtinseln.
  const [c, g] = leinwand(ctx);
  const v = g.createLinearGradient(0, 0, BILD.w, BILD.h);
  v.addColorStop(0, 'rgba(255,214,150,0.42)'); v.addColorStop(0.5, 'rgba(200,190,180,0.1)'); v.addColorStop(1, 'rgba(24,34,74,0.5)');
  g.fillStyle = v; g.fillRect(0, 0, BILD.w, BILD.h);
  if (!nacht) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'soft-light'; ctx.drawImage(c, 0, 0); ctx.restore(); } else nachtlicht(ctx, LICHTER, { farbe: 'rgb(52,64,108)', warm: '255,190,112', hof: 0.34 });
}
