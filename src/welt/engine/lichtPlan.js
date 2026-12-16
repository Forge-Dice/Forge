// Übernommen aus Nebelakten (src/world/lichtPlan.js).
// Dynamisches Licht (Seb 2026-11-29): wie dunkel es gerade ist und wie Lichtquellen wirken, abhängig von Tageszeit,
// Dämmerung, Wetter, Nebelnacht, drinnen/draußen und Geistsicht. Reine Logik ohne Phaser (getestet in tests/licht_dynamisch.test.js);
// world/Lighting.js zeichnet danach. Rein optisch: nichts hier wirkt auf Kampf, Sicht der Wachen oder Spielwerte.
import { DAY_NIGHT_SECONDS } from './clock.js';

/** Dauer der Dämmerung um jeden Tag/Nacht-Wechsel herum (Sekunden Spielzeit, je zur Hälfte davor und danach). */
export const DAEMMERUNG_S = 60; // seit dem 10-Minuten-Tag (09.12.); vorher 120 bei 15-Minuten-Phasen

const glatt = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * Nachtgrad 0 (voller Tag) bis 1 (tiefe Nacht). Am Phasenwechsel (alle 5 Minuten, Clock.isNightAt) läuft er weich über
 * DAEMMERUNG_S: Abenddämmerung vor und nach dem Wechsel zur Nacht, Morgengrauen um den Wechsel zum Tag.
 */
export function nachtGrad(playTime) {
  const t = Math.max(0, playTime ?? 0);
  const phase = Math.floor(t / DAY_NIGHT_SECONDS);
  const night = phase % 2 === 1;
  const inPhase = t - phase * DAY_NIGHT_SECONDS;
  const half = DAEMMERUNG_S / 2;
  const self = night ? 1 : 0;
  if (inPhase < half && phase > 0) return 0.5 + (self - 0.5) * glatt(inPhase / half); // gerade gewechselt: vom Halbwert zur eigenen Phase
  const rest = DAY_NIGHT_SECONDS - inPhase;
  if (rest < half) return 0.5 + (self - 0.5) * glatt(rest / half); // gleich Wechsel: zur Hälfte hin
  return self;
}

const mix = (a, b, k) => {
  const r = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * k;
  const g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * k;
  const bl = (a & 255) + ((b & 255) - (a & 255)) * k;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
};

/** Farben der Dunkelheit: Nacht (wie bisher), Tag (grau-kühl), Dämmerung (violett-warm), Wetterstimmungen. */
export const LICHT_FARBEN = { nacht: 0x070914, tag: 0x161a26, daemmerung: 0x2a1426, frost: 0x0c1424, sturm: 0x06081a, nebel: 0x10151a, nebelnacht: 0x0b160f };

/** Draußen: Dunkelheit je Wetter (zusätzlich, bei Nacht voll, am Tag halb), Lichtradius, Lichtstärke, Schimmer. */
export const WETTER_LICHT = {
  klar: { dunkel: 0, radius: 1, kraft: 1, schimmer: 1 },
  regen: { dunkel: 0.05, radius: 0.92, kraft: 0.9, schimmer: 1.15 },
  sturm: { dunkel: 0.08, radius: 0.88, kraft: 0.85, schimmer: 1.1 },
  frost: { dunkel: -0.02, radius: 1.05, kraft: 1, schimmer: 0.9 },
  nebel: { dunkel: 0.04, radius: 1.15, kraft: 0.85, schimmer: 1.45 }, // Licht blüht im Nebel auf, dringt aber weniger tief
};

/**
 * Lichtlage für Lighting. Eingaben:
 *   nacht: Kartendunkel bei Nacht (ambient.night), tag: Kartendunkel am Tag (ambient.day, optional),
 *   outdoor, unterTage (Keller/Kanäle: kein Tageslicht), playTime, wetter, nebelnacht, vision (Geistsicht), stufe ('voll'|'sparsam'|'aus').
 * Ausgabe: alpha + color der Dunkelheit, grad (Nachtgrad, für Fensterlicht), radius/kraft/schimmer (Faktoren für alle Lichter),
 *   flackern (Flackern berechnen), blitz (Gewitterblitze hellen auf), statisch (Stufe aus: keine Lichtkreise, selten neu zeichnen).
 */
