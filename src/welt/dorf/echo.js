// Was der Run im Dorf hinterlässt: Gräber, Galgen, Trauertücher, verlassene Häuser, Trauernde, die Stimmung und was
// Leute im Vorbeigehen murmeln. Alles wird aus dem Spielstand abgeleitet und ändert nichts an ihm. Verraten wird nur,
// was im Dorf jeder weiß: ob ein Urteil gestimmt hat, steht nirgends.
import { nameAs } from '../../village/voice/voice.ts';
import { hashText } from './plan.js';

/** Höchstens so viele Leute stehen abends an einem Grab, und nur an den jüngsten Gräbern. */
const TRAUERNDE = 3;
const TRAUER_GRAEBER = 3;
/** So viele Leute stehen mit Fackeln auf dem Markt, wenn das Dorf einen Namen will. */
const FACKELN = 8;
/** Welcher Anteil abends lieber zu Hause bleibt, je Stimmung. */
const ZUHAUSE = [0, 0.4, 0.85];

export const STIMMUNG = ['Das Dorf geht seinen Dingen nach.', 'Das Dorf ist unruhig. Abends bleiben viele hinter ihren Türen.', 'Das Dorf will einen Namen. Auf dem Markt brennen Fackeln.'];

/** Kurze Sätze im Vorbeigehen. {Name} ist, um wen es geht. */
const GEMURMEL = {
  groll: ['Dich hab ich mir gemerkt.', 'Geh weiter. Einfach weiter.', 'Mit dir bin ich noch nicht fertig.', 'Schau mich nicht an.'],
  galgen: ['Das Seil von {Name} wird stückweise verkauft. Fünf Pence das Stück.', '{Name} hängt, und die Milch wird trotzdem sauer.', 'Seit {Name} hängt, bellt der Hund vom Küster nicht mehr.', 'Die Kinder spielen {Name}. Wer verliert, muss auf den Stuhl.', 'Am Galgen fehlt ein Nagel. Der steckt jetzt bei jemandem im Türrahmen.'],
  grab: ['Auf dem Grab von {Name} ist die Erde schon eingesunken.', '{Name} schuldet mir noch was. Das wird jetzt schwierig.', 'Ich träum von {Name}. Immer dasselbe Stück Weg.', 'Für {Name} hat der Pfarrer zwölf Minuten gebraucht. Mit Wind.'],
  ruf: ['Da kommt der, der sich irrt.', 'Sag dem nichts. Der schreibt’s falsch auf.', 'Die Kutsche fährt auch zurück, weißt du.'],
  furcht: ['Ich schlaf mit der Axt. Mein Bett ist schmal.', 'Nach sechs mach ich keinem mehr auf. Auch dir nicht.', 'Zähl abends deine Leute. Mach ich auch.', 'Hast du was? Einen Namen? Irgendeinen?'],
  mob: ['Wir warten nicht mehr lang auf dich.', 'Die Winde an der Mühle ist frisch gefettet.', 'Ein Name. Mehr wollen wir gar nicht.', 'Fackeln sind teuer. Lass sie uns nicht umsonst anzünden.'],
  alltag: ['Morgen wird’s Nebel. Heut war’s ja nur Dampf.', 'Pass auf die dritte Bohle auf. Die ist neu, die weiß noch nichts.', 'Wer hier grüßt, will was.', 'Mein Knie sagt Regen. Es lügt weniger als der Pfarrer.', 'Die Suppe schmeckt heut nach Mittwoch.', 'Nichts gesehen, nichts gehört, und gefragt hast du mich auch nicht.'],
};

const nah = (v, id) => v.bonds.find((b) => b.to === id && ['family', 'love', 'loyalty'].includes(b.kind) && b.strength >= 3);

/** Grabstellen auf dem Friedhof: vorhandene Gräber mit freiem Boden davor. Die für Gehenkte liegen am Rand. */
function grabstellen(dorf) {
  const f = dorf.flaechen.find((x) => x.art === 'friedhof');
  if (!f) return { mitte: [], rand: [] };
  const [x0, y0, w, h] = f.rect;
  const alle = [];
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (dorf.rows[y][x] === 'G' && 'gp'.includes(dorf.rows[y + 1]?.[x])) alle.push([x, y]);
  const zurMitte = ([x, y]) => Math.abs(x - x0 - w / 2) + Math.abs(y - y0 - h / 2);
  alle.sort((a, b) => zurMitte(a) - zurMitte(b) || a[1] - b[1] || a[0] - b[0]);
  return { mitte: alle, rand: [...alle].reverse() };
}

