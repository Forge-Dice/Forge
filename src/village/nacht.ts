import type { Cast } from "./casting.ts";
import { crimeHour } from "./clock.ts";
import { sceneOf } from "./meldung.ts";
import { lostHours, TAVERN } from "./moor.ts";
import { closeness } from "./reaction.ts";
import { prng, type VillageState, type Villager } from "./register.ts";

// Die Tatnacht (night of the crime): where everyone of the case really was at the hour of the crime, what
// they say about it, and who saw whom. Until now honest people were always „zu Hause“ and every other
// place was a lie, so the answer to „Wo warst du?“ gave the liar away and could never be checked. Now
// - honest people are spread over home and two or three places, where they saw each other,
// - whoever lies names a place too: one where others really were (they miss him there) or home (someone
//   met him outside),
// - innocent liars were mostly somewhere with others, so a caught lie is not yet the culprit: the same
//   witness who breaks the lie also clears them of the deed. Some of them were met outside as well,
//   like the culprit; whom nobody saw indoors stays under suspicion,
// - some honest people spent the night at a friend's house, and some innocent liars say so of a host who
//   denies it: when only accomplices were „bei X“, those two words named the culprit in every case,
// - whoever shields the culprit confirms his story, and whoever frames an enemy claims to have seen him.
// Deterministic per cast; own random stream.

export const HOME = "zu Hause";
/** Places where people meet at night. All of them are places people name as alibi (reaction.ts ELSEWHERE). */
export const SPOTS = ["in der Taverne", "am Bahnhof", "in der Kirche", "auf dem Friedhof", "am Moorrand", "an der Mühle", "auf dem Markt"] as const;
const SPOT_WEIGHT: Readonly<Record<(typeof SPOTS)[number], number>> = { "in der Taverne": 3, "am Bahnhof": 1, "in der Kirche": 1.4, "auf dem Friedhof": 0.8, "am Moorrand": 1, "an der Mühle": 1.2, "auf dem Markt": 0.7 };

/** What the culprit did: he was at the crime, whatever he says. */
export const AT_CRIME = "bei der Tat";

/** Where someone was who guards an own secret and went about it alone: nobody saw them, so nobody clears them. */
export const ON_OWN = "allein unterwegs";

export type Stay = {
  /** Where the person really was. */
  readonly real: string;
  /** Where they say they were: a place, or `with:<id>`. */
  readonly claim: string;
  /** Someone of the case they name for it. */
  readonly witness?: string;
  readonly lies: boolean;
};

/** Someone met on the way, outside, at this hour of the night. */
export type Meeting = { readonly who: string; readonly hour: number; /** Made up to harm the person. */ readonly invented: boolean };

export type Night = {
  readonly hour: number;
  readonly stays: ReadonlyMap<string, Stay>;
  /** Whom each person met outside. */
  readonly met: ReadonlyMap<string, readonly Meeting[]>;
  /** Whom a person shields: they confirm that person's story whatever they know. */
  readonly shields: ReadonlyMap<string, readonly string[]>;
  /** In whose house each person saw light at that hour: speaks for „zu Hause“, but proves nobody was in. */
  readonly lights: ReadonlyMap<string, readonly string[]>;
  /** People of the case living under the same roof: at home, they know who else was. */
  readonly housemates: ReadonlyMap<string, readonly string[]>;
  /** Who drank the watered gin in the tavern and lacks the hour of the crime, or says so (moor.ts). What they saw, they told the innkeeper. */
  readonly lost: ReadonlySet<string>;
};

/** How often someone who only guards an own secret lies about the night. */
const SECRET_LIE = 0.5;
/** How often an innocent liar was out alone. */
const ALONE = 0.2;
/** How often an honest person was at home. */
const AT_HOME = 0.4;
/** How often someone at home saw light in the house of another who says he was at home: when he was, and when he was not. */
const LIGHT = { true: 0.5, false: 0.25 };
/** How often a liar is met outside, by who he is and whether he claims a place or his own house. */
const MET = { culprit: { home: 0.7, spot: 0.3 }, innocent: { home: 0.6, spot: 0.25 } };

/** How often an honest person who was at home spent the night with another who was, and how often an innocent liar says so of someone who then denies it. */
const VISIT = { true: 0.6, false: 0.5 };

/** The house someone lives in: „Arzthaus am Markt, Stube hinter der Praxis“ and „…, Kammer am Hintereingang“ are one. */
const houseOf = (v: Villager): string => v.home.split(",")[0]!.trim();

const CACHE = new WeakMap<Cast, Night>();

