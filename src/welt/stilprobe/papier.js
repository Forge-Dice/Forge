// Stil 3: Papiertheater. Alles ist aus farbigem Karton geschnitten und in Schichten übereinandergelegt: harte Kanten,
// echte Schlagschatten, keine Umrisse. Nachts scheint Licht durch die ausgeschnittenen Fenster.
import { BILD, LICHTER } from './szene.js';
import { korn, kreis, leinwand, maske, rauschen, vieleck, zufall } from './werkzeug.js';

const TAG = {
  gras: ['#4f6962', '#5d786b', '#6f8a76'], weg: ['#c08d5f', '#d3a573'], stein: ['#a3a0a8', '#b7b3b6'], fuge: '#908d98', wasser: ['#2f5560', '#264753', '#1d3a47', '#162e3b'], steg: '#c98f58', steg2: '#8b5a3a',
  wand: '#e6d6b6', wand2: '#cfbc9b', kirche: '#d9d3cb', kirche2: '#c3bcb6', balken: '#6a4038', dach: ['#3b4a63', '#4a5b76', '#5c6d88'], dachrot: ['#9a3b32', '#b34a3b', '#c95f49'], stroh: ['#b98336', '#cf9a45', '#e0b05a'],
  loch: '#27303f', loch2: '#3b4759', licht: '#ffd98a', dunkel: '#262433', baum: '#3a2c3a', holz: '#a8683f', holz2: '#7b4a34', rot: '#c8362e', gold: '#eab04a', haut: '#f1cfae', nebel: 'rgba(240,238,228,0.3)', erde: '#6f4634', schatten: 'rgba(24,20,40,0.5)', wiese: '#40584f',
};
const NACHT = {
  gras: ['#1d3147', '#233a51', '#2a445a'], weg: ['#4a4358', '#594f62'], stein: ['#3a3f5c', '#454a69'], fuge: '#30344f', wasser: ['#152a42', '#112238', '#0c1a2e', '#081324'], steg: '#6b5160', steg2: '#43344a',
  wand: '#6b6680', wand2: '#575370', kirche: '#5b5c7a', kirche2: '#4c4d6a', balken: '#2b2438', dach: ['#1a2140', '#222b4d', '#2b355a'], dachrot: ['#4a2140', '#5a2947', '#6a3350'], stroh: ['#4d3c4e', '#5c4856', '#6b5560'],
  loch: '#141930', loch2: '#1d2440', licht: '#ffc65c', dunkel: '#0f1024', baum: '#0f1228', holz: '#57415a', holz2: '#3c2e48', rot: '#c2343c', gold: '#d99a48', haut: '#d9ad98', nebel: 'rgba(120,140,190,0.2)', erde: '#33263a', schatten: 'rgba(3,3,16,0.62)', wiese: '#182a3e',
};

let P = TAG;
let K = 4;
let nachts = false;

/** Ein Stück Karton auflegen: Schlagschatten je nach Höhe, dazu eine schmale helle Schnittkante. */
function karton(g, form, farbe, hoch = 1.5, kante = true) {
  const p = Array.isArray(form) ? vieleck(form) : form;
  g.save();
  g.shadowColor = P.schatten;
  g.shadowBlur = hoch * 1.3 * K;
  g.shadowOffsetX = hoch * 0.8 * K;
  g.shadowOffsetY = hoch * 1.1 * K;
  g.fillStyle = farbe;
  g.fill(p);
  g.restore();
  if (!kante) return p;
  g.save();
  g.clip(p);
  g.lineWidth = 0.7;
  g.strokeStyle = nachts ? 'rgba(170,185,240,0.2)' : 'rgba(255,250,235,0.38)';
  g.translate(0.25, 0.3);
  g.stroke(p);
  g.restore();
  return p;
}
/** Ausschnitt: man sieht auf die Schicht darunter, der Schatten liegt innen. */
function loch(g, form, farbe, tief = 1.2) {
  const p = Array.isArray(form) ? vieleck(form) : form;
  g.save();
  g.clip(p);
  g.fillStyle = farbe;
  g.fill(p);
  if (!(nachts && farbe === P.licht)) {
    const aussen = new Path2D('M-600-600H1200V1400H-600Z');
    aussen.addPath(p);
    g.shadowColor = P.schatten; g.shadowBlur = tief * 1.4 * K; g.shadowOffsetX = tief * 0.7 * K; g.shadowOffsetY = tief * K;
    g.fillStyle = '#000';
    g.fill(aussen, 'evenodd');
  } else {
    // Licht hinter dem Schnitt: zur Mitte hin heller
    g.fillStyle = 'rgba(255,240,190,0.55)';
    g.fill(p);
    g.strokeStyle = 'rgba(214,110,30,0.75)'; g.lineWidth = 2; g.stroke(p);
  }
  g.restore();
}
const kr = (x, y, a, b = a) => { const p = new Path2D(); p.ellipse(x, y, a, b, 0, 0, 7); return p; };
const pfad = (d) => new Path2D(d);

