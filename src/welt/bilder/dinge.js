// Kleinkram auf einem Bogen: Bäume, Laternen, Galgen, Marktstand, frische Gräber, Trauertuch, Bretter, Fackel, Rauch.
import { DINGE, DING_FUSS, DING_PLATZ, FEIN } from './masse.js';
import { F, hauch, hell, kreis, male, malgrund, mix, relief, saat, schatten, strich, tief, tonung, zufall, zug } from './pinsel.js';

function ast(g, x, y, w, l, winkel, tiefe, r) {
  let [a, b, wi] = [x, y, winkel];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const br = w * (1 - i / n * 0.55);
    const [c, e] = [a + Math.cos(wi) * l / n, b + Math.sin(wi) * l / n];
    strich(g, (a + c) / 2, (b + e) / 2, wi, l / n * 1.4, br, '#2d2527', r, 1);
    if (br > 1.2) strich(g, (a + c) / 2 - br * 0.3, (b + e) / 2, wi, l / n * 1.1, br * 0.28, '#8a7763', r, 0.7);
    [a, b] = [c, e]; wi += r.von(-0.28, 0.28);
    if (tiefe && i > 1 && r() < 0.75) ast(g, a, b, w * 0.5, l * r.von(0.45, 0.7), wi + (i % 2 ? 1 : -1) * r.von(0.5, 1.1), tiefe - 1, r);
  }
  if (tiefe) ast(g, a, b, w * 0.45, l * 0.6, wi + r.von(-0.4, 0.4), tiefe - 1, r);
}
const kahl = (g, r) => { ast(g, 0, 1, 5.6, 42, -1.6, 3, r); for (const s of [-1, 1]) zug(g, [s, -5], [s * 6, 2], 2.4, '#2d2527', r, 1); };
function tanne(g, r) {
  zug(g, [0, 1], [0, -12], 4.4, '#3b2c26', r, 1);
  const hoch = r.von(66, 80);
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const y = -9 - t * (hoch - 14);
    const b = 20 * (1 - t) + 2.5;
    for (let j = 0; j < 30 - i * 2; j++) { const u = r.von(-1, 1); strich(g, u * b, y + Math.abs(u) * 5 - r() * 7, 1.57 - u * 0.75, r.von(6, 10), 2, u < -0.25 ? r.aus(['#5a7550', '#4a6548', '#6d8258']) : u > 0.3 ? r.aus(['#22352f', '#2a3f34']) : r.aus(['#35503f', '#405a42']), r, 0.95); }
  }
  strich(g, 0, -hoch + 2, 1.57, 8, 2, '#4a6548', r, 1);
}
function weide(g, r) {
  ast(g, 0, 1, 6.4, 26, -1.5 + r.von(-0.2, 0.2), 1, r);
  for (let i = 0; i < 150; i++) { const u = r.von(-1, 1); const x = u * 25; const y = -46 + Math.abs(u) ** 2 * 14 - r() * 14; strich(g, x, y + 8, 1.57 + u * 0.12, r.von(12, 26), 1.5, u < -0.1 ? r.aus(['#7f8048', '#989452', '#6b7340']) : r.aus(['#4d5a36', '#5f683c', '#3e4a32']), r, 0.85); }
}
function lampe(g, r, an) {
  schatten(g, 2, 0, 7, 2.4);
  zug(g, [0, 0], [0, -34], 2.2, '#201d24', r, 1); zug(g, [-0.8, -4], [-0.8, -32], 0.6, '#8f8b84', r, 0.7); zug(g, [-3, -0.4], [3, -0.4], 2.6, '#201d24', r, 1); zug(g, [-4, -28], [4, -28], 1, '#201d24', r, 1);
  male(g, [[-2.8, -33], [2.8, -33], [4.4, -42], [-4.4, -42]], an ? () => mix('#ffd070', '#fff6cf', r()) : () => mix('#d9b872', '#8d7b5a', r()), r, { breite: 1.4, laenge: 5, winkel: 1.57, dicht: 3 });
  male(g, [[-6, -41.6], [6, -41.6], [1, -48.6], [-1, -48.6]], (u) => (u < 0.4 ? '#4f4a4e' : '#1c191f'), r, { breite: 1.4, laenge: 5, dicht: 3 }); zug(g, [0, -33], [0, -42], 0.6, '#201d24', r);
}
const kiste = (g, x0, y0, x1, y1, r, farbe, o = {}) => male(g, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], (u, v) => (u < 0.2 || v < 0.15 ? hell(farbe, 0.25) : u > 0.7 ? tief(farbe, 0.35) : farbe), r, { breite: 2.2, ...o });

