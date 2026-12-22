// Leute, die mit dem Fall nichts zu tun haben (oder deren Namen noch keiner genannt hat): Sie grüßen mit einem Satz
// aus der Textbank, jedes Mal einem anderen. Verhöre laufen über sitzung.js und src/village/angebot.ts. Grüße haben
// eigene Würfel und eigene „schon gesagt“-Listen, damit sie den Spielstand nicht verändern.
import { makeBank } from '../../village/voice/blocks.ts';
import { nameAs } from '../../village/voice/voice.ts';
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
    .then((liste) => makeBank(liste.map((b) => ({ tags: [], weight: 1, ...b }))))
    .catch((err) => { bankLaden = null; throw err; });
  return bankLaden;
}

/** Grüße in einem Fall (PlannedCase): Gefühl aus der Nähe zum Opfer, Fakten nur Opfer und Tat. */
export function gruesse(bank, fall) {
  const dorf = fall.before;
  const byId = new Map(dorf.villagers.map((v) => [v.id, v]));
  const ctx = { village: dorf, cast: null, bank, used: new Set() };
  const opfer = fall.cast.participants.filter((p) => p.role === 'victim').map((p) => byId.get(p.id));
  const opferArt = victimOf(dorf, fall.cast);
  let n = 0;
  return (id) => {
    const v = byId.get(id);
    if (!v) return '';
    const nah = opfer.length ? Math.max(...opfer.map((o) => closeness(v, o))) : 0;
    const gefuehl = nah >= 2 ? 'grief' : nah <= -2 ? 'glee' : v.temperament === 'mad' ? 'madness' : 'indifference';
    const facts = {};
    if (fall.cast.target) {
      facts.Opfer = fall.cast.target.heartpiece.name;
      const owner = byId.get(fall.cast.target.owner);
      if (owner && owner.id !== v.id) facts.Besitzer = nameAs(v, owner.name);
    } else if (opfer.length) facts.Opfer = opfer.map((o) => nameAs(v, o.name)).join(' und ');
    if (v.heartpieces[0]) facts.Herzstueck = v.heartpieces[0].name;
    return say(ctx, v, 'greeting', null, gefuehl, facts, opferArt, prng(fall.cast.seed ^ (++n * 7919) ^ v.id.length)).text;
  };
}
