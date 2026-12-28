// Figuren: jede Person im Dorf bekommt ein eigenes Blatt (4 Richtungen mal 3 Bilder). Kleidung, Hut und was sie trägt,
// kommen aus Beruf, Alter, Geschlecht und Lager; Farben und Statur aus der Id.
import { FEIN, FIGUR } from './masse.js';
import { hell, kreis, male, malgrund, relief, saat, schatten, strich, tief, tonung, zufall, zug } from './pinsel.js';

const LAGER = {
  'faction:kirchspiel': ['#38344a', '#4a4256', '#2f3444', '#5a4a52', '#443c3c'],
  'faction:muehle': ['#8a7350', '#7a5c3c', '#96805a', '#6a5440', '#7d6a58'],
  'faction:moorleute': ['#4c5c3c', '#5a5a3c', '#3d5450', '#66603f', '#48503f'],
  'faction:bahnleute': ['#6b3c32', '#34435c', '#54403a', '#7a4a34', '#3e4650'],
};
const SCHUERZE = [
  [/Schlacht|Fleisch|Wurst/i, 'blut'], [/Schmied|Gerb|Schust|Böttch|Fassbind|Töpf|Steinmetz|Tischl|Wagenbau|Rahmen/i, 'leder'],
  [/Bäck|Back|Müll|Mehl|Wirtin|Köchin|Magd|magd|Wäsch|Hebamme|Kranken|Brau|Mälz|Bade|Käse|Milch|pfleg|Totenw|Polster|Krämer|Apothek|Vermieter/i, 'weiss'],
];
const HAND = [
  [/Nachtw|Latern|Lampen|Moorf/i, 'laterne'], [/hirt|Schäf|Hüte|Moorbote|Bohlen|Feldm|Landv|Viehh/i, 'stab'],
  [/Post|Brief|Bote|Botin|Paket|Laufb|Arzt|Hebamme|Kassen|Lohn|Schreib|schreib|Gepäck/i, 'tasche'],
  [/Händler|sammler|Kräuter|sucher|binder|flecht|Kranz|Fisch|Aal|Perlen|Ähren|Obst|Reisig|Eier|Imker|Wäsch|Korb|Blumen/i, 'korb'],
  [/Bruch|brecher|klopf|Torf|Schmied|Damm|Totengr|Lehm|Steinm|Pflüg|bauer|Bahnd|Ausbess/i, 'werkzeug'],
];
const HAAR = ['#4a3226', '#2c211f', '#6e4a2c', '#8a5a30', '#a8844e', '#5a4538', '#7a3e24'];
const finde = (liste, text) => liste.find(([re]) => re.test(text))?.[1] ?? null;