/** Zuletzt Gehenkte, wenn das im vorigen oder im gerade beendeten Fall war; sonst null. */
function amGalgen(s, gehenkt, name) {
  const v = s.ended?.verdict;
  if (v?.convicted && /Galgen/.test(v.sentence)) return v.accused;
  if (s.ended?.rivalHanged) return s.ended.rivalHanged;
  if (s.ended || !gehenkt.length) return null;
  const letzter = s.carry.results?.at(-1)?.text ?? '';
  if (letzter.startsWith('Das Dorf hat selbst gerichtet')) return null; // die Winde an der Mühle, nicht der Galgen
  return [...gehenkt].reverse().find((id) => letzter.includes(name(id))) ?? null;
}

/** 0 ruhig, 1 unruhig, 2 das Dorf will einen Namen. */
export function stimmungVon(s) {
  if (s.night) return 1;
  if (s.ended || s.charged) return 0;
  if (s.mobWarned || s.fear >= s.mobAt - 1) return 2;
  return s.fear >= 2 || s.verhoer.slain.length ? 1 : 0;
}

/**
 * Das Echo eines Spielstands (run: sitzung.js) auf der Karte (dorf: karte.js).
 * graeber: [{ id, name, alter, beruf, gehenkt, kachel }], galgen: { id, name } | null, haeuser: Map(Haus-Id -> 'trauer' | 'leer'),
 * stimmung: 0..2, trauer: Map(Person -> { grab, satz }), fackeln: Set(Person), rivale: Name | null.
 */
export function echo(run, dorf) {
  const s = run.desk.current;
  const byId = new Map(s.village.villagers.map((v) => [v.id, v]));
  const name = (id) => byId.get(id)?.name ?? id;
  const fort = run.fort();
  const opfer = new Set(s.carry.mourned ?? []);
  const begraben = [...new Set([...opfer, ...s.carry.dead])].filter((id) => byId.has(id));
  const gehenkt = begraben.filter((id) => !opfer.has(id));

  const stellen = grabstellen(dorf);
  const belegt = new Set();
  const graeber = begraben.flatMap((id) => {
    const v = byId.get(id);
    const g = gehenkt.includes(id);
    const kachel = stellen[g ? 'rand' : 'mitte'].find((k) => !belegt.has(k.join()));
    if (!kachel) return [];
    belegt.add(kachel.join());
    return [{ id, name: v.name, alter: v.age, beruf: v.trade, gehenkt: g, kachel }];
  });

  // Häuser: ein Tuch an der Tür, wo jemand gestorben ist; vernagelt, wo keiner mehr wohnt.
  const haeuser = new Map();
  const tot = new Set([...begraben, ...s.dead, ...s.verhoer.slain]);
  for (const h of dorf.gebaeude) {
    const wohnten = h.bewohner.filter((id) => fort.has(id));
    if (!wohnten.length) continue;
    if (wohnten.length === h.bewohner.length && ['wohnhaus', 'huette'].includes(h.ortArt)) haeuser.set(h.id, 'leer');
    else if (wohnten.some((id) => tot.has(id))) haeuser.set(h.id, 'trauer');
  }

  // Abends stehen die Nächsten am Grab.
  const da = dorf.bewohner.filter((b) => !fort.has(b.id));
  const trauer = new Map();
  for (const g of graeber.slice(-TRAUER_GRAEBER)) {
    const leute = da.map((b) => [byId.get(b.id), nah(byId.get(b.id), g.id)]).filter(([v, b]) => b && !trauer.has(v.id)).sort((a, b) => b[1].strength - a[1].strength || a[0].id.localeCompare(b[0].id));
    leute.slice(0, TRAUERNDE).forEach(([v, b], i) => {
      const [x, y] = g.kachel;
      const platz = [[x - 1, y + 1], [x + 1, y + 1], [x, y + 2], [x, y + 1]].filter(([a, c]) => 'gp'.includes(dorf.rows[c]?.[a] ?? '#')); // seitlich, damit das Grab frei bleibt
      trauer.set(v.id, { grab: g.id, kachel: platz[i % platz.length], satz: b.mourn?.replaceAll('{Name}', g.name.split(/\s+/)[0]) });
    });
  }

  const stimmung = stimmungVon(s);
  const wuerfel = (id) => hashText(`${id}:${run.seed}:${run.fallNr}`, 11);
  const fackeln = new Set(stimmung === 2 ? da.filter((b) => b.age >= 18 && b.age < 70 && !trauer.has(b.id) && b.trade !== 'Wachtmeister').sort((a, b) => wuerfel(a.id) - wuerfel(b.id)).slice(0, FACKELN).map((b) => b.id) : []);
  const frisch = [...s.cast.participants.filter((p) => p.role === 'victim').map((p) => p.id), ...s.verhoer.slain];
  const strick = amGalgen(s, gehenkt, name);
  const rivale = s.rival && !s.ended && !s.charged ? s.rival : null;

  return {
    graeber,
    galgen: strick ? { id: strick, name: name(strick) } : null,
    haeuser,
    stimmung,
    trauer,
    fackeln,
    rivale,
    /** Ändert sich der Schlüssel, muss die Szene neu gebaut werden. */
    schluessel: JSON.stringify([graeber.map((g) => g.id), strick, [...haeuser], stimmung, rivale]),
    bleibtZuhause: (id) => wuerfel(id) < ZUHAUSE[stimmung],
    groll: (id) => s.grudges.has(id),

    /** Was jemand vor sich hin sagt, wenn der Ermittler vorbeigeht ('' heißt: nichts); `n` zählt mit, damit es wechselt. */
    murmeln(id, abschnitt, n = 0) {
      const v = byId.get(id);
      const am = trauer.get(id);
      if (am && abschnitt === 'abend' && am.satz) return am.satz;
      // Wer gerade jemanden verloren hat, macht keine Bemerkungen übers Wetter.
      if (am || frisch.some((o) => o === id || nah(v, o))) return '';
      const arten = s.grudges.has(id) ? ['groll'] : fackeln.has(id) && abschnitt === 'abend' ? ['mob'] : [
        ...(stimmung ? ['furcht', 'furcht'] : []),
        // Wer dem Toten nahestand, macht darüber keine Witze.
        ...(strick && strick !== id && !nah(v, strick) ? ['galgen', 'galgen'] : []),
        ...(graeber.length && !nah(v, graeber.at(-1).id) && !graeber.at(-1).gehenkt ? ['grab'] : []),
        ...(s.standing < 0 ? ['ruf'] : []),
        'alltag',
      ];
      const r = (k) => hashText(`${id}:${run.seed}:${run.fallNr}:${n}`, k);
      const art = arten[Math.floor(r(5) * arten.length)];
      const satz = GEMURMEL[art][Math.floor(r(6) * GEMURMEL[art].length)];
      const wer = art === 'galgen' ? name(strick) : graeber.length ? graeber.at(-1).name : '';
      return satz.replaceAll('{Name}', nameAs(v, wer));
    },
  };
}

