// Was ein Run auf der Weltkarte hinterlässt (src/welt/dorf/echo.js): Gräber, Galgen, Häuser, Trauernde, Stimmung.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { hagsend } from '../src/village/hagsend.ts';
import { defaultBank } from '../src/village/voice/bank-files.ts';

vi.mock('phaser', () => ({ default: {} }));
const { baueDorf } = await import('../src/welt/dorf/karte.js');
const { aufenthaltMit, echo, galgenplatz } = await import('../src/welt/dorf/echo.js');
const { aufenthalt, tagesplan } = await import('../src/welt/dorf/tagesplan.js');
const { marktOrt } = await import('../src/welt/dorf/faelle.js');
const { sitzung } = await import('../src/welt/dorf/sitzung.js');

const village = hagsend();
const bank = defaultBank();
const orte = JSON.parse(readFileSync(new URL('../content/dorf/hagsend/orte.json', import.meta.url), 'utf8'));
const dorf = baueDorf(village.villagers, orte);
const platz = galgenplatz(dorf, marktOrt(dorf).kachel);
const neu = (seed, meta = { open: [], rank: 0, rival: null }) => sitzung(village, bank, { seed, fall: 1, logs: [[]], meta });

/** Spielt ohne Können: fragt herum und klagt den Ersten an, den man anklagen kann. */
function klage(run) {
  const wen = () => run.s.evidence.suspects.find((id) => run.s.known.has(id) && !run.s.dead.has(id) && run.s.village.villagers.find((v) => v.id === id).age >= 14);
  for (const p of run.s.evidence.places) run.tu({ kind: 'search', place: p.id });
  for (let i = 0; i < 12 && !wen() && !run.s.ended; i++) {
    run.tu({ kind: 'scout' });
    for (const who of [...run.s.known].filter((id) => run.s.verhoer.reactions.has(id))) for (const occasion of ['greeting', 'suspicion']) run.tu({ kind: 'ask', who, occasion });
  }
  if (!run.s.ended) run.tu({ kind: 'accuse', who: wen(), church: false });
}

/** Der erste Run, in dem jemand im ersten Fall gehenkt wird, gleich nach dem Urteil und im Fall danach. */
function mitGehenktem() {
  for (let seed = 1; seed < 60; seed++) {
    const run = neu(seed);
    klage(run);
    const v = run.s.ended?.verdict;
    if (v?.convicted && /Galgen/.test(v.sentence)) return { wer: v.accused, jetzt: echo(run, dorf), run: run.weiter() };
  }
  throw new Error('kein Gehenkter gefunden');
}

describe('Echo des Runs auf der Karte', () => {
  it('am Anfang ist das Dorf unberührt', () => {
    const e = echo(neu(7), dorf);
    expect(e.graeber).toEqual([]);
    expect(e.galgen).toBeNull();
    expect(e.haeuser.size).toBeLessThanOrEqual(2); // höchstens das Haus des Opfers
    expect(e.stimmung).toBe(0);
    expect(e.fackeln.size).toBe(0);
  });

  it('Gehenkte: Galgen, Grab am Rand, und im Haus fehlt jemand', () => {
    const { wer, jetzt, run } = mitGehenktem();
    expect(jetzt.galgen.id).toBe(wer);
    const e = echo(run, dorf);
    expect(e.galgen.id).toBe(wer);
    expect(e.graeber.find((g) => g.id === wer).gehenkt).toBe(true);
    expect(e.haeuser.get(dorf.bewohner.find((b) => b.id === wer).haus)).toMatch(/trauer|leer/);
    expect(new Set(e.graeber.map((g) => g.kachel.join())).size).toBe(e.graeber.length);
    for (const g of e.graeber) expect(dorf.rows[g.kachel[1]][g.kachel[0]]).toBe('G');
  });

  it('Trauernde stehen abends auf freiem Boden am Grab und sagen ihren eigenen Satz', () => {
    for (let seed = 1, geprueft = 0; geprueft < 3 && seed < 40; seed++) {
      let run = neu(seed);
      klage(run);
      run = run.weiter();
      const e = run && echo(run, dorf);
      if (!e?.trauer.size) continue;
      geprueft++;
      for (const [id, t] of e.trauer) {
        const b = dorf.bewohner.find((x) => x.id === id);
        expect('gp').toContain(dorf.rows[t.kachel[1]][t.kachel[0]]);
        expect(aufenthaltMit(e, b, 'abend', aufenthalt(tagesplan(dorf, b), 'abend'), platz.ringsum).kachel).toEqual(t.kachel);
        expect(aufenthaltMit(e, b, 'morgen', { ort: 'x' }, platz.ringsum)).toEqual({ ort: 'x' });
        expect(e.murmeln(id, 'abend')).not.toMatch(/\{/);
        expect(run.fort().has(id)).toBe(false);
      }
    }
  });

  it('wartet das Dorf auf einen Namen, stehen Fackeln auf dem Markt; nach dem Urteil ist Ruhe', () => {
    let gesehen = false;
    for (let seed = 1; seed < 30 && !gesehen; seed++) {
      const run = neu(seed);
      for (let i = 0; i < 6 && !run.s.ended && !run.s.mobWarned; i++) run.tu({ kind: 'wait', until: 'sleep' });
      if (run.s.ended || !run.s.mobWarned) continue;
      gesehen = true;
      const e = echo(run, dorf);
      expect(e.stimmung).toBe(2);
      expect(e.fackeln.size).toBe(8);
      for (const id of e.fackeln) expect(aufenthaltMit(e, dorf.bewohner.find((b) => b.id === id), 'abend', { ort: 'taverne' }, platz.ringsum).ort).toBe('aussen');
      run.tu({ kind: 'drop' });
      expect(echo(run, dorf).stimmung).toBe(0);
    }
    expect(gesehen).toBe(true);
  });

  it('ändert den Spielstand nicht, und jeder Satz ist ausgefüllt', () => {
    const { run } = mitGehenktem();
    const vorher = JSON.stringify([run.stand(), run.s.t, run.s.log, run.s.rng.toString()]);
    const e = echo(run, dorf);
    for (const b of dorf.bewohner.filter((x) => !run.fort().has(x.id))) for (const ab of ['tag', 'abend']) for (let n = 0; n < 4; n++) expect(e.murmeln(b.id, ab, n)).toMatch(/^([^{}]{5,})?$/);
    expect(JSON.stringify([run.stand(), run.s.t, run.s.log, run.s.rng.toString()])).toBe(vorher);
  });

  it('der Galgen steht frei auf dem Markt', () => {
    const [x, y] = platz.kachel;
    for (let dy = -2; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) expect('.,pgsP').toContain(dorf.rows[y + dy][x + dx]);
    expect(platz.ringsum.length).toBeGreaterThanOrEqual(6);
  });
});
