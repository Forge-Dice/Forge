import type { Carry, InvestigationState } from "./investigation.ts";
import type { Factor } from "./checks.ts";
import type { Villager } from "./register.ts";
import { newMoonNight } from "./clock.ts";
import { ALTERED, FINALE_HAPPENS, FINALE_PREVENTED, FINALE_WHO, JOINED, PLACE, PLAN, PLOT_SECTS, PREVENTED_ALONE, SCENE } from "./plot.ts";
import { prng } from "./register.ts";
import { MURDER, SECT_ENEMIES } from "./sects.ts";

// Das Finale eines Runs (concept „Die Hauptakte“: verhindern, verändern oder mitmachen). It is
// played, not told: once the last case is over, the investigator stays until the new moon and makes
// three choices. Where will it happen (the fragments answer that)? Whom does he take along (someone
// he got on with during the run, who may wear the sect's sign)? What does he do there? Nothing is
// rolled: what he found, reported and judged in five cases adds up to his strength, and the player
// sees every item before he decides. Afterwards the final report closes the run.
//
// This file only holds data and rules, no HTML: the tester's page and the world map both show
// `finaleView`. Choices are the action { kind: "night", choice }, in links `n:<choice>`.

export type Ending = "prevented" | "altered" | "joined" | "happened";

export type Night = {
  /** The sect whose place the investigator went to; null: not chosen yet. */
  place: string | null;
  /** Companion: a villager's id, "rivale", "allein"; null: not chosen yet. */
  companion: string | null;
  /** What happened, in order, as shown to the player. */
  readonly lines: string[];
  /** The companion who died for it. */
  lost: string | null;
  /** The investigator did not survive the night. */
  dead: boolean;
};

/** How one case of the run ended, for the final report. */
export type CaseResult = { readonly index: number; readonly right: boolean; readonly innocentHanged: boolean; readonly text: string; /** Culprits of this case (ids). */ readonly culprits: readonly string[] };

/** Strength needed to stop the ritual, and how much less still does it at a price. */
export const NEED = 9;
export const PRICE_BAND = 2;
/** Arriving late, after waiting at the wrong place. */
const LATE = -3;
/** At this favour or below the sect does not let the investigator walk away from a failed attempt. */
const DEADLY = -4;
const COMPANIONS = 4;

