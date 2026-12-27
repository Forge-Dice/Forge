import { closeness } from "./reaction.ts";
import type { Villager } from "./register.ts";
import { explainedBy, type InvestigationState } from "./investigation.ts";
import { seenElsewhere, type Leverage } from "./interrogation.ts";
import { offHour } from "./nacht.ts";
import { inWindow } from "./evidence.ts";

// Anklage und Urteil (concept „Anklage und Urteil“). Where and before whom an accusation is heard
// depends on the accused: every faction has its own court. The verdict follows evidence weight and
// mood, not the truth alone, so the right one can walk free and the wrong one can hang.

export const COURTS = ["kirche", "waage", "moor", "kreisrichter"] as const;
export type Court = (typeof COURTS)[number];

export const COURT_DE: Readonly<Record<Court, { name: string; /** „vor …“, in the dative. */ before: string; counts: string }>> = {
  kirche: { name: "Dorfversammlung in der Kirche, der Pfarrer leitet", before: "der Dorfversammlung in der Kirche", counts: "Beweise und Kirchenblut: wer dort laut lügt, blutet." },
  waage: { name: "Die Waage in der Mühle: Hamish Crowle wiegt Schuld gegen Beweise", before: "der Waage in der Mühle", counts: "Schriftstücke, Schulden, Geld. Wer Crowle etwas schuldet, wird geschont." },
  moor: { name: "Das Moorurteil: nachts über den Bohlenweg", before: "dem Moorurteil", counts: "Vorher bewiesene Schuld, sonst entscheidet das Moor, und es irrt in einem von drei Fällen." },
  kreisrichter: { name: "Der Kreisrichter, per Postkutsche, in der alten Wartehalle", before: "dem Kreisrichter", counts: "Nur Sachspuren und Schriftstücke, kein Gerede. Dauert zwei Tage. So lange sitzt der Angeklagte fest." },
};

const COURT_OF: Readonly<Record<string, Court>> = { "faction:kirchspiel": "kirche", "faction:muehle": "waage", "faction:moorleute": "moor", "faction:bahnleute": "kreisrichter" };

export type Exhibit = { readonly what: string; readonly weight: number; readonly counted: boolean; /** Confession or Kirchenblut: settles it alone. */ readonly decisive?: boolean };

export type Verdict = {
  readonly accused: string;
  readonly court: Court;
  /** The investigator moved the case into the church, at a cost with the accused's faction. */
  readonly movedToChurch: boolean;
  readonly exhibits: readonly Exhibit[];
  readonly weight: number;
  readonly level: "high" | "medium" | "low";
  readonly convicted: boolean;
  /** Whether the accused really did it (GM only). */
  readonly right: boolean;
  readonly sentence: string;
  /** What happened in court, in order. */
  readonly story: readonly string[];
  /** Consequences for later (Ruf, Rache, Rückforderung). */
  readonly consequences: readonly string[];
  /** People who will take revenge for the convicted. */
  readonly avengers: readonly string[];
};

export const courtOf = (v: Villager): Court => COURT_OF[v.faction] ?? "kirche";

/** Who runs a court (the miller, the priest), if they can: not when dead or gone, and never in their own case. */
function presiding(s: InvestigationState, trade: string, accusedId: string): Villager | undefined {
  const c = s.village.villagers.find((v) => v.trade === trade && v.status === "alive");
  const victim = c !== undefined && s.cast.participants.some((p) => p.id === c.id && p.role === "victim") && (s.cast.crime === "murder" || s.cast.crime === "disappearance");
  return c === undefined || c.id === accusedId || s.dead.has(c.id) || victim ? undefined : c;
}

export const weigher = (s: InvestigationState, accusedId: string) => presiding(s, "Müller", accusedId);

const owes = (v: Villager, to: Villager): boolean => v.bonds.some((b) => b.to === to.id && b.kind === "owes");

/** Name and rules of a court as they stand in this case. */
export function courtInfo(s: InvestigationState, court: Court, accusedId: string): { readonly name: string; readonly counts: string } {
  if (court === "kirche" && presiding(s, "Pfarrer", accusedId) === undefined) return { ...COURT_DE.kirche, name: "Dorfversammlung in der Kirche, diesmal ohne den Pfarrer am Pult" };
  if (court === "kreisrichter" && s.reopened !== null) return { ...COURT_DE.kreisrichter, counts: "Nur Sachspuren und Schriftstücke, kein Gerede. Die Akte geht mit der Postkutsche: Du musst nicht darauf warten (1 Std.)." };
  if (court !== "waage" || weigher(s, accusedId) !== undefined) return COURT_DE[court];
  return { name: "Die Waage in der Mühle: Ohne Hamish Crowle wiegen die Müllerknechte", counts: "Schriftstücke, Schulden, Geld. Geschont wird diesmal keiner." };
}

