// Dorfplan von Hagsend: aus dem Dorfregister (Wohnort und Beruf jeder Person) wird die begehbare Karte erzeugt.
// Reine Logik ohne Phaser, deterministisch (gleiche Personen -> gleiche Karte), getestet in tests/welt-dorf.test.js.
//
// Konzept (Spielkonzepte-Dokument, Abschnitt Dorfkarte): 8 Gebiete vom Kern bis ins Moor. Auf der Karte liegen sie
// als 3x3-Raster, getrennt von breiten Hauptwegen, damit jede Haustür über Straßen erreichbar ist:
//
//   Mühle      | Kirchhof | Kloster
//   Umland     | Kern     | Bahnhof
//   Moor       | Moorrand | Steinbruch (Teil des Umlands)
//
// Jedes Gebiet hat einen Straßenring und Häuserzeilen mit Straße davor. Wahrzeichen (Kirche, Taverne, Mühle ...)
// stehen fest im Gebiet; jedes Wohnhaus aus dem Register wird ein eigenes Haus, Leute mit gleichem Haus wohnen zusammen.

/** Pseudozufall aus Text (deterministisch). */
export function hashText(s, seed = 0) {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

export const KARTE_W = 204;
export const KARTE_H = 144;
const SPALTEN = [[3, 64], [70, 134], [140, 200]];
const ZEILEN = [[3, 44], [50, 94], [100, 140]];
const WEG = 'p';

/** Gebiete: Lage im Raster, Boden, Straße, Weg vom Kern (aus dem Konzept). */
export const GEBIETE = {
  muehle: { name: 'Mühle', zelle: [0, 0], boden: 'g', strasse: 'p', weg: 'kurz' },
  kirchhof: { name: 'Kirchhof', zelle: [1, 0], boden: 'g', strasse: 'p', weg: 'kurz' },
  kloster: { name: 'Kloster', zelle: [2, 0], boden: 's', strasse: 'p', weg: 'lang' },
  umland: { name: 'Umland', zelle: [0, 1], boden: 'g', strasse: 'p', weg: 'lang' },
  kern: { name: 'Kern', zelle: [1, 1], boden: '.', strasse: '.', weg: '0' },
  bahnhof: { name: 'Bahnhof', zelle: [2, 1], boden: '.', strasse: '.', weg: 'kurz' },
  moor: { name: 'Moor', zelle: [0, 2], boden: '~', strasse: 'P', weg: 'lang, nachts gefährlich' },
  moorrand: { name: 'Moorrand', zelle: [1, 2], boden: 'g', strasse: 'p', weg: 'mittel' },
  steinbruch: { name: 'Steinbruch', zelle: [2, 2], boden: 's', strasse: 'p', weg: 'lang' },
};

/**
 * Wahrzeichen: feste Gebäude. `wohnt` erkennt Wohnorte aus dem Register, die zu diesem Gebäude gehören
 * („Dachboden der Taverne“ wohnt in der Taverne). `art` steuert die Einrichtung innen.
 */
export const WAHRZEICHEN = [
  { id: 'wachstube', name: 'Wachstube', gebiet: 'kern', b: 9, art: 'wache', wohnt: /^Wachstube$|Außentreppe der Wachstube/ },
  { id: 'kirche', name: 'Kirche', gebiet: 'kern', b: 13, art: 'kirche' },
  { id: 'taverne', name: 'Taverne „Zum Ersoffenen Hund“', gebiet: 'kern', b: 12, art: 'taverne', wohnt: /Taverne/ },
  { id: 'pfarrhaus', name: 'Pfarrhaus', gebiet: 'kern', b: 8, art: 'wohnen', wohnt: /Pfarrhaus/ },
  { id: 'kuesterhaus', name: 'Küsterhaus', gebiet: 'kern', b: 7, art: 'wohnen', wohnt: /Küsterhaus/ },
  { id: 'arzthaus', name: 'Arzthaus am Markt', gebiet: 'kern', b: 8, art: 'praxis', wohnt: /Arzthaus/ },
  { id: 'barbier', name: 'Barbierstube am Markt', gebiet: 'kern', b: 7, art: 'laden', wohnt: /Barbier/ },
  { id: 'eckladen', name: 'Eckladen am Marktbrunnen', gebiet: 'kern', b: 7, art: 'laden', wohnt: /Eckladen gegenüber|Eckladens am Marktbrunnen|Salzfass im Eckladen|über dem Eckladen/ },
  { id: 'post', name: 'Alte Post', gebiet: 'kern', b: 7, art: 'amt', wohnt: /Alte Post/ },
  { id: 'schulhaus', name: 'Schulhaus', gebiet: 'kern', b: 9, art: 'schule', wohnt: /Schulhaus/ },
  { id: 'armenhaus', name: 'Armenhaus', gebiet: 'kern', b: 8, art: 'wohnen', wohnt: /Armenhaus/ },
  { id: 'bahnhof', name: 'Bahnhof Hagsend', gebiet: 'bahnhof', b: 13, art: 'halle', wohnt: /^Bahnhof Hagsend$|Wartesaal|Gepäckraum im stillgelegten Bahnhof|Kiosk neben/ },
  { id: 'lokschuppen', name: 'Lokschuppen', gebiet: 'bahnhof', b: 11, art: 'werkstatt', wohnt: /Lokschuppen|Lokwerkstatt/ },
  { id: 'gueterschuppen', name: 'Güterschuppen', gebiet: 'bahnhof', b: 10, art: 'lager', wohnt: /Güterschuppen|Güterhalle|Gütergleises/ },
  { id: 'fuhrhof', name: 'Fuhrhof an der Laderampe', gebiet: 'bahnhof', b: 10, art: 'stall', wohnt: /Fuhrhof/ },
  { id: 'atelier', name: 'Glasdachatelier', gebiet: 'bahnhof', b: 8, art: 'werkstatt', wohnt: /Glasdachatelier/ },
  { id: 'telegraf', name: 'Telegrafenamt', gebiet: 'bahnhof', b: 7, art: 'amt', wohnt: /Telegrafenamt/ },
  { id: 'muehle', name: 'Wassermühle', gebiet: 'muehle', b: 13, art: 'muehle', wohnt: /Wassermühle|Mahlboden|Mehlspeicher|Mehlhandlung/ },
  { id: 'backhaus', name: 'Backhaus in der Mühlgasse', gebiet: 'muehle', b: 7, art: 'backstube', wohnt: /Backhaus|alten Backofen in der Mühlgasse/ },
  { id: 'brauhaus', name: 'Brauhaus', gebiet: 'muehle', b: 9, art: 'werkstatt', wohnt: /Brauhaus/ },
  { id: 'schmiede', name: 'Schmiede an der Mühlbrücke', gebiet: 'muehle', b: 8, art: 'werkstatt', wohnt: /Schmiede/ },
  { id: 'fleischerei', name: 'Fleischerei am Mühlplatz', gebiet: 'muehle', b: 7, art: 'laden', wohnt: /Fleischerei/ },
  { id: 'badestube', name: 'Badestube', gebiet: 'muehle', b: 8, art: 'wohnen', wohnt: /Badestube/ },
  { id: 'schleusenhaus', name: 'Schleusenhaus am Mühlendamm', gebiet: 'muehle', b: 7, art: 'wohnen', wohnt: /Schleusenhaus/ },
  { id: 'leichenhalle', name: 'Leichenhalle', gebiet: 'kirchhof', b: 9, art: 'leichenhalle', wohnt: /^Friedhof mit Leichenhalle$/ },
  { id: 'torhaus', name: 'Torhaus des Friedhofs', gebiet: 'kirchhof', b: 7, art: 'wohnen', wohnt: /Torhaus des Friedhofs|Friedhofstor/ },
  { id: 'tischlerei', name: 'Tischlerei gegenüber der Leichenhalle', gebiet: 'kirchhof', b: 8, art: 'werkstatt', wohnt: /Tischlerei/ },
  { id: 'kloster', name: 'Verfallenes Kloster', gebiet: 'kloster', b: 15, art: 'ruine', wohnt: /Pförtnerloge des Klosters|Speisesaal des Klosters/ },
  { id: 'dornhof', name: 'Dornhof', gebiet: 'umland', b: 12, art: 'hof', wohnt: /Dornhof/ },
  { id: 'kreidehof', name: 'Kreidehof', gebiet: 'umland', b: 12, art: 'hof', wohnt: /Kreidehof/ },
  { id: 'kesselhof', name: 'Kesselhof', gebiet: 'umland', b: 12, art: 'hof', wohnt: /Kesselhof/ },
  { id: 'stichhaus', name: 'Stichhaus am Torffeld', gebiet: 'moorrand', b: 9, art: 'lager', wohnt: /Stichhaus/ },
  { id: 'meisterhaus', name: 'Meisterhaus am Kran', gebiet: 'steinbruch', b: 9, art: 'wohnen', wohnt: /Meisterhaus am Kran|Zahlstube am Steinbruch/ },
  { id: 'wrack', name: 'Unglücksstelle des Nachtzugs', gebiet: 'moor', b: 11, art: 'wrack' },
];

/** Wohnort-Text -> Gebiet (Reihenfolge zählt: die erste passende Regel gewinnt). */
const GEBIET_REGELN = [
  ['kloster', /Kloster/],
  ['kirchhof', /Friedhof|Leichenhalle|Kirchhof/],
  ['steinbruch', /Steinbruch/],
  ['umland', /Dornhof|Kreidehof|Kesselhof|Heide|Stoppelfeld|Weizenfeld/],
  ['moorrand', /Moor|Torf|Hechtloch|Binsensteg|Bohlenweg|Steg|Schilf|Stichhaus|Lehm|Kahn|Binshütte|Jasper|Telegrafenmast/],
  ['muehle', /Mühl|Müller|Mehl|Schleuse|Darre|Brauhaus|Küfer|Badestube|Backhaus|Mahlboden|Kornspeicher|Brückenschmiede|Lohgrube|Bach oberhalb/],
  ['bahnhof', /Bahn|Wartesaal|Lok|Gleis|Güter|Fahrkarten|Prellbock|Stellwerk|Telegraf|Laderampe|Fuhrhof|Streckenarbeiter|Gepäck|Zollschuppen|Wagen am|Wagen|Postkutsche/],
];

export function gebietFuerWohnort(home) {
  for (const [g, re] of GEBIET_REGELN) if (re.test(home)) return g;
  return 'kern';
}

/** Gebäude-Schlüssel eines Wohnorts: Wahrzeichen, sonst der Text vor dem ersten Komma. */
export function gebaeudeFuerWohnort(home) {
  const w = WAHRZEICHEN.find((x) => x.wohnt?.test(home));
  if (w) return { id: w.id, name: w.name, gebiet: w.gebiet };
  const name = home.split(',')[0].trim();
  const id = `haus-${name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
  return { id, name, gebiet: gebietFuerWohnort(home) };
}

/**
 * Beruf -> Arbeitsort: ein Gebäude (drinnen) oder ein Gebiet (draußen, an einem Platz im Gebiet).
 * Wer nirgends passt, arbeitet zu Hause.
 */
const ARBEIT_REGELN = [
  [/Wirtin|Schank|Kellermeister/i, { haus: 'taverne' }],
  [/Pfarrer|Küster|Organist|Glöckner|Chor|Balgtreter|Kirchendiener|Gärtner im Pfarrgarten|Leichenbitter/i, { haus: 'kirche' }],
  [/Wachtmeister|Gemeindediener|Gemeindeschreiber|Marktaufseher/i, { haus: 'wachstube' }],
  [/Nachtwächter|Laternenanzünder/i, { draussen: 'kern' }],
  [/Arzt|Krankenwärter|Hebamme|Apotheker/i, { haus: 'arzthaus' }],
  [/Barbier|Schönheitspfleger/i, { haus: 'barbier' }],
  [/Krämer|Händlerin|Eierhändler|Putzmacher|Handschuh/i, { haus: 'eckladen' }],
  [/Fuhr|Postillon|Wagenbauer|Stall|Pferd|Esel/i, { haus: 'fuhrhof' }],
  [/Post|Brief|Paket|Laufbursche/i, { haus: 'post' }],
  [/Telegraf/i, { haus: 'telegraf' }],
  [/Schulmeister|Schüler|Gouvernante/i, { haus: 'schulhaus' }],
  [/Armenhaus|Waisenpfleger/i, { haus: 'armenhaus' }],
  [/Fotograf|Retusche|Dunkelkammer/i, { haus: 'atelier' }],
  [/Müller|Mühl|Mehl|Sack|Fassrollerin|Kornspeicher|Saatrein/i, { haus: 'muehle' }],
  [/Bäcker|Pasteten/i, { haus: 'backhaus' }],
  [/Brauer|Mälzer|Fassbinder/i, { haus: 'brauhaus' }],
  [/Schmied/i, { haus: 'schmiede' }],
  [/Schlachter|Fleischer|Wurst/i, { haus: 'fleischerei' }],
  [/Badefrau/i, { haus: 'badestube' }],
  [/Schleusen|Dammmaurer/i, { haus: 'schleusenhaus' }],
  [/Bahnhof|Strecken|Gepäck|Schranken|Lampenwärter|Fahrkarten|Waggon|Fundsachen|Leitungsaufseher|Reisebedarf|Brückenprüfer/i, { haus: 'bahnhof' }],
  [/Totengräber|Leichen|Totenwäscherin|Sarg|Kranz|Blumenbinder/i, { haus: 'leichenhalle' }],
  [/Tischler|Rahmenmacher/i, { haus: 'tischlerei' }],
  [/Steinbr|Bruchmeister|Steinklopf|Steinmetz|Köchin im Steinbruch|Lohnschreiberin im Steinbruch/i, { draussen: 'steinbruch' }],
  [/Kloster/i, { haus: 'kloster' }],
  [/Torf|Bohlen|Moor|Binsen|Reusen|Aal|Fischer|Blutegel|Perlen|Eisschneider|Lehm|Vogel|Fallen|Reet|Frettchen|Entenz/i, { draussen: 'moorrand' }],
  [/bauer|bäuer|Pflüger|Magd|Knecht|Hirt|Schäf|Gänse|Lämmer|Ähren|Milch|Imker|Obst|Schafscherer|Eiersucher|Hütehilfe|Vogelscheucher/i, { draussen: 'umland' }],
  [/Wäscherin|Lumpen|Drahtsammler|Altmetall|Wasserträger|Schuhputzer|Drehorgel|Geiger|Rattenfänger|Schornstein|Kesselflicker|Rußhändler|Hausierer/i, { draussen: 'kern' }],
];

export function arbeitFuerBeruf(trade) {
  for (const [re, ort] of ARBEIT_REGELN) if (re.test(trade)) return ort;
  return null;
}

// --- Karte ------------------------------------------------------------------

const HAUS_H = 4; // Dach 3 Zeilen + Wand mit Tür
const ZEILE_H = HAUS_H + 3; // plus Straße (2) und Abstand (1)

function rechteck(rows, x0, y0, w, h, ch) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (rows[y] && x >= 0 && x < KARTE_W) rows[y][x] = ch;
}

/** Häuser eines Gebiets in Zeilen packen. Gibt die platzierten Häuser zurück. */
function packen(gebiet, rect, haeuser, rows, frei) {
  const g = GEBIETE[gebiet];
  const [x0, y0, x1, y1] = rect;
  // Straßenring
  rechteck(rows, x0, y0, x1 - x0, 2, g.strasse);
  rechteck(rows, x0, y1 - 2, x1 - x0, 2, g.strasse);
  rechteck(rows, x0, y0, 2, y1 - y0, g.strasse);
  rechteck(rows, x1 - 2, y0, 2, y1 - y0, g.strasse);
  const out = [];
  const liste = [...haeuser];
  // Häuserzeilen gleichmäßig über das Gebiet verteilen (statt alles oben zu stapeln)
  const breite = x1 - x0 - 6;
  const reihen = Math.max(1, Math.ceil(liste.reduce((s, h) => s + h.b + 2, 0) / (breite * 0.85)));
  const platz = y1 - 2 - (y0 + 3) - HAUS_H - 2;
  const schritt = Math.max(ZEILE_H, Math.floor(platz / Math.max(1, reihen - 1)));
  for (let y = y0 + 3; y + HAUS_H + 2 <= y1 - 2 && liste.length; y += reihen > 1 ? Math.min(schritt, ZEILE_H * 2) : ZEILE_H) {
    let x = x0 + 3;
    // Straße vor der Häuserzeile, über die ganze Breite (verbindet beide Ringseiten)
    rechteck(rows, x0 + 2, y + HAUS_H, x1 - x0 - 4, 2, g.strasse);
    while (liste.length) {
      const h = liste[0];
      if (x + h.b > x1 - 3) break;
      if (frei && !frei(x, y, h.b, HAUS_H)) { x += 2; continue; }
      liste.shift();
      out.push({ ...h, x, y, w: h.b, h: HAUS_H });
      x += h.b + 2;
    }
  }
  if (liste.length) throw new Error(`Gebiet ${gebiet}: ${liste.length} Häuser passen nicht (${liste.map((h) => h.id).join(', ')})`);
  return out;
}

function hausZeichnen(rows, h) {
  rechteck(rows, h.x, h.y, h.w, HAUS_H - 1, 'R');
  const wy = h.y + HAUS_H - 1;
  for (let x = h.x; x < h.x + h.w; x++) rows[wy][x] = (x - h.x) % 3 === 1 ? 'W' : '#';
  h.tuer = [h.x + Math.floor(h.w / 2), wy];
  rows[wy][h.tuer[0]] = 'D';
  h.vor = [h.tuer[0], wy + 1]; // Kachel vor der Tür (auf der Straße)
}

/**
 * Baut den ganzen Dorfplan.
 * personen: [{ id, name, home, trade, age, faction, sex }]
 * Gibt { rows, gebaeude, bewohner, start, gebiete } zurück.
 */
export function baueDorf(personen) {
  const rows = Array.from({ length: KARTE_H }, () => Array(KARTE_W).fill('g'));
  // Häuser sammeln: Wahrzeichen + jedes Wohnhaus aus dem Register
  const gebaeude = new Map();
  for (const w of WAHRZEICHEN) gebaeude.set(w.id, { id: w.id, name: w.name, gebiet: w.gebiet, b: w.b, art: w.art, bewohner: [] });
  const bewohner = [];
  for (const p of [...personen].sort((a, b) => a.id.localeCompare(b.id))) {
    const g = gebaeudeFuerWohnort(p.home);
    if (!gebaeude.has(g.id)) gebaeude.set(g.id, { id: g.id, name: g.name, gebiet: g.gebiet, b: 5 + Math.floor(hashText(g.id) * 3), art: 'wohnen', bewohner: [] });
    gebaeude.get(g.id).bewohner.push(p.id);
    bewohner.push({ ...p, haus: g.id, arbeit: arbeitFuerBeruf(p.trade) });
  }
  for (const h of gebaeude.values()) if (h.art === 'wohnen' && h.bewohner.length > 2) h.b = Math.max(h.b, 7);

  // Boden je Gebiet, Hauptwege dazwischen
  const rects = {};
  for (const [id, g] of Object.entries(GEBIETE)) {
    const [c, r] = g.zelle;
    rects[id] = [SPALTEN[c][0], ZEILEN[r][0], SPALTEN[c][1], ZEILEN[r][1]];
    const [x0, y0, x1, y1] = rects[id];
    rechteck(rows, x0, y0, x1 - x0, y1 - y0, g.boden);
  }
  // Hauptwege: zwischen den Spalten und Zeilen, über die ganze Karte
  for (const [, a] of SPALTEN.slice(0, 2).map((s, i) => [i, s])) rechteck(rows, a[1], 0, SPALTEN[0][0] + 3, KARTE_H, WEG);
  for (const z of ZEILEN.slice(0, 2)) rechteck(rows, 0, z[1], KARTE_W, ZEILEN[1][0] - ZEILEN[0][1], WEG);
  rechteck(rows, 0, 0, KARTE_W, 3, WEG);
  rechteck(rows, 0, KARTE_H - 4, KARTE_W, 4, WEG);
  rechteck(rows, 0, 0, 3, KARTE_H, WEG);
  rechteck(rows, KARTE_W - 4, 0, 4, KARTE_H, WEG);

  // Freie Flächen, die nicht bebaut werden: Marktplatz im Kern, Mühlbach, Gleise
  const [kx0, ky0, kx1, ky1] = rects.kern;
  const markt = [Math.floor((kx0 + kx1) / 2) - 9, Math.floor((ky0 + ky1) / 2) - 3, 18, 7];
  const [mx0, my0, , my1] = rects.muehle;
  const bach = [mx0 + 2, my0 + 2, 4, my1 - my0 - 4];
  const ueberlappt = (r) => (x, y, w, h) => x + w + 1 <= r[0] || x - 1 >= r[0] + r[2] || y + h + 2 <= r[1] || y - 1 >= r[1] + r[3];

  const platziert = [];
  for (const id of Object.keys(GEBIETE)) {
    const liste = [...gebaeude.values()].filter((h) => h.gebiet === id)
      .sort((a, b) => (WAHRZEICHEN.findIndex((w) => w.id === a.id) + 1 || 999) - (WAHRZEICHEN.findIndex((w) => w.id === b.id) + 1 || 999) || a.id.localeCompare(b.id));
    const frei = id === 'kern' ? ueberlappt(markt) : id === 'muehle' ? ueberlappt(bach) : null;
    platziert.push(...packen(id, rects[id], liste, rows, frei));
  }
  for (const h of platziert) hausZeichnen(rows, h);

  // Marktplatz mit Brunnen
  rechteck(rows, ...markt, '.');
  const bx = markt[0] + 7;
  const by = markt[1] + 2;
  rechteck(rows, bx, by, 4, 3, 'Q');
  rechteck(rows, bx + 1, by + 1, 2, 1, '~');
  // Mühlbach mit Brücken an Straßen
  for (let y = bach[1]; y < bach[1] + bach[3]; y++) {
    for (let x = bach[0]; x < bach[0] + bach[2]; x++) rows[y][x] = rows[y][x] === 'p' ? '=' : '~';
  }

  // Deko auf freien Bodenflächen (nie auf Straßen, nie direkt an Häusern): Gräber, Tümpel, Schutt, Zäune, Gleise
  const istFrei = (x, y) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const c = rows[y + dy]?.[x + dx];
      if (c === undefined || 'p.,RWD#Q~=P'.includes(c)) return false;
    }
    return true;
  };
  const deko = { kirchhof: ['G', 0.35], kloster: ['r', 0.12, '|', 0.08], moorrand: ['~', 0.18, 'Y', 0.03], umland: ['f', 0.05, 'Y', 0.02], steinbruch: ['r', 0.12, 'K', 0.06], muehle: ['Y', 0.03] };
  for (const [id, regeln] of Object.entries(deko)) {
    const [x0, y0, x1, y1] = rects[id];
    for (let y = y0 + 2; y < y1 - 2; y++) for (let x = x0 + 2; x < x1 - 2; x++) {
      if (rows[y][x] !== GEBIETE[id].boden || !istFrei(x, y)) continue;
      const r = hashText(`${x},${y}`, 3);
      let acc = 0;
      for (let i = 0; i < regeln.length; i += 2) { acc += regeln[i + 1]; if (r < acc) { rows[y][x] = regeln[i]; break; } }
    }
  }
  // Moor: offene Wasserfläche mit Bohlenwegen (die Straßen sind Planken), Inseln aus Gras
  {
    const [x0, y0, x1, y1] = rects.moor;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const nahWeg = [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dy]) => 'PRWD#'.includes(rows[y + dy]?.[x + dx] ?? 'P'));
      if (rows[y][x] === '~' && !nahWeg && hashText(`${x},${y}`, 9) < 0.3) rows[y][x] = 'g';
    }
  }
  // Gleise am Bahnhof: Planken auf einer Linie unter dem Ring
  {
    const [x0, , x1, y1] = rects.bahnhof;
    for (let x = x0 + 2; x < x1 - 2; x++) if (rows[y1 - 3][x] === '.') rows[y1 - 3][x] = 'P';
  }
  // Laternen: im Kern und am Bahnhof in der Lücke rechts neben jedem zweiten Haus (Straße davor bleibt frei)
  platziert.filter((h) => h.gebiet === 'kern' || h.gebiet === 'bahnhof').forEach((h, i) => {
    const x = h.x + h.w;
    const y = h.y + HAUS_H - 1;
    if (i % 2 === 0 && rows[y][x] === GEBIETE[h.gebiet].boden) rows[y][x] = 'L';
  });

  const gebaeudeListe = platziert.map(({ b, ...h }) => h);
  const wache = gebaeudeListe.find((h) => h.id === 'wachstube');
  // Start-Area: Kutschenhalt vor der Wachstube. Hier steigt der Ermittler aus und bekommt den ersten Fall.
  const start = [wache.vor[0], wache.vor[1] + 1];
  return {
    rows: rows.map((r) => r.join('')),
    gebaeude: gebaeudeListe,
    bewohner,
    start,
    gebiete: Object.fromEntries(Object.entries(rects).map(([id, r]) => [id, { ...GEBIETE[id], rect: r }])),
  };
}

// --- Innenräume ------------------------------------------------------------------

const EINRICHTUNG = {
  wohnen: { tisch: 1, regal: 1, kiste: 1 },
  taverne: { tisch: 5, regal: 2, fass: 4 },
  kirche: { bank: 6, altar: true },
  wache: { tisch: 1, regal: 2, gitter: 3 },
  praxis: { tisch: 2, regal: 3 },
  laden: { tisch: 2, regal: 3, kiste: 2 },
  amt: { tisch: 2, regal: 3 },
  schule: { bank: 4, regal: 1 },
  halle: { bank: 4, kiste: 3 },
  werkstatt: { tisch: 2, kiste: 3, fass: 1 },
  lager: { kiste: 6, fass: 3 },
  stall: { kiste: 2, fass: 2, gitter: 2 },
  muehle: { kiste: 4, fass: 2, tisch: 1 },
  backstube: { tisch: 2, fass: 1, regal: 1 },
  leichenhalle: { tisch: 3, regal: 1 },
  ruine: { schutt: 6, altar: true },
  hof: { tisch: 2, kiste: 2, fass: 2 },
  wrack: { schutt: 6, asche: 8 },
};

/**
 * Innenraum eines Gebäudes als Karte (gleiches Format wie draußen). Ausgang 'E' unten in der Mitte.
 * Platz für alle Bewohner und Besucher: Plätze `plaetze` (freie Kacheln) für Personen.
 */
export function innenraum(h) {
  const e = EINRICHTUNG[h.art] ?? EINRICHTUNG.wohnen;
  const w = Math.max(10, Math.min(22, h.w + 5));
  const hh = Math.max(9, Math.min(15, 8 + Math.ceil(h.bewohner.length / 2) + (e.bank ? 3 : 0) + (e.tisch > 2 ? 2 : 0)));
  const boden = h.art === 'ruine' || h.art === 'kirche' || h.art === 'leichenhalle' ? 's' : h.art === 'wrack' ? 'c' : 'w';
  const rows = Array.from({ length: hh }, (_, y) => Array.from({ length: w }, (_, x) => (y < 2 || y === hh - 1 || x === 0 || x === w - 1 ? 'I' : boden)));
  const ausgang = [Math.floor(w / 2), hh - 1];
  rows[ausgang[1]][ausgang[0]] = 'E';
  const r = (k) => hashText(`${h.id}:${k}`);
  const setze = (x, y, ch) => { if (rows[y]?.[x] === boden && !(x === ausgang[0] && y >= hh - 3)) rows[y][x] = ch; };
  // Regale an der Rückwand
  for (let i = 0; i < (e.regal ?? 0); i++) setze(2 + Math.floor(r(`regal${i}`) * (w - 4)), 2, 'B');
  if (e.altar) { setze(Math.floor(w / 2) - 1, 2, 'A'); setze(Math.floor(w / 2), 2, 'A'); }
  // Bänke: Reihen aus Tischen mit Gang in der Mitte
  for (let i = 0; i < (e.bank ?? 0); i++) {
    const y = 4 + Math.floor(i / 2) * 2;
    const links = i % 2 === 0;
    for (let x = links ? 2 : Math.floor(w / 2) + 1; x < (links ? Math.floor(w / 2) - 1 : w - 2); x++) setze(x, y, 'T');
  }
  for (let i = 0; i < (e.tisch ?? 0); i++) setze(2 + Math.floor(r(`t${i}`) * (w - 5)), 4 + Math.floor(r(`ty${i}`) * (hh - 8)), 'T');
  for (let i = 0; i < (e.kiste ?? 0); i++) setze(i % 2 ? w - 2 : 1, 3 + Math.floor(r(`k${i}`) * (hh - 6)), 'C');
  for (let i = 0; i < (e.fass ?? 0); i++) setze(i % 2 ? 1 : w - 2, 3 + Math.floor(r(`f${i}`) * (hh - 6)), 'V');
  for (let i = 0; i < (e.gitter ?? 0); i++) setze(w - 2 - i, 3, 'H');
  for (let i = 0; i < (e.schutt ?? 0); i++) setze(2 + Math.floor(r(`s${i}`) * (w - 4)), 3 + Math.floor(r(`sy${i}`) * (hh - 6)), 'r');
  for (let i = 0; i < (e.asche ?? 0); i++) { const x = 1 + Math.floor(r(`a${i}`) * (w - 2)); const y = 2 + Math.floor(r(`ay${i}`) * (hh - 4)); if (rows[y][x] === boden) rows[y][x] = 'c'; }
  // Lampe(n): Öllampe 'O' ist hier nur Boden mit Licht, damit sie nicht im Weg steht
  const plaetze = [];
  for (let y = 3; y < hh - 2; y++) for (let x = 1; x < w - 1; x++) {
    if (rows[y][x] !== boden) continue;
    const nb = [rows[y - 1][x], rows[y + 1][x], rows[y][x - 1], rows[y][x + 1]];
    if (nb.some((c) => 'TBACVHr'.includes(c)) || hashText(`${h.id}:${x},${y}`, 5) < 0.25) plaetze.push([x, y]);
  }
  // nur Plätze, die man vom Eingang aus erreicht (Möbel können Ecken abschließen)
  const erreicht = new Set();
  const q = [[ausgang[0], ausgang[1] - 1]];
  while (q.length) {
    const [x, y] = q.pop();
    const k = `${x},${y}`;
    if (erreicht.has(k) || 'IETBHACVr'.includes(rows[y]?.[x] ?? 'I')) continue;
    erreicht.add(k);
    q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  plaetze.splice(0, plaetze.length, ...plaetze.filter(([x, y]) => erreicht.has(`${x},${y}`)));
  return { id: `innen:${h.id}`, name: h.name, rows: rows.map((rw) => rw.join('')), ausgang, eingang: [ausgang[0], ausgang[1] - 1], plaetze, innen: true };
}
