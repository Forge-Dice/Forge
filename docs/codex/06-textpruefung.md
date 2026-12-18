# Auftrag 06: Textlogik im Verhör prüfen und reparieren (GPT Work)

Seb hat im Fall-Tester Antworten gefunden, die nicht zur Frage passen. Die Engine ist seit PR 64/65 überarbeitet: Haltungen je Frage, Gegenfragen, auf die man antworten kann, Abschiedssatz als eigene Blase. Jetzt kommt der Text dran. Du spielst viele Verhöre automatisch durch, liest die Antworten wie ein Spieler und reparierst die Bausteine, die nicht passen.

Alles aus `bausteinformat.md` (besonders der Abschnitt **„Was eine Antwort sein muss“**) und `regeln.md` gilt.

## Zweig und Ablauf

- Zweig `codex/textpruefung` von `origin/main`.
- `npm ci`, dann `npm run probe:verhoer -- 1-40 verhoer-probe.jsonl`. Jede Zeile ist ein Wechsel: wer, welches Gefühl, welche Frage (`greeting`, `whereabouts`, `about_victim`, `suspicion`, `own_secret` oder „Was hältst du von X?“), ob nachgehakt wurde (`again`), Haltung (`stance`), `blockId`, die Antwort, ein eventueller Abschiedssatz und Hinweise (`issues`). Die Datei nicht committen.
- Arbeite in Stapeln (siehe unten). Nach jedem Stapel `npm run check:stimmen` (0 Fehler) und `npx vitest run tests/village-interrogation.test.ts tests/village-run.test.ts` (grün), committen und pushen.
- Am Ende `docs/codex/textpruefung-bericht.md`: was du gefunden hast (mit Beispielen aus der Probe), was du geändert hast (Zahlen je Stapel), was offen bleibt.

## Was du prüfst (für jede Antwort)

1. **Passt die Antwort zur Frage?** Auf „Was hältst du von X?“ muss bei `truth`/`lie` eine Meinung über X kommen (mag ich, trau ich nicht, fleißig, faul …). Auf „Wo warst du?“ ein Ort oder eine Ausrede, auf „Über das Opfer“ etwas über das Opfer. Ein Satz, der nur den Namen nennt und dann über etwas anderes redet, ist keine Antwort.
2. **Sie/du:** Der Ermittler duzt alle, also duzen alle zurück. Jede Anrede mit „Sie“, „Ihnen“, „Ihr“ ist falsch.
3. **Gegenfragen** (`deflect` außer bei `suspicion`) sind echte Fragen an den Ermittler, die man beantworten kann, und enden mit „?“.
4. **Begrüßungen** (`greeting`) passen zum ersten Treffen mit einem Ermittler, der wegen eines Falls kommt. Keine Sätze, die ein Vorwissen oder eine Szene voraussetzen, die es nicht gibt („erleichtert mir die Festnahme“, „Sarg zum Übernachten“).
5. **Gefühl und Ton** passen zum Gefühl der Zeile und zur Person.

## Stapel

| Nr. | Was | Wie |
|---|---|---|
| 1 | **Sie → du** in `content/stimmen/figuren/*.jsonl` (Prüfung `FORMAL_ADDRESS` in `npm run check:stimmen` listet sie, rund 420 Zeilen) und in `standingLie.claim` der Personendateien `content/dorf/hagsend/personen/*.json` | umschreiben auf du, Ton und Inhalt behalten, Verbformen anpassen. Danach meldet `check:stimmen` kein `FORMAL_ADDRESS` mehr. |
| 2 | **`toward` taggen**: alle `about_person`-Zeilen mit `truth` und `lie` in `content/stimmen/about_person/*.jsonl` und in den Signatursätzen | `"toward":"warm"`, `"cold"` oder `"neutral"` danach, wie der Satz über {Person} spricht. Ein Satz, der keine Meinung über {Person} hat, bekommt kein `toward`, sondern Stapel 3. |
| 3 | **Keine Antwort, aber als Antwort markiert**: `truth`/`lie`-Zeilen aller Fragen, die die Frage nicht beantworten (aus der Probe und beim Taggen in Stapel 2 gefunden) | entweder Haltung auf `evade` ändern (der Satz ist gut, nur keine Antwort) oder umschreiben, sodass er antwortet. Neue Zeilen nur mit neuen ids. |
| 4 | **Signatursätze mit `stance` `*` zu Fragen** (Hinweis `SIGNATURE_ANY_STANCE`) | die passende Haltung eintragen. Weicht der Satz aus, `evade`. Sagt er etwas zur Frage, `truth`. |
| 5 | **Gegenfragen ohne „?“** bei `deflect` (außer `suspicion`) | umschreiben zur Frage oder Haltung `evade`. |
| 6 | **Begrüßungen** aus der Probe, die nicht zu einem ersten Treffen passen | umschreiben, im Ton der Person. |

Nichts löschen. Eine id bleibt, wenn du nur Haltung, `toward` oder den Text änderst.

## Grenzen

- Nur `content/stimmen/**`, `content/dorf/hagsend/personen/*.json` (nur `standingLie.claim`) und der Bericht. Keine Engine-Dateien unter `src/`.
- Ton und Grenzen aus `regeln.md`. Kinder: kein `flirt`, keine Gewaltschilderung.
- Wenn dir etwas an der Engine auffällt (eine Frage, auf die es keine passenden Antworten geben kann), schreib es in den Bericht, statt es zu umgehen.