const ZEICHNE = {
  baum0: kahl, baum1: kahl, baum2: kahl, baum3: kahl, tanne0: tanne, tanne1: tanne, tanne2: tanne, weide0: weide, weide1: weide,
  lampe: (g, r) => lampe(g, r, false), lampe_an: (g, r) => lampe(g, r, true),
  galgen(g, r) {
    schatten(g, 3, -1, 28, 7, 0.7);
    kiste(g, -21, -9, 21, 0, r, '#4e3827'); kiste(g, -21, -17, 21, -8.6, r, '#8a6643', { winkel: 1.57, laenge: 9, breite: 4 });
    for (let i = -15; i < 21; i += 6) zug(g, [i, -17], [i, -1], 0.8, '#2a1f1a', r, 0.8);
    const balken = (a, b, w = 5) => { zug(g, a, b, w, '#4a3527', r, 1); zug(g, [a[0] - w * 0.3, a[1] - w * 0.25], [b[0] - w * 0.3, b[1] - w * 0.25], w * 0.28, '#b18c62', r, 0.85); };
    balken([-12, -12], [-12, -76]); balken([1, -72], [-11, -59], 3.4); balken([-17, -74], [18, -74]);
    zug(g, [12, -72], [12, -46], 1.4, '#c9b283', r, 1); for (let i = 0; i < 5; i++) strich(g, 12 + r.von(-1.4, 1.4), -44.5, 1.57 + r.von(-0.5, 0.5), 4, 0.7, '#c9b283', r); // abgeschnitten
    male(g, [[-7, -77], [-3, -83], [2, -86], [8, -84], [4, -82], [1, -77]], (u, v) => (v < 0.3 ? '#4c4f66' : '#15141b'), r, { breite: 1.6, laenge: 4, dicht: 3, winkel: -0.6 });
  },
  stand(g, r) {
    schatten(g, 4, -1, 30, 7, 0.7);
    for (const s of [-20, 20]) zug(g, [s, 0], [s, -42], 2.4, '#3f2d24', r, 1);
    kiste(g, -22, -17, 22, 0, r, '#76553a', { winkel: 1.57, laenge: 10, breite: 4 });
    for (let i = 0; i < 26; i++) { const [a, b] = [-19 + i * 1.55, -18 - (i % 3) * 1.8]; const c = ['#a8382c', '#c98d35', '#6e7a3c', '#8a4a5e'][Math.floor(i / 7)]; g.fillStyle = tief(c, 0.3); kreis(g, a, b, 2.2); g.fillStyle = hell(c, 0.15); kreis(g, a - 0.5, b - 0.6, 1.3); }
    hauch(g, 0, -26, 20, 6, '#12162a', 0.4);
    for (let i = 0; i < 6; i++) male(g, [[-20 + i * 6.7, -53], [-13.3 + i * 6.7, -53], [-17.4 + i * 8.8, -32 + (i % 2)], [-26.2 + i * 8.8, -32 + (i % 2)]], (u, v) => (v > 0.75 ? tief(i % 2 ? '#cbbb95' : '#4f6b5c', 0.35) : hell(i % 2 ? '#cbbb95' : '#4f6b5c', 0.15 * (1 - v))), r, { winkel: 1.57, breite: 2.4, laenge: 9 });
  },
  grab_kreuz(g, r) { huegel(g, r); zug(g, [0, -6], [0.6, -25], 3, '#6b513c', r, 1); zug(g, [-6, -19], [7, -19.6], 2.7, '#6b513c', r, 1); zug(g, [-1, -7], [-0.6, -24], 0.8, '#b89a74', r); for (const [a, b] of [[-6, -1], [-2, 1], [3, 0.4], [6, -1.6]]) { strich(g, a, b, r.von(0, 3), 3.6, 1.6, '#5a7a48', r, 1); g.fillStyle = r.aus(['#d8d0c0', '#b5332b', '#d8d0c0']); kreis(g, a, b - 0.6, 1.3); } },
  grab_brett(g, r) { huegel(g, r); male(g, [[-5, -6], [-5.6, -20], [4.4, -21], [5, -6]], (u) => (u < 0.4 ? '#8a7254' : '#564334'), r, { winkel: 1.57, breite: 2.2 }); for (let i = 0; i < 2; i++) strich(g, 0, -16 + i * 3.4, 0, 6, 0.9, '#2b211c', r); },
  tuch(g, r) { for (const s of [-1, 1]) male(g, [[s * 9, -28], [0, -28], [s * 3, -19], [s * 7.6, -7], [s * 9.4, -7]], (u) => (u < 0.4 ? '#34323e' : '#16151c'), r, { winkel: 1.4, breite: 2, dicht: 2.6 }); zug(g, [-10, -28.4], [10, -28.4], 2.4, '#1c1b23', r, 1); },
  bretter(g, r) { male(g, [[-7, -15], [7, -15], [7, -1], [-7, -1]], '#14141c', r, { breite: 2 }); for (const [a, b, c, d] of [[-9, -14, 9, -10], [-9, -4, 9, -8], [-8, -1, 8, -14]]) { zug(g, [a, b], [c, d], 3, '#7d5f42', r, 1); zug(g, [a, b - 0.9], [c, d - 0.9], 0.7, '#b08e62', r); } },
  tuerbretter(g, r) { for (const [a, b, c, d] of [[-10, -23, 10, -17], [-10, -9, 10, -15], [-10, -5, 10, -4]]) { zug(g, [a, b], [c, d], 3.4, '#7d5f42', r, 1); zug(g, [a, b - 1], [c, d - 1], 0.8, '#b08e62', r); } },
  fackel(g, r) { zug(g, [0, 0], [0, -11], 1.7, '#5b4431', r, 1); for (let i = 0; i < 9; i++) strich(g, r.von(-1.6, 1.6), -13 - r() * 4, 1.57 + r.von(-0.3, 0.3), 4, 1.7, r.aus(['#ffb43c', '#ffe08a', '#f0782c']), r, 1); },
  rauch(g, r) { for (let i = 0; i < 12; i++) hauch(g, r.von(-5, 5), -10 + r.von(-5, 5), 7, 5.6, '#d3cfc6', 0.16); },
  frischfleck(g, r) { huegel(g, r); },
};
function huegel(g, r) {
  male(g, [[-10, 0], [-7, -6], [6, -6.4], [10, 0], [6, 3.6], [-7, 3.6]], (u, v) => (v < 0.4 ? '#7d5a3e' : '#432f28'), r, { breite: 2.4, laenge: 6, streu: 0.6 });
}

export function maleDinge() {
  const { bogen } = DING_PLATZ;
  const g = malgrund([0, 0, bogen.w, bogen.h], FEIN);
  for (const n of Object.keys(DINGE)) {
    const { x, y, w, h } = DING_PLATZ[n];
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.translate(x + w / 2, y + h - DING_FUSS);
    ZEICHNE[n](g, zufall(saat(n) + 11));
    g.restore();
  }
  relief(g, 0.3);
  tonung(g);
  return g.canvas;
}