/** The night of this case (built once per cast). */
export function nightOf(village: VillageState, cast: Cast): Night {
  let n = CACHE.get(cast);
  if (n === undefined) CACHE.set(cast, (n = buildNight(village, cast)));
  return n;
}

function buildNight(village: VillageState, cast: Cast): Night {
  const rng = prng(cast.seed ^ 0x4ac7);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)]!;
  const get = (id: string): Villager => village.villagers.find((v) => v.id === id)!;
  const hour = crimeHour(cast.seed);
  const speaks = cast.crime === "theft" || cast.crime === "curse" || cast.crime === "heartpiece";
  const people = cast.participants.filter((p) => p.role !== "victim" || speaks);
  const culprits = people.filter((p) => p.role === "culprit").map((p) => p.id as string);
  const lead = cast.participants.find((p) => p.role === "culprit" && p.culpritRole === "direct_actor")?.id ?? culprits[0];
  const child = (id: string) => get(id).age < 14;

  const alone = prng(cast.seed ^ 0x1a7e);

  // Wer über die Nacht lügt.
  const liars = people.filter((p) => p.role !== "victim" && !culprits.includes(p.id) && (p.lie?.motive === "cover" || (p.lie?.motive === "own_secret" && rng() < SECRET_LIE))).map((p) => p.id as string);
  const honest = people.filter((p) => !culprits.includes(p.id) && !liars.includes(p.id)).map((p) => p.id as string);

  const shuffle = (xs: readonly string[]) => {
    const pool = [...xs];
    const out: string[] = [];
    while (pool.length > 0) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]!);
    return out;
  };

  // Zwei oder drei Orte, an denen in dieser Nacht jemand war.
  const spots: string[] = [];
  const wanted = people.length >= 9 ? 3 : 2;
  // Wo gemordet wurde, saß in derselben Stunde keiner und hat nichts gemerkt.
  const scene = cast.crime === "murder" ? sceneOf(cast, get) : "";
  const taken = /Friedhof/.test(scene) ? "auf dem Friedhof" : /Kirch/.test(scene) ? "in der Kirche" : undefined;
  while (spots.length < wanted) {
    const free = SPOTS.filter((x) => x !== taken && !spots.includes(x));
    let r = rng() * free.reduce((a, x) => a + SPOT_WEIGHT[x], 0);
    spots.push(free.find((x) => (r -= SPOT_WEIGHT[x]) < 0) ?? free[0]!);
  }

  const real = new Map<string, string>();
  // Ehrliche Leute: Kinder und das Opfer zu Hause. An jedem Ort soll einer sein, dem man glauben kann, am ersten zwei.
  const outgoing = shuffle(honest.filter((id) => !child(id) && !cast.participants.some((p) => p.id === id && p.role === "victim")));
  const seats = [spots[0]!, spots[1]!, spots[0]!];
  outgoing.forEach((id, i) => real.set(id, i < 2 ? seats[i]! : rng() < AT_HOME ? HOME : i < seats.length ? seats[i]! : pick(spots)));
  for (const id of honest) if (!real.has(id)) real.set(id, HOME);
  const manned = (skip = "") => spots.filter((x) => x !== skip && honest.some((id) => real.get(id) === x));

  // Unschuldige Lügner waren meist irgendwo, wo man sie gesehen hat, nur nicht dort, wo sie sagen.
  // Manche waren allein in eigener Sache unterwegs. Sie kann keiner entlasten, und dann entscheiden die Spuren.
  for (const id of liars) {
    if (alone() < ALONE) {
      real.set(id, ON_OWN);
      continue;
    }
    const at = manned();
    real.set(id, at.length > 0 && rng() < 0.65 ? pick(at) : pick(spots));
  }
  for (const id of culprits) real.set(id, AT_CRIME);

  const claims = new Map<string, { claim: string; witness?: string }>();
  for (const id of honest) {
    const place = real.get(id)!;
    // Wer nicht allein war, nennt manchmal einen, der dabei war.
    const others = place === HOME ? [] : people.map((p) => p.id as string).filter((x) => x !== id && real.get(x) === place && !liars.includes(x));
    claims.set(id, { claim: place, ...(others.length > 0 && rng() < 0.5 ? { witness: pick(others) } : {}) });
  }
  const falseClaim = (id: string): { claim: string; witness?: string } => {
    const at = manned(real.get(id));
    // Mal ein Ort, an dem andere waren (dort fehlt er ihnen), mal das eigene Haus (dann hat ihn einer draußen getroffen).
    return { claim: at.length > 0 && rng() < 0.55 ? pick(at) : HOME };
  };
  // Hat der Täter jemanden, der ihn deckt, haben sie sich meist abgesprochen: er war zu Hause, und der andere bei ihm.
  const helped = lead !== undefined && [...culprits, ...liars].some((id) => id !== lead && closeness(get(id), get(lead)) > 0 && (culprits.includes(id) || people.some((p) => p.id === id && p.lie?.motive === "cover")));
  if (lead !== undefined) claims.set(lead, helped && rng() < 0.7 ? { claim: HOME } : falseClaim(lead));
  for (const id of [...culprits.filter((x) => x !== lead), ...liars]) {
    const p = people.find((x) => x.id === id)!;
    const covered = culprits.find((c) => c !== id && closeness(get(id), get(c)) > 0);
    // Unter einem Dach heißt das „zu Hause“, nicht „bei ihr“.
    // Wer den Täter deckt, will bei ihm gewesen sein. Mal passt das zu dessen Aussage, mal haben sie sich nicht abgesprochen.
    if (covered !== undefined && (p.role === "culprit" || p.lie?.motive === "cover")) claims.set(id, houseOf(get(id)) === houseOf(get(covered)) ? { claim: HOME } : { claim: `with:${covered}`, witness: covered });
    else claims.set(id, falseClaim(id));
  }

  // Besuch in der Nacht, unter Unschuldigen. Eigener Zufallsstrom: die übrigen Aussagen des Falls bleiben, wie sie waren.
  const chance = prng(cast.seed ^ 0x6b57);
  const victim = (id: string) => cast.participants.some((p) => p.id === id && p.role === "victim");
  const hosts = new Set<string>();
  const hostFor = (id: string): string | undefined => {
    const free = honest.filter((h) => h !== id && !child(h) && real.get(h) === HOME && !hosts.has(h) && houseOf(get(h)) !== houseOf(get(id)) && closeness(get(id), get(h)) >= 0);
    const near = free.filter((h) => closeness(get(id), get(h)) > 0);
    const pool = near.length > 0 ? near : free;
    return pool[Math.floor(chance() * pool.length)];
  };
  for (const id of honest) {
    if (child(id) || victim(id) || real.get(id) !== HOME || hosts.has(id) || chance() >= VISIT.true) continue;
    const host = hostFor(id);
    if (host === undefined) continue;
    hosts.add(host);
    real.set(id, `with:${host}`);
    claims.set(id, { claim: `with:${host}`, witness: host });
  }
  for (const id of liars) {
    if (claims.get(id)!.claim !== HOME || chance() >= VISIT.false) continue;
    const host = hostFor(id);
    if (host !== undefined) claims.set(id, { claim: `with:${host}`, witness: host });
  }

  const stays = new Map<string, Stay>();
  for (const p of people) stays.set(p.id, { real: real.get(p.id)!, ...claims.get(p.id)!, lies: !honest.includes(p.id) });

  // Begegnungen draußen. Der Täter ist jemandem über den Weg gelaufen, der nicht an ihm hängt, und zwar zur Tatzeit.
  const met = new Map<string, Meeting[]>();
  const meet = (by: string, m: Meeting) => met.set(by, [...(met.get(by) ?? []), m]);
  const inside = () => (hour + (rng() < 0.5 ? 0 : 1)) % 24;
  // Wer dort saß, wo der andere gewesen sein will, sagt „der war nicht hier“: Das wiegt mehr als eine Begegnung draußen.
  const missed = (w: string, of: string) => real.get(w) !== HOME && real.get(w) === stays.get(of)!.claim && real.get(of) !== real.get(w);
  // Wer mit ihm am selben Ort war, erzählt nicht auch noch, er sei ihm draußen begegnet.
  const neutral = (of: string) => honest.filter((w) => w !== of && closeness(get(w), get(of)) < 3 && (met.get(w) ?? []).length === 0 && (real.get(w) === HOME || real.get(w) !== real.get(of)) && !missed(w, of));
  /** Whether an honest person can say that this one lies about the hour of the crime. */
  const caught = (id: string): boolean => {
    const claim = stays.get(id)!.claim;
    return honest.some((w) => w !== id && (claim === `with:${w}` || (real.get(w) !== HOME && (real.get(w) === claim || real.get(w) === real.get(id))) || (met.get(w) ?? []).some((m) => m.who === id && (m.hour - hour + 24) % 24 < 2 && !spots.includes(claim))));
  };
  for (const id of culprits) {
    const w = neutral(id);
    const s = stays.get(id)!;
    // Wer sich an einen Ort lügt, dem widersprechen schon die Leute dort; dann braucht es seltener noch eine Begegnung.
    if (w.length > 0 && rng() < (spots.includes(s.claim) ? MET.culprit.spot : MET.culprit.home)) meet(pick(w), { who: id, hour: inside(), invented: false });
  }
  for (const id of liars) {
    const s = stays.get(id)!;
    const w = neutral(id);
    // Auch wer nur ein Geheimnis hütet, lief draußen herum. Sonst wäre jede Begegnung der Täter.
    if (w.length > 0 && rng() < (spots.includes(s.claim) ? MET.innocent.spot : MET.innocent.home)) meet(pick(w), { who: id, hour: rng() < 0.6 ? inside() : (hour + 22) % 24, invented: false });
  }
  // Jede Lüge über die Nacht kann jemand widerlegen, die des Täters wie die der anderen: Sonst hilft gegen sie nur ein Geständnis.
  for (const id of lead === undefined ? liars : [lead, ...liars]) {
    if (caught(id)) continue;
    const w = neutral(id);
    const any = honest.filter((x) => x !== id && (real.get(x) === HOME || real.get(x) !== real.get(id)));
    const by = w.length > 0 ? pick(w) : any.length > 0 ? pick(any) : undefined;
    if (by !== undefined) meet(by, { who: id, hour: inside(), invented: false });
  }
  // Auch wer die Wahrheit sagt, wird gesehen: auf dem Weg dorthin.
  for (const id of honest.filter((x) => spots.includes(real.get(x)!))) {
    if (rng() >= 0.2) continue;
    const w = neutral(id).filter((x) => real.get(x) !== real.get(id));
    if (w.length > 0) meet(pick(w), { who: id, hour: rng() < 0.4 ? inside() : (hour + 22) % 24, invented: false });
  }
  // Wer einen Feind hineinreiten will (auch der Täter), will ihn draußen gesehen haben.
  for (const p of people) {
    if (p.lie?.motive !== "frame" && p.id !== lead) continue;
    const enemy = people.filter((x) => x.id !== p.id && x.role === "involved" && get(p.id).feuds.some((f) => f.with === x.id) && (real.get(x.id) === HOME || real.get(x.id) !== real.get(p.id)));
    if (enemy.length > 0 && rng() < 0.5) meet(p.id, { who: pick(enemy).id, hour: inside(), invented: true });
  }

  const shields = new Map<string, string[]>();
  for (const p of people) {
    const for_ = culprits.filter((c) => c !== p.id && (p.lie?.motive === "cover" || p.role === "culprit") && closeness(get(p.id), get(c)) > 0);
    if (for_.length > 0) shields.set(p.id, for_);
  }
  // Licht im Fenster gegenüber: wer daheim war, sah es bei anderen, die daheim gewesen sein wollen. Brennen kann es auch in einem leeren Haus.
  const lights = new Map<string, string[]>();
  for (const by of honest.filter((id) => real.get(id) === HOME)) {
    const lit = people.map((p) => p.id as string).filter((id) => id !== by && stays.get(id)!.claim === HOME && rng() < (real.get(id) === HOME ? LIGHT.true : LIGHT.false));
    if (lit.length > 0) lights.set(by, lit);
  }
  const housemates = new Map<string, string[]>();
  for (const p of people) {
    const mates = people.filter((x) => x.id !== p.id && houseOf(get(x.id)) === houseOf(get(p.id))).map((x) => x.id as string);
    if (mates.length > 0) housemates.set(p.id, mates);
  }
  const night: Night = { hour, stays, met, shields, lights, housemates, lost: new Set() };
  // Die verlorene Stunde: Gäste, die sich an die Nacht nicht mehr erinnern, und Lügner, denen das gelegen kommt.
  // Wer einen Zeugen nennt oder selbst etwas zu erzählen hat (auch Erfundenes), schützt keine Lücke vor.
  const claimants = [...stays].filter(([, x]) => x.claim === TAVERN);
  const guests = claimants.filter(([, x]) => !x.lies && x.witness === undefined).map(([id]) => id);
  const pretenders = claimants.filter(([id, x]) => x.lies && sawOf(night, id).length === 0).map(([id]) => id);
  return { ...night, lost: lostHours(village, cast, guests, pretenders) };
}