function boden(ctx) {
  const r = zufall(4);
  ctx.fillStyle = P.gras[0];
  ctx.fillRect(0, 0, BILD.w, BILD.h);
  // Wiese: große, weich geschnittene Lagen wie Höhenlinien
  for (let i = 1; i < 3; i++) for (let j = 0; j < 9; j++) {
    const [x, y, a] = [r.von(0, BILD.w), j < 5 ? r.von(0, 200) : r.von(400, 500), r.von(26, 62) / i];
    const pts = Array.from({ length: 40 }, (_, n) => { const t = n / 40 * 6.283; const R = a * (0.75 + 0.5 * rauschen(Math.cos(t) * 1.6 + 9, Math.sin(t) * 1.6 + 9, i * 20 + j)); return [x + R * 1.4 * Math.cos(t), y + R * 0.7 * Math.sin(t)]; });
    karton(ctx, pts, P.gras[i], 0.8);
  }
  // Kleine Grasschnitte
  for (let i = 0; i < 130; i++) { const [x, y] = [r.von(0, BILD.w), r.von(0, 500)]; ctx.fillStyle = P.wiese; for (const s of [-1, 0, 1]) ctx.fill(vieleck([[x + s * 1.2 - 0.6, y], [x + s * 2.4, y - r.von(3, 5.5)], [x + s * 1.2 + 0.6, y]])); }
  karton(ctx, maske('p', { seed: 5, wild: 4, weit: 1 }), P.weg[0], 0.9);
  karton(ctx, maske('p', { seed: 6, wild: 4, weit: -2.5 }), P.weg[1], 0.7);
  const pf = karton(ctx, maske('.', { seed: 8, wild: 2, weit: 0 }), P.stein[0], 1.6);
  // Pflaster: einzelne aufgeklebte Steine in Bögen
  ctx.save(); ctx.clip(pf);
  for (let y = 236, z = 0; y < 410; y += 8.6, z++) for (let x = -10 + (z % 2) * 6; x < BILD.w + 8; x += 12) {
    const n = rauschen(x / 40, y / 34, 9);
    const yy = y + Math.sin(x / 270 * Math.PI) * 5;
    const [w, h] = [r.von(9.4, 10.6), r.von(6.2, 7)];
    const form = new Path2D(); form.roundRect(x + r.von(-0.4, 0.4), yy, w, h, 2.4);
    if (n < 0.3) { ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = P.fuge; ctx.fill(form); ctx.restore(); continue; }
    karton(ctx, form, r() < 0.16 ? P.fuge : P.stein[1], 0.45);
  }
  ctx.restore();
  // Moor: ausgeschnitten, vier Lagen tief
  const lagen = [2, -3, -9, -15];
  lagen.forEach((weit, i) => loch(ctx, maske('~P', { seed: 12 + i, wild: 5, weit }), P.wasser[i], 2));
  for (let i = 0; i < 17; i++) {
    const [x, y, w] = [r.von(-10, BILD.w - 10), r.von(512, 582), r.von(12, 34)];
    karton(ctx, pfad(`M${x} ${y}q${w * 0.25} -2.6 ${w * 0.5} 0t${w * 0.5} 0q${-w * 0.25} 1.4 ${-w * 0.5} 1.3t${-w * 0.5} -1.3`), P.wasser[Math.max(0, 1 - (i % 2))], 0.5);
  }
  // Steg aus einzelnen Brettern
  const brett = (x, y, w, h) => karton(ctx, [[x + r.von(-1.6, 1), y], [x + w + r.von(-1, 1.6), y + r.von(-0.4, 0.4)], [x + w + r.von(-1, 1.6), y + h], [x + r.von(-1.6, 1), y + h]], r() < 0.3 ? P.steg2 : P.steg, 1.5);
  for (let y = 482; y < 590; y += 6.2) brett(127.5, y, 33, 5.2);
  for (let x = 162; x < 224; x += 6.4) brett(x, 560, 5.4, x < 190 ? 17 : 32);
}

const hell = () => (nachts ? P.licht : P.loch2);
function fenster(ctx, x, y, w, h, an = true, bogen = false) {
  const farbe = an ? hell() : P.loch;
  const f = (a, b, c, d, rund) => loch(ctx, rund ? pfad(`M${a} ${b + d}V${b + c * 0.7}Q${a} ${b} ${a + c} ${b}V${b + d}Z`) : [[a, b], [a + c, b], [a + c, b + d], [a, b + d]], farbe, 0.7);
  if (bogen) { loch(ctx, pfad(`M${x} ${y + h}V${y + w * 0.4}Q${x} ${y - w * 0.2} ${x + w / 2} ${y - w * 0.55}Q${x + w} ${y - w * 0.2} ${x + w} ${y + w * 0.4}V${y + h}Z`), farbe, 0.8); ctx.fillStyle = P.kirche; ctx.fillRect(x + w / 2 - 0.5, y - w * 0.6, 1, h + w); ctx.fillRect(x, y + h * 0.4, w, 0.9); return; }
  const m = 0.55;
  f(x, y, w / 2 - m, h / 2 - m); f(x + w / 2 + m, y, w / 2 - m, h / 2 - m); f(x, y + h / 2 + m, w / 2 - m, h / 2 - m); f(x + w / 2 + m, y + h / 2 + m, w / 2 - m, h / 2 - m);
}
/** Laden (Fensterladen) mit herzförmigem Schnitt. */
const laden = (ctx, x, y, h, farbe) => { karton(ctx, [[x, y - 0.6], [x + 4, y], [x + 4, y + h], [x, y + h + 0.6]], farbe, 0.7); ctx.fillStyle = P.dunkel; kreis(ctx, x + 2, y + h * 0.35, 0.8); };

