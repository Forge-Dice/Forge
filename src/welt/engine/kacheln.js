// Kacheln der Weltkarte: Maß, Arten und welche davon fest sind. Gezeichnet wird nicht nach Kacheln, die Bilder malt
// bilder/ beim Bauen; hier steht nur, wo man laufen kann.

/** Weltmaß einer Kachel in Einheiten. */
export const TILE = 16;

// Reihenfolge = Tile-Index im Tileset. Der Wert sagt, ob die Kachel fest ist.
const KACHELN = {
  boden: false,
  boden2: false,
  gehweg: false,
  mauer: true,
  fenster: true,
  tuer: true,
  dach: true,
  zaun: true,
  wasser: true,
  bruecke: false,
  holz: false,
  innenwand: true,
  innentuer: true,
  tisch: true,
  regal: true,
  gitter: true,
  gras: false,
  gras2: false,
  weg: false,
  grab: true,
  grube: true,
  asche: false,
  schutt: true,
  baum: true,
  stein: false,
  gruft: true,
  altar: true,
  planken: false,
  kai: true,
  kiste: true,
  fass: true,
};
export const TILE_KEYS = Object.keys(KACHELN);
export const TILE_INDEX = Object.fromEntries(TILE_KEYS.map((k, i) => [k, i]));
export const SOLID_KEYS = TILE_KEYS.filter((k) => KACHELN[k]);

/** Deterministischer Hash (Kachelvarianten). */
export function hash2(x, y, seed = 0) {
  let h = (x * 73856093) ^ (y * 19349663) ^ (seed * 83492791);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