/** What a witness says about another person's night. */
export type Testimony =
  /** „X war auch da.“ */
  | { readonly kind: "there"; readonly place: string }
  /** „Ich war selber dort, X nicht.“ */
  | { readonly kind: "absent"; readonly place: string }
  /** „X ist mir draußen begegnet, gegen zwei.“ */
  | { readonly kind: "outside"; readonly hour: number }
  /** „Bei X hat Licht gebrannt.“ */
  | { readonly kind: "light" };

/** Seen outside, but not in the two hours of the crime: that breaks no alibi. */
export const offHour = (n: Night, t: Testimony): boolean => t.kind === "outside" && (t.hour - n.hour + 24) % 24 >= 2;

/** Whether a statement speaks against what the person claims (true), for it (false), or neither (null). */
export function contradicts(claim: string, t: Testimony): boolean | null {
  if (t.kind === "there") return t.place !== claim;
  if (t.kind === "light") return claim === HOME ? false : null;
  if (t.kind === "absent") return t.place === claim ? true : null;
  // Draußen gesehen: wer zu Hause oder bei jemandem gewesen sein will, hat ein Problem. Wer in die Taverne ging, war eben unterwegs.
  return claim === HOME || claim.startsWith("with:") ? true : null;
}

/** Who says they spent the night at this person's house, where this person says so too. */
export function guestsOf(n: Night, who: string): string[] {
  const s = n.stays.get(who);
  if (s === undefined || s.claim !== HOME) return [];
  return [...n.stays].filter(([, o]) => o.claim === `with:${who}` && (s.lies || o.real === o.claim)).map(([id]) => id);
}

