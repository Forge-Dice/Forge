# Auftrag 11: Ganze Gespräche lesen, glätten, fünf Pakete abliefern (GPT Work)

Seb will **flüssige Gespräche**: jede Zeile antwortet auf die davor. Bisher hat jeder Auftrag einzelne Zeilen geprüft. Jetzt liest du die Gespräche so, wie ein Spieler sie im Spiel liest, von der Begrüßung bis zum Abschied, und reparierst die Zeilen, an denen es holpert. Am Ende lieferst du **fünf Pakete**: fünf ganze Fälle mit allen Gesprächen, die Seb am Stück liest.

Alles aus `regeln.md` und `bausteinformat.md` gilt. Zweig `codex/gespraeche` von `origin/main`.

## Das Werkzeug

```
npm run probe:gespraech -- 1-40 gespraeche 1     # Seeds 1 bis 40, jeweils Fall 1
npm run probe:gespraech -- 7-7 gespraeche 3      # nur Seed 7, Fall 3
```

Es spielt einen Fall so, wie ein Mensch redet: Brack spricht bis zu sechs Leute an, wählt einen Ton, fragt nach dem Aufenthalt, dem Opfer, dem Verdacht, nach einer anderen Person und manchmal nach dem Geheimnis. Weicht jemand aus, hakt er nach. Auf Gegenfragen antwortet er, ab und zu geht er mit einem Einwurf auf den Ton ein, und hat er ein Druckmittel, hält er es vor. Jeder Fall wird eine Datei `gespraeche/seed-<n>-fall-<k>.md`: abwechselnd **Brack** und die Person, dazwischen in kleiner Schrift, was im Spiel passiert (Geduld, Notizbuch, Druckmittel). Oben steht, welche Züge vorkamen, und der Befehl zum Nachspielen. Gleicher Seed, gleiche Mitschrift.

Der Ordner `gespraeche/` ist Arbeitsmaterial, nicht committen.

## Teil A: Lesen und reparieren

1. Erzeuge Fall 1 für die Seeds 1 bis 40 und Fall 2 bis 5 für die Seeds 1 bis 10.
2. Lies jedes Gespräch **laut, als Dialog**. Ein Fehler ist jede Stelle, an der ein Mensch stutzen würde:
   - **Antwort passt nicht zur Frage** („Was behältst du für dich?“ → „Als ich hinkam, hing schon bloß noch seine Mütze am Geländer.“).
   - **Antwort passt nicht zum Ton davor**: Brack eröffnet mitfühlend, die Person blafft wie auf eine Beleidigung; Brack bedankt sich, die Person antwortet, als hätte er ihr geschmeichelt.
   - **Zeile hängt an nichts**: sie verweist auf etwas, das im Gespräch nicht vorkam (eine Probe, ein Haus, eine Meldung, ein Kollege).
   - **Widerspruch**: das Opfer sagt, wo es zur Tatzeit war; jemand nennt eine Uhrzeit auf die Minute, wie ein Protokoll; zwei Zeilen derselben Person widersprechen sich ohne Grund.
   - **Wiederholung**: dieselbe Wendung, dasselbe Bild, dieselbe Anrede mehrmals in einem Gespräch.
   - **Schwulst**: Rätselsätze und Bilder, die niemand so sagt (siehe Auftrag 08, Klartext).
3. Finde die Zeile in `content/` (`grep -rn "Teil des Satzes" content/`) und schreib sie um, sodass sie in **jedem** Gespräch passt, in dem sie vorkommen kann, nicht nur in diesem. Passt eine Zeile nur in einen engen Fall, ist sie zu speziell: allgemeiner machen oder löschen. Löschen ist erlaubt, solange `check:stimmen` grün bleibt.
4. Erzeuge danach dieselben Seeds neu und lies die reparierten Stellen noch einmal. Die neue Zeile kann jetzt an anderer Stelle stehen; auch dort muss sie passen.
5. Arbeite in Stapeln von je 10 Fällen: lesen, reparieren, prüfen (siehe unten), committen, pushen.

Ziel: In den 80 Fällen von Schritt 1 bleibt pro Gespräch **höchstens eine** Stelle, an der man stutzt, und keine, die nach Unsinn klingt.

## Teil B: Fünf Pakete für Seb (`docs/codex/gespraeche/paket-1.md` bis `paket-5.md`)

Wenn Teil A fertig ist, wähle fünf Fälle aus, die du **noch nicht** gelesen hast (Seeds ab 101), damit Seb sieht, wie das Spiel bei einem frischen Seed klingt, nicht bei einem, auf den du hin geschrieben hast.

- Ein Paket ist **die unveränderte Ausgabe** des Werkzeugs für einen Fall. Kopier die Datei, ändere keine Zeile darin. Seb spielt den Befehl nach, und die Datei muss gleich herauskommen.
- Die fünf zusammen sollen verschieden sein: mindestens drei verschiedene Fallnummern (1 bis 5), verschiedene Gefühle, mindestens einmal eine beantwortete Gegenfrage, ein Druckmittel und ein Nachhaken (steht oben bei „Züge“).
- **Unter** die Ausgabe hängst du einen Abschnitt `## Einschätzung` an: drei bis sechs Sätze, wie flüssig der Fall sich liest, und die zwei, drei Stellen, die noch holpern, als Zitat mit dem Grund. Ehrlich, nichts schönreden. Diese Einschätzung ist das Einzige, was du in die Datei schreibst.
- Wähl die fünf nicht danach aus, welche am besten klingen. Nimm die Seeds 101 bis 120, Fall 1 bis 5 reihum, und such darunter fünf, die die Bedingungen oben erfüllen.

## Prüfen (nach jedem Stapel, alles grün)

```
npm run check:stimmen
npm run check:dorf
npx vitest run tests/village-gespraech.test.ts tests/village-interrogation.test.ts tests/village-investigation.test.ts
```

Zum Schluss einmal `npx vitest run` ganz. Und für jedes Paket: `npm run probe:gespraech -- <seed>-<seed> /tmp/nach <fall>` und vergleichen, dass die Datei bis zur Einschätzung gleich ist.

## Abschlussnotiz (`docs/codex/gespraeche-notiz.md`)

- Wie viele Zeilen du geändert oder gelöscht hast, nach Datei.
- Die häufigsten Fehlerarten mit je zwei Beispielen vorher/nachher.
- **Was du mit Text nicht lösen konntest**, weil die Engine die falsche Zeile wählt (zum Beispiel: eine Reaktion wird für jedes Temperament gleich gewählt, eine Antwort passt nur, wenn die Frage davor eine bestimmte war). Das ist für Claude, der die Engine baut, das Wichtigste an der Notiz. Je Punkt ein Zitat aus einer Mitschrift mit Seed und Fall.

## Grenzen

Nur `content/stimmen/**`, `content/dorf/hagsend/spuren.json`, `docs/codex/gespraeche/` und die Notiz. Nichts unter `src/` und `tests/`, keine Personendateien.
