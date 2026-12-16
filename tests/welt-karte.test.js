// Weltkarte (src/welt): Kartenformat, Platzhalter-Tileset, Dorfplan aus dem Register, Innenräume und Tagespläne.
import { describe, expect, it, vi } from 'vitest';
import { fileURLToPath } from 'node:url';

vi.mock('phaser', () => ({ default: {} }));
const { tileIndexFor, pruefeKarte, LEGENDE } = await import('../src/welt/engine/tiles.js');
const { TILE_KEYS, SOLID_KEYS, TILE_INDEX } = await import('../src/welt/engine/platzhalter.js');
const { wegsuche } = await import('../src/welt/engine/Einwohner.js');
const { baueDorf, innenraum } = await import('../src/welt/dorf/plan.js');
const { tagesplan, ABSCHNITTE } = await import('../src/welt/dorf/tagesplan.js');
const { ladeBewohner } = await import('../src/welt/dorf/bewohner.js');

const personen = ladeBewohner(fileURLToPath(new URL('../content/dorf/hagsend/personen', import.meta.url)));
const dorf = baueDorf(personen);
const solid = new Set(SOLID_KEYS.map((k) => TILE_INDEX[k]));

function raster(rows) {
  const w = rows[0].length;
  const h = rows.length;
  const grid = new Uint8Array(w * h);
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'L' || solid.has(tileIndexFor(rows, x, y))) grid[y * w + x] = 1; }));
  return { grid, w, h };
}

describe('Kartenformat', () => {
  it('erkennt kaputte Karten', () => {
    expect(pruefeKarte({ rows: ['..', '.'] })).toContain('Zeile 1 hat 1 statt 2 Zeichen');
    expect(pruefeKarte({ rows: ['.Z'] })[0]).toContain('Unbekanntes Zeichen');
    expect(pruefeKarte({ rows: ['.#'], spawns: { default: [1, 0] } })[0]).toContain('steht auf');
  });

  it('jede Legenden-Kachel existiert im Tileset', () => {
    for (const ch of Object.keys(LEGENDE)) expect(tileIndexFor([`.${ch}.`], 1, 0)).toBeLessThan(TILE_KEYS.length);
    for (const k of SOLID_KEYS) expect(TILE_INDEX[k]).toBeDefined();
  });
});

describe('Dorfplan Hagsend', () => {
  it('nimmt alle 200 Bewohner auf, jede Person hat ein Haus', () => {
    expect(personen.length).toBe(200);
    expect(dorf.bewohner.length).toBe(200);
    const ids = new Set(dorf.gebaeude.map((h) => h.id));
    for (const b of dorf.bewohner) expect(ids.has(b.haus), b.id).toBe(true);
  });

  it('die Karte ist gültig und jede Haustür ist vom Kutschenhalt aus erreichbar', () => {
    expect(pruefeKarte({ rows: dorf.rows, spawns: { start: dorf.start } })).toEqual([]);
    const { grid, w, h } = raster(dorf.rows);
    for (const g of dorf.gebaeude) expect(wegsuche(grid, w, h, dorf.start, g.vor), g.id).not.toBeNull();
  });

  it('jedes Haus ist betretbar: Innenraum gültig, alle Plätze vom Eingang erreichbar', () => {
    for (const g of dorf.gebaeude) {
      const r = innenraum(g);
      expect(pruefeKarte({ rows: r.rows }), g.id).toEqual([]);
      expect(r.rows[r.ausgang[1]][r.ausgang[0]]).toBe('E');
      expect(r.plaetze.length, g.id).toBeGreaterThan(0);
      const { grid, w, h } = raster(r.rows);
      for (const p of r.plaetze) expect(wegsuche(grid, w, h, r.eingang, p), `${g.id} ${p}`).not.toBeNull();
    }
  });

  it('Tagespläne: jeder Ort existiert, Stellen draußen sind erreichbar', () => {
    const ids = new Set(dorf.gebaeude.map((h) => h.id));
    const { grid, w, h } = raster(dorf.rows);
    for (const b of dorf.bewohner) {
      const plan = tagesplan(dorf, b);
      for (const ab of ABSCHNITTE) {
        const e = plan[ab];
        if (e.haus) expect(ids.has(e.haus), `${b.id} ${ab}`).toBe(true);
        else expect(wegsuche(grid, w, h, dorf.start, e.draussen), `${b.id} ${ab}`).not.toBeNull();
      }
    }
  });

  it('Start-Area: der Wachtmeister wartet morgens am Kutschenhalt', () => {
    const w = dorf.bewohner.find((b) => b.trade === 'Wachtmeister');
    expect(w).toBeDefined();
    expect(tagesplan(dorf, w).morgen.draussen).toEqual([dorf.start[0] + 2, dorf.start[1]]);
    expect(dorf.gebaeude.find((g) => g.id === 'wachstube')).toBeDefined();
  });

  it('ist deterministisch', () => {
    expect(baueDorf([...personen].reverse()).rows).toEqual(dorf.rows);
  });
});

describe('Fälle in der Welt', async () => {
  const { hagsend } = await import('../src/village/hagsend.ts');
  const { generateRun } = await import('../src/village/run.ts');
  const { defaultBank } = await import('../src/village/voice/bank-files.ts');
  const { faelleDesRuns, fallAufKarte, nichtMehrDa } = await import('../src/welt/dorf/faelle.js');
  const village = hagsend();
  const { grid, w, h } = raster(dorf.rows);
  const ids = new Set(dorf.gebaeude.map((g) => g.id));

  it('liefert dieselben Fälle wie der Fall-Tester (generateRun)', () => {
    for (const seed of [1, 4242]) {
      const run = generateRun(village, seed, { bank: defaultBank() });
      const faelle = faelleDesRuns(village, seed);
      expect(faelle.map((f) => f.cast.caseId + f.cast.seed)).toEqual(run.cases.map((c) => c.cast.caseId + c.cast.seed));
    }
  });

  it('Tatort und jede Spur liegen an einem echten Ort der Karte', () => {
    for (const seed of [1, 7, 99, 31337]) {
      for (const f of faelleDesRuns(village, seed)) {
        const k = fallAufKarte(dorf, f);
        const pruefe = (ort, was) => {
          if (ort.haus) expect(ids.has(ort.haus), `${seed}/${f.index} ${was} ${ort.haus}`).toBe(true);
          else expect(wegsuche(grid, w, h, dorf.start, ort.kachel), `${seed}/${f.index} ${was}`).not.toBeNull();
        };
        pruefe(k.tatort, 'Tatort');
        for (const s of k.spuren) pruefe(s.ort, s.id);
        for (const l of k.leiche) expect(nichtMehrDa(f).has(l.id)).toBe(true);
      }
    }
  });
});
