# Auftrag 05: Hagsend als lebendiges Dorf

Ziel: `content/dorf/hagsend/orte.json` so ausbauen, dass Hagsend ein echtes Dorf ist. Jede der 200 Personen hat ein Zuhause, wer ein Handwerk hat, hat eine Werkstatt oder einen Laden, und der Tag hat einen Rhythmus: morgens Markt und Arbeit, abends Taverne und Kirche, nachts nur die, die nachts unterwegs sein müssen. Die Weltkarte (`/welt/`) baut sich aus dieser Datei; was du hier schreibst, kann man danach ablaufen und betreten.

Voraussetzung: alle Personen liegen auf `main` (`npm run check:dorf` ohne FEHLER). Wenn nicht, brich ab und sag es.

## Vorbereitung

1. `AGENTS.md`, Abschnitt „Vor jedem Auftrag“ (neuester Stand, Zweig `codex/orte` von `origin/main`).
2. Lies `docs/codex/regeln.md` und `docs/codex/ortsformat.md` ganz.
3. Lies das jetzige `orte.json`. Es ist ein Start-Konzept, aus Regeln erzeugt: Wahrzeichen, ein Haus pro Wohnort-Text, Tagespläne nach Beruf. Keine Beschreibungen, viele Häuser heißen nach einem halben Satz. Es ist Rohmaterial, kein Vorbild.
4. Lies von allen Personen in `content/dorf/hagsend/personen/` mindestens `name`, `age`, `trade`, `home`, `faction`, `bonds`, `quirks`. Die Liste der Berufe und Wohnorte ist dein Bauplan.

## Was ein echtes Dorf braucht

- **Handwerk und Läden.** Jeder Beruf, der eine Werkstatt oder einen Laden braucht, bekommt einen Ort: Fleischerei, Schusterei, Bäckerei, Krämer, Apotheke, Gerberei (stinkt, liegt am Rand und am Wasser), Töpferei, Glaserei, Kürschnerei, Buchbinderei, Korbmacherei, Pfeifenmacher, Schildermaler, Wachsbildnerin, Sargtischler, Schmiede, Brauhaus, Fischhändlerin ... Such in den Berufen nach allem, was eine Werkbank, einen Ofen oder einen Ladentisch braucht. Kleine Handwerker arbeiten auch zu Hause (dann ist das Wohnhaus die Arbeit, `arbeit` gleich `zuhause`), aber das Dorf braucht sichtbar mindestens 10 Werkstätten und 6 Läden.
- **Mitte.** Kirche, Markt (Platz mit Brunnen), Taverne, Wachstube, Schule, Post, Arzt, Armenhaus. Der Markt hat morgens und tagsüber Leute, abends ist die Taverne voll.
- **Ein Hafen.** Hagsend liegt am Moor und am Mühlbach: Torfkähne, Aalfänger, Perlenfischerin, Fischhändlerin, Fischer im Ruhestand. Bau einen kleinen Hafen mit `anleger`, dazu was ein Hafen hat (Fischmarkt, Netzschuppen, Bootsbauer oder Kahnflicker, eine Hafenkneipe, wenn es passt). Er darf ein eigenes Gebiet in Spalte 3 sein oder am Moorrand oder an der Mühle liegen. Erfinde, warum es ihn in einem Moordorf gibt (Kanal zum Fluss, Torfverschiffung, seit der Zug weg ist der einzige Weg nach draußen).
- **Draußen.** Friedhof neben der Kirche, Torfstich am Moorrand, Felder bei den Höfen (`feld`), wo sinnvoll ein Viehmarkt oder Dorfanger (`platz`).
- **Wohnen.** Jede Person hat ein Zuhause, das zu ihrem `home`-Text passt. Familien wohnen zusammen, Knechte und Mägde auf dem Hof, Gesellen über der Werkstatt, Arme im Armenhaus, Moorleute in Hütten. Wenn zwei `home`-Texte offensichtlich dasselbe Haus meinen, mach ein Haus daraus. Ein Haus darf leer stehen, wenn die Beschreibung sagt, warum (die Witwe ist weg, es spukt, der Zug).
- **Orte erzählen.** Jede Beschreibung ist konkret und im Ton von `regeln.md`: was man riecht, was kaputt ist, was nicht stimmt. Die `details` taugen für Fälle: ein loses Dielenbrett, ein Hund, der nur Fremde beißt, ein Schuldbuch unter dem Ladentisch, eine Hintertür zum Moor.
- **Tagesablauf.** Jede Person hat einen eigenen Rhythmus, nicht alle dasselbe. Der Bäcker ist morgens früh in der Backstube, die Wirtin nachts in der Taverne, der Nachtwächter nachts `draussen:kern`, Hirten tagsüber draußen im Umland, Kirchspiel abends öfter in der Kirche, Säufer abends in der Taverne. Kinder: tagsüber Schule oder draußen, nachts zu Hause. Wer laut seinen Eigenheiten nachts herumschleicht, darf das (das ist für Fälle sogar gut), aber nicht mehr als 15 Personen nachts außer Haus.
- **Lager und Feindschaften.** Die vier Lager (`dorf.json`) prägen die Gebiete: Bahnleute beim Bahnhof, Moorleute am Moorrand, Mühle an der Mühle, Kirchspiel um die Kirche. Feinde wohnen gern Tür an Tür. Wer ein Geheimnis hat, hat vielleicht einen Ort dafür (Schuppen, Hinterzimmer): das darf in `details` stehen.

## Grenzen

- Du änderst nur `content/dorf/hagsend/orte.json`. Personendateien, `dorf.json`, `src/`, `tests/` fasst du nicht an. Passt der `home`-Text einer Person gar nicht zum Dorf, schreib es in die Notiz.
- Die festen Orte (`ortsformat.md`, Abschnitt Pflicht) bleiben mit genau diesen ids.
- Höchstens 12 Gebiete (Raster 4x3), pro Gebiet nicht mehr als etwa 20 Gebäude und 3 Flächen. Wird ein Gebiet zu voll, sagt `check:orte` es; verteil dann um oder mach Häuser kleiner.
- Keine Orte, Namen oder Geschichten aus Nebelakten (`docs/codex/nebelakten-namen.txt`), keine echten Orte.

## Vorgehen in Stapeln

1. Erst die Gebiete und alle Nicht-Wohnorte (Läden, Werkstätten, Hafen, Flächen) mit Beschreibung. `npm run check:orte`, committen.
2. Dann die Wohnhäuser gebietsweise: Häuser zusammenlegen, benennen, beschreiben, Bewohner zuordnen. Nach jedem Gebiet `npm run check:orte`, committen, pushen.
3. Zum Schluss alle Tagespläne durchgehen, Person für Person.

`check:orte` endet mit Exit-Code 1, solange es FEHLER gibt. Es prüft auch, ob alles auf die Karte passt, jede Tür erreichbar ist und die Fälle von 20 Runs ihre Tatorte finden. Hinweise (fehlende Beschreibung, leeres Haus) sollen am Ende fast alle weg sein. `npm run check:dorf` muss weiter grün sein.

## Abschluss

`npm run check:orte` und `npm run check:dorf` ohne FEHLER, committen, pushen auf `codex/orte`. Eine Notiz in `docs/codex/orte-notiz.md`: welche Gebiete es gibt und warum sie so liegen, der Hafen in drei Sätzen, welche Orte die besten Tatorte abgeben, welche `home`-Texte nicht passten.
