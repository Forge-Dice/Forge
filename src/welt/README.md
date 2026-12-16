# Weltkarte (Hagsend)

Begehbare Karte für Hagsend: Phaser 3 + Vite, eigene Seite neben dem Fall-Tester (Pages: `/welt/`).
Getrennt vom Fallsystem (`src/village`, `src/play`); die Verbindung (Gespräche, Spuren, Orte der Fälle) kommt später.

- `npm run welt`: lokal starten. `npm run build:welt`: nach `dist/welt` bauen.
- URL-Parameter: `?zeit=400` (Startzeit in Sekunden, ab 300 ist Nacht), `?debug` (Kollisionen zeigen). Taste `N` spult vor.

## Was aus Nebelakten stammt

Nur Engine-Code, keine Grafik und keine Karten (Seb 2026-12-16):

| Datei | Herkunft |
|---|---|
| `engine/Lighting.js` | Nebelakten `src/world/Lighting.js`, unverändert |
| `engine/lichtPlan.js` | Nebelakten `src/world/lichtPlan.js` (Tag/Nacht/Dämmerung/Wetter-Licht) |
| `engine/TapMove.js` | Nebelakten `src/world/TapMove.js` (Tippen/Ziehen zum Laufen, Wegsuche) |
| `engine/clock.js` | Tag/Nacht-Teil von Nebelakten `src/core/Clock.js` |
| `engine/tiles.js` | Zeichensatz des Kartenformats wie in Nebelakten (`weltThemen.js`), auf eigene Kacheln abgebildet |
| `engine/WeltSzene.js`, `engine/Einwohner.js` | neu geschrieben nach dem Muster von WorldScene/Roamers |
| `engine/platzhalter.js` | neu: stilneutrale Platzhalter (Stil noch offen, evtl. kein Pixel) |

## Kartenformat

JSON mit `rows` (Textraster, ein Zeichen = eine Kachel, Legende in `engine/tiles.js` `LEGENDE`), `spawns`,
`ambient` (`night`, `fog`), optional `lights` und `einwohner` (`tag`/`nacht`: Kachel, an der die Person steht).
`pruefeKarte()` prüft Zeilenlängen, Zeichen und Spawns; `tests/welt-karte.test.js` prüft alle Karten.

Grafik tauschen: nur `engine/platzhalter.js` ersetzen (Texturschlüssel `tiles`, Figurenblätter 4x4, `lampe`, `light`, `glow`, `fog_a`, `fog_b`).
