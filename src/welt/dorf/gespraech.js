// Gespräche in der Welt: dieselbe Verhör-Engine wie im Fall-Tester (src/village/interrogation.ts), dieselbe Textbank
// (content/stimmen, als stimmen.json neben der Seite). Wer zum Fall gehört, beantwortet die Fragen und lässt sich mit
// Druckmitteln unter Druck setzen; alle anderen grüßen mit einem Satz aus der Bank, jedes Mal einem anderen.
import { makeBank } from '../../village/voice/blocks.ts';
import { nameAs } from '../../village/voice/voice.ts';
import { aboutTargets, act, canReply, QUESTIONS, REPLIES, REPLY_DE, startInterrogation } from '../../village/interrogation.ts';
import { closeness, say, victimOf } from '../../village/reaction.ts';
import { prng } from '../../village/register.ts';

let bankLaden = null;

/** Lädt die Textbank einmal (stimmen.json, beim Bauen aus content/stimmen erzeugt). */
export function ladeBank(url = 'stimmen.json') {
  bankLaden ??= fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(`Textbank nicht ladbar (${r.status})`);
      return r.json();
    })
    .then((liste) => makeBank(liste.map((b) => ({ tags: [], weight: 1, ...b }))));
  return bankLaden;
}

export const FRAGE_DE = {
  greeting: 'Guten Tag. Ich komme im Auftrag des Kreisrichters.',
  whereabouts: 'Wo warst du, als es passiert ist?',
  about_victim: 'Was weißt du über das Opfer?',
  suspicion: 'Wer war es deiner Meinung nach?',
  about_person: 'Und die anderen? Wer hat hier was zu verbergen?',
  own_secret: 'Was verschweigst du mir?',
};
export const KNOPF_DE = { whereabouts: 'Wo warst du?', about_victim: 'Über das Opfer', suspicion: 'Wer war es?', about_person: 'Über jemanden', own_secret: 'Was verbirgst du?' };
const DRUCK_DE = { accusation: 'Anschuldigung', secret: 'Geheimnis', alibi: 'Geplatztes Alibi', lie: 'Lüge' };

/**
 * Gespräche eines Falls (aus faelleDesRuns) oder, ohne Fall, nur Grüße. `village` ist das Dorf vor der Tat,
 * dasselbe, mit dem der Fall-Tester verhört; so sagen die Leute in der Welt dasselbe wie dort.
 */
