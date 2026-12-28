// Häuser der Weltkarte, gemalt: Jedes Haus aus orte.json bekommt sein eigenes Bild. Material, Dach, Farbe und Zutaten
// hängen an der Art des Orts und an seiner Id. Fenster sitzen dort, wo die Karte 'W' hat, die Tür bei 'D'.
// Dazu ein zweites Bild nur mit den erleuchteten Fenstern, das nachts darüberliegt.
import { maleFass, maleKiste } from './boden.js';
import { FEIN, FENSTER_HOCH, hausFeld } from './masse.js';
import { F, hauch, hell, kasten, kreis, male, malgrund, mix, rauschen, relief, saat, strich, tief, tonung, vieleck, zufall, zug } from './pinsel.js';

const T = 16;
const TUEREN = ['#5d3a28', '#4c5a48', '#3d5d5c', '#5b4430', '#6b2f2a', '#3a4560', '#6a5a34'];
const PUTZ = ['#bfa983', '#b39c7c', '#c4b594', '#a99a84', '#b8a08c', '#a8a690'];
const ZIEGEL = ['#8f4030', '#7f3d33', '#96523a', '#74463c'];
const SCHIEFER = ['#46566a', '#54505e', '#4a5a58', '#5a5a66'];

function fenster(g, x, y, w, h, r, liste, { bogen = false, hell: licht = true } = {}) {
  const p = bogen ? [[x, y + h], [x, y], [x + w * 0.2, y - w * 0.4], [x + w / 2, y - w * 0.65], [x + w * 0.8, y - w * 0.4], [x + w, y], [x + w, y + h]] : [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  male(g, p.map(([a, b]) => [x + w / 2 + (a - x - w / 2) * 1.22, y + h / 2 + (b - y - h / 2) * 1.15]), '#3b2e2a', r, { breite: 1.5, laenge: 6 });
  male(g, p, (u, v) => (u + v < 0.8 ? '#8295a0' : r() < 0.4 ? '#2b3846' : '#42535f'), r, { winkel: 1.2, breite: 1.6, laenge: 5, dicht: 2.4 });
  sprossen(g, x, y, w, h, r, bogen);
  zug(g, [x - 2, y + h + 1.4], [x + w + 2, y + h + 1.4], 1.7, '#a8977b', r);
  if (licht) liste.push([x, y, w, h, bogen, p]);
}
function sprossen(g, x, y, w, h, r, bogen) {
  zug(g, [x + w / 2, y - (bogen ? w * 0.5 : 0)], [x + w / 2, y + h], 0.9, '#30262a', r);
  zug(g, [x, y + h * 0.45], [x + w, y + h * 0.45], 0.9, '#30262a', r);
  if (w > 18) for (const t of [0.25, 0.75]) zug(g, [x + w * t, y], [x + w * t, y + h], 0.8, '#30262a', r);
}
/** Das Licht hinter den Fenstern, dazu ein Schein auf der Wand. */
function erleuchtet(g, liste, r) {
  for (const [x, y, w, h, bogen, p] of liste) {
    hauch(g, x + w / 2, y + h / 2, w * 1.1 + 4, h + 4, '#ffb45c', 0.3);
    male(g, p, (u, v) => (v < 0.55 ? mix('#ffd57a', '#fff0b8', r() * 0.8) : mix('#f0963c', '#ffc863', r())), r, { winkel: 1.2, breite: 1.6, laenge: 5, dicht: 2.4 });
    sprossen(g, x, y, w, h, r, bogen);
  }
}
function tuer(g, x, y, w, h, r, farbe, bogen) {
  const p = bogen ? [[x, y], [x, y - h * 0.65], [x + w * 0.2, y - h * 0.9], [x + w / 2, y - h], [x + w * 0.8, y - h * 0.9], [x + w, y - h * 0.65], [x + w, y]] : [[x, y], [x, y - h], [x + w, y - h], [x + w, y]];
  male(g, p.map(([a, b]) => [x + w / 2 + (a - x - w / 2) * 1.25, y + (b - y) * 1.08]), '#2c2322', r, { breite: 2 });
  male(g, p, (u, v) => tief(farbe, v < 0.2 ? 0.4 : u > 0.75 ? 0.3 : 0.05), r, { winkel: 1.57, breite: 2.3, laenge: 12 });
  zug(g, [x + 1, y - h * 0.8], [x + 1, y - 2], 0.8, hell(farbe, 0.3), r, 0.7);
  g.fillStyle = '#d9b25c'; kreis(g, x + w - 2.6, y - h * 0.45, 0.9);
  male(g, [[x - 3, y - 0.5], [x + w + 3, y - 0.5], [x + w + 4, y + 2.8], [x - 4, y + 2.8]], (u, v) => (v < 0.4 ? '#a59c8d' : '#6a6468'), r, { breite: 1.4 });
}
/** Breites Tor für Ställe, Schuppen und Lager. */
function tor(g, x, y, w, h, r, farbe) {
  male(g, [[x - 1.6, y], [x - 1.6, y - h - 1.6], [x + w + 1.6, y - h - 1.6], [x + w + 1.6, y]], '#271d1a', r, { breite: 2.2 });
  male(g, [[x, y], [x, y - h], [x + w, y - h], [x + w, y]], (u) => tief(farbe, u > 0.7 ? 0.3 : 0.05), r, { winkel: 1.57, breite: 3, laenge: 13 });
  for (const s of [0, w / 2]) { zug(g, [x + s + 1, y - 2], [x + s + w / 2 - 1, y - h + 2], 1.8, hell(farbe, 0.12), r); for (const q of [2, h - 2]) zug(g, [x + s + 0.6, y - q], [x + s + w / 2 - 0.6, y - q], 1.7, hell(farbe, 0.12), r); }
  zug(g, [x + w / 2, y], [x + w / 2, y - h], 1.1, '#1d1614', r, 1);
}
function dach(g, p, farbe, r, { art = 'ziegel', seed = 1, moos = 0.72 } = {}) {
  const [x0, y0, x1, y1] = kasten(p);
  const ton = (u, v, x, y) => { let c = v < 0.35 ? hell(farbe, 0.2 * (1 - v / 0.35)) : tief(farbe, (v - 0.35) * 0.35); if (u > 0.72) c = tief(c, (u - 0.72) * 1.2); if (rauschen(x / 11, y / 8, seed) > moos) c = mix(c, '#66703a', 0.55); return c; };
  male(g, p, ton, r, art === 'stroh' ? { winkel: 1.5, laenge: 13, breite: 2.4, dicht: 2.4, streu: 0.16 } : art === 'bretter' ? { winkel: 1.57, laenge: 15, breite: 3.4, dicht: 1.8, streu: 0.03 } : { winkel: 0, laenge: 7, breite: 3, dicht: 1.3, streu: 0.06 });
  g.save(); g.clip(vieleck(p));
  if (art === 'ziegel') for (let y = y0 + 3, z = 0; y < y1; y += 4.4, z++) for (let x = x0 + (z % 2) * 2.6; x < x1; x += 5.2) { const c = ton((x - x0) / (x1 - x0), (y - y0) / (y1 - y0), x, y); strich(g, x, y + 1.6, 0, 4.6, 0.9, tief(c, 0.5), r, 0.75); if (r() < 0.62) strich(g, x + r.von(-0.5, 0.5), y, r.von(-0.1, 0.1), 4, 2, hell(c, r.von(0, 0.2)), r, 0.8); }
  if (art === 'bretter') for (let x = x0 + 4; x < x1; x += 5) zug(g, [x, y0], [x, y1], 0.8, tief(farbe, 0.55), r, 0.8);
  g.restore();
  zug(g, p[0], p[1], 1.8, hell(farbe, 0.45), r);
  zug(g, p[0], p[p.length - 1], 1.3, hell(farbe, 0.25), r, 0.7);
  zug(g, [p[p.length - 1][0], p[p.length - 1][1] - 0.6], [p[2][0], p[2][1] - 0.6], 1.6, tief(farbe, 0.6), r);
}
function wand(g, x0, y0, x1, y1, r, farbe, art = 'putz') {
  const f = (u, v) => { let c = u < 0.5 ? hell(farbe, 0.18 * (1 - u * 2)) : tief(farbe, (u - 0.5) * 0.45); if ((y1 - y0) * v < 7) c = tief(c, 0.45); if (v > 0.8) c = mix(c, '#56603f', 0.35); return c; };
  const opt = art === 'stein' ? { laenge: 6, breite: 3.4, streu: 0.12, dicht: 1.5 } : art === 'bretter' ? { winkel: 1.57, laenge: 14, breite: 3.6, streu: 0.03, dicht: 2 } : art === 'ziegel' ? { laenge: 5, breite: 2.4, streu: 0.05 } : { laenge: 8, breite: 3.6, winkel: 0.5, streu: 0.8, dicht: 1.6 };
  male(g, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], f, r, opt);
  const an = (x, y) => f((x - x0) / (x1 - x0), (y - y0) / (y1 - y0));
  if (art === 'stein') for (let i = 0; i < (x1 - x0) * (y1 - y0) / 26; i++) { const [x, y] = [r.von(x0 + 3, x1 - 3), r.von(y0 + 4, y1 - 2)]; const c = an(x, y); strich(g, x, y + 1.4, 0, 6, 0.8, tief(c, 0.5), r, 0.7); strich(g, x, y, r.von(-0.05, 0.05), 5, 2.4, r() < 0.5 ? hell(c, 0.18) : mix(c, '#7c6f86', 0.3), r, 0.85); }
  if (art === 'ziegel') for (let y = y0 + 3, z = 0; y < y1; y += 3.4, z++) for (let x = x0 + 1 + (z % 2) * 2.6; x < x1 - 1; x += 5.2) if (r() < 0.75) strich(g, Math.min(x + 1.4, x1 - 2.4), y, 0, 3.8, 2, r() < 0.5 ? hell(an(x, y), r.von(0, 0.2)) : tief(an(x, y), r.von(0, 0.18)), r, 0.85);
  if (art === 'bretter') for (let x = x0 + 4; x < x1 - 1; x += 4.6) zug(g, [x, y0], [x, y1], 0.8, tief(farbe, 0.6), r, 0.8);
  zug(g, [x0 + 0.6, y0 + 4], [x0 + 0.6, y1], 1.1, hell(farbe, 0.4), r, 0.8);
  for (let x = x0; x < x1; x += 3) strich(g, x, y1 + r.von(-1, 1), -1.4 + r.von(-0.4, 0.4), 4.5, 1.2, r.aus(F.gras), r, 0.8);
}
const balken = (g, liste, r, farbe = F.balken) => { for (const [a, b] of liste) { zug(g, a, b, 3, farbe, r, 1); zug(g, [a[0] - 1, a[1] - 0.8], [b[0] - 1, b[1] - 0.8], 0.7, '#7c5d48', r, 0.6); } };
function schornstein(g, x, y, r, hoch = 18) {
  male(g, [[x - 4, y], [x - 4, y - hoch], [x + 4, y - hoch], [x + 4, y]], (u) => (u < 0.4 ? '#9a6a52' : '#543a38'), r, { breite: 1.9, laenge: 5 });
  zug(g, [x - 5, y - hoch - 0.6], [x + 5, y - hoch - 0.6], 2.4, '#2c2426', r);
}
/** Quergiebel oder ganze Giebelfront. */
function giebel(g, m, y, halb, hoch, r, farbe, dachfarbe, art, liste, fach) {
  const spitze = y - hoch;
  male(g, [[m - halb, y + 2], [m, spitze], [m + halb, y + 2]], (u) => (u < 0.5 ? hell(farbe, 0.14) : tief(farbe, 0.18)), r, art === 'bretter' ? { winkel: 1.57, breite: 3.4, laenge: 13, streu: 0.04 } : { winkel: 0.6, streu: 0.8, breite: 3.4 });
  if (fach) { const t = 0.46; balken(g, [[[m, spitze + 6], [m, y]], [[m - halb * (1 - t) + 1, y - hoch * t], [m + halb * (1 - t) - 1, y - hoch * t]], [[m - halb + 3, y + 0.6], [m + halb - 3, y + 0.6]]], r); }
  if (hoch > 34) fenster(g, m - 5, y - hoch * 0.42 - 3, 10, 10.5, r, liste);
  const u = 5;
  zug(g, [m - halb - u, y + 5], [m, spitze - 2.5], 5, hell(dachfarbe, 0.08), r, 1);
  zug(g, [m + halb + u, y + 5], [m, spitze - 2.5], 5, tief(dachfarbe, 0.3), r, 1);
  zug(g, [m - halb - u - 1, y + 3], [m - 0.6, spitze - 5], 1.3, hell(dachfarbe, 0.45), r);
}
function gaube(g, x, y, r, farbe, dachfarbe, liste) {
  wand(g, x, y - 16, x + 17, y, r, tief(farbe, 0.1));
  fenster(g, x + 4.5, y - 12, 8, 9, r, liste);
  dach(g, [[x + 8, y - 29], [x + 9.4, y - 29], [x + 22, y - 14], [x - 4, y - 14]], dachfarbe, r, { seed: 5 });
}
function markise(g, x, y, b, r, farben) {
  const n = Math.max(4, Math.round(b / 5));
  for (let i = 0; i < n; i++) { const w = b / n; male(g, [[x + i * w, y - 12], [x + (i + 1) * w, y - 12], [x + (i + 1) * w + (i + 1 - n / 2) * 0.3, y + 1 + (i % 2)], [x + i * w + (i - n / 2) * 0.3, y + 1 + (i % 2)]], (u, v) => tief(farben[i % 2], v * 0.35), r, { winkel: 1.57, breite: 2 }); }
}