/** How many people take revenge for one verdict: those closest to the convicted, and after a right verdict only one of them. */
const AVENGERS = { right: 1, wrong: 3 };

/** How many traces that do not fit the accused the defence can hold against the case. */
const DEFENCE = 2;

const HIGH = 9;
const MEDIUM = 4;

/** Mood of the case's people towards the accused: sum of their ties (negative: hated). */
function mood(s: InvestigationState, accused: Villager): number {
  return s.cast.participants
    .filter((p) => p.id !== accused.id && !s.dead.has(p.id))
    .map((p) => closeness(s.village.villagers.find((v) => v.id === p.id)!, accused))
    .reduce((a, b) => a + b, 0);
}

/** Wer zur Tatzeit woanders unter Leuten war, hat zwar gelogen, aber die Tat nicht begangen: der Zeuge spricht für ihn. */
const clears = (l: Leverage) => l.night !== undefined && seenElsewhere(l.night.t);

/** Everything the investigator can lay before this court about one person, for and against. */
function exhibitsFor(s: InvestigationState, accused: Villager, court: Court): Exhibit[] {
  const accusedId = accused.id as string;
  const byId = new Map(s.village.villagers.map((v) => [v.id as string, v]));
  const exhibits: Exhibit[] = [];
  const materialOnly = court === "kreisrichter";
  const defence: Exhibit[] = [];
  // Beweise: jede gedeutete Spur, die den Angeklagten nennt; selbsterklärende, die auf ihn passen.
  for (const [id, r] of s.readings) {
    const t = [...s.evidence.traces, ...s.forged].find((x) => x.id === id)!;
    // Was ein aufgeflogenes Geheimnis erklärt, gehört nicht zur Tat: Es belastet keinen und entlastet keinen.
    if (explainedBy(s, t) !== null) continue;
    // Eine Spur aus einer anderen Stunde der Nacht ebenso wenig (die Deutung sagt, von wann sie ist; eine gelogene sagt es falsch).
    if (!r.lied && t.hour != null && s.evidence.report.hour !== undefined && !inWindow(s.evidence.report.hour, t.hour)) continue;
    // Eine zweite Meinung zählt mit: Verschweigt der erste Fachmann den Angeklagten, reicht einer, der ihn nennt.
    const naming = r.reader === "" ? (t.pointsTo.includes(accusedId) ? t.pointsTo : undefined) : [r, ...(s.secondOpinions.get(id) ?? [])].find((x) => x.names.includes(accusedId))?.names;
    if (naming === undefined) {
      // Die Verteidigung hält jede gefundene Spur dagegen, die nicht auf den Angeklagten passt.
      if (t.kind === "physical" || t.kind === "body" || t.kind === "document") defence.push({ what: `Dagegen: ${t.text}`, weight: -Math.ceil(t.weight / 2), counted: true });
      continue;
    }
    const gossip = t.kind === "statement";
    const counted = !(materialOnly && (gossip || t.kind === "supernatural"));
    // Je weniger Leute eine Spur nennt, desto mehr wiegt sie gegen jeden davon.
    exhibits.push({ what: t.text, weight: Math.max(1, Math.round((t.weight * 3) / Math.max(1, naming.length))), counted });
  }
  // Nur die stärksten davon: Sonst stünde vor Gericht schlechter da, wer gründlicher gesucht hat.
  exhibits.push(...defence.sort((a, b) => a.weight - b.weight).slice(0, DEFENCE));
  for (const l of s.verhoer.leverage.filter((x) => x.against === accusedId)) {
    // Zwei Stunden vor der Tat draußen gesehen: gelogen, aber keine Gelegenheit.
    const off = l.night !== undefined && offHour(s.verhoer.night, l.night.t);
    const w = l.kind === "alibi" ? (off ? 1 : 2) : l.kind === "accusation" ? 1 : l.kind === "lie" ? 1 : 0;
    if (w === 0) continue;
    // Wer die Stunde vergessen hat, in der er es sagte, wiederholt es vor keinem Gericht (Moorwasser).
    const gone = s.verhoer.forgotten.has(l.id);
    exhibits.push({ what: gone ? `${l.text} (${byId.get(l.from)!.name} weiß davon nichts mehr.)` : l.text, weight: w, counted: !materialOnly && !gone });
  }
  for (const l of s.verhoer.leverage.filter((x) => x.against === accusedId && clears(x) && !s.verhoer.forgotten.has(x.id))) exhibits.push({ what: `Dagegen: ${byId.get(l.from)!.name} hat ${accused.name} zur Tatzeit woanders gesehen.`, weight: -3, counted: true });
  if (s.seenPayments > 0) exhibits.push({ what: `Dagegen: Im Dorf erzählt man, der Ermittler kauft Aussagen (${s.seenPayments}× gesehen).`, weight: -s.seenPayments, counted: true });
  if (s.verhoer.confessed.has(accusedId)) exhibits.push({ what: `${accused.name} hat gestanden.`, weight: 6, counted: true, decisive: true });
  return exhibits;
}

