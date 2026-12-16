// Weltkarte (src/welt): Kartenformat, Platzhalter-Tileset und Wegsuche der Einwohner.
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

vi.mock('phaser', () => ({ default: {} }));
const { tileIndexFor, pruefeKarte, LEGENDE } = await import('../src/welt/engine/tiles.js');
const { TILE_KEYS, SOLID_KEYS, TILE_INDEX } = await import('../src/welt/engine/platzhalter.js');
const { wegsuche } = await import('../src/welt/engine/Einwohner.js');

const platz = JSON.parse(readFileSync(new URL('../src/welt/karten/hagsend-platz.json', import.meta.url), 'utf8'));

describe('Weltkarte', () => {
  it('Hagsend-Platzhalterkarte ist gültig und jedes Zeichen hat eine Kachel', () => {
    expect(pruefeKarte(platz)).toEqual([]);
    platz.rows.forEach((row, y) => [...row].forEach((_, x) => {
      expect(tileIndexFor(platz.rows, x, y)).toBeGreaterThanOrEqual(0);
    }));
  });

  it('erkennt kaputte Karten', () => {
    expect(pruefeKarte({ rows: ['..', '.'] })).toContain('Zeile 1 hat 1 statt 2 Zeichen');
    expect(pruefeKarte({ rows: ['.Z'] })[0]).toContain('Unbekanntes Zeichen');
    expect(pruefeKarte({ rows: ['.#'], spawns: { default: [1, 0] } })[0]).toContain('steht auf');
  });

  it('jede Legenden-Kachel existiert im Tileset', () => {
    for (const ch of Object.keys(LEGENDE)) {
      const rows = [`.${ch}.`];
      expect(tileIndexFor(rows, 1, 0)).toBeLessThan(TILE_KEYS.length);
    }
    for (const k of SOLID_KEYS) expect(TILE_INDEX[k]).toBeDefined();
  });

  it('Einwohner finden ihre Tag- und Nachtorte', () => {
    const solid = new Set(SOLID_KEYS.map((k) => TILE_INDEX[k]));
    const w = platz.rows[0].length;
    const h = platz.rows.length;
    const grid = new Uint8Array(w * h);
    platz.rows.forEach((row, y) => [...row].forEach((_, x) => { if (solid.has(tileIndexFor(platz.rows, x, y))) grid[y * w + x] = 1; }));
    for (const e of platz.einwohner) {
      expect(wegsuche(grid, w, h, e.tag, e.nacht), e.id).not.toBeNull();
      expect(wegsuche(grid, w, h, platz.spawns.default, e.tag), e.id).not.toBeNull();
    }
  });
});