/** Aushängeschild: ein Bild, das zum Ort passt. */
const ZEICHEN = [
  [/Hund/i, (g, x, y, r) => { for (const [a, b, w] of [[-3, -1, 2.6], [1, -1, 2.4], [4, -3, 1.9]]) strich(g, x + a, y + b, 0, 4, w, F.dunkel, r); strich(g, x, y + 3, 0, 11, 2.4, '#3f5f66', r); }],
  [/Fleisch|Schlacht|Wurst/i, (g, x, y, r) => { strich(g, x, y, 0.3, 8, 4, '#a5463c', r); strich(g, x - 1, y - 0.6, 0.3, 5, 1, '#e0c8a8', r); }],
  [/Schuh|Schuster|Leder|Sattl|Gerb/i, (g, x, y, r) => { strich(g, x - 1.6, y - 1.6, 1.57, 6, 3, F.dunkel, r); strich(g, x + 0.6, y + 2, 0, 7, 2.4, F.dunkel, r); }],
  [/Back|Brot|Bäck|Pastet/i, (g, x, y, r) => { strich(g, x, y, 0, 9, 4.6, '#a86c2e', r); for (const a of [-2, 0.6, 3]) strich(g, x + a, y - 0.6, 1.1, 2.6, 0.8, '#e6c68a', r); }],
  [/Schmied|Huf|Stell/i, (g, x, y) => { g.strokeStyle = F.dunkel; g.lineWidth = 2; g.beginPath(); g.arc(x, y - 0.4, 3.2, 2.4, 7.1); g.stroke(); }],
  [/Apothek|Arzt|Praxis|Hebamm|Kräuter/i, (g, x, y) => { g.fillStyle = '#7a2f2c'; g.fillRect(x - 1.3, y - 4.4, 2.6, 8.8); g.fillRect(x - 4.4, y - 1.3, 8.8, 2.6); }],
  [/Post|Telegraf|Schreib|Druck|Zeitung/i, (g, x, y) => { g.fillStyle = '#e8dcc0'; g.fillRect(x - 5, y - 3.2, 10, 6.8); g.strokeStyle = F.dunkel; g.lineWidth = 0.9; g.strokeRect(x - 5, y - 3.2, 10, 6.8); g.beginPath(); g.moveTo(x - 5, y - 3); g.lineTo(x, y + 1); g.lineTo(x + 5, y - 3); g.stroke(); }],
  [/Uhr/i, (g, x, y) => { g.fillStyle = '#e8dcc0'; kreis(g, x, y, 4.4); g.strokeStyle = F.dunkel; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x, y); g.lineTo(x + 2.4, y + 1); g.stroke(); }],
  [/Barbier|Scher|Schneid|Näh|Hut|Putzmach/i, (g, x, y, r) => { zug(g, [x - 3, y + 3], [x + 3, y - 4], 1.3, '#cfc8b8', r); zug(g, [x + 3, y + 3], [x - 3, y - 4], 1.3, '#cfc8b8', r); g.strokeStyle = F.dunkel; g.lineWidth = 1; for (const s of [-3.4, 3.4]) { g.beginPath(); g.arc(x + s, y + 4, 1.6, 0, 7); g.stroke(); } }],
  [/Fisch|Aal|Reus|Räucher/i, (g, x, y, r) => { strich(g, x - 0.6, y, 0, 8, 3.6, '#5f8080', r); strich(g, x + 4.4, y, 0.8, 3, 1.6, '#5f8080', r); strich(g, x + 4.4, y, -0.8, 3, 1.6, '#5f8080', r); }],
  [/Kerz|Licht|Lamp|Laternen/i, (g, x, y, r) => { strich(g, x, y + 1.4, 1.57, 6, 2.8, '#e8dcc0', r); strich(g, x, y - 3.4, 1.57, 2.6, 1.8, '#d98a35', r); }],
  [/Sarg|Tischl|Schrein|Säg|Holz|Wagen|Rad/i, (g, x, y) => { g.strokeStyle = F.dunkel; g.lineWidth = 1.3; g.beginPath(); g.arc(x, y, 4, 0, 7); for (let i = 0; i < 3; i++) { g.moveTo(x + 4 * Math.cos(i * 1.05), y + 4 * Math.sin(i * 1.05)); g.lineTo(x - 4 * Math.cos(i * 1.05), y - 4 * Math.sin(i * 1.05)); } g.stroke(); }],
  [/./, (g, x, y, r) => { strich(g, x, y + 1, 0, 6, 4.6, F.dunkel, r); strich(g, x, y - 3, 0, 3, 1.4, F.dunkel, r); }],
];
function schild(g, x, y, r, name, gross = false) {
  const s = gross ? 1.25 : 1;
  zug(g, [x - 8 * s, y - 8 * s], [x + 8 * s, y - 8 * s], 1.5, F.dunkel, r);
  male(g, [[x - 7 * s, y - 6.4 * s], [x + 7 * s, y - 6.4 * s], [x + 7 * s, y + 6 * s], [x - 7 * s, y + 6 * s]], (u, v) => (v < 0.6 ? '#b98f43' : '#9a7436'), r, { breite: 2 });
  g.save(); g.translate(x, y); g.scale(s, s); ZEICHEN.find(([re]) => re.test(name))[1](g, 0, 0, r); g.restore();
}

