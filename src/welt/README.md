# Weltkarte (Hagsend)

Begehbare Karte für Hagsend: Phaser 3 + Vite, eigene Seite neben dem Fall-Tester (Pages: `/welt/`).
Fall-Logik, Verhör und Textbank kommen unverändert aus `src/village`; auf der Karte lässt sich
ein ganzer Run spielen, vom ersten Fall bis zur Neumondnacht.

- `npm run welt`: lokal starten. `npm run build:welt`: nach `dist/welt` bauen.
- URL-Parameter: der Spielstand (siehe unten), dazu `?debug` (Kollisionen zeigen), `?ohneIntro`.
- Tasten: E/Leertaste ansprechen, Türen davor nach oben laufen oder antippen, B Notizbuch, M ganze Karte, Esc schließen.

## Dorfkonzept (`dorf/`)

- Inhalt: `content/dorf/hagsend/orte.json` (Format `docs/codex/ortsformat.md`, Codex-Auftrag `docs/codex/05-orte.md`):
  Gebiete im Raster bis 4x3, Orte (Häuser nach Art und Größe, Flächen: Platz, Friedhof, Anleger, Feld, Torfstich),
  für jede Person Zuhause, Arbeit und Tagesablauf. Prüfen: `npm run check:orte` (`dorf/pruefen.js`).
- `konzept.js`: Format, Prüfung (`pruefeKonzept`), feste Orte für die Fälle, Start-Konzept aus Regeln (`konzeptAusRegeln`).
- `karte.js` baut daraus die Karte: Straßenring je Gebiet, Flächen zuerst, dann Häuserzeilen; wird es zu eng,
  wächst nur die Spalte oder Zeile dieses Gebiets. So bleibt das Dorf dicht. `plan.js` hält die Regeln (Wohnort -> Gebiet, Beruf -> Arbeit) für das Start-Konzept und die Innenräume.
- Jedes Gebäude ist betretbar: `innenraum()` erzeugt den Raum nach Art (Taverne, Kirche, Wache, Werkstatt ...).
- `tagesplan.js`: Morgen, Tag, Abend, Nacht je Person aus `orte.json` (Haus, Fläche oder draußen im Gebiet).
- Start-Area: Kutschenhalt vor der Wachstube, dort wartet der Wachtmeister mit dem ersten Fall.
- `faelle.js`: legt einen Fall auf die Karte: Tatort, Suchorte der Fall-Logik (`evidence.places`) und Leiche (in der
  Leichenhalle) bekommen je ein Haus oder eine Kachel.
- Vite-Plugin `virtual:hagsend`: das Dorfregister wie `src/village/hagsend.ts` es lädt.
- Vite-Plugin `dateien`: ersetzt `node:fs` im Bündel, damit `ermittler.ts` seine Zeilen auch im Browser hat.
- `gespraech.js`: lädt die Textbank (`content/stimmen`, als `stimmen.json` neben der Seite) und gibt Unbeteiligten
  Grüße, ohne den Spielstand zu verändern.
- Konsole/Tests: `window.__hagsend` (`welt`, `tafel`, `run`, `dorf`).

## Ein Run auf der Karte

- `sitzung.js`: ein Fall des Runs. Spielstand ist wie im Fall-Tester je Fall eine Liste von Handlungen in der URL
  (`seed`, `fall`, `l1`–`l5`, `offen`, `rang`, `rivale`), derselbe Link geht in beiden. Jede Handlung läuft durch
  `deskStep` (`src/village/akte.ts`); jeder Fall wird mit den Folgen der früheren besetzt (`playCase`).
- Was gerade möglich ist, sagt `src/village/angebot.ts` für Karte und Tester; das Finale kommt aus `finale.ts`.
  Neue Handlungen also dort anbieten, nicht in `tafel.js` nachbauen.
- `tafel.js`: Gespräch, Suchort, Markt, Notizbuch, Urteil und Neumondnacht als HTML über der Karte.
- `speicher.js`: letzter Run der Karte im Browser; Chronik, Rang und Markierungen teilt sie mit dem Tester.
- Die Uhr des Falls führt. Laufen kostet keine Zeit; Licht und Tagespläne folgen der Fall-Uhr nach jeder Handlung.
- Bildschärfe: `VIEW` (`engine/WeltSzene.js`) ist der Ausschnitt in Welteinheiten, `VIEW.r` die Bildpunkte je Einheit; die
  Kamera zoomt um `r`. Dinge mit `scrollFactor(0)` beginnen deshalb bei `bildEcke()`, nicht bei 0,0. Ruckelt es, wird das
  Bild einmal gröber (`main.js`).
