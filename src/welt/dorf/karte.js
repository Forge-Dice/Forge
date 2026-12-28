// Weltkarte aus dem Dorfkonzept (orte.json): Gebiete im Raster, Orte als Häuser oder Flächen, jede Person in ihrem Zuhause.
// Reine Logik ohne Phaser, deterministisch, getestet in tests/welt-karte.test.js und geprüft mit npm run check:orte.
//
// Aufbau: jedes Gebiet ist eine Zelle im Raster (bis 4 Spalten x 3 Zeilen), dazwischen breite Hauptwege.
// Im Gebiet: Straßenring, zuerst die Flächen (Platz, Friedhof, Anleger, Feld, Torfstich), dann Häuserzeilen mit
// Straße davor. Jede Spalte und Zeile des Rasters ist so klein wie möglich: Sie wächst nur, wenn eines ihrer Gebiete
// überläuft. So steht das Dorf dicht. Hinter und zwischen gepflasterten Zeilen liegen Gärten.
import { hashText } from './plan.js';
import { ARTEN, BODEN, HAUS_BREITE, FLAECHE } from './konzept.js';

export const HAUS_H = 4; // Dach 3 Zeilen + Wand mit Tür
const ZEILE_H = HAUS_H + 3; // plus Straße (2) und Abstand (1)
const WEG = 'p';
const RAND = 4; // Waldrand ringsum
const STRASSE = { pflaster: '.', gras: 'p', stein: 'p', moor: 'p', wasser: 'P' };

function rechteck(rows, x0, y0, w, h, ch) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (rows[y] && x >= 0 && x < rows[y].length) rows[y][x] = ch;
}

const trifft = (a, b, rand = 1) => !(a[0] + a[2] + rand <= b[0] || b[0] + b[2] + rand <= a[0] || a[1] + a[3] + rand <= b[1] || b[1] + b[3] + rand <= a[1]);

/** Flächen eines Gebiets reservieren: von der Mitte nach außen, ohne Überlappung. */
function flaechenSetzen(rect, flaechen, belegt) {
  const [x0, y0, x1, y1] = rect;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const out = [];
  for (const f of flaechen) {
    const [w, h] = FLAECHE[f.groesse];
    let best = null;
    let bestD = Infinity;
    for (let y = y0 + 3; y + h <= y1 - 3; y++) for (let x = x0 + 3; x + w <= x1 - 3; x++) {
      const r = [x, y, w, h];
      if (belegt.some((b) => trifft(r, b, 2))) continue;
      const d = Math.abs(x + w / 2 - cx) + Math.abs(y + h / 2 - cy) * 1.5;
      if (d < bestD) { bestD = d; best = r; }
    }
    if (!best) throw new Ueberlauf(`Fläche ${f.id} passt nicht ins Gebiet ${f.gebiet}`, f.gebiet, w + 8 > x1 - x0 ? 'breit' : 'hoch');
    belegt.push(best);
    out.push({ ...f, rect: best });
  }
  return out;
}

class Ueberlauf extends Error {
  constructor(text, gebiet, wohin) { super(text); this.gebiet = gebiet; this.wohin = wohin; }
}