/** Was für ein Haus: Wandart, Farben, Dach. */
function wesen(h, r) {
  const a = h.ortArt;
  const putz = r.aus(PUTZ);
  const holz = r.aus(['#6d5640', '#5e4d3f', '#7a6248', '#665a4c']);
  const roh = r.aus(['#7b4a3c', '#80553f', '#6f4640']);
  const W = { wohnhaus: ['putz', 'fachwerk', 'fachwerk', 'stein', 'ziegel'], huette: ['bretter', 'bretter', 'stein'], hof: ['fachwerk', 'stein'], laden: ['putz', 'fachwerk', 'ziegel'], werkstatt: ['bretter', 'ziegel', 'fachwerk', 'stein'], gasthaus: ['fachwerk'], amt: ['putz', 'ziegel'], wache: ['stein'], schule: ['ziegel'], praxis: ['putz'], armenhaus: ['ziegel'], muehle: ['fachwerk'], backstube: ['putz', 'ziegel'], bahnhof: ['ziegel'], lager: ['bretter'], stall: ['bretter'], leichenhalle: ['stein'], kirche: ['stein'] };
  const wandart = r.aus(W[a] ?? ['putz']);
  const stroh = a === 'huette' ? r() < 0.6 : a === 'hof' ? r() < 0.6 : a === 'stall' ? r() < 0.5 : false;
  const bretter = !stroh && ['lager', 'stall', 'huette', 'werkstatt'].includes(a) && r() < 0.5;
  const schiefer = ['amt', 'wache', 'schule', 'bahnhof', 'leichenhalle', 'praxis', 'kirche'].includes(a) || r() < 0.4;
  return {
    wandart, fach: wandart === 'fachwerk', wart: wandart === 'fachwerk' ? 'putz' : wandart,
    farbe: wandart === 'stein' ? r.aus(['#8c8781', '#948a78', '#7f7f80']) : wandart === 'bretter' ? holz : wandart === 'ziegel' ? roh : putz,
    dachart: stroh ? 'stroh' : bretter ? 'bretter' : 'ziegel', dach: stroh ? r.aus(['#a27c3c', '#8f7440', '#97804c']) : bretter ? r.aus(['#5b4c40', '#54504c']) : schiefer ? r.aus(SCHIEFER) : r.aus(ZIEGEL),
    tuer: r.aus(TUEREN),
  };
}