/** Dach aus gezackten Papierstreifen, unten zuerst. eck: Dachform als Funktion Höhe -> [links, rechts]. */
function streifendach(ctx, eck, oben, unten, farben, zahn = 6, hoch = 1.3) {
  const n = Math.max(3, Math.round((unten - oben) / 9));
  const hs = (unten - oben) / n;
  for (let i = n - 1; i >= 0; i--) {
    const [ya, yb] = [oben + i * hs, oben + (i + 1) * hs + 2.4];
    const [a0, a1] = eck(ya);
    const [b0, b1] = eck(yb);
    const z = Math.max(2, Math.round((b1 - b0) / zahn));
    const p = new Path2D();
    p.moveTo(a0, ya); p.lineTo(a1, ya); p.lineTo(b1, yb - 2);
    const br = (b1 - b0) / z;
    for (let j = z; j > 0; j--) p.quadraticCurveTo(b0 + (j - 0.5) * br, yb + 3, b0 + (j - 1) * br, yb - 2);
    p.closePath();
    karton(ctx, p, farben[i % farben.length], hoch);
  }
}
function schornstein(ctx, x, y) {
  karton(ctx, [[x - 4, y], [x - 5, y - 20], [x + 4, y - 21], [x + 4, y]], P.balken, 1.6);
  karton(ctx, [[x - 6.6, y - 19], [x - 6.4, y - 22.4], [x + 5.8, y - 23.4], [x + 5.8, y - 20]], P.dunkel, 0.8);
  // Rauch: eine Papierschlange
  ctx.save(); ctx.globalAlpha = nachts ? 0.5 : 0.85;
  karton(ctx, pfad(`M${x - 2} ${y - 23}q-5 -7 2 -11t3 -10q9 3 5 11t-3 10z`), nachts ? '#5a6288' : '#e9e3d6', 1.2);
  karton(ctx, pfad(`M${x + 3} ${y - 40}q8 -9 17 -4q7 5 1 9q-5 2 -5 -3q-6 -3 -10 4z`), nachts ? '#666f96' : '#f3eee2', 1.2);
  ctx.restore();
}
const tuer = (ctx, x, y, w, h, farbe) => { loch(ctx, pfad(`M${x - 1.5} ${y}V${y - h * 0.65}Q${x - 1.5} ${y - h - 2} ${x + w / 2} ${y - h - 2}T${x + w + 1.5} ${y - h * 0.65}V${y}Z`), nachts ? P.licht : P.dunkel, 1); karton(ctx, pfad(`M${x} ${y}V${y - h * 0.62}Q${x} ${y - h} ${x + w / 2} ${y - h}T${x + w} ${y - h * 0.62}V${y}Z`), farbe, 0.8); ctx.fillStyle = P.gold; kreis(ctx, x + w - 3, y - h * 0.42, 1.1); };