const by = (s: InvestigationState, id: string): Villager => s.village.villagers.find((v) => v.id === id)!;
const list = (names: readonly string[]) => (names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} und ${names.at(-1)}`);
const sectName = (s: InvestigationState, id: string) => s.village.sects.find((x) => x.id === id)?.name ?? id;
const hash = (s: string) => [...s].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261);

/** Fills {Name}, {er}, {Er}, {ihm}, {sein}, {seinem} for one person; `key` renames the first placeholder. */
function fill(text: string, v: Villager, key = "Name"): string {
  const f = v.sex === "f";
  const p = key === "Name" ? "" : key;
  const words: Record<string, string> = { [key]: v.name, [`${p}er`]: f ? "sie" : "er", [`${p}Er`]: f ? "Sie" : "Er", [`${p}sein`]: f ? "ihr" : "sein", [`${p}seinem`]: f ? "ihrem" : "seinem" };
  return text.replace(/\{([A-Za-z]+)\}/g, (all, k: string) => words[k] ?? all);
}

/** The sign the investigator saw on someone during the run, or the sect he exposed them in. */
export function signOf(s: InvestigationState, id: string): string | null {
  return s.signs.get(id) ?? s.carry.signs?.find(([who]) => who === id)?.[1] ?? (s.exposedMembers.has(id) ? by(s, id).sect : null) ?? null;
}

type Scene = {
  readonly sect: string;
  /** Members of the sect still in the village. */
  readonly there: readonly Villager[];
  /** Of these, the ones the investigator recognises. */
  readonly known: readonly Villager[];
  /** Members his verdicts took out of the village. */
  readonly missing: readonly Villager[];
  /** The one it is about tonight. */
  readonly target: Villager;
  readonly met: readonly Villager[];
};

/** Who is there tonight. `out` is what the run left behind, including the last case (carryOut). */
function sceneOf(s: InvestigationState, out: Carry): Scene {
  const sect = s.plot!.sect;
  // Auch das Opfer des letzten Falls: Im Register dieses Falls lebt es noch.
  const away = new Set([...out.dead, ...(out.mourned ?? []), ...(out.gone ?? []).map((g) => g.id)]);
  const here = (v: Villager) => (v.status === "alive" || v.status === "cursed") && !away.has(v.id);
  const members = s.village.villagers.filter((v) => v.sect === sect);
  const there = members.filter(here);
  const convicted = new Set((out.verdicts ?? []).filter((v) => v.convicted).map((v) => v.id));
  const met = (out.met ?? []).map((m) => by(s, m.id)).filter((v) => v !== undefined && here(v) && v.age >= 18);
  const order = (v: Villager) => prng(s.cast.seed ^ hash(v.id))();
  const fits = (v: Villager) => v.sect !== sect && v.id !== s.night?.companion && here(v) && v.age >= 18 && (sect !== "sect:witwenwache" || v.sex === "m");
  // Am liebsten jemand, den der Spieler kennt; sonst irgendwer aus dem Dorf.
  const pool = met.filter(fits).length > 0 ? met.filter(fits) : s.village.villagers.filter(fits);
  const target = [...pool].sort((a, b) => order(a) - order(b))[0]!;
  return { sect, there, known: there.filter((v) => signOf(s, v.id) === sect), missing: members.filter((v) => away.has(v.id) && convicted.has(v.id)), target, met };
}

/** People who would come along: whoever the investigator parted from on good terms, at most four. */
export function companions(s: InvestigationState, out: Carry): Villager[] {
  const good = new Map((out.met ?? []).filter((m) => m.ended === "gut").map((m) => [m.id, m] as const));
  // Wer sich an ihm gerächt hat oder es noch vorhat, zieht nicht mit ihm in die Nacht, wie freundlich er vorher auch war.
  const against = new Set([...(out.foes ?? []), ...out.avengers.map((a) => a.id)]);
  const all = sceneOf(s, out).met.filter((v) => good.has(v.id) && !against.has(v.id));
  const rank = (v: Villager) => (good.get(v.id)!.helped === true ? -1 : 0) + prng(s.cast.seed ^ hash(`mit${v.id}`))();
  const sorted = [...all].sort((a, b) => rank(a) - rank(b));
  const pick = sorted.slice(0, COMPANIONS);
  // Hat er sich mit einem aus der Sekte gut verstanden, bietet sich der in jedem zweiten Run auch an.
  const member = sorted.find((v) => v.sect === s.plot!.sect);
  if (member !== undefined && !pick.includes(member) && prng(s.cast.seed ^ 0x3e1)() < 0.5) pick[pick.length - 1] = member;
  return pick.sort((a, b) => a.name.localeCompare(b.name));
}

/** What speaks for and against the investigator at the place, item by item. */
export function strength(s: InvestigationState, out: Carry): { readonly total: number; readonly factors: readonly Factor[] } {
  const n = s.night!;
  const sc = sceneOf(s, out);
  const f: Factor[] = [];
  const add = (label: string, value: number) => void (value !== 0 && f.push({ label, value }));
  add(s.plotFound.length === 1 ? "Ein Bruchstück der Hauptakte" : `Bruchstücke der Hauptakte: ${s.plotFound.length}`, s.plotFound.length);
  if (s.named === sc.sect) add(out.standing <= -3 ? "Richtig gemeldet, aber bei deinem Ruf schickt der Kreisrichter nur zwei Konstabler" : "Richtig gemeldet: Die Konstabler des Kreisrichters sind da", out.standing <= -3 ? 2 : 3);
  else if (s.named !== null) add(`Falsch gemeldet: Die Konstabler suchen ${sectName(s, s.named)}`, -1);
  const results = out.results ?? [];
  const right = results.filter((r) => r.right).length;
  add(`${right === 1 ? "Ein Fall" : `${right} Fälle`} richtig gelöst: Das Dorf glaubt dir`, Math.min(3, right));
  const hanged = results.filter((r) => r.innocentHanged).length;
  add(hanged === 1 ? "Ein Unschuldiger hängt, und das Dorf weiß es" : `${hanged} Unschuldige hängen, und das Dorf weiß es`, -hanged);
  add(`Du erkennst: ${list(sc.known.map((v) => v.name))}`, Math.min(2, sc.known.length));
  add(`Durch deine Urteile fehlen ihnen: ${list(sc.missing.map((v) => v.name))}`, Math.min(2, sc.missing.length));
  const ally = (SECT_ENEMIES[sc.sect] ?? []).find((e) => (s.favour.get(e) ?? 0) >= 2);
  if (ally !== undefined) add(`${sectName(s, ally)} ist dir gewogen und hasst sie`, 2);
  if (s.path !== null) add(`Dein Pfad, Sequenz ${s.seq}`, 1 + (9 - s.seq) + (s.path === "eisen" ? 1 : 0));
  if (n.companion === "rivale") add(`${s.rival ?? "Der Rivale"} ist an deiner Seite`, 2);
  else if (n.companion !== null && n.companion !== "allein") {
    const v = by(s, n.companion);
    if (v.sect === sc.sect) add(`${v.name} gehört zu ihnen und hat sie gewarnt`, -2);
    else if ((SECT_ENEMIES[sc.sect] ?? []).includes(v.sect ?? "")) add(`${v.name} hat mit ihnen eine eigene Rechnung offen`, 2);
    else add(`${v.name} ist an deiner Seite`, 1);
  }
  if (s.wounded) add("Du bist verletzt", -1);
  if (s.buyers.size > 0) add("Sie wissen, dass du käuflich bist", -1);
  if (n.place !== sc.sect) add("Du kommst zu spät", LATE);
  return { total: f.reduce((a, x) => a + x.value, 0), factors: f };
}

export type NightOption = { readonly choice: string; readonly label: string; readonly note: string; /** Why it cannot be chosen; null when it can. */ readonly blocked: string | null };

export type FinaleView = {
  readonly stage: "ort" | "begleitung" | "tat" | "vorbei";
  /** Story so far, one paragraph per item. */
  readonly lines: readonly string[];
  readonly question: string | null;
  readonly options: readonly NightOption[];
  /** Only at the place: what speaks for and against him, and how much stopping them takes. */
  readonly strength: { readonly total: number; readonly need: number; readonly factors: readonly Factor[]; readonly forecast: string } | null;
  readonly report: Report | null;
};

export type Report = { readonly cases: readonly string[]; readonly finale: string; readonly verdict: string; readonly left: string | null };

/** Everyone whose sign the investigator saw during the run, with where they are now. */
export function signsOfRun(s: InvestigationState, out: Carry): { readonly name: string; readonly sign: string; readonly away: boolean }[] {
  const seen = new Map([...(s.carry.signs ?? []), ...s.signs]);
  const away = new Set([...out.dead, ...(out.mourned ?? []), ...(out.gone ?? []).map((g) => g.id)]);
  return [...seen].map(([id, sect]) => ({ name: by(s, id)?.name ?? id, sign: s.village.sects.find((x) => x.id === sect)?.sign ?? "", away: away.has(id) }));
}

/** Whether the run's last case is over and its night still has to be played. */
export const finaleOpen = (s: InvestigationState): boolean => s.night !== null && s.finale === null;

/** Opens the night once the last case is over. A murdered investigator does not live to see it. */
export function openNight(s: InvestigationState): void {
  const p = s.plot;
  if (p === null || p.caseIndex !== p.cases || s.night !== null || s.finale !== null || s.ended === null || s.carry.over !== null) return;
  s.night = { place: null, companion: null, lines: [], lost: null, dead: false };
  if (s.ended.kind === "murdered") {
    s.finale = "happened";
    s.night.lines.push(`Das Finale findet ohne dich statt. ${FINALE_WHO[p.sect]!.without}`);
    return;
  }
  const day = Math.floor(s.t / 1440) + 1;
  let wait = 0;
  while (wait < 30 && !newMoonNight(s.moonAge, s.runDay, day + wait)) wait++;
  s.night.lines.push(
    // Der letzte Fall kann über den Neumond hinaus dauern (runCalendar legt ihn kurz danach).
    wait > 14
      ? "Der letzte Fall ist vorbei, und der Neumond eigentlich auch. Aber was sich durch alle fünf Fälle zog, ist noch nicht passiert. Sie haben auf dich gewartet."
      : wait === 0
      ? "Der letzte Fall ist vorbei, und heute Nacht ist Neumond. Die Postkutsche fährt erst morgen. Was sich durch alle fünf Fälle zog, passiert heute, und du bist noch da."
      : `Der letzte Fall ist vorbei, aber du lässt die Postkutsche ohne dich fahren. ${wait === 1 ? "Morgen Nacht ist Neumond" : `In ${wait} Nächten ist Neumond`}, und was sich durch alle fünf Fälle zog, passiert dann. Du wartest, und das Dorf sieht dir beim Warten zu.`,
  );
}

function optionsOf(s: InvestigationState, out: Carry): NightOption[] {
  const n = s.night!;
  const free = (choice: string, label: string, note: string, blocked: string | null = null): NightOption => ({ choice, label, note, blocked });
  if (n.place === null) return PLOT_SECTS.map((x) => free(`ort-${x.slice(5)}`, PLACE[x]!.name, PLACE[x]!.note));
  if (n.companion === null) {
    return [
      ...companions(s, out).map((v) => {
        const sign = signOf(s, v.id);
        const helped = out.met?.some((m) => m.id === v.id && m.helped === true) === true;
        return free(`mit-${v.id.replace("villager:", "")}`, v.name, `${v.trade}${helped ? ", hat dich schon einmal auf die richtige Spur gebracht" : ""}${sign !== null ? `. Zeichen: ${s.village.sects.find((x) => x.id === sign)?.sign ?? ""}` : ""}`);
      }),
      ...(s.rival !== null ? [free("mit-rivale", s.rival, "Pfadgänger wie du. Hilft, aber die Hälfte des Ruhms steht danach in seinem Bericht.")] : []),
      free("allein", "Niemanden", "Dann bezahlt auch niemand außer dir."),
    ];
  }
  const sc = sceneOf(s, out);
  const late = n.place !== sc.sect;
  const speaker = speakerOf(s, sc);
  const favour = s.favour.get(sc.sect) ?? 0;
  const deadly = favour <= DEADLY && s.path !== "eisen";
  return [
    free("halt", "Dazwischengehen", deadly ? "Diese Sekte will dich tot sehen. Reicht es nicht, kommst du nicht zurück." : "Es zählt, was du aus fünf Fällen mitbringst."),
    free(
      "wandel",
      speaker !== null ? `Mit ${speaker.name} reden` : "Mit einem von ihnen reden",
      "Nicht verhindern, sondern verändern: Sie bekommen etwas, aber nicht das.",
      late ? "Zum Reden ist es zu spät." : s.plotFound.length < 2 ? "Dafür müsstest du verstehen, was sie wollen (zwei Bruchstücke)." : speaker === null ? "Du erkennst keinen von ihnen. Ohne einen Namen hört dir hier niemand zu." : favour <= -2 ? "Mit dir reden sie nicht mehr. Du hast ihnen zu viel genommen." : null,
    ),
    free(
      "dabei",
      "Mitmachen",
      "Du stellst dich zu ihnen. Der Kreisrichter erfährt es nie, aber du weißt es.",
      late ? "Dafür ist es zu spät." : s.named === sc.sect ? "Hinter dir stehen die Konstabler, die du selbst gerufen hast." : favour < 0 ? "Sie trauen dir nicht." : null,
    ),
    free("weg", "Umkehren", "Es geschieht, und du weißt, dass du da warst."),
  ];
}

/** The member the investigator can address by name: one he recognises, or the companion who turns out to be one. */
function speakerOf(s: InvestigationState, sc: Scene): Villager | null {
  const mate = sc.there.find((v) => v.id === s.night!.companion);
  return mate ?? sc.known[0] ?? null;
}

function forecast(total: number): string {
  return total >= NEED ? "Das reicht." : total >= NEED - PRICE_BAND ? "Das reicht knapp, und es wird etwas kosten." : "Das reicht nicht.";
}

/** What the player sees of the night; null as long as the last case runs (or this is not the last case). */
export function finaleView(s: InvestigationState, out: Carry): FinaleView | null {
  const n = s.night;
  if (n === null) return null;
  if (s.finale !== null) return { stage: "vorbei", lines: n.lines, question: null, options: [], strength: null, report: report(s, out) };
  const options = optionsOf(s, out);
  if (n.place === null) return { stage: "ort", lines: n.lines, question: s.plotFound.length === 0 ? "Wo wird es passieren? Du hast kein einziges Bruchstück und musst raten." : "Wo wird es passieren? Die Bruchstücke der Hauptakte sagen es dir, wenn du sie richtig liest.", options, strength: null, report: null };
  if (n.companion === null) return { stage: "begleitung", lines: n.lines, question: "Wen nimmst du mit? Wer mitkommt, hilft dir und kann dafür bezahlen. Und nicht jeder, der freundlich war, steht auf deiner Seite.", options, strength: null, report: null };
  const st = strength(s, out);
  return { stage: "tat", lines: n.lines, question: "Was tust du?", options, strength: { ...st, need: NEED, forecast: forecast(st.total) }, report: null };
}

/** One choice of the night. Returns what happened, or a refusal in brackets. */
export function nightStep(s: InvestigationState, out: Carry, choice: string): string {
  const n = s.night;
  if (n === null) return "(so weit ist es noch nicht)";
  if (s.finale !== null) return "(die Nacht ist vorbei)";
  const option = optionsOf(s, out).find((o) => o.choice === choice);
  if (option === undefined) return "(das geht jetzt nicht)";
  if (option.blocked !== null) return `(${option.blocked})`;
  const say = (...lines: string[]) => {
    n.lines.push(...lines);
    return lines.join(" ");
  };
  if (n.place === null) {
    n.place = `sect:${choice.slice(4)}`;
    return say(`Du entscheidest dich: ${PLACE[n.place]!.where}.`);
  }
  if (n.companion === null) {
    n.companion = choice === "allein" ? "allein" : choice === "mit-rivale" ? "rivale" : `villager:${choice.slice(4)}`;
    const mate = n.companion === "allein" ? "Du gehst allein." : n.companion === "rivale" ? `${s.rival} wartet schon an der Ecke und tut, als wäre es Zufall.` : `${by(s, n.companion).name} zieht den Mantel an, ohne zu fragen, wohin.`;
    const sc = sceneOf(s, out);
    const lines = [mate];
    if (n.place !== sc.sect) lines.push(`${n.companion === "allein" ? "Du wartest" : "Ihr wartet"} ${PLACE[n.place]!.where}, und es kommt niemand. ${PLACE[sc.sect]!.heard} Du rennst.`);
    lines.push(fill(SCENE[sc.sect]!, sc.target));
    const strangers = sc.there.length - sc.known.length;
    const seen = sc.known.length > 0 ? `Du erkennst ${list(sc.known.map((v) => v.name))}. ` : "";
    lines.push(`${seen}${strangers <= 0 ? "Mehr sind es nicht." : `${sc.known.length > 0 ? "Die anderen haben" : "Sie haben alle"} die Kapuzen tief im Gesicht.`}`);
    if (sc.there.some((v) => v.id === n.companion)) lines.push(`${by(s, n.companion).name} geht an dir vorbei und stellt sich zu ihnen.`);
    return say(...lines);
  }
  const sc = sceneOf(s, out);
  const target = sc.target;
  const who = FINALE_WHO[sc.sect]!;
  const happens = () => `${FINALE_HAPPENS[sc.sect]!} ${fill(who.told, target)}`;
  if (choice === "weg") {
    s.finale = "happened";
    return say(`Du drehst um, bevor dich jemand sieht. ${happens()}`);
  }
  if (choice === "dabei") {
    s.finale = "joined";
    return say(fill(JOINED[sc.sect]!, target));
  }
  if (choice === "wandel") {
    s.finale = "altered";
    return say(fill(fill(ALTERED[sc.sect]!, speakerOf(s, sc)!, "M"), target));
  }
  const { total } = strength(s, out);
  if (total >= NEED - PRICE_BAND) {
    s.finale = "prevented";
    const lines = [s.named === sc.sect ? FINALE_PREVENTED[sc.sect]! : fill(PREVENTED_ALONE[sc.sect]!, target)];
    if (total < NEED) {
      if (n.companion === "rivale") {
        n.lost = "rivale";
        lines.push(`Es hat einen Preis: ${s.rival} bekommt das Messer ab, das dir galt, und verlässt Hagsend liegend.`);
      } else if (n.companion !== "allein" && !sc.there.some((v) => v.id === n.companion)) {
        n.lost = n.companion;
        lines.push(fill("Es hat einen Preis: {Name} bekommt das Messer ab, das dir galt. Am Morgen lebt {er} nicht mehr.", by(s, n.companion)));
      } else {
        s.wounded = true;
        lines.push("Es hat einen Preis: Einer von ihnen hat ein Messer. Den Bericht schreibst du mit der linken Hand.");
      }
    }
    return say(...lines);
  }
  s.finale = "happened";
  const lines = [`Du gehst dazwischen. ${sc.there.length > 1 ? "Es sind zu viele, und sie sind ruhiger als du." : "Es reicht nicht."} ${happens()}`];
  if ((s.favour.get(sc.sect) ?? 0) <= DEADLY && s.path !== "eisen") {
    n.dead = true;
    lines.push(`${MURDER[sc.sect]!} Der Run ist vorbei.`);
  }
  return say(...lines);
}

/** Points the ending is worth at the district court. */
export function finalePoints(s: InvestigationState): number {
  if (s.finale === "prevented") return s.night?.companion === "rivale" ? 2 : 3;
  return s.finale === "altered" ? 2 : s.finale === "happened" ? -1 : 0;
}

/** How a finished case reads in the final report. */
export function resultOf(s: InvestigationState, index: number): CaseResult {
  const v = s.ended?.verdict;
  const ids = s.cast.participants.filter((p) => p.role === "culprit").map((p) => p.id as string);
  const names = list(ids.map((id) => by(s, id).name));
  const truth = `Es ${ids.length > 1 ? "waren" : "war"} ${names}.`;
  const rivalHanged = s.ended?.rivalHanged ?? s.reopened?.rivalHanged;
  const rival = s.rival ?? "Der Rivale";
  const right = v !== undefined && v.convicted && v.right;
  const hangs = v !== undefined && v.convicted && /Galgen/.test(v.sentence);
  const accused = v === undefined ? "" : by(s, v.accused).name;
  let text: string;
  if (right && rivalHanged !== undefined) text = `${rival} ließ ${by(s, rivalHanged).name} hängen, unschuldig. Du hast die Akte wieder aufgeschlagen und ${accused} überführt.`;
  else if (right) text = `${accused} überführt.${ids.length > 1 ? ` ${truth}` : ""}`;
  else if (v !== undefined && v.convicted) text = `${accused} ${hangs ? "gehenkt" : "verurteilt"}, unschuldig. ${truth}`;
  else if (v !== undefined && v.right) text = `${accused} angeklagt, zu Recht, und freigesprochen.${ids.length > 1 ? ` ${truth}` : ""}`;
  else if (v !== undefined) text = `${accused} angeklagt und zu Recht freigesprochen. ${truth}`;
  else if (s.ended?.rivalCaught !== undefined) text = `${rival} war schneller und lag richtig: ${by(s, s.ended.rivalCaught).name}.`;
  else if (rivalHanged !== undefined) text = `${rival} war schneller und ließ ${by(s, rivalHanged).name} hängen, unschuldig. ${truth}`;
  else if (s.ended?.kind === "mob") text = ids.some((id) => s.dead.has(id)) ? `Das Dorf hat selbst gerichtet und den richtigen Namen getroffen. ${truth}` : `Das Dorf hat selbst gerichtet und den Falschen gehängt. ${truth}`;
  else if (s.ended?.kind === "fled") text = `Zu spät, der Täter ist geflohen. ${truth}`;
  else if (s.ended?.kind === "deal") text = `Du hast das Geld genommen und geschwiegen. ${truth}`;
  else text = `Niemand angeklagt. ${truth}`;
  return { index, right, innocentHanged: hangs && !right, text, culprits: ids };
}

function report(s: InvestigationState, out: Carry): Report {
  const n = s.night!;
  const sect = s.plot!.sect;
  const results = out.results ?? [];
  const right = results.filter((r) => r.right).length;
  const hanged = results.filter((r) => r.innocentHanged).length;
  const dead = n.dead || s.ended?.kind === "murdered";
  const finale =
    s.finale === "prevented" ? `Verhindert. Dahinter steckte: ${sectName(s, sect)}.`
    : s.finale === "altered" ? `Nicht verhindert, aber verändert. Dahinter steckte: ${sectName(s, sect)}.`
    : s.finale === "joined" ? "Keine besonderen Vorkommnisse. (Du hast den Satz dreimal neu geschrieben.)"
    : `Geschehen. Dahinter steckte: ${sectName(s, sect)}. ${PLAN[sect] ?? ""}`;
  const cases = right === s.plot!.cases ? "Alle Fälle gelöst" : right === 0 ? "Keinen Fall gelöst" : `${right} von ${s.plot!.cases} Fällen gelöst`;
  const toll = hanged === 0 ? "" : hanged === 1 ? " Ein Unschuldiger hängt durch dich." : ` ${hanged} Unschuldige hängen durch dich.`;
  const close = dead
    ? "Den Bericht schreibt ein anderer zu Ende. Er schreibt deinen Namen falsch."
    : s.finale === "joined" ? "Der Kreisrichter ist zufrieden. Die Postkutsche fährt am Morgen ohne dich."
    : s.finale === "prevented" && right >= 3 && hanged === 0 ? "Der Kreisrichter liest den Bericht zweimal und legt ihn zu denen, die er aufhebt."
    : hanged >= 2 || (s.finale === "happened" && right <= 1) ? "Der Kreisrichter liest bis zur Hälfte. Dann lässt er nach einer Landkarte schicken, um zu sehen, wohin man dich noch versetzen kann."
    : "Der Kreisrichter heftet den Bericht ab. Kein Lob, kein Tadel, die Postkutsche fährt um sieben.";
  const away = new Set([...out.dead, ...(out.gone ?? []).map((g) => g.id)]);
  const free = [...new Set(results.flatMap((r) => r.culprits))].filter((id) => !away.has(id) && id !== n.lost && (by(s, id).status === "alive" || by(s, id).status === "cursed")).map((id) => by(s, id).name);
  return {
    cases: results.map((r) => `Fall ${r.index}: ${r.text}`),
    finale,
    verdict: `${cases}.${toll} ${close}`,
    left: free.length === 0 ? null : `Schuldig und noch immer im Dorf: ${list(free)}.${s.finale === "joined" ? "" : ` ${free.length === 1 ? "Man winkt" : "Einer von ihnen winkt"} der Kutsche nach.`}`,
  };
}