function kirche(g, h, l, re, y, r, liste) {
  const s = '#8c8781';
  const m = l + 42;
  wand(g, m - 3, y - 46, re, y, r, s, 'stein');
  dach(g, [[m - 3, y - 100], [re - 10, y - 99], [re + 6, y - 43], [m - 3, y - 43]], F.schiefer, r, { seed: 2 });
  for (let c = 4; c < h.w; c += 3) { fenster(g, l + c * T + 3, y - 27, 10, 17, r, liste, { bogen: true }); male(g, [[l + c * T + 27, y - 36], [l + c * T + 31, y - 36], [l + c * T + 33, y], [l + c * T + 25.5, y]], (u) => (u < 0.5 ? '#a39b8c' : '#5f5e68'), r, { breite: 1.6, winkel: 1.57 }); }
  const mt = l + 20;
  wand(g, l, y - 108, l + 40, y, r, mix(s, '#a99b80', 0.4), 'stein');
  dach(g, [[mt - 0.5, y - 150], [mt + 0.5, y - 150], [l + 45, y - 105], [l - 5, y - 105]], F.schiefer, r, { seed: 3 });
  zug(g, [mt, y - 149], [mt, y - 161], 1.3, '#8c7440', r); zug(g, [mt - 3.4, y - 157], [mt + 3.6, y - 157], 1.2, '#8c7440', r);
  fenster(g, mt - 6, y - 86, 12, 15, r, liste, { bogen: true, hell: false });
  g.fillStyle = '#3b3029'; kreis(g, mt, y - 56, 8.2); g.fillStyle = '#d8cba8'; kreis(g, mt, y - 56, 6.4);
  zug(g, [mt, y - 56], [mt, y - 61], 0.9, '#241c1e', r); zug(g, [mt, y - 56], [mt + 3, y - 54], 0.9, '#241c1e', r);
  fenster(g, mt - 5, y - 26, 10, 14, r, liste, { bogen: true });
  // Das Portal steht dort, wo die Karte die Tür hat, in einem kleinen Vorbau
  const p = l + Math.floor(h.w / 2) * T + 8;
  giebel(g, p, y - 32, 14, 22, r, '#9a9284', F.schiefer, 'putz', liste, false);
  wand(g, p - 14, y - 33, p + 14, y, r, '#9a9284', 'stein');
  tuer(g, p - 8.5, y, 17, 28, r, '#5d3a28', true);
}