- `echo.js`: was der Run im Dorf hinterlässt, abgeleitet aus dem Spielstand und ohne ihn zu ändern: Gräber, Galgen,
  Tücher und Bretter an Türen, Trauernde am Grab, Fackeln auf dem Markt, wer abends daheim bleibt, Gemurmel im
  Vorbeigehen, der Rivale als Figur. Ob ein Urteil gestimmt hat, darf hier nie sichtbar werden.
- Wer noch von niemandem genannt wurde, grüßt nur. Tote, Verbannte und Geflohene laufen nicht mehr herum.

## Was aus Nebelakten stammt

Nur Engine-Code, keine Grafik und keine Karten (Seb 2026-12-16):

| Datei | Herkunft |
|---|---|
| `engine/Lighting.js` | Nebelakten `src/world/Lighting.js`; die Dunkelheit wird hier mit dem Bild multipliziert |
| `engine/lichtPlan.js` | Nebelakten `src/world/lichtPlan.js` (Tag/Nacht/Dämmerung/Wetter-Licht) |
| `engine/TapMove.js` | Nebelakten `src/world/TapMove.js` (Tippen/Ziehen zum Laufen, Wegsuche) |
| `engine/clock.js` | Tag/Nacht-Teil von Nebelakten `src/core/Clock.js` |
| `engine/tiles.js` | Zeichensatz des Kartenformats wie in Nebelakten (`weltThemen.js`), auf eigene Kacheln abgebildet |
| `engine/WeltSzene.js`, `engine/Einwohner.js` | neu geschrieben nach dem Muster von WorldScene/Roamers |
| `dorf/*` | neu |
| `engine/kacheln.js`, `engine/bilder.js`, `engine/Gelaende.js`, `bilder/*` | neu |

## Kartenformat

JSON mit `rows` (Textraster, ein Zeichen = eine Kachel, Legende in `engine/tiles.js` `LEGENDE`), `spawns`,
`ambient` (`night`, `fog`). `pruefeKarte()` prüft Zeilenlängen, Zeichen und Spawns; `tests/welt-karte.test.js` prüft
Dorfkarte, alle Innenräume, Erreichbarkeit jeder Tür und jedes Tagesplan-Orts.

## Grafik (`bilder/`)

Stil „Gemalt“ (Gouache), von Seb am 27.12.2026 aus drei Proben gewählt. Es gibt keine Bilddateien im Repo: Alles wird
beim Bauen in Node mit Pinselstrichen gemalt (`@napi-rs/canvas`), deterministisch aus Karte, Orten und Personen.

- `pinsel.js` Striche, Flächen, Schatten, Farben; `masse.js` alle Maße, auch für den Browser.
- `boden.js` Boden in Stücken von 16x16 Kacheln; `haus.js` jedes Haus nach Art und Id, dazu ein zweites Bild mit den
  erleuchteten Fenstern; `figur.js` jede Person nach Beruf, Alter, Geschlecht und Lager; `innen.js` jeder Innenraum;
  `dinge.js` Bäume, Laternen, Galgen, Marktstand, Gräber auf einem Bogen.
- `malen.js` kennt alle Bildnamen, `werk.js` ist das Vite-Plugin. `build:welt` malt rund 550 Bilder auf allen Kernen
  (etwa anderthalb Minuten, danach aus `node_modules/.cache/welt-bilder`), `npm run welt` malt jedes Bild auf Anfrage.
  `fassung()` hängt an jeder Bildadresse, damit nach einer Änderung kein altes Bild erscheint.
- Im Browser lädt `engine/bilder.js` die Bilder; `engine/Gelaende.js` hält nur, was nah an der Kamera ist. Das Textraster
  bleibt unsichtbar und regelt, wo man laufen kann. Häuser sind höher als ihr Grundriss; steht man dahinter, werden sie
  durchscheinend.
- Nacht: `stimmung()` in `engine/WeltSzene.js`.
