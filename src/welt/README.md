# Weltkarte (Hagsend)

Begehbare Karte für Hagsend: Phaser 3 + Vite, eigene Seite neben dem Fall-Tester (Pages: `/welt/`).
Fall-Logik, Verhör und Textbank kommen unverändert aus `src/village`; die Karte zeigt Fälle, Spuren und Gespräche.

- `npm run welt`: lokal starten. `npm run build:welt`: nach `dist/welt` bauen.
- URL-Parameter: `?zeit=400` (Startzeit in Sekunden, ab 300 ist Nacht), `?debug` (Kollisionen zeigen), `?ohneIntro`.
- Tasten: E/Leertaste ansprechen, Türen davor nach oben laufen oder antippen, M ganze Karte, N vorspulen.

## Dorfkonzept (`dorf/`)

- Inhalt: `content/dorf/hagsend/orte.json` (Format `docs/codex/ortsformat.md`, Codex-Auftrag `docs/codex/05-orte.md`):
  Gebiete im Raster bis 4x3, Orte (Häuser nach Art und Größe, Flächen: Platz, Friedhof, Anleger, Feld, Torfstich),
  für jede Person Zuhause, Arbeit und Tagesablauf. Prüfen: `npm run check:orte` (`dorf/pruefen.js`).
- `konzept.js`: Format, Prüfung (`pruefeKonzept`), feste Orte für die Fälle, Start-Konzept aus Regeln (`konzeptAusRegeln`).
- `karte.js` baut daraus die Karte: Straßenring je Gebiet, Flächen zuerst, dann Häuserzeilen; wird es zu eng, wachsen
  alle Zellen. `plan.js` hält die Regeln (Wohnort -> Gebiet, Beruf -> Arbeit) für das Start-Konzept und die Innenräume.
- Jedes Gebäude ist betretbar: `innenraum()` erzeugt den Raum nach Art (Taverne, Kirche, Wache, Werkstatt ...).
- `tagesplan.js`: Morgen, Tag, Abend, Nacht je Person aus `orte.json` (Haus, Fläche oder draußen im Gebiet).
- Start-Area: Kutschenhalt vor der Wachstube, dort wartet der Wachtmeister mit dem ersten Fall.
- `faelle.js`: derselbe Run wie im Fall-Tester (`?seed=`, `?fall=`; ohne Seed wird gewürfelt). Fall-Logik unverändert aus
  `src/village` (Casting, Spuren); Tatort und jede Spur bekommen einen Ort auf der Karte (Mordfundorte, Wohnhäuser,
  Taverne, Mühle/Schuldbuch, Kirche/Kirchenbuch, Leichenhalle/Totennacht, Weg zum Tatort). Tote und Verschwundene
  laufen nicht mehr herum; die Leiche liegt am Tatort. Der Wachtmeister gibt den Fall, mit Link zum Tester.
- Vite-Plugin `virtual:hagsend`: das Dorfregister wie `src/village/hagsend.ts` es lädt.
- `gespraech.js`: Ansprechen öffnet ein Gespräch. Wer zum Fall gehört, wird mit der Verhör-Engine des Fall-Testers befragt
  (dieselben Antworten, Geduld, Nachhaken mit neuen Worten, „Was hältst du von …?“ über bekannte Namen, Druckmittel).
  Alle anderen grüßen mit einem Satz aus der Textbank, jedes Mal einem anderen. Die Textbank (`content/stimmen`) liegt als
  `stimmen.json` neben der Seite (Vite-Plugin `stimmen`, ~29 MB, gzip ~4,7 MB) und wird beim ersten Ansprechen geladen.
- Konsole/Tests: `window.__hagsend` (`ui`, `fall`, `dorf`).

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
| `dorf/*` | neu |
| `engine/platzhalter.js` | neu: stilneutrale Platzhalter (Stil noch offen, evtl. kein Pixel) |

## Kartenformat

JSON mit `rows` (Textraster, ein Zeichen = eine Kachel, Legende in `engine/tiles.js` `LEGENDE`), `spawns`,
`ambient` (`night`, `fog`). `pruefeKarte()` prüft Zeilenlängen, Zeichen und Spawns; `tests/welt-karte.test.js` prüft
Dorfkarte, alle Innenräume, Erreichbarkeit jeder Tür und jedes Tagesplan-Orts.

Grafik tauschen: nur `engine/platzhalter.js` ersetzen (Texturschlüssel `tiles`, Figurenblätter 4x4, `lampe`, `light`, `glow`, `fog_a`, `fog_b`).
