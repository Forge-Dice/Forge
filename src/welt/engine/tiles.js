// Kartenzeichen -> Kachel. Zeichensatz wie in Nebelakten, damit Karten dort und hier gleich gelesen werden.
// Eine Karte ist ein Textraster (rows); jedes Zeichen ist eine 16x16-Kachel.
import { hash2, TILE_INDEX } from './platzhalter.js';

/** Legende aller Kartenzeichen (auch für den späteren Karten-Editor). */
export const LEGENDE = {
  '.': 'Pflaster', ',': 'Gehweg', L: 'Laterne (auf Gehweg/Gras/Weg)', X: 'Laterne (aus)',
  '#': 'Ziegelmauer', W: 'Fenster', D: 'Tür', R: 'Dach', f: 'Zaun',
  '~': 'Wasser', '=': 'Brücke', w: 'Holzboden', O: 'Holzboden', I: 'Innenwand', E: 'Innentür',
  T: 'Tisch', B: 'Regal', H: 'Gitter', g: 'Gras', p: 'Feldweg', G: 'Grab', U: 'offenes Grab',
  c: 'verkohlt', r: 'Schutt', Y: 'toter Baum', s: 'Stein', K: 'Stein', '|': 'Gruftmauer', A: 'Altar',
  P: 'Planken', Q: 'Kaimauer', C: 'Kiste', V: 'Fass',
};

export function tileIndexFor(rows, x, y) {
  const ch = rows[y][x];
  const at = (dx, dy) => rows[y + dy]?.[x + dx];
  const v = (n, seed) => Math.floor(hash2(x, y, seed) * n);
  switch (ch) {
    case '.': return TILE_INDEX[v(2, 0) ? 'boden2' : 'boden'];
    case 'L': case 'X': {
      // Laternen übernehmen den Boden ihrer Nachbarn (Friedhof: Gras/Weg)
      const n = [at(-1, 0), at(1, 0)];
      if (n.includes('p')) return TILE_INDEX.weg;
      if (n.includes('g')) return TILE_INDEX[v(2, 9) ? 'gras2' : 'gras'];
      return TILE_INDEX['gehweg'];
    }
    case ',': return TILE_INDEX['gehweg'];
    case '#': return TILE_INDEX.mauer;
    case 'W': return TILE_INDEX.fenster;
    case 'D': return TILE_INDEX.tuer;
    case 'R': return TILE_INDEX[at(0, 1) && at(0, 1) !== 'R' ? 'dach' : 'dach'];
    case 'f': return TILE_INDEX.zaun;
    case '~': return TILE_INDEX['wasser'];
    case '=':
      if (at(-1, 0) !== '=') return TILE_INDEX.bruecke;
      if (at(1, 0) !== '=') return TILE_INDEX.bruecke;
      return TILE_INDEX.bruecke;
    case 'w': case 'O': return TILE_INDEX['holz'];
    case 'I': return TILE_INDEX[at(0, 1) === 'I' || at(0, 1) === 'E' || at(0, 1) === undefined ? 'innenwand' : 'innenwand'];
    case 'E': return TILE_INDEX.innentuer;
    case 'T': return TILE_INDEX.tisch;
    case 'B': return TILE_INDEX.regal;
    case 'H': return TILE_INDEX.gitter;
    case 'g': return TILE_INDEX[v(2, 9) ? 'gras2' : 'gras'];
    case 'p': return TILE_INDEX.weg;
    case 'G': return TILE_INDEX.grab;
    case 'U': return TILE_INDEX.grube;
    case 'c': return TILE_INDEX.asche;
    case 'r': return TILE_INDEX.schutt;
    case 'Y': return TILE_INDEX.baum;
    case 's': case 'K': return TILE_INDEX.stein;
    case '|': return TILE_INDEX[at(0, 1) === '|' || at(0, 1) === undefined ? 'gruft' : 'gruft'];
    case 'A': return TILE_INDEX.altar;
    case 'P': return TILE_INDEX['planken'];
    case 'Q': return TILE_INDEX.kai;
    case 'C': return TILE_INDEX.kiste;
    case 'V': return TILE_INDEX.fass;
    default: throw new Error(`Unbekanntes Kartenzeichen "${ch}" bei ${x},${y}`);
  }
}

/** Prüft eine Karte: gleich lange Zeilen, nur bekannte Zeichen, Spawns auf freiem Boden. Gibt Fehlertexte zurück. */
export function pruefeKarte(map) {
  const fehler = [];
  const rows = map.rows ?? [];
  if (!rows.length) return ['Karte hat keine Zeilen'];
  const w = rows[0].length;
  rows.forEach((r, y) => {
    if (r.length !== w) fehler.push(`Zeile ${y} hat ${r.length} statt ${w} Zeichen`);
    [...r].forEach((ch, x) => { if (!(ch in LEGENDE)) fehler.push(`Unbekanntes Zeichen "${ch}" bei ${x},${y}`); });
  });
  for (const [name, [x, y]] of Object.entries(map.spawns ?? {})) {
    const ch = rows[y]?.[x];
    if (ch === undefined) fehler.push(`Spawn ${name} liegt außerhalb`);
    else if ('#WDRf~IETBHGUrYAQCV|'.includes(ch)) fehler.push(`Spawn ${name} steht auf "${ch}"`);
  }
  return fehler;
}
