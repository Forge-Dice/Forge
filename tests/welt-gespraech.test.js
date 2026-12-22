// Ein Run auf der Weltkarte: derselbe Spielstand und dieselbe Fall-Logik wie im Fall-Tester.
import { describe, expect, it } from 'vitest';
import { hagsend } from '../src/village/hagsend.ts';
import { defaultBank } from '../src/village/voice/bank-files.ts';
import { finaleOpen } from '../src/village/finale.ts';
import { decodeInvestigation } from '../src/village/investigation.ts';
import { playCase } from '../src/village/lauf.ts';
import { secondOffers, showOffers } from '../src/village/angebot.ts';
import { gruesse } from '../src/welt/dorf/gespraech.js';
import { sitzung, standAusLink } from '../src/welt/dorf/sitzung.js';

const bank = defaultBank();
const village = hagsend();
const oeffne = (link) => sitzung(village, bank, standAusLink(new URLSearchParams(link)));
const tu = (run, kuerzel) => decodeInvestigation(kuerzel).map((a) => run.tu(a));

/** Fragt herum, bis ein Name fällt, den man anklagen kann, und klagt ihn an. */
function spieleFall(run) {
  tu(run, 's:tatort');
  const bekannt = () => run.s.evidence.suspects.find((id) => run.s.known.has(id) && !run.s.dead.has(id));
  for (let i = 0; i < 12 && !bekannt() && !run.s.ended; i++) {
    run.tu({ kind: 'scout' });
    for (const who of [...run.s.known].filter((id) => run.s.verhoer.reactions.has(id))) if (!bekannt()) for (const occasion of ['greeting', 'suspicion']) run.tu({ kind: 'ask', who, occasion });
  }
  if (!run.s.ended) run.tu({ kind: 'accuse', who: bekannt(), church: false });
}

describe('Run auf der Weltkarte', () => {
  it('liest nur gültige Links', () => {
    expect(standAusLink(new URLSearchParams('fall=2'))).toBeNull();
    expect(standAusLink(new URLSearchParams('seed=abc'))).toBeNull();
    expect(standAusLink(new URLSearchParams('seed=7&fall=9')).fall).toBe(5);
  });

  it('der Link eines Stands ergibt im Fall-Tester denselben Stand', () => {
    const run = oeffne('seed=7&fall=1');
    tu(run, 's:tatort');
    const wer = [...run.s.known].find((id) => run.s.verhoer.reactions.has(id));
    for (const q of ['greeting', 'whereabouts', 'suspicion']) run.tu({ kind: 'ask', who: wer, occasion: q });
    const { seed, fall, logs, meta } = standAusLink(new URLSearchParams(run.stand()));
    const tester = playCase(village, bank, seed, fall, logs, meta);
    expect(run.s.log.length).toBe(4);
    expect(tester.desk.current.log).toEqual(run.s.log);
    expect(tester.desk.current.t).toBe(run.s.t);
  });

  it('wer gehenkt wird, läuft nicht mehr herum und ist in keinem späteren Fall', () => {
    // Ein über die Karte gespielter Fall, der mit dem Galgen endet.
    const run = oeffne('seed=158&fall=1&rang=2&rivale=1&l1=s:tatort,s:weg,a:reynard-bettany:greeting:amtlich,a:reynard-bettany:suspicion,u:herum,a:hubert-kilvert:greeting:amtlich,a:hubert-kilvert:suspicion,a:gideon-gawber:greeting:amtlich,a:gideon-gawber:suspicion,a:rebecca-prowse:greeting:amtlich,a:rebecca-prowse:suspicion,r:s2:alfie-chislett,r:s5:jasper-snaith,r:s6:matilda-parslow,k:katherine-keeble');
    const wer = 'villager:katherine-keeble';
    expect(run.s.ended.verdict).toMatchObject({ accused: wer, convicted: true });
    expect(run.fort().has(wer)).toBe(true);
    const n = run.weiter();
    expect(n.fallNr).toBe(2);
    expect(n.fort().has(wer)).toBe(true);
    expect(n.s.cast.participants.some((p) => p.id === wer)).toBe(false);
  });

  it('ein ganzer Run geht bis zur Neumondnacht und zum Abschlussbericht', () => {
    let run = oeffne('seed=7&fall=1');
    for (let fall = 1; fall <= 5; fall++) {
      expect(run.fallNr).toBe(fall);
      expect(run.weiter()).toBeNull();
      spieleFall(run);
      expect(run.s.ended).not.toBeNull();
      expect(run.berichte()).toHaveLength(1);
      if (fall < 5) run = run.weiter();
    }
    expect(finaleOpen(run.s)).toBe(true);
    expect(run.vorbei).toBe(false);
    expect(run.berichte()[0].next).toContain('fall=5');
    for (let i = 0; i < 5 && run.nacht.stage !== 'vorbei'; i++) run.tu({ kind: 'night', choice: run.nacht.options.find((o) => o.blocked === null).choice });
    expect(run.nacht.report.cases).toHaveLength(5);
    expect(run.vorbei).toBe(true);
    expect(run.weiter()).toBeNull();
    expect(oeffne(run.stand()).s.finale).toBe(run.s.finale);
  });

  it('Kundige erklären eine Spur auch ohne Gespräch und geben eine zweite Meinung', () => {
    const run = oeffne('seed=7&fall=1');
    tu(run, 's:tatort');
    const spur = run.s.evidence.traces.find((t) => run.s.found.has(t.id) && t.readBy.length > 1);
    const [a, b] = spur.readBy;
    run.tu(showOffers(run.s, a).find((o) => o.action.trace === spur.id).action);
    expect(run.s.readings.has(spur.id)).toBe(true);
    expect(secondOffers(run.s, b).some((o) => o.action.trace === spur.id)).toBe(true);
  });

  it('Unbeteiligte grüßen jedes Mal anders, und der Spielstand merkt nichts davon', () => {
    const run = oeffne('seed=7&fall=1');
    const vorher = JSON.stringify([run.stand(), run.s.t, run.s.log, [...run.s.known]]);
    const gruss = gruesse(bank, run.geplant);
    const drin = new Set(run.s.cast.participants.map((p) => p.id));
    const v = run.s.village.villagers.find((x) => !drin.has(x.id) && x.status === 'alive');
    const texte = Array.from({ length: 4 }, () => gruss(v.id));
    expect(texte.every((t) => t && !/kein Baustein/.test(t))).toBe(true);
    expect(new Set(texte).size).toBe(4);
    expect(JSON.stringify([run.stand(), run.s.t, run.s.log, [...run.s.known]])).toBe(vorher);
  });
});
