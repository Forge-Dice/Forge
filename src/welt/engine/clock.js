// Tag und Nacht. Übernommen aus Nebelakten (src/core/Clock.js), nur der Tag/Nacht-Teil:
// Tag- und Nachtphase wechseln alle 5 Minuten Spielzeit (ein Spieltag = 10 Minuten).
export const DAY_NIGHT_SECONDS = 5 * 60;
export const DAY_SECONDS = DAY_NIGHT_SECONDS * 2;
export const isNightAt = (playTime) => Math.floor((playTime ?? 0) / DAY_NIGHT_SECONDS) % 2 === 1;
/** Uhrzeit als „HH:MM“: Tagphase 06–18 Uhr, Nachtphase 18–06 Uhr. */
export function uhrzeit(playTime) {
  const t = ((playTime ?? 0) % DAY_SECONDS) / DAY_SECONDS; // 0..1 ab 06:00
  const min = Math.floor((6 * 60 + t * 24 * 60) % (24 * 60));
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}