function ruine(g, h, l, re, y, r) {
  const s = '#857f76';
  const hoch = [];
  for (let x = l; x <= re; x += 8) hoch.push([x, y - 30 - r() * 38 * (0.4 + Math.abs(((x - l) / (re - l)) - 0.5))]);
  male(g, [[l, y], ...hoch, [re, y]], (u, v) => (v > 0.8 ? '#5b6546' : u < 0.4 ? hell(s, 0.12) : tief(s, 0.2)), r, { laenge: 6, breite: 3.4, streu: 0.12 });
  for (let i = 0; i < 170; i++) { const x = r.von(l + 3, re - 3); const top = hoch[Math.min(hoch.length - 1, Math.round((x - l) / 8))][1]; const b = r.von(top + 4, y - 2); strich(g, x, b + 1.4, 0, 6, 0.8, '#3e3c44', r, 0.7); strich(g, x, b, 0, 5, 2.4, r.aus(['#9a9284', '#777279', '#8c8574', '#6b7050']), r, 0.85); }
  for (let c = 1; c < h.w; c += 3) if (c !== Math.floor(h.w / 2)) male(g, [[l + c * T + 3, y - 9], [l + c * T + 3, y - 23], [l + c * T + 8, y - 30], [l + c * T + 13, y - 23], [l + c * T + 13, y - 9]], (u, v) => (v < 0.4 ? '#3f4a58' : '#22232c'), r, { breite: 2 });
  const p = l + Math.floor(h.w / 2) * T + 8;
  male(g, [[p - 9, y], [p - 9, y - 20], [p, y - 30], [p + 9, y - 20], [p + 9, y]], '#1a1a22', r, { breite: 2.4 });
  for (let i = 0; i < 60; i++) strich(g, r.von(l, re), y - r() ** 2 * 44, 1.4 + r.von(-0.5, 0.5), r.von(4, 9), 1.8, r.aus(['#4b5a36', '#5f6d40', '#39472f']), r, 0.8);
  for (let i = 0; i < 9; i++) strich(g, r.von(l, re), y + r.von(-3, 4), r.von(-0.4, 0.4), 6, 4, r.aus(['#8a8371', '#6d6962']), r, 1);
}