function haus(ctx, h) {
  const [l, re, y] = [h.x - h.w / 2, h.x + h.w / 2, h.y];
  if (h.typ === 'kirche') {
    const m = l + 26;
    karton(ctx, [[m, y - 42], [re, y - 42], [re + 1, y], [m, y]], P.kirche, 3);
    streifendach(ctx, (yy) => { const t = (yy - (y - 86)) / 48; return [m, re - 14 + t * 20]; }, y - 86, y - 40, P.dach);
    for (const x of [m + 27, m + 45, m + 63]) fenster(ctx, x, y - 23, 9, 16, true, true);
    karton(ctx, [[m, y - 5], [re + 3, y - 5], [re + 3, y], [m, y]], P.kirche2, 0.6);
    karton(ctx, [[l + 2, y - 96], [l + 35, y - 98], [l + 37, y], [l - 1, y]], P.kirche2, 3);
    karton(ctx, [[l - 2, y - 58], [l + 39, y - 59], [l + 39, y - 55.4], [l - 2, y - 54.6]], P.kirche, 0.9);
    streifendach(ctx, (yy) => { const t = Math.max(0, (yy - (y - 142)) / 48); return [l + 17 - 1.2 - 21 * t ** 1.5, l + 19 + 1.2 + 21 * t ** 1.5]; }, y - 142, y - 93, P.dach, 6);
    karton(ctx, pfad(`M${l + 17} ${y - 140}v-8h-4v-2.4h4v-4h2.4v4h4v2.4h-4v8z`), P.gold, 0.8);
    fenster(ctx, l + 12.5, y - 78, 11, 14, false, true);
    ctx.fillStyle = P.gold; kreis(ctx, l + 18, y - 80 + 14, 0);
    karton(ctx, kr(l + 18, y - 45, 7.4), P.gold, 0.9); karton(ctx, kr(l + 18, y - 45, 5.6), nachts ? '#ffe3a0' : '#f7ecd2', 0.3);
    ctx.strokeStyle = P.dunkel; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(l + 18, y - 49.5); ctx.lineTo(l + 18, y - 45); ctx.lineTo(l + 21, y - 43); ctx.stroke();
    tuer(ctx, l + 9, y, 18, 27, P.dachrot[0]);
  } else if (h.typ === 'taverne') {
    schornstein(ctx, re - 26, y - 68);
    karton(ctx, [[l, y - 40], [re, y - 40], [re - 1, y], [l + 1, y]], P.wand, 3);
    // Durchhängender First
    streifendach(ctx, (yy) => { const t = (yy - (y - 82)) / 46; return [l + 10 - 16 * t, re - 12 + 19 * t]; }, y - 80, y - 36, P.dachrot);
    for (const [a, b, c, d] of [[l, y - 34, 4, 34], [l + 40, y - 34, 4, 34], [l + 66, y - 34, 4, 34], [re - 4, y - 34, 4, 34], [l, y - 9, 42, 3], [l + 68, y - 9, 58, 3]]) karton(ctx, [[a, b], [a + c, b], [a + c, b + d], [a, b + d]], P.balken, 0.5);
    for (const x of [l + 14, l + 77, l + 99]) { fenster(ctx, x, y - 28, 13, 14); laden(ctx, x - 5, y - 28, 14, P.dach[2]); laden(ctx, x + 14, y - 28, 14, P.dach[2]); }
    for (const x of [l + 22, l + 82]) { karton(ctx, [[x, y - 64], [x + 18, y - 64], [x + 18, y - 47], [x, y - 47]], P.wand2, 1.4); fenster(ctx, x + 4.5, y - 62, 9, 11); karton(ctx, pfad(`M${x - 5} ${y - 61}Q${x + 4} ${y - 66} ${x + 9} ${y - 79}Q${x + 14} ${y - 66} ${x + 23} ${y - 61}Q${x + 9} ${y - 66} ${x - 5} ${y - 61}Z`), P.dachrot[0], 1.4); }
    tuer(ctx, l + 47, y, 16, 27, P.stroh[0]);
    ctx.strokeStyle = P.dunkel; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(l + 71, y - 40); ctx.lineTo(l + 71, y - 47); ctx.stroke();
    karton(ctx, kr(l + 71, y - 41, 9, 7), P.gold, 1.6);
    ctx.fillStyle = P.dunkel; ctx.fill(pfad(`M${l + 65} ${y - 40}q3 -4 7 -2l2 -3l1 1.4l3 .4l-1 1.6l-2 .4q0 3 -3 2.6z`)); ctx.fillStyle = P.wasser[0]; ctx.fill(pfad(`M${l + 63} ${y - 38.6}q2 -1.6 4 0t4 0t4 0t4 0q-2 4 -8 4t-8 -4z`));
  } else if (h.typ === 'laden') {
    schornstein(ctx, re - 12, y - 62);
    karton(ctx, [[l, y - 40], [re, y - 40], [re, y], [l, y]], P.wand2, 3);
    streifendach(ctx, (yy) => { const t = (yy - (y - 78)) / 42; return [l + 8 - 13 * t, re - 8 + 13 * t]; }, y - 78, y - 36, P.dach);
    // Hoher krummer Giebel als eigene Lage
    karton(ctx, pfad(`M${l + 3} ${y}V${y - 40}Q${l + 22} ${y - 58} ${l + 30} ${y - 99}Q${l + 44} ${y - 58} ${l + 58} ${y - 40}V${y}Z`), P.wand, 2.6);
    karton(ctx, pfad(`M${l - 3} ${y - 35}Q${l + 18} ${y - 58} ${l + 29} ${y - 108}Q${l + 45} ${y - 58} ${l + 65} ${y - 35}L${l + 58} ${y - 33}Q${l + 40} ${y - 56} ${l + 30} ${y - 91}Q${l + 21} ${y - 56} ${l + 4} ${y - 33}Z`), P.dach[0], 1.8);
    loch(ctx, kr(l + 30, y - 70, 4), hell(), 0.8);
    fenster(ctx, l + 24, y - 57, 13, 14);
    karton(ctx, [[l + 6, y - 25], [l + 55, y - 25], [l + 55, y - 5], [l + 6, y - 5]], P.balken, 0.8);
    loch(ctx, [[l + 8, y - 23], [l + 53, y - 23], [l + 53, y - 7], [l + 8, y - 7]], hell(), 1);
    ctx.fillStyle = nachts ? '#a45a24' : '#141a26'; for (const [x, a] of [[l + 14, 7], [l + 21, 5], [l + 29, 8], [l + 38, 6], [l + 46, 9]]) { ctx.beginPath(); ctx.roundRect(x - 2.4, y - 7 - a, 4.8, a, 1.4); ctx.fill(); ctx.fillRect(x - 1, y - 9 - a, 2, 2.4); }
    for (let i = 0; i < 6; i++) karton(ctx, pfad(`M${l + 5 + i * 8.6} ${y - 34}h8.6l${(i - 2.5) * 0.7 + 0.6} 12q-4.4 5 -8.8 0z`), i % 2 ? P.wand : P.rot, 1.3);
    tuer(ctx, l + 68, y, 16, 26, P.gras[0]);
    karton(ctx, [[l + 64, y - 33], [l + 90, y - 34], [l + 90, y - 30.6], [l + 64, y - 29.6]], P.dach[1], 0.8);
  } else {
    schornstein(ctx, l + 24, y - 54);
    karton(ctx, [[l + 3, y - 28], [re - 3, y - 28], [re - 1, y], [l, y]], P.wand2, 3);
    fenster(ctx, l + 14, y - 19, 12, 12); fenster(ctx, l + 69, y - 19, 12, 12, false);
    karton(ctx, [[l + 66, y - 19], [l + 68, y - 21], [l + 85, y - 8], [l + 83, y - 6]], P.holz, 0.7); karton(ctx, [[l + 66, y - 8], [l + 83, y - 20], [l + 85, y - 18], [l + 68, y - 6]], P.holz, 0.7);
    tuer(ctx, l + 41, y, 15, 21, P.holz2);
    // Stroh: lange, unregelmäßig gezackte Lagen
    const r = zufall(51);
    for (let i = 3; i >= 0; i--) {
      const [o, u] = [y - 68 + i * 9, y - 48 + i * 9];
      const [a, b] = [l + 12 - i * 5.4, re - 12 + i * 5.4];
      const p = new Path2D(); p.moveTo(a + 5, o + 3); p.quadraticCurveTo((a + b) / 2, o - 5, b - 5, o + 3); p.lineTo(b, u);
      for (let x = b - 3; x > a; x -= 3) { p.lineTo(x + 1.4, u + r.von(1, 5)); p.lineTo(x, u - 1); }
      p.closePath(); karton(ctx, p, P.stroh[i % 3], 1.5);
    }
  }
}