/** Drei Stützen: wer (Spuren), wie (Gelegenheit: ein geplatztes Alibi), und was alles schlägt (Geständnis, Kirchenblut). */
function weigh(s: InvestigationState, accusedId: string, exhibits: readonly Exhibit[]): { readonly weight: number; readonly opportunity: boolean; readonly decisive: boolean; readonly level: Verdict["level"] } {
  const weight = exhibits.filter((e) => e.counted).reduce((a, e) => a + e.weight, 0);
  const opportunity = s.verhoer.leverage.some((l) => l.against === accusedId && l.kind === "alibi" && !clears(l) && !(l.night !== undefined && offHour(s.verhoer.night, l.night.t)) && !s.verhoer.forgotten.has(l.id));
  const decisive = exhibits.some((e) => e.counted && e.decisive === true);
  const level = decisive || (weight >= HIGH && opportunity) ? "high" : weight >= HIGH || (opportunity && weight >= MEDIUM - 2) || weight >= MEDIUM + 2 ? "medium" : "low";
  return { weight, opportunity, decisive, level };
}

/** What the investigator has in hand before he accuses: how it would weigh in this court, and what is missing. Says nothing about guilt. */
export function caseAgainst(s: InvestigationState, accusedId: string, church: boolean): { readonly level: Verdict["level"]; readonly text: string } {
  const accused = s.village.villagers.find((v) => v.id === accusedId)!;
  const w = weigh(s, accusedId, exhibitsFor(s, accused, church ? "kirche" : courtOf(accused)));
  // Wer Crowle etwas schuldet, weiß im Dorf jeder. Ohne die Warnung hieß es „stark“, und dann kam der Freispruch.
  const crowle = !church && courtOf(accused) === "waage" ? weigher(s, accusedId) : undefined;
  const spared = crowle === undefined ? "" : owes(accused, crowle) ? ` Aber ${accused.name} ist ${crowle.name} etwas schuldig, und die Waage schont seine Schuldner.` : w.level === "medium" && closeness(crowle, accused) > 0 ? ` Aber ${crowle.name} hält zu ${accused.name}. Das kippt die Waage, solange deine Beweise nicht stark sind.` : "";
  if (w.level === "high") return { level: w.level, text: `Deine Beweise: stark.${spared}` };
  if (w.level === "medium" && !church && courtOf(accused) === "kreisrichter") return { level: w.level, text: "Deine Beweise: genug für den Kreisrichter." };
  const fehlt = [w.weight >= HIGH ? "" : "Spuren, die auf wenige Leute passen", w.opportunity ? "" : "ein geplatztes Alibi oder ein Geständnis"].filter((x) => x !== "").join(" und ");
  return { level: w.level, text: `Deine Beweise: ${w.level === "medium" ? "brauchbar, aber nicht sicher" : "dünn"}. Es ${w.weight < HIGH ? "fehlen" : "fehlt"} noch ${fehlt}.${spared}` };
}