/** Whom this person was with or met, as they tell it when asked „Wen hast du in der Nacht gesehen?“. */
export function sawOf(n: Night, who: string): { readonly who: string; readonly t: Testimony }[] {
  const s = n.stays.get(who);
  if (s === undefined) return [];
  const out: { who: string; t: Testimony }[] = [];
  // „Ich war bei ihm“ sagt er in jedem Fall. Will der andere woanders gewesen sein, haben sie sich nicht abgesprochen, und das fällt auf.
  for (const id of n.shields.get(who) ?? []) if (s.claim === `with:${id}`) out.push({ who: id, t: { kind: "there", place: n.stays.get(id)!.claim === `with:${who}` ? `with:${who}` : HOME } });
  if (!s.lies && s.real.startsWith("with:")) out.push({ who: s.real.slice(5), t: { kind: "there", place: HOME } });
  // Wer Besuch hatte, nennt ihn. Der Täter auch, wenn sie sich abgesprochen haben.
  for (const id of guestsOf(n, who)) out.push({ who: id, t: { kind: "there", place: `with:${who}` } });
  if (!s.lies) for (const [id, o] of n.stays) if (id !== who && s.real !== HOME && o.real === s.real) out.push({ who: id, t: { kind: "there", place: s.real } });
  for (const m of n.met.get(who) ?? []) out.push({ who: m.who, t: { kind: "outside", hour: m.hour } });
  return out;
}