/** Häuser eines Gebiets in Zeilen packen, an den reservierten Flächen vorbei. */
function packen(gebiet, rect, haeuser, rows, strasse, belegt, wege) {
  const [x0, y0, x1, y1] = rect;
  const weg = (x, y, w, h) => {
    rechteck(rows, x, y, w, h, strasse);
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) wege.add(`${xx},${yy}`);
  };
  weg(x0, y0, x1 - x0, 2);
  weg(x0, y1 - 2, x1 - x0, 2);
  weg(x0, y0, 2, y1 - y0);
  weg(x1 - 2, y0, 2, y1 - y0);
  const out = [];
  const liste = [...haeuser];
  const frei = (r) => !belegt.some((b) => trifft([r[0] - 1, r[1] - 1, r[2] + 2, r[3] + 3], b, 0));
  for (let y = y0 + 3; y + HAUS_H + 2 <= y1 - 2 && liste.length; y += ZEILE_H) {
    const vorher = out.length;
    let x = x0 + 3 + Math.floor(hashText(`${gebiet}:${y}`, 21) * 3);
    while (liste.length && x < x1 - 3) {
      // Das erste Haus der Liste, das hier passt: Lücken neben Plätzen füllen sich mit kleinen Häusern
      const i = liste.findIndex((h) => x + h.b <= x1 - 3 && frei([x, y, h.b, HAUS_H]));
      if (i < 0) { x += 1; continue; }
      const [h] = liste.splice(i, 1);
      out.push({ ...h, x, y, w: h.b, h: HAUS_H });
      x += h.b + 2 + Math.floor(hashText(h.id, 22) * 2);
    }
    // Die Straße der Zeile reicht so weit, wie Türen und Flächen sie brauchen, und von dort zu einer Seite oder beiden:
    // Nicht jede Zeile ist eine Durchgangsstraße, dazwischen wachsen die Gärten zusammen.
    const s = y + HAUS_H;
    const [sx, sb] = [x0 + 2, x1 - x0 - 4];
    const braucht = [...out.slice(vorher).map((h) => [h.x + Math.floor(h.w / 2) - 1, 3]), ...belegt.filter((b) => b[1] <= s + 2 && b[1] + b[3] >= s).map((b) => [b[0] - 1, b[2] + 2])];
    if (!braucht.length) continue;
    const links = Math.max(sx, Math.min(...braucht.map((b) => b[0])));
    const rechts = Math.min(sx + sb, Math.max(...braucht.map((b) => b[0] + b[1])));
    const art = hashText(`${gebiet}:${y}`, 23);
    const von = art < 0.42 && links - sx > 2 ? links : sx;
    const bis = art >= 0.42 && art < 0.84 && sx + sb - rechts > 2 ? rechts : sx + sb;
    weg(von, s, bis - von, 2);
  }
  if (liste.length) throw new Ueberlauf(`Gebiet ${gebiet}: ${liste.length} Häuser passen nicht (${liste.map((h) => h.id).join(', ')})`, gebiet);
  return out;
}

function hausZeichnen(rows, h) {
  rechteck(rows, h.x, h.y, h.w, HAUS_H - 1, 'R');
  const wy = h.y + HAUS_H - 1;
  for (let x = h.x; x < h.x + h.w; x++) rows[wy][x] = (x - h.x) % 3 === 1 ? 'W' : '#';
  h.tuer = [h.x + Math.floor(h.w / 2), wy];
  rows[wy][h.tuer[0]] = 'D';
  h.vor = [h.tuer[0], wy + 1];
}

/** Fläche zeichnen. Straßen, die hindurchlaufen, bleiben begehbar (über Wasser als Brücke). */
function flaecheZeichnen(rows, f, wege) {
  const [x0, y0, w, h] = f.rect;
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const weg = wege.has(`${x},${y}`);
    const rand = y === y0 || y === y0 + h - 1 || x === x0 || x === x0 + w - 1;
    const r = hashText(`${f.id}:${x},${y}`, 4);
    let ch;
    switch (f.art) {
      case 'platz': ch = '.'; break;
      case 'friedhof': ch = weg || rand ? (rand && !weg ? 'f' : 'p') : (x - x0) % 2 === 1 && (y - y0) % 2 === 1 ? (r < 0.08 ? 'U' : 'G') : 'g'; break;
      case 'anleger': {
        // unten Wasser, darüber Kaimauer mit Stegen hinaus
        const wasser = y >= y0 + Math.ceil(h / 2);
        const steg = (x - x0) % 5 === 2;
        if (y === y0 + Math.ceil(h / 2) - 1) ch = steg || weg ? 'P' : 'Q';
        else if (wasser) ch = steg || weg ? (weg ? '=' : 'P') : '~';
        else ch = r < 0.12 && !weg ? (r < 0.06 ? 'C' : 'V') : 'P';
        break;
      }
      case 'feld': ch = weg ? 'p' : rand ? 'f' : (y - y0) % 2 ? 'g' : 'p'; break;
      case 'torfstich': ch = weg ? 'P' : rand ? 'g' : r < 0.35 ? 'U' : r < 0.5 ? '~' : 'g'; break;
      default: ch = '.';
    }
    // Zäune und Gruben nie so, dass der Weg durch die Mitte abreißt: Mittelachsen frei lassen
    const mitteX = x === x0 + Math.floor(w / 2);
    const mitteY = y === y0 + Math.floor(h / 2);
    if ((mitteX || mitteY) && 'fGUQ'.includes(ch) && f.art !== 'anleger') ch = f.art === 'torfstich' ? 'P' : 'p';
    rows[y][x] = ch;
  }
  if (f.art === 'platz') {
    // Brunnen in der Mitte
    const bx = x0 + Math.floor(w / 2) - 2;
    const by = y0 + Math.floor(h / 2) - 1;
    if (w >= 10 && h >= 5) { f.brunnen = [bx, by]; rechteck(rows, bx, by, 4, 3, 'Q'); rows[by + 1][bx + 1] = '~'; rows[by + 1][bx + 2] = '~'; }
  }
}