function wrack(g, h, l, re, y, r) {
  // Umgestürzter Waggon des Nachtzugs
  const schraeg = 7;
  male(g, [[l + 3, y - 34], [re - 2, y - 34 - schraeg], [re + 3, y - 5], [l - 1, y]], (u, v) => (v < 0.2 ? '#3a3f4e' : v > 0.75 ? '#2b2024' : u > 0.7 ? '#4a2a2a' : '#6b3430'), r, { winkel: -0.07, laenge: 11, breite: 3 });
  dach(g, [[l + 5, y - 48], [re - 6, y - 50 - schraeg], [re - 1, y - 33 - schraeg], [l + 2, y - 33]], '#3b3f49', r, { art: 'bretter', seed: 4 });
  for (let c = 0; c < h.w; c++) { const x = l + 6 + c * T; const b = y - 27 - (c / h.w) * schraeg; if (x > re - 12) break; male(g, [[x, b], [x + 9, b - 0.6], [x + 9.4, b + 10], [x, b + 10.6]], c % 2 ? '#15161e' : '#5c6d78', r, { breite: 1.8 }); zug(g, [x + 1, b + 1], [x + 6, b + 8], 0.8, '#b9c4c6', r, 0.6); }
  zug(g, [l, y - 13], [re, y - 13 - schraeg], 1.6, '#b08a45', r, 0.8);
  const p = l + Math.floor(h.w / 2) * T + 8;
  male(g, [[p - 6, y - 1], [p - 7, y - 25], [p + 6, y - 27], [p + 7, y - 2]], '#100e14', r, { breite: 2.4 });
  for (const x of [l + 13, l + 31, re - 27, re - 9]) { g.strokeStyle = '#1b1a20'; g.lineWidth = 2.6; g.beginPath(); g.arc(x, y - 2, 6, 0, 7); g.stroke(); g.strokeStyle = '#6b6a6c'; g.lineWidth = 0.8; g.beginPath(); g.arc(x - 0.6, y - 2.8, 6, 2.6, 5); g.stroke(); }
  for (let i = 0; i < 30; i++) strich(g, r.von(l - 6, re + 8), y + r.von(-3, 5), r.von(-0.8, 0.8), r.von(4, 10), 1.8, r.aus(['#3b2c26', '#5a4335', '#23222a', '#6d6960']), r);
}