/** Wie jemand aussieht, fest je Person. */
export function aussehen(b) {
  const r = zufall(saat(b.id));
  const t = b.trade ?? '';
  const frau = b.sex === 'f';
  const kind = b.age < 14;
  const alt = b.age >= 62;
  const a = {
    id: b.id, frau, kind, alt, rock: frau && !(kind && r() < 0.3), dick: !kind && r() < (/Wirt|Bäck|Müller|Schlacht|Brau|Krämer/i.test(t) ? 0.75 : 0.16),
    gross: kind ? 0.6 + b.age * 0.014 : (frau ? 0.97 : 1.03) * r.von(0.95, 1.05) * (alt ? 0.96 : 1),
    mantel: r.aus(LAGER[b.faction] ?? ['#6a5a4a']), haut: r.aus(['#d8aa84', '#e0b890', '#cc9c78', '#d6a68c']), haar: alt ? r.aus(['#b8b2a8', '#97918a', '#d2ccc0']) : r.aus(HAAR),
    schuerze: kind ? null : finde(SCHUERZE, t), hand: kind ? null : finde(HAND, t), bart: !frau && !kind && r() < (alt ? 0.7 : 0.4), schal: r() < 0.28 ? r.aus(['#a92c25', '#c98d35', '#4f6b7c', '#6e7a3c', '#8a4a5e']) : null, knoepfe: false, hose: r.aus(['#25212a', '#3a2f2a', '#2f3436']),
    hut: kind ? (frau ? null : r() < 0.6 ? 'kappe' : null) : frau ? r.aus(['haube', 'haube', 'tuch', 'tuch', null, 'krempe']) : r.aus(['hut', 'krempe', 'krempe', 'kappe', 'kappe', null]),
    hutfarbe: r.aus(['#4a3b2c', '#33303a', '#4d4238', '#3c4238']),
  };
  if (/Wachtmeister/.test(t)) Object.assign(a, { hut: 'helm', mantel: '#263350', knoepfe: true, schal: null, bart: true });
  else if (/Pfarrer|Küster|Kloster/i.test(t)) Object.assign(a, { hut: /Pfarrer/.test(t) ? 'krempe' : null, hutfarbe: '#1c1b22', mantel: /Kloster/.test(t) ? '#5e4a38' : '#1f1d26', robe: true, kragen: !/Kloster/.test(t), schal: null, schuerze: null });
  else if (/Schranken|Bahnhof|Strecken|Postill|Briefträg|Postmeister|Leitungs|Gemeindediener|Marktauf|Gepäck/.test(t) && !/witwe/.test(t)) Object.assign(a, { hut: 'schirm', hutfarbe: '#202a40', mantel: /Post|Brief/.test(t) ? '#6e2f2a' : '#2f3d58', knoepfe: true });
  else if (/Leichen|Totengräber|Sarg|Arzt|Schreiber|Apotheker/i.test(t) && !frau) Object.assign(a, { hut: 'hut', hutfarbe: '#231f29', mantel: r.aus(['#26242e', '#33313a']) });
  else if (/witwe|Witwen/i.test(t)) Object.assign(a, { hut: 'schleier', mantel: '#24222b' });
  else if (/Schornstein|Ruß|Heizer/i.test(t)) a.mantel = '#2b2a2f';
  else if (/Müller|Mehl/i.test(t)) a.mantel = '#b5a78c';
  return a;
}
export const SONDER = {
  ermittler: { id: 'ermittler', gross: 1.06, mantel: '#7d6444', haut: '#dcb08a', haar: '#3a2a22', hut: 'krempe', hutfarbe: '#5a452f', schal: '#a92c25', hose: '#25212a', hand: null, kragenhoch: true },
  rivale: { id: 'rivale', gross: 1.08, mantel: '#1f5148', haut: '#dcc0a4', haar: '#1f1a1c', hut: 'hut', hutfarbe: '#1c1b22', knoepfe: true, schal: '#d8cba8', hose: '#1f1d24', hand: 'stock' },
};