const LEUTE = {
  ermittler: { mantel: 'gold', hut: 'melone', schal: 1 }, witwe: { mantel: 'dunkel', hut: 'schleier', rock: 1 }, magd: { mantel: 'wasserhell', hut: 'haube', rock: 1, schuerze: 1 }, wirt: { mantel: 'holz', dick: 1, schuerze: 1 },
  wachtmeister: { mantel: 'dachblau', hut: 'helm', knoepfe: 1 }, kind: { mantel: 'rost', klein: 1, hut: 'kappe' }, moormann: { mantel: 'moos', hut: 'krempe', laterne: 1 }, dame: { mantel: 'rot', hut: 'feder', rock: 1 },
};
const stoff = (n) => ({ wasserhell: nachts ? '#4c6684' : '#7fa3ab', dachblau: nachts ? '#2f3f70' : '#34507c', rost: nachts ? '#6d4256' : '#a9603f', moos: nachts ? '#37503f' : '#64753f' }[n] ?? P[n]);
function figur(ctx, d) {
  const L = LEUTE[d.wer];
  ctx.save();
  ctx.translate(d.x, d.y);
  const m = L.klein ? 0.74 : 1.12;
  ctx.scale(m * d.blick, m);
  const vk = K; K = vk * m; // Schatten wächst mit der Figur
  const b = L.dick ? 8 : L.rock ? 8 : 6;
  if (!L.rock) for (const x of [-3.4, 1]) karton(ctx, [[x, -8], [x + 2.6, -8], [x + 2.8, -1.4], [x + 4.4, 0], [x, 0]], P.dunkel, 0.9);
  const s = L.rock ? 0 : -5;
  const farbe = stoff(L.mantel);
  karton(ctx, L.rock ? pfad(`M-2.6 -19H2.6Q3 -10 ${b} ${s}Q0 ${s - 1.6} ${-b} ${s}Q-3 -10 -2.6 -19Z`) : pfad(`M-3 -19.5H3Q${L.dick ? 8.6 : 5} -12 ${b} ${s}L2 ${s - 1}L1 ${s + 0.8}L${-b} ${s}Q${L.dick ? -8 : -5} -12 -3 -19.5Z`), farbe, 1.8);
  if (L.schuerze) karton(ctx, pfad(`M0 -14H3.6Q4 -8 ${b - 2} ${s - 1.6}H0Z`), nachts ? '#a9a4b8' : '#f7efdc', 0.4);
  karton(ctx, pfad(L.laterne ? 'M0.4 -18Q4 -14 8 -12.4L7.4 -10.4Q2 -11 -1 -14Z' : 'M0.4 -18Q4.4 -13 4.6 -8.6L2.4 -8Q1 -12 -1 -15Z'), farbe, 0.8);
  if (L.knoepfe) { ctx.fillStyle = P.gold; for (let i = 0; i < 3; i++) kreis(ctx, -0.4, -16.4 + i * 3, 0.8); }
  karton(ctx, pfad('M-3 -21Q-4 -28 0.6 -28Q4 -28 3.6 -25L5 -23.2L3.4 -22.6Q3 -19 0 -19Q-2.6 -19 -3 -21Z'), P.haut, 0.9);
  ctx.fillStyle = P.dunkel; kreis(ctx, 1.9, -24.2, 0.62);
  if (L.schal) karton(ctx, pfad('M-3.8 -20.8Q0 -19 4 -20.4L3.6 -17.6Q0 -16.6 -2 -17.4L-5 -11.6L-7.6 -12.8Z'), P.rot, 0.7);
  const H = { melone: 'M-6 -25.6Q0 -24 6.2 -25.6L6 -27L3.8 -27.2Q4 -33 0 -33T-3.8 -27.2L-6 -27Z', krempe: 'M-8.4 -24.6Q0 -27 8.4 -24.8Q4 -27.6 3 -28L1 -33L-3 -31L-3.4 -28Q-5 -27.4 -8.4 -24.6Z', helm: 'M-4.8 -24.8L5.8 -24.6Q4 -26 4 -27Q3.6 -31 1 -32L0.4 -34.4L-0.4 -32Q-4 -31 -4 -27Z', kappe: 'M-4 -25Q-4 -29.6 0 -29.6Q3 -29.4 3.4 -26.6L6 -25.4L3 -25Z', haube: 'M-1.4 -20.4Q-6.4 -21 -5.4 -26Q-3 -31.4 3.6 -28.4L2.6 -26.4Q-1 -26 -1.4 -20.4Z', schleier: 'M-1.8 -15L-6.6 -11Q-5.4 -19 -4.8 -25Q-3 -31 3.8 -28L3 -26Q-1 -26 -1.8 -15Z', feder: 'M-7 -25.4Q0 -27 7 -26.8Q4 -28 2.6 -28.6L1.6 -31.6L-3 -31L-3.4 -28Z' }[L.hut];
  if (H) karton(ctx, pfad(H), L.hut === 'haube' ? (nachts ? '#b9b4c8' : '#fbf4e4') : P.dunkel, 0.7); else karton(ctx, pfad('M-3.4 -22Q-5 -29 1 -29L3.4 -27L-1 -26Z'), P.holz2, 0.4);
  if (L.hut === 'feder') karton(ctx, pfad('M-2 -30Q-7 -37 -11 -32Q-7 -32.6 -3 -28.6Z'), P.gold, 0.6);
  if (L.laterne) { karton(ctx, [[6, -11.6], [10.4, -11.6], [10.8, -5], [5.6, -5]], P.dunkel, 0.8); ctx.fillStyle = P.licht; ctx.fillRect(7, -10.4, 2.4, 4.2); }
  K = vk;
  ctx.restore();
}

