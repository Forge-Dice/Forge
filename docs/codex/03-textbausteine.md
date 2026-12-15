# Auftrag 03: die gemeinsame Textbank

Ziel: so viele gute Textbausteine, dass sich nach Dutzenden Runs nichts wiederholt. Masse ja, aber jede Zeile muss ein Satz sein, den eine echte Person in Hagsend so sagen würde. Dieser Auftrag ist lang. Du arbeitest ihn in einer Schleife ab und hörst erst auf, wenn das Endziel erreicht ist.

Der Auftrag hängt nicht von 01 und 02 ab: Die Bank gehört allen Personen.

## Vorbereitung

1. `AGENTS.md`, Abschnitt „Vor jedem Auftrag“ (neuester Stand, Zweig `codex/stimmen` von `origin/main`). Wenn der Zweig `codex/stimmen` schon existiert, mach dort weiter statt neu anzufangen.
2. Lies `docs/codex/regeln.md` (vor allem „Lehren aus der Probe“) und `docs/codex/bausteinformat.md` ganz.
3. Lies `content/stimmen/basis/` und `content/stimmen/probe/` als Muster. Lies mindestens 10 Personen in `content/dorf/hagsend/personen/`, um die Stimmen des Dorfes zu kennen.

## Die Schleife

Wiederhole, bis das Endziel erreicht ist:

1. `npm run check:stimmen` (in Stufe 2 mit `-- --target 150`). Es zeigt die dünnsten Zellen (Anlass · Gefühl · Haltung).
2. Nimm dir 5 bis 10 der dünnsten Zellen vor. Schreib pro Zelle 20 bis 60 neue Bausteine. Datei: `content/stimmen/<occasion>/<feeling>.jsonl`, höchstens 5000 Zeilen pro Datei, danach `<feeling>-2.jsonl`. IDs fortlaufend weiterzählen, vorher die höchste vorhandene Nummer suchen.
3. `npm run check:stimmen`: alle FEHLER beheben, NEAR_DUPLICATE-Hinweise abbauen (umschreiben, nicht löschen).
4. Committen („Stimmen: whereabouts/fear, 420 Bausteine“), pushen.
5. Weiter bei 1. Merk dir nichts im Kopf, was nicht in den Dateien steht: Nach einer Unterbrechung zeigt dir Schritt 1, wo du stehst.

## Stufen

1. **Stufe 1:** jede Zelle mindestens 40 (`check:stimmen` meldet 0 dünne Zellen). Etwa 13.000 Bausteine.
2. **Stufe 2:** jede Zelle mindestens 150 (`-- --target 150`). Etwa 48.000.
3. **Stufe 3:** Breite statt Tiefe, bis insgesamt weit über 100.000:
   - Sätze mit Pronomen fürs Opfer, jeweils mit `victimForm` (f, m, n, pl).
   - eigene Sätze für Tiere, Dinge und Orte als Opfer (`victimKind`), vor allem bei `about_victim`, `greeting`, `heartpiece_lost`.
   - mehr Sätze mit `temperament`-Filter, damit hart, weich, kalt, verschlagen und wahnhaft verschieden klingen.
   - genug Sätze mit `flirt`, `crude`, `threat`, `laugh`, `money`, `gossip`, `occult`, `religious`, `child` (Sprecher unter 16), `old` (über 70).

**Endziel:** Stufe 3 abgeschlossen, über 100.000 Bausteine, keine FEHLER. Erst dann hörst du auf.

## Abwechslung erzwingen

Masse ohne Abwechslung ist wertlos. Pro Zelle unterscheiden sich die Sätze in:

- **Länge:** von zwei Wörtern („Nein. Raus.“) bis zu drei Sätzen. Viele kurze, die meisten Leute reden nicht viel.
- **Bild:** Moor, Torf, Nebel, Bahn, Mühle, Friedhof, Kirche, Gin, Vieh, Wetter, Körper, Geld, Werkzeug. Nicht jeder Satz braucht das Moor.
- **Satzbau:** Frage zurück, Befehl, halber Satz, Aufzählung, Sprichwort, das es nicht gibt, Beleidigung, Schweigen mit einem Wort.
- **Haltung im Ton:** Eine Lüge klingt zu glatt, zu schnell oder zu genau. Ausweichen redet über etwas anderes. Verweigern ist kurz. Umdrehen zeigt auf {Verdaechtiger} oder den Ermittler.

„Frag {Zeuge}, der war dabei“ und „Frag doch {Zeuge}, die war auch da“ sind derselbe Satz. Schreib so etwas nicht.

## Die Regel, die nie bricht

Keine Fakten über den Fall im Text, nur über Platzhalter (siehe `bausteinformat.md`). Keine Waffen, Wunden, Uhrzeiten, Orte oder Namen, die nicht aus einem Platzhalter kommen.

## Abschluss

Endziel erreicht: committen, pushen, und eine Notiz in `docs/codex/stimmen-notiz.md`, wie viele Zeilen es sind und welche Zellen dir schwer fielen.
