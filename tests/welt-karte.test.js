// Weltkarte (src/welt): Kartenformat, Platzhalter-Tileset, Dorfplan aus dem Register, Innenräume und Tagespläne.
import { describe, expect, it, vi } from 'vitest';
import { fileURLToPath } from 'node:url';

vi.mock('phaser', () => ({ default: {} }));
const { tileIndexFor, pruefeKarte, LEGENDE } = await import('../src/welt/engine/tiles.js');
const { TILE_KEYS, SOLID_KEYS, TILE_INDEX } = await import('../src/welt/engine/platzhalter.js');
const { wegsuche } = await import('../src/welt/engine/Einwohner.js');
const { innenraum } = await import('../src/welt/dorf/plan.js');
const { baueDorf } = await import('../src/welt/dorf/karte.js');
const { pruefeKonzept, konzeptAusRegeln, FESTE_ORTE } = await import('../src/welt/dorf/konzept.js');
const { readFileSync } = await import('node:fs');
const { tagesplan, ABSCHNITTE } = await import('../src/welt/dorf/tagesplan.js');
const { ladeBewohner } = await import('../src/welt/dorf/bewohner.js');

const personen = ladeBewohner(fileURLToPath(new URL('../content/dorf/hagsend/personen', import.meta.url)));
const orte = JSON.parse(readFileSync(new URL('../content/dorf/hagsend/orte.json', import.meta.url), 'utf8'));
const dorf = baueDorf(personen, orte);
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
    expect(baueDorf([...personen].reverse(), orte).rows).toEqual(dorf.rows);
  });
});

describe('Dorfkonzept (orte.json)', () => {
  it('orte.json und das Start-Konzept aus den Regeln sind fehlerfrei', () => {
    expect(pruefeKonzept(orte, personen).fehler).toEqual([]);
    expect(pruefeKonzept(konzeptAusRegeln(personen), personen).fehler).toEqual([]);
  });

  it('findet Fehler: fehlendes Zuhause, Fläche als Zuhause, unbekannte Ziele, fehlende feste Orte', () => {
    const k = structuredClone(orte);
    const [a, b, c] = personen.map((p) => p.id);
    delete k.bewohner[a];
    k.bewohner[b].zuhause = 'friedhof';
    k.bewohner[c].tag.abend = 'gibtsnicht';
    k.orte = k.orte.filter((o) => o.id !== 'lokschuppen');
    const f = pruefeKonzept(k, personen).fehler.join('\n');
    expect(f).toContain(`bewohner["${a}"]: fehlt`);
    expect(f).toContain('ist eine Fläche');
    expect(f).toContain('tag.abend Ort gibtsnicht');
    expect(f).toContain('fester Ort "lokschuppen"');
    expect(Object.keys(FESTE_ORTE)).toContain('wachstube');
  });

  it('Gegenprüfung: jeder Ort aus Fällen, Spuren und Alibis existiert, Wohnorte passen zu den Spuren', async () => {
    const { gegenpruefung } = await import('../src/welt/dorf/gegenpruefung.js');
    expect(gegenpruefung(orte, personen)).toEqual([]);
    const k = structuredClone(orte);
    k.orte = k.orte.filter((o) => o.id !== 'markt');
    const moorPerson = personen.find((p) => /Moor|Torf|Kahn/.test(p.home));
    k.bewohner[moorPerson.id].zuhause = 'wachstube';
    const f = gegenpruefung(k, personen).join('\n');
    expect(f).toContain('Alibi „auf dem Markt“');
    expect(f).toContain(`bewohner["${moorPerson.id}"]: laut Spuren wohnt die Person am moor`);
  });

  it('ein größeres Dorf mit Hafen in der vierten Spalte passt auf die Karte, alles bleibt erreichbar', () => {
    const k = structuredClone(orte);
    k.gebiete.push({ id: 'hafen', name: 'Hafen', lage: [3, 1], boden: 'pflaster', weg: 'mittel', beschreibung: '' });
    k.orte.push({ id: 'kai', name: 'Kai', gebiet: 'hafen', art: 'anleger', groesse: 3 }, { id: 'fischmarkt', name: 'Fischmarkt', gebiet: 'hafen', art: 'platz', groesse: 2 });
    for (let i = 0; i < 16; i++) k.orte.push({ id: `laden-${i}`, name: `Laden ${i}`, gebiet: i % 2 ? 'kern' : 'hafen', art: i % 3 ? 'laden' : 'werkstatt', groesse: 2 });
    k.bewohner[personen[0].id].tag.abend = 'kai';
    expect(pruefeKonzept(k, personen).fehler).toEqual([]);
    const d = baueDorf(personen, k);
    expect(pruefeKarte({ rows: d.rows, spawns: { start: d.start } })).toEqual([]);
    expect(d.flaechen.map((f) => f.id)).toContain('kai');
    const { grid, w, h } = raster(d.rows);
    for (const g of d.gebaeude) expect(wegsuche(grid, w, h, d.start, g.vor), g.id).not.toBeNull();
    const plan = tagesplan(d, d.bewohner.find((b) => b.id === personen[0].id));
    expect(wegsuche(grid, w, h, d.start, plan.abend.draussen)).not.toBeNull();
  });
});

describe('Fälle in der Welt', async () => {
  const { hagsend } = await import('../src/village/hagsend.ts');
  const { generateRun } = await import('../src/village/run.ts');
  const { defaultBank } = await import('../src/village/voice/bank-files.ts');
  const { faelleDesRuns, fallAufKarte, marktOrt } = await import('../src/welt/dorf/faelle.js');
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

  it('Tatort, Suchorte und Markt liegen an einem echten Ort der Karte', () => {
    expect(wegsuche(grid, w, h, dorf.start, marktOrt(dorf).kachel)).not.toBeNull();
    for (const seed of [1, 7, 99, 31337]) {
      for (const f of faelleDesRuns(village, seed)) {
        const k = fallAufKarte(dorf, f);
        const pruefe = (ort, was) => {
          if (ort.haus) expect(ids.has(ort.haus), `${seed}/${f.index} ${was} ${ort.haus}`).toBe(true);
          else expect(wegsuche(grid, w, h, dorf.start, ort.kachel), `${seed}/${f.index} ${was}`).not.toBeNull();
        };
        pruefe(k.tatort, 'Tatort');
        expect(k.suchorte.map((s) => s.id)).toEqual(f.evidence.places.map((p) => p.id));
        for (const s of k.suchorte) pruefe(s.ort, s.id);
        for (const l of k.leiche) pruefe(l.ort, l.id);
      }
    }
  });
});