export function hold(s: InvestigationState, accusedId: string, church: boolean): Verdict {
  const byId = new Map(s.village.villagers.map((v) => [v.id as string, v]));
  const accused = byId.get(accusedId)!;
  const right = s.cast.participants.some((p) => p.id === accusedId && p.role === "culprit");
  const own = courtOf(accused);
  const court: Court = church ? "kirche" : own;
  const movedToChurch = church && own !== "kirche";
  const story: string[] = [];
  // Nach dem letzten Fall des Runs kommt keiner mehr, in dem sich etwas rächen könnte.
  const last = s.plot !== null && s.plot.caseIndex >= s.plot.cases;
  const consequences: string[] = [];
  const exhibits = exhibitsFor(s, accused, court);

  // Kirchenblut: in der Kirche blutet, wer laut lügt.
  if (court === "kirche") {
    if (right && !s.verhoer.confessed.has(accusedId)) {
      if (accused.supernatural === "afflicted" && accused.capableOf.includes("curse")) story.push(`${accused.name} leugnet, und nichts geschieht. Wer einen Pakt hat, blutet vielleicht nicht.`);
      else if (accused.temperament === "cold" || accused.temperament === "sly") story.push(`${accused.name} schweigt. Schweigen beweist nichts.`);
      else {
        story.push(`${accused.name} sagt laut: „Ich war es nicht.“ Dann läuft Blut aus der Nase, auf den Kirchenboden.`);
        exhibits.push({ what: "Kirchenblut beim Leugnen.", weight: 5, counted: true, decisive: true });
      }
    } else if (!right) story.push(`${accused.name} sagt laut: „Ich war es nicht.“ Die Nase bleibt trocken.`);
    // Wer falsch beschuldigt hat und dort als Zeuge aussagt, blutet.
    for (const l of s.verhoer.leverage.filter((x) => x.against === accusedId && x.kind === "accusation" && !x.true && !s.verhoer.forgotten.has(x.id))) {
      const w = byId.get(l.from)!;
      story.push(`${w.name} wiederholt die Beschuldigung und blutet. Die Aussage fällt.`);
      const ex = exhibits.findIndex((e) => e.what === l.text);
      if (ex >= 0) exhibits.splice(ex, 1, { ...exhibits[ex]!, counted: false });
    }
    if (movedToChurch) consequences.push(`Das Lager ${s.village.factions.find((f) => f.id === accused.faction)?.name ?? accused.faction} nimmt dir übel, dass du ihm sein Gericht weggenommen hast.`);
  }

  const { weight, opportunity, decisive, level } = weigh(s, accusedId, exhibits);
  if (!opportunity && !decisive && weight >= HIGH) story.push(`Viele Spuren, aber niemand kann sagen, wann ${accused.sex === "f" ? "die Angeklagte" : "der Angeklagte"} die Gelegenheit hatte.`);
  const m = mood(s, accused);
  let convicted: boolean;

  if (court === "waage") {
    // Käuflich: wer Crowle etwas schuldet, wird geschont, wer ihm im Weg steht, nicht.
    const crowle = weigher(s, accusedId);
    const tie = crowle === undefined ? 0 : closeness(crowle, accused);
    const debtor = crowle !== undefined && owes(accused, crowle);
    if (crowle !== undefined) story.push(`${crowle.name} legt die Beweise auf die eine Schale, ${debtor ? "einen Schuldschein" : "nichts"} auf die andere.`);
    else story.push("Die Müllerknechte legen die Beweise auf die eine Schale. Auf die andere legt keiner etwas.");
    convicted = level === "high" ? !debtor : level === "medium" ? tie <= 0 && !debtor : tie <= -3;
    if (debtor && level === "high") story.push("Die Schale mit dem Schuldschein wiegt schwerer. Wer Crowle schuldet, gehört Crowle.");
  } else if (court === "moor") {
    story.push(`Nachts geht ${accused.name} über den Bohlenweg.`);
    if (level === "high") convicted = true;
    else {
      // Ohne gute Beweise entscheidet das Moor und irrt in einem von drei Fällen.
      const errs = s.rng() < 1 / 3;
      convicted = errs ? !right : right;
      if (errs) consequences.push("Das Moor hat sich geirrt. Es schuldet jetzt jemandem etwas.");
    }
    story.push(convicted ? `Auf halbem Weg gibt das Holz nach. Das Moor hat geantwortet, und die Moorleute ziehen ${accused.sex === "f" ? "sie" : "ihn"} nur für die Strafe wieder heraus.` : `Am Morgen steht ${accused.sex === "f" ? "die Angeklagte" : "der Angeklagte"} am anderen Ufer, nass bis zur Brust. Das Moor hat ${accused.sex === "f" ? "sie" : "ihn"} nicht gewollt.`);
  } else if (court === "kreisrichter") {
    // Er kommt von außen: keine Stimmung, keine Lager, nur was auf dem Tisch liegt.
    convicted = level !== "low";
    story.push(`Der Kreisrichter liest nur, was man anfassen kann. Gerede und Gespenster legt er beiseite. ${convicted ? "Was übrig bleibt, reicht ihm." : "Was übrig bleibt, reicht ihm nicht."}`);
  } else {
    if (level === "high") convicted = true;
    else if (level === "medium") {
      // Die Lager stimmen ab: das eigene dagegen, die Feinde dafür. Den Ausschlag gibt die Stimmung.
      const enemy = s.village.factions.find((f) => f.hates === accused.faction);
      story.push(`Die Lager stimmen ab. ${accused.name}s Leute stimmen gegen dich${enemy !== undefined ? `, ${enemy.name} dafür` : ""}.`);
      convicted = m <= -3;
    } else convicted = m <= -6;
    if (level === "low" && convicted) story.push(`Die Beweise sind dünn, aber ${accused.name} ist verhasst. Das reicht.`);
  }

  const crime = s.cast.crime;
  const sentence = !convicted ? "Freispruch." : crime === "murder" || crime === "curse" || crime === "disappearance" ? "Galgen am nächsten Morgen." : crime === "heartpiece" ? "Wachstube; der Besitzer rächt sich oft selbst." : "Verbannung aus Hagsend.";
  if (convicted && !right) {
    consequences.push(last ? "Ein Unschuldiger ist verurteilt. In deinem Abschlussbericht wird das stehen." : "Ein Unschuldiger ist verurteilt. Fliegt es in einem späteren Fall auf, fordert der Kreisrichter das Honorar zurück, plus die Hälfte als Strafe, und die Familie wird zur Gefahr.");
    if (crime === "murder" || crime === "curse" || crime === "disappearance") consequences.push("Eine Nacht bleibt, in der neue Beweise das Urteil noch kippen könnten.");
  }
  let avengerIds: string[] = [];
  // Fehde: wer am Verurteilten hing, vergisst es nicht. Beim Herzstück rächt sich der Besitzer oft selbst.
  if (convicted) {
    // Das Opfer des Falls lebt nicht mehr (oder hat selbst Klage geführt) und rächt seinen Täter nicht.
    const victims = new Set<string>(s.cast.participants.filter((p) => p.role === "victim").map((p) => p.id));
    // Es rächen sich die Nächsten, nicht die halbe Verwandtschaft: Sonst kostete ein richtiges Urteil mehr Ruf als ein verlorener Fall.
    const tied = s.village.villagers.filter((x) => x.age >= 14 && x.status === "alive" && x.id !== accusedId && !s.dead.has(x.id) && !victims.has(x.id) && (x.bonds.some((b) => b.to === accusedId && (b.kind === "family" || b.kind === "love" || b.kind === "loyalty") && b.strength >= 3) || x.protects.some((p) => p.who === accusedId)));
    const near = (x: Villager) => (x.protects.some((p) => p.who === accusedId) ? 1 : 0) + Math.max(0, ...x.bonds.filter((b) => b.to === accusedId).map((b) => b.strength));
    const avengers = [...tied].sort((a, b) => near(b) - near(a) || a.id.localeCompare(b.id)).slice(0, right ? AVENGERS.right : AVENGERS.wrong);
    avengerIds = avengers.map((x) => x.id);
    if (avengers.length > 0) consequences.push(`Rache: ${avengers.map((x) => x.name).join(", ")} ${avengers.length === 1 ? "wird" : "werden"} dir das heimzahlen, ${right ? "auch wenn das Urteil stimmt" : "und diesmal zu Recht"}.${last ? "" : " Daraus kann ein späterer Fall werden."}`);
    if (s.cast.target !== null) {
      const owner = byId.get(s.cast.target.owner)!;
      if (owner.temperament === "hard" || owner.temperament === "mad") consequences.push(`${owner.name} wartet nicht auf die Wachstube und rächt sich selbst.${last ? "" : " Das wird ein eigener Folgefall."}`);
    }
  }
  // Bei zwei Tätern steht nur einer vor Gericht. Das soll nicht erst im Abschlussbericht auffallen.
  if (convicted && right && s.cast.participants.some((p) => p.role === "culprit" && p.id !== accusedId && !s.dead.has(p.id))) consequences.push(`Allein war ${accused.sex === "f" ? "sie" : "er"} das nicht. Wer mitgemacht hat, ist noch im Dorf und grüßt dich morgen wie immer.`);
  if (!convicted && right) consequences.push(accused.sex === "f" ? "Die Täterin ist frei und weiß jetzt, dass du sie kennst." : "Der Täter ist frei und weiß jetzt, dass du ihn kennst.");
  if (!convicted && !right) consequences.push(`${accused.name} vergisst diese Anklage nicht. Wer es wirklich war, bleibt offen: Der Kreisrichter schließt die Akte, und du bekommst kein Honorar.`);
  return { accused: accusedId, court, movedToChurch, exhibits, weight, level, convicted, right, sentence, story, consequences, avengers: avengerIds };
}