export function maleHaus(h) {
  const feld = hausFeld(h);
  const g = malgrund([feld.x, feld.y, feld.w, feld.h], FEIN);
  const r = zufall(saat(h.id) + 3);
  const [l, re, y] = [h.x * T, (h.x + h.w) * T, (h.y + 4) * T];
  const liste = [];
  const a = h.ortArt;
  const tuerX = l + Math.floor(h.w / 2) * T + 8;
  let rauch = null;
  if (a === 'kirche') kirche(g, h, l, re, y, r, liste);
  else if (a === 'ruine') ruine(g, h, l, re, y, r);
  else if (a === 'wrack') wrack(g, h, l, re, y, r);
  else {
    const w = wesen(h, r);
    const niedrig = a === 'huette' || (a === 'stall' && h.w < 9);
    const wh = niedrig ? 29 : h.w > 10 ? 37 : 35;
    const dh = (niedrig ? 34 : h.w > 10 ? 45 : 40) + r.von(-3, 3);
    const ganzerGiebel = h.w <= 7 && !niedrig && w.dachart !== 'stroh' && r() < 0.5;
    const walm = !ganzerGiebel && (['amt', 'praxis', 'schule'].includes(a) || r() < 0.3);
    // Kamine hinter dem First
    if (!['lager', 'stall', 'leichenhalle'].includes(a)) {
      const n = h.w > 10 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const x = ganzerGiebel ? re - 14 : i ? l + 34 + r.von(0, 8) : re - 28 - r.von(0, 8);
        const top = y - wh - dh + (ganzerGiebel ? 26 : 5);
        const hoch = a === 'backstube' ? 26 : 17;
        schornstein(g, x, top, r, hoch);
        rauch ??= [x, top - hoch - 2];
      }
    }
    wand(g, l, y - wh, re, y, r, w.farbe, w.wart);
    if (w.fach) {
      const b = [[[l + 1.6, y - wh], [l + 1.6, y]], [[re - 1.6, y - wh], [re - 1.6, y]], [[l, y - 9], [tuerX - 10, y - 9]], [[tuerX + 10, y - 9], [re, y - 9]]];
      for (let c = 3; c < h.w; c += 3) if (Math.abs(l + c * T - tuerX) > 11) b.push([[l + c * T, y - wh], [l + c * T, y]]);
      if (h.w > 6) b.push([[l + 4, y - 9], [l + 13, y]], [[re - 4, y - 9], [re - 13, y]]);
      balken(g, b, r);
    }
    if (ganzerGiebel) giebel(g, (l + re) / 2, y - wh, (re - l) / 2 - 1, dh + 14, r, w.farbe, w.dach, w.wart, liste, w.fach);
    else {
      const e = walm ? 24 : 9;
      dach(g, w.dachart === 'stroh' ? [[l + 14, y - wh - dh], [re - 14, y - wh - dh - 1], [re + 7, y - wh + 5], [(l + re) / 2, y - wh + 7], [l - 7, y - wh + 5]] : [[l + e, y - wh - dh], [re - e, y - wh - dh + r.von(-1, 1)], [re + 6, y - wh + 4], [l - 6, y - wh + 4]], w.dach, r, { art: w.dachart, seed: saat(h.id) % 97, moos: r.von(0.66, 0.8) });
      if (w.dachart === 'stroh') for (let x = l - 6; x < re + 6; x += 1.7) strich(g, x, y - wh + 5 + r.von(-1.5, 2), 1.5 + r.von(-0.2, 0.2), 6, 1.2, r.aus(['#5d4524', '#8b6930', '#3e3020', '#b58f4c']), r);
      // Gauben oder ein Quergiebel über der Tür
      const quer = h.w >= 9 && w.dachart === 'ziegel' && (['gasthaus', 'bahnhof', 'schule'].includes(a) || r() < 0.35);
      if (quer) giebel(g, tuerX, y - wh + 1, h.w > 10 ? 27 : 23, h.w > 10 ? 46 : 40, r, w.farbe, w.dach, w.wart, liste, w.fach);
      if (w.dachart === 'ziegel' && (a === 'gasthaus' || a === 'armenhaus' || r() < 0.45)) for (const c of h.w > 10 ? [2, h.w - 3] : h.w > 7 && !quer ? [2, h.w - 3] : !quer ? [Math.floor(h.w / 2)] : []) gaube(g, l + c * T - 0.5, y - wh - dh * 0.32, r, w.farbe, w.dach, liste);
    }
    // Fenster, wo die Karte 'W' hat
    const schau = a === 'laden' || a === 'backstube';
    for (let c = 1; c < h.w; c += 3) {
      const x = l + c * T + 8;
      if (Math.abs(x - tuerX) < 12) continue;
      if (['lager', 'stall'].includes(a)) { fenster(g, x - 4, y - FENSTER_HOCH - 4, 8, 7, r, liste); continue; }
      if (schau && c === 1) {
        const b = h.w > 6 ? 30 : 24;
        const x0 = Math.min(x - 9, tuerX - 10 - b);
        fenster(g, Math.max(l + 3, x0), y - 23, b, 15, r, liste);
        for (let i = 0; i < 4; i++) strich(g, Math.max(l + 3, x0) + 4 + i * (b - 7) / 3, y - 11, 1.57, r.von(4, 7), 2.8, r.aus(['#5a3a2c', '#7a5a34', '#4a5648', '#803a34']), r);
        markise(g, Math.max(l + 1, x0 - 2), y - 22, b + 4, r, r.aus([['#d3c3a0', '#9c3a30'], ['#cbbb95', '#4f6b5c'], ['#d0c19c', '#44536e'], ['#c9b88f', '#8a6a34']]));
        continue;
      }
      const b = a === 'werkstatt' ? 13 : 11;
      fenster(g, x - b / 2, y - FENSTER_HOCH - 5, b, 11.5, r, liste);
      if (['wohnhaus', 'gasthaus', 'praxis'].includes(a) && r() < 0.6) { const f = r.aus(['#4f6b5c', '#44536e', '#6b3a34', '#6a5a3c']); for (const s of [-1, 1]) male(g, [[x + s * 9 - 2, y - 27], [x + s * 9 + 2, y - 27], [x + s * 9 + 2, y - 14], [x + s * 9 - 2, y - 14]], (u, v) => tief(f, v * 0.2), r, { winkel: 1.57, breite: 1.6 }); }
      if (a === 'wohnhaus' && r() < 0.35) for (let i = 0; i < 9; i++) { strich(g, x + r.von(-6, 6), y - 13, r.von(0, 3), 3, 1.8, '#5b7446', r); if (i % 2) { g.fillStyle = r.aus(['#b5463a', '#d8c9a8', '#c98d35']); kreis(g, x + r.von(-6, 6), y - 14.4, 0.9); } }
    }
    // Tür oder Tor
    if (['lager', 'stall'].includes(a) || (a === 'werkstatt' && w.wart === 'bretter')) tor(g, tuerX - 13, y, 26, 27, r, hell(w.farbe, 0.06));
    else tuer(g, tuerX - 7.5, y, 15, 27, r, w.tuer, a === 'leichenhalle' || a === 'schule');
    extras(g, h, a, l, re, y, wh, dh, tuerX, r, liste, w);
  }
  relief(g, 0.35);
  tonung(g);
  const licht = malgrund([feld.x, feld.y, feld.w, feld.h], FEIN);
  erleuchtet(licht, liste, zufall(saat(h.id)));
  return { bild: g.canvas, licht: licht.canvas, rauch, hatLicht: liste.length > 0 };
}