/** Baum als ein einziger Schnitt aus geschwungenen, spitz zulaufenden Ästen. */
function baumschnitt(d) {
  const r = zufall(d.seed);
  const p = new Path2D();
  const ast = (x, y, w, l, winkel, tiefe) => {
    let [a, b, wi, br] = [x, y, winkel, w];
    const dreh = r.von(-0.09, 0.09);
    const n = 9;
    const [li, re] = [[], []];
    for (let i = 0; i <= n; i++) {
      br = w * (1 - i / n) ** 0.8 + 0.25;
      const [nx, ny] = [-Math.sin(wi), Math.cos(wi)];
      li.push([a + nx * br, b + ny * br]); re.push([a - nx * br, b - ny * br]);
      if (tiefe && i > 2 && i < n && r() < 0.62) ast(a, b, br * 0.62, l * (1 - i / n) * r.von(0.7, 1.05), wi + (i % 2 ? 1 : -1) * r.von(0.5, 1), tiefe - 1);
      a += Math.cos(wi) * l / n; b += Math.sin(wi) * l / n; wi += dreh + r.von(-0.12, 0.12);
    }
    const q = [...li, ...re.reverse()];
    // Alle Äste gleich herum, sonst löschen sie sich in der Fläche aus
    const flaeche = q.reduce((s, [px, py], i) => { const [qx, qy] = q[(i + 1) % q.length]; return s + px * qy - qx * py; }, 0);
    p.addPath(vieleck(flaeche < 0 ? q.reverse() : q));
  };
  ast(d.x, d.y, 4.6, d.hoch, -1.57, 3);
  p.addPath(vieleck([[d.x - 9, d.y + 2], [d.x + 9, d.y + 2], [d.x + 3, d.y - 9], [d.x - 3, d.y - 9]]));
  return p;
}