/**
 * Baut die Karte aus Personen und Konzept.
 * personen: [{ id, name, home, trade, age, faction, sex }], konzept: Inhalt von orte.json.
 * Gibt { rows, gebaeude, flaechen, bewohner, start, gebiete, orte, gebietAn } zurück.
 */
export function baueDorf(personen, konzept) {
  const spalten = Math.max(...konzept.gebiete.map((g) => g.lage[0])) + 1;
  const zeilen = Math.max(...konzept.gebiete.map((g) => g.lage[1])) + 1;
  const lage = new Map(konzept.gebiete.map((g) => [g.id, g.lage]));
  // Verschieden gestreckte Versuche, der mit der kleinsten Fläche gewinnt
  let bestes = null;
  for (const verhaeltnis of [0.9, 1.2, 1.5, 1.9]) {
    const breiten = Array(spalten).fill(30);
    const hoehen = Array(zeilen).fill(20);
    let d = null;
    let fehler = '';
    while (!d && Math.max(...breiten, ...hoehen) <= 120) {
      try {
        d = bauen(personen, konzept, breiten, hoehen);
      } catch (e) {
        if (!(e instanceof Ueberlauf)) throw e;
        fehler = e.message;
        const [c, r] = lage.get(e.gebiet);
        if (e.wohin === 'breit' || (e.wohin !== 'hoch' && breiten[c] < hoehen[r] * verhaeltnis)) breiten[c] += 3; else hoehen[r] += ZEILE_H;
      }
    }
    if (!d && !bestes) bestes = { fehler };
    if (d && !(bestes?.rows?.length * bestes?.rows?.[0].length <= d.rows.length * d.rows[0].length)) bestes = d;
  }
  if (!bestes.rows) throw new Error(`Das Dorf passt nicht auf die Karte: ${bestes.fehler}`);
  return bestes;
}

