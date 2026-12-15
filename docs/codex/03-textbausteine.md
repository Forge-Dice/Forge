# Auftrag 03: die gemeinsame Textbank

Ziel: so viele gute Textbausteine, dass sich nach Dutzenden Runs nichts wiederholt. Mindestens 40 pro Zelle, Ziel weit über 100.000 Zeilen. Masse ja, aber jede Zeile muss ein Satz sein, den eine echte Person in Hagsend so sagen würde.

## Vorbereitung

1. Lies `AGENTS.md`, `docs/codex/regeln.md`, `docs/codex/bausteinformat.md`.
2. Lies `content/stimmen/basis/grundbank.jsonl` und, falls vorhanden, `content/stimmen/probe/` als Muster und die Personen in `content/dorf/hagsend/personen/`, um ein Gefühl für die Stimmen zu bekommen.
3. Zweig `codex/stimmen`.

## Vorgehen

1. `npm run check:stimmen` zeigt die dünnsten Zellen (Anlass · Gefühl · Haltung).
2. Schreib einen Stapel von etwa 500 bis 2000 Bausteinen für die dünnsten Zellen. Dateien: `content/stimmen/<occasion>/<feeling>.jsonl`, höchstens 5000 Zeilen pro Datei.
3. `npm run check:stimmen`, alle FEHLER beheben (vor allem doppelte Texte).
4. Committen, pushen, wieder bei 1 anfangen.

Wenn alle Zellen 40 erreicht haben, prüf mit `npm run check:stimmen -- --target 150` und mach weiter.

## Abwechslung erzwingen

Masse ohne Abwechslung ist wertlos. Pro Zelle soll es Sätze geben, die sich unterscheiden in:

- **Länge:** von zwei Wörtern („Nein. Raus.“) bis zu drei Sätzen.
- **Temperament:** mindestens ein Drittel mit `temperament`-Filter. Eine harte Person lügt anders als eine verschlagene.
- **Bild:** Moor, Torf, Nebel, Bahn, Mühle, Friedhof, Kirche, Gin, Tiere, Wetter, Körper, Geld. Nicht jeder Satz braucht das Moor.
- **Satzbau:** Frage zurück, Befehl, halber Satz, Aufzählung, Sprichwort, das es nicht gibt.
- **Opferart:** bei `about_victim`, `greeting` und `heartpiece_lost` eigene Sätze mit `victimKind` für Tiere, Gegenstände und Orte.
- **Tags:** genug Sätze mit `flirt`, `crude`, `threat`, `laugh`, `money`, `gossip`, `occult`, `religious`, damit Personen mit verbotenen Tags trotzdem genug Auswahl haben. Einige mit `child` (Sprecher unter 16) und `old` (über 70).

Schreib nicht dieselbe Idee mit ausgetauschten Wörtern. „Frag {Zeuge}, der war dabei“ und „Frag doch {Zeuge}, die war auch da“ sind derselbe Satz.

## Die Regel, die nie bricht

Keine Fakten über den Fall im Text, nur über Platzhalter (siehe `bausteinformat.md`). Lügen sind Behauptungen, die wie Wahrheit klingen sollen, also nicht „ich lüge jetzt“ andeuten, aber gern zu glatt, zu schnell oder zu genau.

## Abschluss

Keine FEHLER, alle Zellen mindestens 40. Committen, pushen, und eine kurze Notiz in `docs/codex/stimmen-notiz.md`, wie viele Zeilen es sind und welche Zellen dir schwer fielen.