const ZEICHNE = {
  haus, figur,
  baum(ctx, d) { karton(ctx, baumschnitt(d), P.baum, 2.4, false); },
  grab(ctx, d) {
    const { x, y } = d;
    if (d.frisch) { karton(ctx, kr(x, y + 4, 10, 5.4), P.erde, 1.2); for (const [a, b] of [[-4, 4], [0, 6], [4, 3.6]]) { karton(ctx, kr(x + a, y + b, 2, 1.8), P.rot, 0.5); ctx.fillStyle = P.gold; kreis(ctx, x + a, y + b, 0.6); } }
    if (d.form === 2) karton(ctx, pfad(`M${x - 1.8} ${y}V${y - 11}H${x - 6.4}V${y - 14.6}H${x - 1.8}V${y - 20}H${x + 1.8}V${y - 14.6}H${x + 6.4}V${y - 11}H${x + 1.8}V${y}Z`), P.balken, 1.6);
    else {
      const p = d.form ? pfad(`M${x - 6} ${y}V${y - 10}Q${x - 6} ${y - 18} ${x} ${y - 18}T${x + 6} ${y - 10}V${y}Z`) : pfad(`M${x - 6.4} ${y}L${x - 5} ${y - 13}L${x + 1} ${y - 20}L${x + 6.4} ${y - 12}L${x + 5.6} ${y}Z`);
      karton(ctx, p, P.kirche, 1.7);
      ctx.fillStyle = P.kirche2; if (d.form) for (let i = 0; i < 3; i++) ctx.fillRect(x - 3, y - 13 + i * 2.8, 6, 1); else { ctx.fillRect(x - 0.8, y - 14, 1.6, 9); ctx.fillRect(x - 3, y - 11.6, 6, 1.6); }
    }
  },
  zaun(ctx, d) { const p = new Path2D(); const [l, y] = [d.x - d.w / 2, d.y]; p.rect(l, y - 5.4, d.w, 1.7); p.rect(l, y - 12.4, d.w, 1.7); for (let x = l; x < l + d.w; x += 5.4) p.addPath(pfad(`M${x} ${y}V${y - 14}L${x - 1.4} ${y - 15.6}L${x + 0.8} ${y - 20}L${x + 3} ${y - 15.6}L${x + 1.6} ${y - 14}V${y}Z`)); karton(ctx, p, P.dunkel, 1.1, false); },
  lampe(ctx, d) {
    const { x, y } = d;
    karton(ctx, pfad(`M${x - 4.4} ${y}Q${x - 1.3} ${y - 3} ${x - 1.2} ${y - 10}V${y - 26}H${x - 5}V${y - 28}H${x - 1.2}V${y - 34}H${x + 1.2}V${y - 28}H${x + 5}V${y - 26}H${x + 1.2}V${y - 10}Q${x + 1.3} ${y - 3} ${x + 4.4} ${y}Z`), P.dunkel, 1.4);
    karton(ctx, pfad(`M${x - 3} ${y - 32}L${x - 5.6} ${y - 43}L${x - 7} ${y - 43.6}Q${x - 2} ${y - 46} ${x} ${y - 52}Q${x + 2} ${y - 46} ${x + 7} ${y - 43.6}L${x + 5.6} ${y - 43}L${x + 3} ${y - 32}Z`), P.dunkel, 1.2);
    ctx.fillStyle = nachts ? '#ffe9a8' : P.gold; ctx.fill(vieleck([[x - 2.2, y - 33.6], [x - 4.2, y - 42.4], [x - 0.5, y - 42.4], [x - 0.5, y - 33.6]])); ctx.fill(vieleck([[x + 2.2, y - 33.6], [x + 4.2, y - 42.4], [x + 0.5, y - 42.4], [x + 0.5, y - 33.6]]));
  },
  brunnen(ctx, d) {
    const { x, y, r: R } = d;
    karton(ctx, pfad(`M${x - R} ${y - 21}A${R} 10.5 0 0 1 ${x + R} ${y - 21}V${y - 11}A${R} 10.5 0 0 1 ${x - R} ${y - 11}Z`), P.kirche2, 2.6);
    for (let i = 1; i < 9; i++) { const t = Math.PI * i / 9; ctx.fillStyle = P.fuge; ctx.fillRect(x - R * Math.cos(t) - 0.4, y - 12 + 10.5 * Math.sin(t) - 7, 0.9, 6.6); }
    karton(ctx, kr(x, y - 21, R + 1.4, 11.4), P.kirche, 1);
    loch(ctx, kr(x, y - 21, R - 3.6, 8), P.wasser[0], 1.8);
    for (const [a, w] of [[-5, 9], [6, 7]]) karton(ctx, pfad(`M${x + a - w} ${y - 19}q${w / 2} -2.4 ${w} 0t${w} 0q${-w / 2} 1.6 ${-w} 1.4t${-w} -1.4`), P.wasser[1], 0.5);
    karton(ctx, pfad(`M${x - 4.6} ${y - 18}Q${x - 2} ${y - 26} ${x - 2.6} ${y - 41}H${x + 2.6}Q${x + 2} ${y - 26} ${x + 4.6} ${y - 18}Z`), P.kirche2, 1.6);
    // Sitzender Hund als Brunnenfigur
    karton(ctx, pfad(`M${x - 6} ${y - 40}Q${x - 7} ${y - 49} ${x - 1} ${y - 51}L${x - 1.4} ${y - 57}L${x + 1} ${y - 55}L${x + 4} ${y - 55}L${x + 8} ${y - 52}L${x + 7} ${y - 50}L${x + 3.6} ${y - 50}Q${x + 3} ${y - 46} ${x + 4.6} ${y - 40}Z`), P.dunkel, 1.2);
    ctx.fillStyle = nachts ? '#9db7dd' : '#d9ecec'; ctx.fill(pfad(`M${x + 7} ${y - 51}Q${x + 14} ${y - 46} ${x + 13} ${y - 21}H${x + 11.4}Q${x + 12} ${y - 44} ${x + 7} ${y - 50}Z`));
  },
  galgen(ctx, d) {
    const { x, y } = d;
    karton(ctx, [[x - 23, y - 18], [x + 22, y - 19], [x + 25, y - 10], [x - 25, y - 10]], P.holz, 2.4);
    karton(ctx, [[x - 25, y - 10], [x + 25, y - 10], [x + 24, y], [x - 24, y]], P.holz2, 1.4);
    ctx.fillStyle = P.dunkel; for (let i = -16; i < 24; i += 8) ctx.fillRect(x + i, y - 9, 0.8, 8);
    karton(ctx, pfad(`M${x - 17} ${y - 13}L${x - 16} ${y - 71}L${x - 20} ${y - 71}V${y - 77}L${x + 17} ${y - 78}V${y - 73}L${x + 1} ${y - 72}L${x - 11} ${y - 58}L${x - 11} ${y - 13}Z M${x - 11} ${y - 71.6}V${y - 63}L${x - 5} ${y - 71.8}Z`), P.dunkel, 2.6);
    ctx.save(); ctx.strokeStyle = P.rot; ctx.lineWidth = 1.5; ctx.shadowColor = P.schatten; ctx.shadowBlur = 2 * K; ctx.shadowOffsetX = 2 * K; ctx.shadowOffsetY = 2 * K; ctx.beginPath(); ctx.moveTo(x + 11, y - 74); ctx.lineTo(x + 11, y - 54); ctx.stroke(); ctx.beginPath(); ctx.ellipse(x + 11, y - 48, 4, 6, 0, 0, 7); ctx.stroke(); ctx.restore();
    karton(ctx, pfad(`M${x - 11} ${y - 77}Q${x - 9} ${y - 85} ${x - 2} ${y - 86}Q${x + 1} ${y - 90} ${x + 4} ${y - 87}L${x + 8} ${y - 86}L${x + 4} ${y - 84.6}Q${x + 2} ${y - 78} ${x - 3} ${y - 77}Z`), P.dunkel, 1); ctx.fillStyle = P.gold; kreis(ctx, x + 2.4, y - 86.6, 0.6);
  },
  stand(ctx, d) {
    const { x, y } = d;
    for (const s of [-20, 18]) karton(ctx, [[x + s, y - 42], [x + s + 2.4, y - 42], [x + s + 2.4, y], [x + s, y]], P.balken, 1.4);
    karton(ctx, [[x - 22, y - 17], [x + 22, y - 17], [x + 21, y], [x - 21, y]], P.holz, 1.8);
    for (let i = 0; i < 5; i++) karton(ctx, pfad(`M${x - 21 + i * 8.6} ${y - 15}h7l-1 6l-2.5 3l-2.5 -3z`), i % 2 ? P.gold : P.gras[1], 0.6);
    for (let i = 0; i < 11; i++) karton(ctx, kr(x - 17 + i * 3.4, y - 18 - (i % 2) * 2.2, 2.4), [P.rot, P.gold, P.gras[2]][i % 3], 0.6);
    for (let i = 0; i < 6; i++) karton(ctx, pfad(`M${x - 20 + i * 6.7} ${y - 53}h6.7l${(i - 2.5) * 0.9 + 0.8} 18q-4 6 -8.2 0z`), i % 2 ? P.wand : P.dach[2], 1.7);
  },
  fass(ctx, d) { const { x, y } = d; karton(ctx, pfad(`M${x - 5} ${y}Q${x - 8.4} ${y - 7.6} ${x - 5} ${y - 15}H${x + 5}Q${x + 8.4} ${y - 7.6} ${x + 5} ${y}Z`), P.holz, 1.8); for (const h of [4, 11]) karton(ctx, [[x - 6.8, y - h - 1], [x + 6.8, y - h - 1], [x + 6.8, y - h + 1], [x - 6.8, y - h + 1]], P.dunkel, 0.4); },
  kiste(ctx, d) { const { x, y } = d; karton(ctx, [[x - 8, y], [x - 8, y - 13], [x + 8, y - 13], [x + 8, y]], P.holz, 1.8); karton(ctx, [[x - 8, y - 2.4], [x + 5.4, y - 13], [x + 8, y - 10.6], [x - 5.4, y]], P.steg, 0.5); },
  torf(ctx, d) { for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - j; i++) { const [x, y] = [d.x - 12 + i * 6.4 + j * 3.2, d.y - j * 4.6]; karton(ctx, [[x, y], [x, y - 5], [x + 6, y - 5], [x + 6, y]], j % 2 ? P.erde : P.holz2, 0.9); } },
  schilf(ctx, d) { const r = zufall(d.seed); for (let i = 0; i < 8; i++) { const x = d.x + r.von(-9, 9); const [n, h] = [r.von(-5, 5), r.von(12, 25)]; karton(ctx, pfad(`M${x - 1.1} ${d.y}Q${x} ${d.y - h * 0.6} ${x + n} ${d.y - h}Q${x + 1.6} ${d.y - h * 0.5} ${x + 1.1} ${d.y}Z`), P.gras[i % 3], 0.8); if (i % 3 === 0) karton(ctx, kr(x + n, d.y - h, 1.5, 3.8), P.balken, 0.6); } },
  boot(ctx, d) { const { x, y } = d; karton(ctx, pfad(`M${x - 29} ${y - 15}Q${x} ${y - 9} ${x + 29} ${y - 16}Q${x + 22} ${y} ${x + 10} ${y}H${x - 12}Q${x - 24} ${y - 1} ${x - 29} ${y - 15}Z`), P.holz2, 2.4); karton(ctx, pfad(`M${x - 29} ${y - 15}Q${x} ${y - 9} ${x + 29} ${y - 16}L${x + 27} ${y - 11}Q${x} ${y - 5} ${x - 26.6} ${y - 10}Z`), P.holz, 0.6); karton(ctx, pfad(`M${x - 14} ${y - 18}L${x + 34} ${y + 2}L${x + 38} ${y + 1}L${x + 40} ${y + 5}L${x + 34} ${y + 5}L${x + 33} ${y + 3.6}L${x - 15} ${y - 16.6}Z`), P.steg, 1.2); },
};

