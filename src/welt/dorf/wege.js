// Wo man auf der Karte hinkommt. Ohne Phaser, für die Prüfung und für die Orte eines Falls.
import { SOLID_KEYS, TILE_INDEX } from '../engine/kacheln.js';
import { tileIndexFor } from '../engine/tiles.js';

const solid = new Set(SOLID_KEYS.map((k) => TILE_INDEX[k]));

/** Alle Kacheln, die man von `start` aus erreicht, als Menge von 'x,y'. */
export function erreichbar(rows, start) {
  const w = rows[0].length;
  const fest = (x, y) => rows[y][x] === 'L' || solid.has(tileIndexFor(rows, x, y));
  const seen = new Set([`${start[0]},${start[1]}`]);
  const q = [start];
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const k = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= w || ny >= rows.length || seen.has(k) || fest(nx, ny)) continue;
      seen.add(k);
      q.push([nx, ny]);
    }
  }
  return seen;
}
