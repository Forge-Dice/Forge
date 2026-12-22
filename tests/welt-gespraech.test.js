// Gespräche in der Weltkarte: dieselbe Verhör-Engine und Textbank wie der Fall-Tester.
import { describe, expect, it } from 'vitest';
import { hagsend } from '../src/village/hagsend.ts';
import { defaultBank } from '../src/village/voice/bank-files.ts';
import { generateRun } from '../src/village/run.ts';
import { mournedTie, startInterrogation } from '../src/village/interrogation.ts';
import { faelleDesRuns } from '../src/welt/dorf/faelle.js';
import { gespraeche } from '../src/welt/dorf/gespraech.js';

const bank = defaultBank();
const village = hagsend();
const seed = 7;
const faelle = faelleDesRuns(village, seed);
const fall = faelle[0];

describe('Gespräche in der Welt', () => {
  it('sagt bei der Begrüßung dasselbe wie der Fall-Tester', () => {
    const run = generateRun(village, seed, { bank });
    const tester = startInterrogation(run.cases[0].before, run.cases[0].cast, bank);
    const r = gespraeche(bank, village, fall);
    for (const id of tester.reactions.keys()) {
      r.ansprechen(id);
      // Wer um das Opfer trauert, antwortet zuerst auf Bracks Beileid.
      if (mournedTie(tester, id) !== undefined) continue;
      expect(r.stand(id).verlauf[0].text).toBe(tester.reactions.get(id).answers.find((a) => a.occasion === 'greeting').text);
    }
  });

  it('befragt Beteiligte, kennt nur genannte Namen und gibt Druckmittel', () => {
    const r = gespraeche(bank, village, fall);
    const leute = fall.cast.participants.filter((p) => p.role !== 'victim' && r.befragbar(p.id)).map((p) => p.id);
    for (const id of leute) {
      r.ansprechen(id);
      for (const q of ['whereabouts', 'suspicion']) r.fragen(id, q);
    }
    const st = r.stand(leute[0]);
    expect(st.verlauf.length).toBeGreaterThanOrEqual(2);
    expect(st.verlauf.every((z) => !/kein Baustein/.test(z.text))).toBe(true);
    // Nach jedem Beteiligten fragen geht erst, wenn man den Namen kennt; angesprochen hat man hier alle.
    expect(st.ueber.map((u) => u.about).sort()).toEqual(leute.filter((x) => x !== leute[0]).sort());
    expect(st.druckmittel.length).toBeGreaterThan(0);
  });

  it('lässt Unbeteiligte jedes Mal etwas anderes sagen', () => {
    const r = gespraeche(bank, village, fall);
    const drin = new Set(fall.cast.participants.map((p) => p.id));
    const v = fall.before.villagers.find((x) => !drin.has(x.id) && x.status === 'alive');
    for (let i = 0; i < 4; i++) r.ansprechen(v.id);
    const texte = r.stand(v.id).verlauf.map((z) => z.text);
    expect(new Set(texte).size).toBe(4);
    expect(r.stand(v.id).befragbar).toBe(false);
  });
});
