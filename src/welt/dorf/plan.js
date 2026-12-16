// Regeln für den Dorfplan: aus Wohnort-Text und Beruf eine erste Zuordnung (Gebiet, Gebäude, Arbeitsort), dazu die
// Innenräume. Die Karte selbst baut karte.js aus dem Dorfkonzept (orte.json); konzeptAusRegeln (konzept.js) nutzt
// diese Regeln für das Start-Konzept, das Codex dann ausbaut.

/** Pseudozufall aus Text (deterministisch). */
export function hashText(s, seed = 0) {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}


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