/** Nebel aus Transparentpapier: durchscheinende Lagen mit geschwungenem Rand. */
function nebel(ctx) {
  for (const [y, h, s] of [[498, 26, 1], [530, 22, 2], [560, 30, 3], [20, 22, 4]]) {
    const p = new Path2D(); p.moveTo(-10, y + h);
    for (let x = -10; x <= BILD.w + 10; x += 3) p.lineTo(x, y + 13 * rauschen(x / 34, 1, s));
    for (let x = BILD.w + 10; x >= -10; x -= 3) p.lineTo(x, y + h - 12 * rauschen(x / 40, 2, s));
    p.closePath();
    ctx.save(); ctx.fillStyle = P.nebel; ctx.fill(p); ctx.restore();
  }
}

/** Nacht: Lichtscheiben aus Seidenpapier auf dem Boden, unter allem, was steht. Häuser und Leute stehen dunkel davor. */
function scheiben(ctx) {
  for (const [f, farbe] of [[1, 'rgba(120,84,104,0.45)'], [0.7, 'rgba(178,110,88,0.5)'], [0.4, 'rgba(240,172,92,0.6)']]) {
    // Je Stufe eine gemeinsame Fläche, damit überlappende Scheiben nicht heller werden
    const p = new Path2D();
    for (const l of LICHTER) { const [R, y] = [l.r * f * 0.9 * l.kraft, l.y + (l.kraft === 1 ? 38 : 16)]; p.moveTo(l.x + R, y); p.ellipse(l.x, y, R, R * 0.62, 0, 0, Math.PI * 2); }
    ctx.fillStyle = farbe;
    ctx.fill(p);
  }
}
/** Warmer Schein um jede Lichtquelle, über allem. */
function schein(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const l of LICHTER) {
    const R = l.r * 0.62;
    const v = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, R);
    v.addColorStop(0, `rgba(255,176,88,${0.42 * l.kraft})`); v.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = v; ctx.fillRect(l.x - R, l.y - R, R * 2, R * 2);
  }
  ctx.restore();
}

export default function papier(ctx, { nacht, k, dinge }) {
  P = nacht ? NACHT : TAG;
  K = k;
  nachts = nacht;
  boden(ctx);
  if (nacht) scheiben(ctx);
  for (const d of dinge) ZEICHNE[d.art](ctx, d);
  nebel(ctx);
  if (nacht) schein(ctx);
  korn(ctx, 0.3, 9, 1.8);
}