export function lichtLage({ nacht = 0.88, tag, outdoor = true, unterTage = false, playTime = 0, wetter = 'klar', nebelnacht = false, vision = false, stufe = 'voll' } = {}) {
  const night = Math.floor(Math.max(0, playTime) / DAY_NIGHT_SECONDS) % 2 === 1;
  if (stufe === 'aus') {
    // Ohne Lichtkreise wäre das volle Kartendunkel zu finster: ruhige, mildere Abdunklung, nur Tag/Nacht
    const base = !night && tag !== undefined ? tag : nacht;
    const alpha = Math.min(0.55, base * (night || !outdoor ? 0.62 : 0.45));
    return { alpha: Math.round(alpha * 100) / 100, color: LICHT_FARBEN.nacht, grad: night ? 1 : 0, radius: 1, kraft: 1, schimmer: 0, flackern: false, blitz: false, statisch: true };
  }
  const grad = nachtGrad(playTime);
  // Tagesdunkel: eigener Kartenwert, sonst draußen deutlich heller, drinnen mit etwas Fensterlicht, unter Tage gar keins
  const tagAlpha = tag !== undefined ? tag
    : unterTage ? nacht
      : outdoor ? Math.max(0.2, nacht - 0.32) : Math.max(0.3, nacht - 0.06);
  let alpha = tagAlpha + (nacht - tagAlpha) * grad;
  const w = outdoor ? (WETTER_LICHT[wetter] ?? WETTER_LICHT.klar) : WETTER_LICHT.klar;
  alpha += w.dunkel * (0.5 + 0.5 * grad);
  if (outdoor && wetter === 'klar') alpha -= 0.03 * grad; // klare Nacht: Mondlicht
  if (nebelnacht) alpha += outdoor ? 0.06 : 0.02;
  alpha = Math.min(0.97, Math.max(0, alpha));
  if (vision) alpha = Math.max(Math.min(alpha, 0.5), alpha - 0.1); // Geistsicht sieht etwas weiter (wie bisher, ohne den Tag zu verdunkeln)

  let color = outdoor && !unterTage ? mix(LICHT_FARBEN.tag, LICHT_FARBEN.nacht, grad) : LICHT_FARBEN.nacht;
  if (outdoor && !unterTage) {
    const daemmer = 1 - Math.abs(2 * grad - 1); // 0 am Tag und in der Nacht, 1 genau am Wechsel
    if (daemmer > 0) color = mix(color, LICHT_FARBEN.daemmerung, daemmer * 0.85);
    if (wetter === 'frost') color = mix(color, LICHT_FARBEN.frost, 0.6);
    else if (wetter === 'sturm') color = mix(color, LICHT_FARBEN.sturm, 0.6);
    else if (wetter === 'nebel') color = mix(color, LICHT_FARBEN.nebel, 0.5);
  }
  if (nebelnacht) color = mix(color, LICHT_FARBEN.nebelnacht, outdoor ? 0.7 : 0.35);

  const fog = nebelnacht ? WETTER_LICHT.nebel : w;
  // Tageslicht wäscht die Schimmer der Lampen aus; drinnen bleiben sie
  const tagSchimmer = outdoor && !unterTage ? 0.4 + 0.6 * grad : 1;
  return {
    alpha: Math.round(alpha * 1000) / 1000,
    color,
    grad,
    radius: fog.radius,
    kraft: fog.kraft,
    schimmer: fog.schimmer * tagSchimmer,
    flackern: stufe === 'voll',
    blitz: stufe === 'voll' && outdoor && wetter === 'sturm',
    statisch: false,
  };
}

/**
 * Lichtquellen aus Deko-Bildern, die selbst leuchten (Feuer, Laternen, Kerzen), wenn die Karte ihnen kein eigenes `light` gibt.
 * Gibt die Lichtoptionen zurück oder null.
 */
export const FEUER_LICHT_RE = /brazier|campfire|fireplace|oil_drum_fire|feuer|(?:^|_)esse(?:_|$)|schmiede|glut|embers|forge|furnace|hochofen|kohlebecken|feuerkorb|kamin/;
export const LAMPEN_LICHT_RE = /street_lamp|strassenlampe|gaslaterne|gas_lantern|laterne|lantern|(?:^|_)lamp(?:_|$|e)|leuchter|candle|kerze|salzlampe/;
const KEIN_LICHT_RE = /covered|frost|leer|kaputt|erloschen|aus$|_tag$|_off$|sockel|halter|enemy_|leuchtfeuerwaechter|laternennacht/;
export function dekoLicht(sprite) {
  const s = String(sprite ?? '').toLowerCase();
  if (!s || KEIN_LICHT_RE.test(s)) return null;
  if (FEUER_LICHT_RE.test(s)) return { radius: 58, intensity: 0.85, color: 0xff9a40, glowAlpha: 0.3, flicker: 0.28, dy: -6 };
  if (/candle|kerze/.test(s)) return { radius: 34, intensity: 0.75, color: 0xffb060, glowAlpha: 0.28, flicker: 0.22, dy: -6 };
  if (LAMPEN_LICHT_RE.test(s)) return { radius: 50, intensity: 0.8, color: 0xffbe70, glowAlpha: 0.26, flicker: 0.1, dy: -14 };
  return null;
}

/** Zauberlicht: kurzes Aufleuchten in der Pfadfarbe, wenn eine Welt-Fähigkeit wirkt. Dauer in ms. */
export const ZAUBER_LICHT = { radius: 96, intensity: 1, glowAlpha: 0.55, ms: 900, flicker: 0.2 };

export { clamp01 };