/** Der Tagesplan, wie ihn das Echo verbiegt: ans Grab, mit der Fackel auf den Markt oder lieber heim. */
export function aufenthaltMit(e, b, abschnitt, plan, marktplaetze) {
  if (!e || abschnitt !== 'abend') return plan;
  const am = e.trauer.get(b.id);
  if (am?.kachel) return { ort: 'aussen', kachel: am.kachel };
  if (e.fackeln.has(b.id)) return { ort: 'aussen', kachel: marktplaetze[[...e.fackeln].indexOf(b.id) % marktplaetze.length] };
  if (plan.ort !== b.haus && e.bleibtZuhause(b.id) && b.trade !== 'Wachtmeister') return { ort: b.haus };
  return plan;
}

/** Auf dem Markt: freier Platz für den Galgen und die Stellen ringsum, an denen Leute mit Fackeln stehen. */
export function galgenplatz(dorf, markt) {
  const f = dorf.flaechen.find((x) => x.id === 'markt') ?? dorf.flaechen.find((x) => x.art === 'platz');
  const [x0, y0, w, h] = f.rect;
  const frei = (x, y) => '.,pgsP'.includes(dorf.rows[y]?.[x] ?? '#');
  const kand = [];
  for (let y = y0 + 2; y < y0 + h - 2; y++) for (let x = x0 + 2; x < x0 + w - 2; x++) {
    let ok = Math.hypot(x - markt[0], y - markt[1]) > 5;
    for (let dy = -2; dy <= 1 && ok; dy++) for (let dx = -2; dx <= 2 && ok; dx++) ok = frei(x + dx, y + dy);
    if (ok) kand.push([x, y]);
  }
  const mitte = ([x, y]) => Math.hypot(x - x0 - w / 2, y - y0 - h / 2);
  const kachel = kand.sort((a, b) => mitte(a) - mitte(b))[0] ?? markt;
  const ringsum = [[-2, 1], [2, 1], [-1, 2], [1, 2], [0, 3], [-3, 2], [3, 2], [-2, 3], [2, 3]].map(([dx, dy]) => [kachel[0] + dx, kachel[1] + dy]).filter(([x, y]) => frei(x, y));
  return { kachel, ringsum };
}