function extras(g, h, a, l, re, y, wh, dh, tx, r, liste, w) {
  const schildX = tx + (r() < 0.5 && a !== 'laden' ? -17 : 17);
  if (['laden', 'werkstatt', 'praxis', 'backstube'].includes(a)) schild(g, schildX, y - wh + 7, r, `${h.name} ${a === 'praxis' ? 'Arzt' : a === 'backstube' ? 'Brot' : ''}`);
  if (a === 'gasthaus') schild(g, tx + 19, y - wh + 6, r, h.name, true);
  if (a === 'amt') schild(g, schildX, y - wh + 7, r, `${h.name} Post`);
  if (['werkstatt', 'lager', 'stall', 'gasthaus', 'hof'].includes(a)) {
    for (const s of [0, 1]) if (r() < 0.65) { const x = s ? re - 9 : l + 9; (r() < 0.5 ? maleFass : maleKiste)(g, x, y + 2, r); }
  }
  if (a === 'wache') {
    // Blaue Lampe über der Tür
    zug(g, [tx - 5, y - wh + 3], [tx + 5, y - wh + 3], 1.4, F.dunkel, r); male(g, [[tx - 3.6, y - wh + 4], [tx + 3.6, y - wh + 4], [tx + 2.6, y - wh + 11], [tx - 2.6, y - wh + 11]], '#4f7fb8', r, { breite: 1.4, dicht: 3 });
    for (const x of [l + T + 8, re - T - 8]) for (const d of [-3.6, 0, 3.6]) zug(g, [x + d, y - 27], [x + d, y - 14], 1, '#1c1b22', r, 1);
  }
  if (a === 'bahnhof') {
    // Vordach auf Pfosten und eine Uhr
    for (let x = l + 6; x < re; x += 34) zug(g, [x, y - 26], [x, y + 1], 2, '#2c3a3a', r, 1);
    dach(g, [[l - 2, y - 35], [re + 2, y - 35], [re + 8, y - 26], [l - 8, y - 26]], '#4a5a58', r, { art: 'bretter', seed: 9 });
    g.fillStyle = '#241c1e'; kreis(g, tx, y - wh - 14, 7); g.fillStyle = '#e4d8b8'; kreis(g, tx, y - wh - 14, 5.6); zug(g, [tx, y - wh - 14], [tx, y - wh - 18.4], 0.9, '#241c1e', r); zug(g, [tx, y - wh - 14], [tx - 2.8, y - wh - 12.4], 0.9, '#241c1e', r);
  }
  if (a === 'leichenhalle') { zug(g, [tx, y - wh - 6], [tx, y - wh - 24], 2.4, '#c8bfa8', r, 1); zug(g, [tx - 6, y - wh - 18], [tx + 6, y - wh - 18], 2.2, '#c8bfa8', r, 1); }
  if (a === 'schule') { const x = l + 30; zug(g, [x - 4, y - wh - dh], [x - 4, y - wh - dh - 13], 1.8, F.dunkel, r, 1); zug(g, [x + 4, y - wh - dh], [x + 4, y - wh - dh - 13], 1.8, F.dunkel, r, 1); dach(g, [[x - 0.5, y - wh - dh - 20], [x + 0.5, y - wh - dh - 20], [x + 7, y - wh - dh - 11], [x - 7, y - wh - dh - 11]], F.schiefer, r); strich(g, x, y - wh - dh - 6, 1.57, 4, 4.4, '#b08a45', r, 1); }
  if (a === 'muehle') {
    // Mühlrad an der linken Wand, am Bach
    const [x, m, R] = [l - 3, y - 19, 20];
    g.strokeStyle = '#2c211c'; g.lineWidth = 3.6; g.beginPath(); g.ellipse(x, m, R * 0.72, R, 0, 0, 7); g.stroke();
    g.strokeStyle = '#8a6846'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(x - 0.8, m - 0.8, R * 0.72, R, 0, 0, 7); g.stroke();
    for (let i = 0; i < 10; i++) { const t = i / 10 * 6.283; const [px, py] = [x + Math.cos(t) * R * 0.72, m + Math.sin(t) * R]; zug(g, [x, m], [px, py], 1.5, '#5b4431', r, 1); strich(g, px, py, t + 1.57, 8, 3, '#7a5a3c', r, 1); }
    g.fillStyle = '#2c211c'; kreis(g, x, m, 3);
    for (let i = 0; i < 12; i++) strich(g, x + r.von(-14, 10), y + r.von(-1, 6), 0, 6, 1.4, r.aus(['#cbd8d6', '#7fa0a2']), r, 0.8);
  }
  if (a === 'hof') { for (let i = 0; i < 40; i++) strich(g, re - 24 + r.von(-9, 9), y - 1 - r() * 11 * (1 - 0), r.von(-0.6, 0.6), 6, 1.4, r.aus(['#c0a052', '#a2843e', '#d6bd74']), r); }
  if (a === 'wohnhaus' && r() < 0.4) { // Efeu
    const x0 = r() < 0.5 ? l + 4 : re - 5;
    for (let i = 0; i < 70; i++) { const t = r(); strich(g, x0 + r.von(-6, 6) * (1.2 - t), y - t * (wh + 6), r.von(0, 3), 3, 2, r.aus(['#3f5a3a', '#587044', '#2f4634']), r, 0.9); }
  }
}