/** What this person answers when asked whether another one's story is true; null: they cannot say. */
export function confirmOf(n: Night, who: string, about: string): Testimony | null {
  const s = n.stays.get(who);
  const o = n.stays.get(about);
  if (s === undefined || o === undefined) return null;
  const seen = sawOf(n, who).find((x) => x.who === about)?.t;
  if (seen !== undefined) return seen;
  // „X sagt, er war bei dir.“ Der Täter bestätigt das, wenn es zu seiner eigenen Aussage passt.
  // Hatten sie sich abgesprochen, steht der Besuch schon in „seen“.
  if (o.claim === `with:${who}`) return { kind: "absent", place: o.claim };
  // Wer sich an denselben Ort lügt, war nicht dort: mal nickt er vorsichtshalber, mal hat er „auf Gesichter nicht geachtet“.
  if (s.lies && s.claim === o.claim && s.claim !== HOME && [...`${who}${about}`].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, n.hour) % 5 < 2) return { kind: "there", place: o.claim };
  if (!s.lies && s.real === o.claim && s.real !== HOME) return { kind: "absent", place: o.claim };
  // Wer unter demselben Dach wohnt und daheim war, weiß, ob der andere auch da war. Wer das selbst nur behauptet oder ihn deckt, nickt.
  if (o.claim === HOME && s.claim === HOME && (n.housemates.get(who) ?? []).includes(about)) return s.lies || o.real === HOME || (n.shields.get(who) ?? []).includes(about) ? { kind: "there", place: HOME } : { kind: "absent", place: HOME };
  if (o.claim === HOME && (n.lights.get(who) ?? []).includes(about)) return { kind: "light" };
  return null;
}