export function gespraeche(bank, village, fall) {
  const verhoer = fall ? startInterrogation(fall.before, fall.cast, bank) : null;
  const dorf = fall ? fall.before : village;
  const byId = new Map(dorf.villagers.map((v) => [v.id, v]));
  const ctx = verhoer ? verhoer.ctx : { village: dorf, cast: null, bank, used: new Set() };
  const opfer = fall ? fall.cast.participants.filter((p) => p.role === 'victim').map((p) => byId.get(p.id)) : [];
  const verlauf = new Map();
  // Wen der Ermittler kennt: aus der Meldung, wen er angesprochen hat und wen Antworten oder Druckmittel nennen.
  // Nur nach diesen Leuten kann er fragen, sonst verriete die Liste, wer zum Fall gehört.
  const bekannt = new Set(fall?.evidence?.report.known ?? []);
  const lerne = (e) => {
    const a = e.answer?.about;
    for (const id of [a?.suspect, a?.person, a?.witness]) if (id && byId.has(id)) bekannt.add(id);
    for (const l of verhoer?.leverage ?? []) { bekannt.add(l.against); bekannt.add(l.from); }
  };
  let gruesse = 0;

  const name = (id) => byId.get(id)?.name ?? id;
  const zeile = (who, frage, e) => {
    const l = verlauf.get(who) ?? [];
    lerne(e);
    l.push({ frage, text: e.text, ...(e.closing ? { abschied: e.closing } : {}), notizen: e.effects ?? [], eigen: e.answer?.blockId?.startsWith('figur.') === true });
    verlauf.set(who, l);
  };

  /** Ein Satz für jemanden, der nicht zum Fall gehört: Gefühl aus der Nähe zum Opfer, Fakten nur Opfer und Tat. */
  function gruss(v) {
    const nah = opfer.length ? Math.max(...opfer.map((o) => closeness(v, o))) : 0;
    const gefuehl = nah >= 2 ? 'grief' : nah <= -2 ? 'glee' : v.temperament === 'mad' ? 'madness' : 'indifference';
    const facts = {};
    if (fall?.cast.target) {
      facts.Opfer = fall.cast.target.heartpiece.name;
      const owner = byId.get(fall.cast.target.owner);
      if (owner && owner.id !== v.id) facts.Besitzer = nameAs(v, owner.name);
    } else if (opfer.length) facts.Opfer = opfer.map((o) => nameAs(v, o.name)).join(' und ');
    if (v.heartpieces[0]) facts.Herzstueck = v.heartpieces[0].name;
    const opferArt = fall ? victimOf(dorf, fall.cast) : { victimKind: 'human', victimForm: null };
    return say(ctx, v, 'greeting', null, gefuehl, facts, opferArt, prng((fall?.cast.seed ?? 1) ^ (++gruesse * 7919) ^ v.id.length)).text;
  }

  return {
    /** Gehört die Person zum Fall und kann befragt werden? */
    befragbar: (id) => verhoer?.reactions.has(id) === true,
    /** Ansprechen: beim ersten Mal die Begrüßung aus dem Verhör, sonst (oder ohne Fallrolle) ein Gruß. */
    ansprechen(id) {
      const v = byId.get(id);
      if (!v) return null;
      if (verhoer?.reactions.has(id)) {
        bekannt.add(id);
        if (!verhoer.asked.has(`${id}|greeting`)) zeile(id, FRAGE_DE.greeting, act(verhoer, { kind: 'ask', who: id, occasion: 'greeting' }));
        return id;
      }
      zeile(id, FRAGE_DE.greeting, { text: gruss(v) });
      return id;
    },
    fragen(id, occasion, about) {
      const action = about ? { kind: 'ask', who: id, occasion, about } : { kind: 'ask', who: id, occasion };
      const frage = occasion === 'about_victim' && opfer.length ? `Was weißt du über ${opfer.map((o) => o.name).join(' und ')}?` : about ? `Was hältst du von ${name(about)}?` : FRAGE_DE[occasion];
      zeile(id, frage, act(verhoer, action));
    },
    druck(id, leverage) {
      const l = verhoer.leverage.find((x) => x.id === leverage);
      zeile(id, `Man erzählt sich etwas über dich: ${l?.text ?? ''}`, act(verhoer, { kind: 'press', who: id, leverage }));
    },
    /** Auf eine Gegenfrage antworten: ehrlich, bestimmt oder abwinken. */
    antworten(id, how) {
      zeile(id, REPLY_DE[how].say, act(verhoer, { kind: 'reply', who: id, how }));
    },
    /** Alles, was die Tafel für diese Person zeigt. */
    stand(id) {
      const offen = verhoer?.reactions.has(id) === true;
      const ueber = offen ? aboutTargets(verhoer, id).filter((t) => bekannt.has(t)).map((t) => ({ about: t, label: name(t), nochmal: verhoer.asked.has(`${id}|about_person|${t}`) })) : [];
      // Ohne bekannte Namen bleibt die offene Frage „Über jemanden“: dann nennt die Person selbst wen.
      const fragen = offen
        ? QUESTIONS.filter((q) => q !== 'about_person' || ueber.length === 0).map((q) => ({ occasion: q, label: KNOPF_DE[q], nochmal: verhoer.asked.has(`${id}|${q}`) }))
        : [];
      const druck = offen ? verhoer.leverage.filter((l) => l.against === id && !verhoer.usedLeverage.has(l.id)).map((l) => ({ id: l.id, label: `${DRUCK_DE[l.kind]} #${l.id} vorhalten`, text: l.text })) : [];
      return {
        verlauf: verlauf.get(id) ?? [],
        befragbar: offen,
        geschlossen: offen && verhoer.closed.has(id),
        geduld: offen ? [verhoer.patience.get(id) ?? 0, verhoer.maxPatience.get(id) ?? 1] : null,
        gestanden: offen && verhoer.confessed.has(id),
        fragen,
        ueber,
        druck,
        antworten: offen && canReply(verhoer, id) ? REPLIES.map((how) => ({ how, label: REPLY_DE[how].label })) : [],
        druckmittel: verhoer ? verhoer.leverage.map((l) => `#${l.id} ${l.text}`) : [],
      };
    },
  };
}