function bauen(personen, konzept, breiten, hoehen) {
  const [spalten, zeilen] = [breiten.length, hoehen.length];
  const anfang = (liste) => liste.map((_, i) => RAND + liste.slice(0, i).reduce((s, v) => s + v, 0));
  const [xs, ys] = [anfang(breiten), anfang(hoehen)];
  const W = xs.at(-1) + breiten.at(-1) + RAND;
  const H = ys.at(-1) + hoehen.at(-1) + RAND;
  const rows = Array.from({ length: H }, () => Array(W).fill(WEG));
  // Waldrand: ganz außen dicht, nach innen lichter
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const tiefe = Math.min(x, y, W - 1 - x, H - 1 - y);
    if (tiefe < RAND) rows[y][x] = (tiefe < 1 || (x + y * 2) % 3 === 0) && hashText(`wald:${x},${y}`) < 0.85 - tiefe * 0.2 ? 'Y' : 'g';
  }
  const orte = new Map(konzept.orte.map((o) => [o.id, o]));
  const sortiert = [...personen].sort((a, b) => a.id.localeCompare(b.id));
  const imHaus = {};
  const bewohner = sortiert.map((p) => {
    const e = konzept.bewohner[p.id];
    (imHaus[e.zuhause] ??= []).push(p.id);
    return { ...p, haus: e.zuhause, plan: e };
  });

  const gebiete = {};
  for (const g of konzept.gebiete) {
    const [c, r] = g.lage;
    const [x0, y0, zw, zh] = [xs[c], ys[r], breiten[c], hoehen[r]];
    const rect = [x0, y0, x0 + zw, y0 + zh];
    gebiete[g.id] = { id: g.id, name: g.name, beschreibung: g.beschreibung, weg: g.weg, boden: BODEN[g.boden], bodenArt: g.boden, strasse: STRASSE[g.boden], rect };
    rechteck(rows, x0, y0, zw, zh, BODEN[g.boden]);
  }
  // Leere Rasterzellen (kein Gebiet): Wald mit Lichtungen, durch den man noch hindurchkommt
  for (let c = 0; c < spalten; c++) for (let r = 0; r < zeilen; r++) {
    if (konzept.gebiete.some((g) => g.lage[0] === c && g.lage[1] === r)) continue;
    rechteck(rows, xs[c], ys[r], breiten[c], hoehen[r], 'g');
    for (let y = ys[r] + 1; y < ys[r] + hoehen[r] - 1; y++) for (let x = xs[c] + 1; x < xs[c] + breiten[c] - 1; x++) {
      const licht = hashText(`${Math.floor(x / 7)},${Math.floor(y / 6)}`, 12) < 0.3;
      if ((x + y * 2) % 3 === 0 && hashText(`${x},${y}`, 13) < (licht ? 0.08 : 0.62)) rows[y][x] = 'Y';
    }
  }

  const gebaeude = [];
  const flaechen = [];
  const wege = new Set();
  for (const g of konzept.gebiete) {
    const geb = gebiete[g.id];
    const hier = konzept.orte.filter((o) => o.gebiet === g.id);
    const belegt = [];
    // Mühlbach: am linken Rand des Gebiets mit der Mühle
    if (hier.some((o) => o.art === 'muehle')) {
      geb.bach = [geb.rect[0] + 2, geb.rect[1] + 2, 4, geb.rect[3] - geb.rect[1] - 4];
      belegt.push(geb.bach);
    }
    flaechen.push(...flaechenSetzen(geb.rect, hier.filter((o) => ARTEN[o.art].flaeche), belegt));
    // Wichtige Orte zuerst (Reihenfolge der Datei), Wohnhäuser danach nach id
    const haeuser = hier.filter((o) => !ARTEN[o.art].flaeche).map((o, i) => ({
      id: o.id, name: o.name, gebiet: g.id, ortArt: o.art, art: ARTEN[o.art].einrichtung, beschreibung: o.beschreibung, details: o.details ?? [], offen: o.offen ?? [],
      b: HAUS_BREITE[o.groesse] + (o.art === 'wohnhaus' || o.art === 'huette' ? Math.floor(hashText(o.id) * 2) : 0), bewohner: imHaus[o.id] ?? [], reihe: i,
    }));
    // Die Kirche steht in der ersten Zeile: Ihr Turm ragt weit nach oben und verdeckt dort keine Tür
    haeuser.sort((a, b) => ((b.ortArt === 'kirche') - (a.ortArt === 'kirche')) || (['wohnhaus', 'huette'].includes(a.ortArt) - ['wohnhaus', 'huette'].includes(b.ortArt)) || (a.ortArt === 'wohnhaus' || a.ortArt === 'huette' ? a.id.localeCompare(b.id) : a.reihe - b.reihe));
    gebaeude.push(...packen(g.id, geb.rect, haeuser, rows, geb.strasse, belegt, wege));
  }
  // Gepflastert sind nur Straßen und Plätze, dahinter liegen Gärten
  for (const geb of Object.values(gebiete)) {
    if (geb.bodenArt !== 'pflaster') continue;
    const [x0, y0, x1, y1] = geb.rect;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (!wege.has(`${x},${y}`)) rows[y][x] = 'g';
  }
  for (const h of gebaeude) hausZeichnen(rows, h);
  for (const f of flaechen) flaecheZeichnen(rows, f, wege);

  // Mühlbach mit Brücken an Straßen
  for (const geb of Object.values(gebiete)) {
    if (!geb.bach) continue;
    const [bx, by, bw, bh] = geb.bach;
    for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) rows[y][x] = wege.has(`${x},${y}`) ? '=' : '~';
  }
  // Deko auf freiem Boden (nie an Straßen oder Häusern)
  const istFrei = (x, y) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const c = rows[y + dy]?.[x + dx];
      if (c === undefined || 'p.,RWD#Q~=PGUfCV'.includes(c)) return false;
    }
    return true;
  };
  const DEKO = { gras: ['Y', 0.1], stein: ['r', 0.09, 'K', 0.07, 'Y', 0.03], moor: ['~', 0.16, 'Y', 0.07], pflaster: ['Y', 0.08, 'V', 0.02, 'C', 0.02], wasser: [] };
  // Wo viel frei ist, steht ein Wäldchen
  for (const geb of Object.values(gebiete)) {
    const regeln = DEKO[geb.bodenArt];
    const [x0, y0, x1, y1] = geb.rect;
    for (let y = y0 + 2; y < y1 - 2; y++) for (let x = x0 + 2; x < x1 - 2; x++) {
      if (rows[y][x] !== (geb.bodenArt === 'pflaster' ? 'g' : geb.boden) || !istFrei(x, y) || flaechen.some((f) => trifft([x, y, 1, 1], f.rect, 0))) continue;
      const r = hashText(`${x},${y}`, 3);
      let acc = 0;
      const weit = 'Yg'.includes(rows[y][x]) && hashText(`${Math.floor(x / 6)},${Math.floor(y / 5)}`, 8) < 0.45 && [[-5, 0], [5, 0], [0, -4], [0, 4]].every(([dx, dy]) => 'gY~'.includes(rows[y + dy]?.[x + dx] ?? 'g'));
      if (weit && r > 0.45 && r < 0.75) { rows[y][x] = 'Y'; continue; }
      for (let i = 0; i < regeln.length; i += 2) { acc += regeln[i + 1]; if (r < acc) { rows[y][x] = regeln[i]; break; } }
    }
    if (geb.bodenArt === 'wasser') {
      // offenes Wasser mit Grasinseln, Planken als Wege
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const nahWeg = [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dy]) => 'PRWD#'.includes(rows[y + dy]?.[x + dx] ?? 'P'));
        if (rows[y][x] === '~' && !nahWeg && hashText(`${x},${y}`, 9) < 0.3) rows[y][x] = 'g';
      }
    }
  }
  // Gleise im Gebiet mit dem Bahnhof
  for (const g of new Set(konzept.orte.filter((o) => o.art === 'bahnhof').map((o) => o.gebiet))) {
    const [x0, , x1, y1] = gebiete[g].rect;
    for (let x = x0 + 2; x < x1 - 2; x++) if ('gs.'.includes(rows[y1 - 3][x])) rows[y1 - 3][x] = 'P';
  }
  // Laternen in gepflasterten Gebieten neben jedem zweiten Haus
  gebaeude.filter((h) => gebiete[h.gebiet].bodenArt === 'pflaster').forEach((h, i) => {
    const x = h.x + h.w;
    const y = h.y + HAUS_H - 1;
    if (i % 2 === 0 && rows[y][x] === 'g') rows[y][x] = 'L';
  });

  const liste = gebaeude.map(({ b, reihe, ...h }) => h);
  const wache = liste.find((h) => h.id === 'wachstube');
  // Start-Area: Kutschenhalt vor der Wachstube. Hier steigt der Ermittler aus und bekommt den ersten Fall.
  const start = [wache.vor[0], wache.vor[1] + 1];
  const gebietAn = (x, y) => Object.values(gebiete).find(({ rect: [x0, y0, x1, y1] }) => x >= x0 && x < x1 && y >= y0 && y < y1);
  return { rows: rows.map((r) => r.join('')), gebaeude: liste, flaechen, bewohner, start, gebiete, orte, gebietAn };
}
