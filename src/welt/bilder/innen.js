// Innenräume: ein Bild je Haus, aus dem Textraster von innenraum(). Wände, Boden, Möbel und was zum Beruf gehört.
import { maleFass, maleKiste, maleSchutt } from './boden.js';
import { FEIN } from './masse.js';
import { hauch, hell, kreis, male, malgrund, mix, relief, saat, schatten, strich, tief, tonung, zufall, zug } from './pinsel.js';

const T = 16;
const kasten = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const WAND = { kirche: '#8c8781', ruine: '#6f6c68', leichenhalle: '#7d8584', wache: '#77746f', stall: '#6b5238', lager: '#64503c', werkstatt: '#75583e', muehle: '#8a7355', wrack: '#5a2f2c', taverne: '#7d5b3a', hof: '#94805c' };
const TAPETE = ['#6f7d68', '#8a6a58', '#6a6f86', '#94805a', '#7c5a62', '#5f7a7c', '#a08a68'];

export function maleInnen(h, raum) {
  const rows = raum.rows;
  const [w, hh] = [rows[0].length, rows.length];
  const [B, H] = [w * T, hh * T];
  const g = malgrund([0, 0, B, H], FEIN);
  const r = zufall(saat(h.id) + 5);
  const holz = r.aus(['#7a5a3c', '#6d4f38', '#84654a', '#6a5444']);
  const wand = WAND[h.art] ?? r.aus(TAPETE);
  const stein = 's' === rows.find((z) => /[swc]/.test(z)).match(/[swc]/)[0];
  g.fillStyle = '#0d0b12'; g.fillRect(0, 0, B, H);
  // Boden
  if (stein) {
    male(g, kasten(T - 2, 2 * T, B - T + 2, H - T + 2), (u, v) => mix('#6f6c70', '#55535e', v), r, { breite: 4, laenge: 9 });
    for (let y = 2 * T, z = 0; y < H - T; y += 10, z++) for (let x = T - (z % 2) * 7; x < B - T; x += 14) {
      const c = r.aus(['#827d79', '#747078', '#8d8677', '#676571']);
      const [x0, x1] = [Math.max(T, x + 0.8), Math.min(B - T, x + 13)];
      if (x1 - x0 > 3) male(g, kasten(x0, y + 0.8, x1, y + 9.2), (u, v) => (u + v < 0.6 ? hell(c, 0.14) : tief(c, 0.12)), r, { breite: 2.6, laenge: 7 });
    }
  } else {
    male(g, kasten(T - 2, 2 * T, B - T + 2, H - T + 2), holz, r, { laenge: 14, breite: 3 });
    for (let y = 2 * T, z = 0; y < H - T; y += 5.4, z++) {
      const c = mix(holz, r() < 0.5 ? '#93714e' : '#4d382a', r.von(0, 0.4));
      for (let x = T + 4; x < B - T; x += 9) strich(g, x, y + 2.7, r.von(-0.02, 0.02), 13, 4.4, c, r, 0.9);
      zug(g, [T, y], [B - T, y], 0.7, tief(holz, 0.6), r, 0.7);
      const f = T + 10 + r() * (B - 3 * T);
      zug(g, [f, y], [f, y + 5.2], 0.8, tief(holz, 0.65), r, 0.8);
    }
  }
  rows.forEach((z, y) => [...z].forEach((c, x) => { if (c === 'c') for (let i = 0; i < 14; i++) strich(g, x * T + r.von(0, 16), y * T + r.von(0, 16), r.von(0, 3), r.von(4, 9), 2.4, r.aus(['#1f1b1d', '#332c2a', '#141218']), r, 0.7); }));
  // Teppich, wo man wohnt oder betet
  const mitte = B / 2;
  if (h.art === 'kirche') male(g, kasten(mitte - 9, 2 * T + 6, mitte + 9, H - T), (u) => (u < 0.12 || u > 0.88 ? '#b08a45' : '#6e2a2c'), r, { winkel: 1.57, breite: 2.6 });
  else if (['wohnen', 'taverne', 'praxis', 'amt', 'laden'].includes(h.art)) {
    const c = r.aus(['#7a3530', '#3f5560', '#5c6240', '#7a5a34']);
    const [a, b] = [Math.min(B * 0.28, 44), Math.min(H * 0.17, 22)];
    const m = H * 0.6;
    male(g, kasten(mitte - a, m - b, mitte + a, m + b), (u, v) => (u < 0.08 || u > 0.92 || v < 0.13 || v > 0.87 ? '#b89a62' : u < 0.15 || u > 0.85 || v < 0.25 || v > 0.75 ? tief(c, 0.35) : c), r, { breite: 2, laenge: 6, dicht: 2.4 });
    for (const s of [-1, 1]) for (let y = m - b; y < m + b; y += 2) strich(g, mitte + s * (a + 1.6), y, 0, 3, 0.7, '#b89a62', r);
  }
  // Rückwand
  const y1 = 2 * T;
  const bretter = ['stall', 'lager', 'werkstatt', 'muehle', 'wrack', 'hof'].includes(h.art);
  male(g, kasten(T - 4, 0, B - T + 4, y1), (u, v) => tief(hell(wand, 0.1 * (1 - Math.abs(u - 0.5) * 2)), v < 0.2 ? 0.35 : 0.05), r, bretter ? { winkel: 1.57, laenge: 14, breite: 3.6, streu: 0.03 } : stein ? { laenge: 6, breite: 3.4, streu: 0.12 } : { winkel: 0.5, streu: 0.8, breite: 3.4 });
  if (bretter) for (let x = T; x < B - T; x += 6) zug(g, [x, 0], [x, y1], 0.8, tief(wand, 0.6), r, 0.7);
  else if (stein) for (let i = 0; i < B / 1.6; i++) { const [x, y] = [r.von(T, B - T), r.von(3, y1 - 3)]; strich(g, x, y + 1.4, 0, 6, 0.8, tief(wand, 0.5), r, 0.6); strich(g, x, y, 0, 5, 2.4, hell(wand, r.von(0, 0.2)), r, 0.8); }
  else {
    for (let x = T + 4; x < B - T; x += 8) for (let y = 5; y < 20; y += 7) strich(g, x + (y % 2) * 4, y, 1.57, 3, 1.4, hell(wand, 0.22), r, 0.5);
    male(g, kasten(T - 4, 22, B - T + 4, y1), (u, v) => (v < 0.2 ? '#8a6a48' : '#5a4130'), r, { winkel: 1.57, laenge: 7, breite: 3 });
  }
  zug(g, [T, y1 + 0.4], [B - T, y1 + 0.4], 1.8, '#2b2024', r, 1);
  g.save();
  g.beginPath(); g.rect(T, y1, B - 2 * T, H - y1 - T); g.clip();
  hauch(g, mitte, y1, B * 0.6, 9, '#12101e', 0.55);
  hauch(g, T, H / 2, 9, H * 0.6, '#12101e', 0.5);
  g.restore();
  // Seitenwände, Vorderwand, Ausgang
  const rahmen = (x0, a, x1, b) => male(g, kasten(x0, a, x1, b), (u, v) => mix('#2b2530', '#1a1720', v), r, { breite: 3, laenge: 9 });
  rahmen(0, 0, T, H); rahmen(B - T, 0, B, H); rahmen(0, H - T, B, H);
  zug(g, [T - 0.8, 2], [T - 0.8, H - T], 1.8, '#5d5058', r, 0.9); zug(g, [B - T + 0.8, 2], [B - T + 0.8, H - T], 1.8, '#3f3642', r, 0.9); zug(g, [T, H - T + 0.6], [B - T, H - T + 0.6], 1.8, '#5d5058', r, 0.9);
  const ex = raum.ausgang[0] * T;
  male(g, kasten(ex - 1, H - T, ex + 17, H), (u, v) => (v < 0.4 ? '#8a6a48' : '#c9a86c'), r, { breite: 3 });
  hauch(g, ex + 8, H - T, 15, 11, '#ffdf9a', 0.4);
  for (const x of [ex - 1.4, ex + 17.4]) zug(g, [x, H - T - 2], [x, H], 2.6, '#4d3526', r, 1);

  // An der Wand: Fenster, Bilder, Feuerstelle
  const frei = [];
  for (let x = 1; x < w - 1; x++) if (!'BAH'.includes(rows[2][x])) frei.push(x);
  const nimm = () => (frei.length ? frei.splice(Math.floor(r() * frei.length), 1)[0] : null);
  const kamin = ['wohnen', 'taverne', 'hof', 'backstube', 'amt', 'schule', 'praxis', 'wache', 'werkstatt'].includes(h.art);
  if (kamin) {
    const k = nimm();
    if (k !== null) {
      const x = k * T + 8;
      male(g, kasten(x - 11, 1, x + 11, y1 + 2), (u) => (u < 0.4 ? '#8f8478' : '#5c5660'), r, { laenge: 6, breite: 3.2 });
      male(g, [[x - 7, y1 + 1], [x - 7, 18], [x, 14], [x + 7, 18], [x + 7, y1 + 1]], '#17100f', r, { breite: 2 });
      for (let i = 0; i < 16; i++) strich(g, x + r.von(-5, 5), y1 - 2 - r() * 9, 1.57 + r.von(-0.3, 0.3), 5, 2, r.aus(['#ffb43c', '#f0782c', '#ffe08a']), r, 0.95);
      hauch(g, x, y1 + 8, 24, 13, '#ff9a40', 0.32);
      zug(g, [x - 13, 9], [x + 13, 9], 2.6, '#5a4130', r, 1);
    }
  }
  for (let i = 0; i < Math.max(1, Math.floor(w / 5)); i++) {
    const k = nimm();
    if (k === null) break;
    const x = k * T + 8;
    if (i % 2 === 0) {
      const hoch = h.art === 'kirche';
      male(g, kasten(x - 6.6, hoch ? 1 : 4, x + 6.6, 20), '#3b2e2a', r, { breite: 1.6 });
      male(g, kasten(x - 5, hoch ? 2.6 : 5.6, x + 5, 18.4), (u, v) => (hoch ? ['#8a3a34', '#b08a45', '#3f5f7a', '#4f6b4c'][Math.floor(u * 2) + 2 * Math.floor(v * 2)] : v < 0.5 ? '#93a8ac' : '#6a8088'), r, { breite: 2, laenge: 5 });
      zug(g, [x, 4], [x, 19], 1, '#30262a', r, 1); zug(g, [x - 5, 11.6], [x + 5, 11.6], 1, '#30262a', r, 1);
      if (['wohnen', 'taverne', 'praxis'].includes(h.art)) for (const s of [-1, 1]) male(g, [[x + s * 9, 3], [x + s * 4, 3], [x + s * 6.6, 21], [x + s * 9.4, 21]], r.aus(['#8a4438', '#b09a6a', '#4f6470']), r, { winkel: 1.57, breite: 1.8 });
    } else if (bretter) { for (let j = 0; j < 3; j++) { zug(g, [x - 5 + j * 5, 8], [x - 5 + j * 5, 17], 1.3, '#7a5a3c', r, 1); strich(g, x - 5 + j * 5, 8, 0, 4, 2, '#7d8088', r, 1); } } else {
      male(g, kasten(x - 5.6, 6, x + 5.6, 17), '#8c7038', r, { breite: 1.4 });
      male(g, kasten(x - 4.2, 7.4, x + 4.2, 15.6), (u, v) => (v > 0.6 ? '#4a5540' : '#8a8a78'), r, { breite: 1.8 });
      g.fillStyle = '#2b2226'; kreis(g, x, 12.4, 1.6, 2.6);
    }
  }

  // Möbel; nebeneinanderliegende Tische werden ein langer
  const lebensmittel = (x, y) => { const n = r(); if (n < 0.35) { strich(g, x, y, 0, 5, 3, '#b07a3c', r, 1); } else if (n < 0.65) { g.fillStyle = '#d8cfb8'; kreis(g, x, y, 2.6, 1.8); g.fillStyle = '#8a4a34'; kreis(g, x, y - 0.3, 1.5, 0.9); } else { strich(g, x, y, 1.57, 4.4, 2.4, '#7d8a80', r, 1); } };
  const auf = {
    laden: (x, y) => { for (let i = 0; i < 3; i++) strich(g, x - 4 + i * 4, y, 1.57, 4.6, 2.8, r.aus(['#8a4a3a', '#5f7a6c', '#c98d35', '#cfc3a8', '#4f6480']), r, 1); },
    amt: (x, y) => { g.fillStyle = '#e4d9be'; g.fillRect(x - 5, y - 2.4, 5, 5.4); g.fillRect(x + 1, y - 1.6, 4, 4.6); zug(g, [x + 5, y - 4], [x + 3, y + 1], 0.8, '#cfc8b8', r, 1); },
    praxis: (x, y) => { for (const [d, c] of [[-4, '#6f9a94'], [0, '#a8583c'], [4, '#c9b98a']]) strich(g, x + d, y - 1, 1.57, 5, 2.2, c, r, 1); },
    werkstatt: (x, y) => { strich(g, x - 2, y, 0.3, 8, 1.4, '#7a5a3c', r, 1); strich(g, x + 2, y - 1, 1.2, 3.4, 2.4, '#7d8088', r, 1); },
    backstube: (x, y) => { for (let i = 0; i < 3; i++) strich(g, x - 4 + i * 4, y, 0.3, 4.6, 3, '#b07a3c', r, 1); },
    leichenhalle: () => {},
  };
  auf.wache = auf.schule = auf.halle = auf.amt;
  const ding = {
    T(x, y, z, xx) {
      let n = 1;
      while (rows[z][xx + n] === 'T') n++;
      if (rows[z][xx - 1] === 'T') return;
      const [x0, x1] = [x + 0.6, x + n * T - 0.6];
      const bank = ['kirche', 'halle', 'schule'].includes(h.art);
      schatten(g, (x0 + x1) / 2, y + 14.5, (x1 - x0) / 2 + 3, 4, 0.7);
      const c = r.aus(['#8a6440', '#7a5638', '#94704a']);
      male(g, kasten(x0 + 1, y + 7, x1 - 1, y + 15), (u, v) => tief(c, 0.45 + v * 0.2), r, { breite: 2.4 });
      if (h.art === 'leichenhalle') {
        male(g, kasten(x0 - 1, y - 1, x1 + 1, y + 10), '#8b9090', r, { breite: 2.4 });
        male(g, [[x0 + 1, y + 3], [x0 + 5, y], [x1 - 1, y + 1], [x1, y + 8], [x0 + 2, y + 8.6]], (u, v) => (v < 0.5 ? '#e0dac8' : '#a8a496'), r, { breite: 2, winkel: 0.2 });
        return;
      }
      male(g, kasten(x0, y + (bank ? 2 : -1), x1, y + 9), (u, v) => (v < 0.2 ? hell(c, 0.3) : u > 0.8 ? tief(c, 0.15) : c), r, { laenge: 10, breite: 2.6 });
      if (bank) { male(g, kasten(x0, y - 3, x1, y + 2.4), (u, v) => tief(c, v * 0.4), r, { breite: 2.2, laenge: 10 }); return; }
      for (let i = 0; i < n; i++) (auf[h.art] ?? lebensmittel)(x + 8 + i * T, y + 3.6);
      if (['taverne', 'wohnen', 'hof'].includes(h.art)) { strich(g, x0 + 3, y + 1, 1.57, 5, 1.7, '#e8dcc0', r, 1); strich(g, x0 + 3, y - 2.4, 1.57, 2.4, 1.4, '#ffb43c', r, 1); }
    },
    B(x, y) {
      schatten(g, x + 9, y + 11, 10, 3.4, 0.7);
      male(g, kasten(x + 0.4, y - 17, x + 15.6, y + 11), (u) => (u < 0.15 ? '#8a6440' : '#4d3526'), r, { winkel: 1.57, breite: 2.6 });
      for (let i = 0; i < 3; i++) {
        const b = y - 7 + i * 8;
        g.fillStyle = '#1d1517'; g.fillRect(x + 2, b - 7, 12, 7);
        const buch = ['amt', 'schule', 'wohnen', 'wache', 'kirche'].includes(h.art);
        for (let k = 0; k < (buch ? 6 : 3); k++) buch ? strich(g, x + 3 + k * 2, b - 3, 1.57, r.von(4.4, 6), 1.7, r.aus(['#7a3530', '#3f5560', '#8a7038', '#5c6240', '#4a3a4e']), r, 1) : strich(g, x + 4 + k * 4, b - 2.4, 1.57, 4.4, 3, r.aus(['#6f9a94', '#a8583c', '#c9b98a', '#7d8a80', '#8a6a34']), r, 1);
        zug(g, [x + 1, b + 0.4], [x + 15, b + 0.4], 1.3, '#94704a', r, 1);
      }
    },
    A(x, y, z, xx) {
      if (rows[z][xx - 1] === 'A') return;
      const n = rows[z][xx + 1] === 'A' ? 2 : 1;
      const x1 = x + n * T;
      schatten(g, (x + x1) / 2, y + 14, n * 8 + 4, 4, 0.7);
      male(g, kasten(x, y + 2, x1, y + 14), (u, v) => tief('#8c8781', v * 0.4), r, { breite: 3 });
      if (h.art !== 'ruine') { male(g, kasten(x - 1, y - 1, x1 + 1, y + 6), (u, v) => (v > 0.75 ? '#b08a45' : '#ded5c0'), r, { breite: 2 }); const m = (x + x1) / 2; zug(g, [m, y + 1], [m, y - 17], 2, '#c9a14e', r, 1); zug(g, [m - 5, y - 11], [m + 5, y - 11], 1.8, '#c9a14e', r, 1); for (const s of [-10, 10]) { strich(g, m + s, y - 2, 1.57, 6, 1.8, '#e8dcc0', r, 1); strich(g, m + s, y - 6, 1.57, 2.6, 1.6, '#ffb43c', r, 1); hauch(g, m + s, y - 5, 7, 7, '#ffc863', 0.4); } } else for (let i = 0; i < 8; i++) strich(g, r.von(x, x1), y + r.von(2, 12), r.von(0, 3), 6, 2, '#5b6a42', r);
    },
    C: (x, y) => maleKiste(g, x + 8, y + 14, r), V: (x, y) => maleFass(g, x + 8, y + 15, r), r: (x, y) => maleSchutt(g, x + 8, y + 14, r),
    H(x, y) { for (let i = 0; i < 4; i++) { zug(g, [x + 2 + i * 4, y - 14], [x + 2 + i * 4, y + 13], 1.5, h.art === 'stall' ? '#6b4d32' : '#23222a', r, 1); zug(g, [x + 1.5 + i * 4, y - 13], [x + 1.5 + i * 4, y + 12], 0.5, '#8f8b94', r, 0.7); } for (const b of [-12, 11]) zug(g, [x, y + b], [x + 16, y + b], 1.8, h.art === 'stall' ? '#7a5a3c' : '#2f2e38', r, 1); },
  };
  rows.forEach((z, y) => [...z].forEach((c, x) => ding[c]?.(x * T, y * T, y, x)));
  relief(g, 0.35);
  tonung(g);
  return g.canvas;
}