/** Eine Figur, Fußpunkt bei (0, 0). richtung: 0 unten, 1 links, 2 rechts, 3 oben. schritt: 0 steht, 1 und 2 laufen. */
function figur(g, L, richtung, schritt) {
  const r = zufall(saat(L.id) + richtung * 7);
  const seite = richtung === 1 || richtung === 2;
  const s = richtung === 1 ? -1 : 1;
  const vorn = richtung === 0;
  const M = L.mantel;
  const lang = L.rock || L.robe;
  const gang = schritt === 1 ? 1 : schritt === 2 ? -1 : 0;
  schatten(g, 1, -0.5, 8.4, 3, 0.7);
  g.save();
  g.scale(L.gross, L.gross);
  const sp = (p) => p.map(([a, b]) => [a * s, b]);
  // Beine und Schuhe
  const bein = (x, dx, hub) => {
    if (!lang) strich(g, x + dx * 0.5, -4 - hub * 0.4, 1.57 - dx * 0.1, 8, 2.8, L.hose ?? '#25212a', r, 1);
    strich(g, x + dx + (seite ? s * 0.8 : 0), -0.7 - hub, 0, seite ? 3.6 : 2.6, 1.9, '#17141a', r, 1);
  };
  if (seite) { bein(-1.2, gang * 3 * s, gang > 0 ? 0 : gang ? 1 : 0); bein(1.2, -gang * 3 * s, gang > 0 ? 1 : 0); } else { bein(-2.3, 0, gang > 0 ? 1.7 : 0); bein(2.3, 0, gang < 0 ? 1.7 : 0); }
  if (gang) g.translate(0, -0.7);
  // Körper
  const u0 = lang ? -1 : -5;
  const saum = L.dick ? 7.4 : lang ? (L.robe ? 5.8 : seite ? 6.2 : 7) : seite ? 4.8 : 5.6;
  const bauch = L.dick ? 7.2 : seite ? 3.9 : 4.7;
  const schwung = lang ? gang * 0.8 : 0;
  const ton = (u, v) => (u < 0.3 ? hell(M, 0.24) : u > 0.62 ? tief(M, 0.42) : tief(M, v * 0.12));
  male(g, L.rock ? [[-3.2, -19.4], [3.2, -19.4], [L.dick ? 5.8 : 3.4, -13], [saum + schwung, u0], [-saum + schwung, u0], [L.dick ? -5.8 : -3.6, -13]] : [[-3.6, -19.6], [3.6, -19.6], [bauch, -13], [saum + schwung, u0], [-saum + schwung, u0 - 0.4], [-bauch, -13]], ton, r, { winkel: 1.5, laenge: 8, breite: 2, dicht: 3.4, streu: 0.16, deck: 1 });
  const arm = (x, dx, c) => { zug(g, [x, -17.4], [x * 1.25 + dx, -9.6], 2.4, c, r, 1); g.fillStyle = tief(L.haut, 0.1); kreis(g, x * 1.25 + dx, -8.8, 1.2); };
  if (L.schuerze && richtung !== 3) {
    const [c, d] = L.schuerze === 'leder' ? ['#7a5636', '#4a3426'] : ['#cfc3a8', '#9a917f'];
    male(g, seite ? sp([[0.4, -14.6], [3.8, -14.2], [saum - 0.6, u0 - 1], [0.8, u0 - 1]]) : [[-2.8, -15.4], [2.8, -15.4], [saum - 2, u0 - 1.2], [-saum + 2, u0 - 1.2]], (u) => (u < 0.6 ? c : d), r, { winkel: 1.57, breite: 1.4, dicht: 2.6 });
    if (L.schuerze === 'blut') for (let i = 0; i < 5; i++) strich(g, (seite ? 2 * s : 0) + r.von(-2, 2), -10 + r.von(-3, 4), 1.4, 2.4, 1.3, '#8c211f', r, 0.9);
  }
  if (L.schuerze && richtung === 3) { zug(g, [-4, -13.4], [4, -13.4], 1, '#cfc3a8', r, 1); zug(g, [0, -13], [1.4, -8.6], 1.1, '#cfc3a8', r, 1); }
  // Arme, mit dem, was sie halten
  if (seite) arm(1.2 * s, (L.hand === 'laterne' ? 4 : 1.6) * s - gang * 2 * s, s > 0 ? tief(M, 0.32) : hell(M, 0.2));
  else { arm(-4.4, gang * 0.5, hell(M, 0.16)); arm(4.4, gang * 0.5, tief(M, 0.42)); }
  const h = seite ? [(1.5 + (L.hand === 'laterne' ? 4 : 1.6) - gang * 2) * s, -8.6] : [vorn ? 6 : -6, -8.6];
  if (L.hand === 'laterne') { g.fillStyle = '#251d1b'; g.fillRect(h[0] - 2.4, h[1] + 0.8, 4.8, 6.2); g.fillStyle = '#ffd87c'; g.fillRect(h[0] - 1.4, h[1] + 2, 2.8, 3.8); } else if (L.hand === 'stab' || L.hand === 'stock') zug(g, [h[0], L.hand === 'stab' ? -25 : -10], [h[0] + 0.6, -0.4], 1.4, L.hand === 'stab' ? '#6b4d32' : '#1c1a1f', r, 1); else if (L.hand === 'tasche') { zug(g, [-2.6 * s, -19], [3.6 * s, -11], 0.9, '#4a3020', r, 1); male(g, [[h[0] - 3, -12], [h[0] + 3, -12], [h[0] + 3, -7], [h[0] - 3, -7]], (u, v) => (v < 0.4 ? '#8a5c36' : '#5a3a26'), r, { breite: 1.4, laenge: 4 }); } else if (L.hand === 'korb') { male(g, [[h[0] - 3.8, -9], [h[0] + 3.8, -9], [h[0] + 2.8, -4.6], [h[0] - 2.8, -4.6]], (u) => (u < 0.4 ? '#b08a52' : '#6e4f30'), r, { breite: 1.1, laenge: 4, dicht: 3 }); for (let i = 0; i < 4; i++) strich(g, h[0] - 2.4 + i * 1.6, -9.4, 0.4, 2, 1.5, ['#6e7a3c', '#c98d35', '#cfc3a8', '#8a4a3a'][(saat(L.id) + i) % 4], r, 1); } else if (L.hand === 'werkzeug') { zug(g, [h[0], -4], [h[0] - 1.4 * s, -23], 1.3, '#7a5a3c', r, 1); strich(g, h[0] - 1.4 * s, -23, 0.2, 5, 2, '#7d8088', r, 1); }
  if (L.knoepfe && richtung !== 3) { g.fillStyle = '#e0b95c'; for (let i = 0; i < 3; i++) kreis(g, seite ? 1.6 * s : 0, -17 + i * 3, 0.65); }
  if (L.knoepfe) zug(g, [-4, -10.6], [4, -10.6], 1.1, '#17141a', r);
  if (L.kragen && richtung !== 3) { g.fillStyle = '#e8e0cc'; g.fillRect((seite ? 1 * s : 0) - 1.2, -19.6, 2.4, 1.8); }
  if (L.kragenhoch) zug(g, [-3.6, -19.4], [3.6, -19.4], 2.4, tief(M, 0.25), r, 1);
  // Kopf
  const haut = L.haut;
  const hinten = richtung === 3;
  const [k0, k1, k2] = hinten ? [tief(L.haar, 0.3), L.haar, hell(L.haar, 0.2)] : [tief(haut, 0.32), haut, hell(haut, 0.4)];
  g.fillStyle = k0; kreis(g, 0.4, -23, 3.7, 4.2);
  g.fillStyle = k1; kreis(g, -0.3, -23.3, 3.1, 3.8);
  g.fillStyle = k2; kreis(g, -1.3, -24, 1.4, 1.8);
  if (seite) { g.fillStyle = tief(haut, 0.12); kreis(g, 3.5 * s, -22.6, 0.9); g.fillStyle = '#2a1d1e'; kreis(g, 1.9 * s, -23.6, 0.6); }
  if (vorn) { g.fillStyle = '#2a1d1e'; for (const x of [-1.5, 1.5]) kreis(g, x, -23.4, 0.6); g.fillStyle = tief(haut, 0.22); kreis(g, 0.2, -22, 0.6, 0.8); strich(g, 0, -20.7, 0, 1.8, 0.6, '#8a4a3e', r, 0.8); }
  if (L.bart && !hinten) male(g, seite ? sp([[-0.8, -22], [3.6, -21.6], [2.4, -17.4], [-0.2, -18]]) : [[-3, -22.2], [-1.2, -21.4], [1.2, -21.4], [3, -22.2], [1.8, -17.4], [-1.8, -17.4]], L.haar, r, { winkel: 1.57, breite: 1, laenge: 3, dicht: 3 });
  if (L.schal) { zug(g, [-3.6, -19.4], [3.6, -19.4], 2.3, L.schal, r, 1); if (!vorn) zug(g, [-2.4 * s, -18.6], [-4.4 * s, -12.4], 1.9, tief(L.schal, 0.15), r, 1); else zug(g, [2, -18.4], [2.4, -13], 1.9, tief(L.schal, 0.15), r, 1); }
  // Haar und Hut
  const oben = (p, c) => male(g, seite ? sp(p) : p, (u) => (u < 0.35 ? hell(c, 0.22) : u > 0.7 ? tief(c, 0.25) : c), r, { breite: 1.3, laenge: 5, dicht: 3, deck: 1 });
  if (!['haube', 'schleier', 'tuch', 'helm'].includes(L.hut)) {
    if (seite) oben([[-3.4, -21], [-4, -26], [-1, -28], [2.8, -27.2], [2.8, -25.8], [-0.8, -25.2], [-1.6, -21]], L.haar);
    else if (vorn) oben([[-3.9, -22.6], [-4, -26], [-1.6, -28], [1.8, -28], [4, -26], [3.9, -22.6], [3, -25.2], [0, -26], [-3, -25.2]], L.haar);
    if (L.frau && !vorn) { const x = seite ? -4.2 * s : 0; const y = hinten ? -24 : -23; g.fillStyle = tief(L.haar, 0.2); kreis(g, x, y, 2.2); g.fillStyle = hell(L.haar, 0.12); kreis(g, x - 0.4, y - 0.4, 1.3); }
    if (L.frau && L.kind) for (const x of seite ? [-3.6 * s] : [-4, 4]) zug(g, [x, -23], [x * 1.1, -17.6], 1.8, L.haar, r, 1);
  }
  const H = L.hutfarbe ?? '#231f29';
  if (L.hut === 'hut') { oben([[-3.6, -26], [-3.2, -32.4], [3.2, -32.4], [3.6, -26]], H); zug(g, [-5.6, -26.2], [5.6, -26.2], 1.6, H, r, 1); zug(g, [-3.2, -27.6], [3.2, -27.6], 1, hell(H, 0.25), r, 1); }
  if (L.hut === 'krempe') { oben([[-3.4, -26], [-2.4, -30.6], [2.4, -30.6], [3.4, -26]], H); zug(g, [-7, -25.8], [7, -25.8], 1.8, tief(H, 0.1), r, 1); zug(g, [-6.4, -26.4], [0, -26.5], 0.7, hell(H, 0.35), r); }
  if (L.hut === 'helm') { oben([[-4.2, -25], [-3.2, -30], [0, -33], [3.2, -30], [4.2, -25]], '#1f2a44'); if (!hinten) { g.fillStyle = '#e0b95c'; kreis(g, seite ? 1.6 * s : 0, -27.8, 1); } }
  if (L.hut === 'kappe') { oben([[-3.9, -25], [-3.2, -28.6], [2.8, -28.6], [3.9, -25]], H); if (!hinten) zug(g, seite ? [1 * s, -25.2] : [-3, -25], seite ? [5.6 * s, -25] : [3, -25], 1.3, tief(H, 0.3), r, 1); }
  if (L.hut === 'schirm') { oben([[-4, -25.4], [-4.4, -28.8], [4.4, -28.8], [4, -25.4]], H); zug(g, [-3.8, -26], [3.8, -26], 0.9, '#c9a14e', r, 1); if (!hinten) zug(g, seite ? [1.4 * s, -25] : [-2.8, -24.9], seite ? [5.4 * s, -24.8] : [2.8, -24.9], 1.2, '#14131a', r, 1); }
  if (L.hut === 'haube' || L.hut === 'tuch' || L.hut === 'schleier') {
    const c = L.hut === 'haube' ? '#d9cfb8' : L.hut === 'schleier' ? '#1a181f' : ['#a8503a', '#6e7a4c', '#4f6b7c', '#b08a4a', '#7a4a5e'][saat(L.id) % 5];
    const u = L.hut === 'schleier' ? -13 : -19.6;
    if (seite) oben([[-3.4, u], [-4.8, -25], [-3, -28.4], [2.2, -28.4], [3.2, -26.2], [-0.4, -25.4], [-1.4, -20]], c);
    else if (vorn) oben([[-4, u], [-4.6, -25], [-2.8, -28.6], [2.8, -28.6], [4.6, -25], [4, u], [2.9, -21], [3, -25], [0, -26.2], [-3, -25], [-2.9, -21]], c);
    else oben([[-4, u], [-4.6, -25], [-2.8, -28.6], [2.8, -28.6], [4.6, -25], [4, u]], c);
  }
  g.restore();
}

/** Das ganze Blatt einer Figur: Zeilen unten, links, rechts, oben; ein dunkler Saum hebt sie vom Boden ab. */
export function maleFigur(L) {
  const feld = [0, 0, FIGUR.w * FIGUR.spalten, FIGUR.h * FIGUR.zeilen];
  const g = malgrund(feld, FEIN);
  for (let z = 0; z < FIGUR.zeilen; z++) for (let sp = 0; sp < FIGUR.spalten; sp++) {
    g.save();
    g.beginPath(); g.rect(sp * FIGUR.w, z * FIGUR.h, FIGUR.w, FIGUR.h); g.clip();
    g.translate((sp + 0.5) * FIGUR.w, (z + 1) * FIGUR.h - FIGUR.fuss);
    figur(g, L, z, sp);
    g.restore();
  }
  relief(g, 0.25);
  tonung(g);
  const aus = malgrund(feld, FEIN);
  aus.setTransform(1, 0, 0, 1, 0, 0);
  aus.shadowColor = 'rgba(23,19,28,0.9)';
  aus.shadowBlur = 2.4;
  aus.drawImage(g.canvas, 0, 0);
  return aus.canvas;
}
