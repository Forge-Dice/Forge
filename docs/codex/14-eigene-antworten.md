# Auftrag 14: Eigene Antworten für alle 200

Die meisten Personen haben zu jeder Frage **eine einzige eigene Antwort**: 200 Sätze für „Wer war's?“, 251 für „Wo warst du?“, 175 für „Was weißt du über das Opfer?“. Das Spiel nimmt in der Hälfte der Fälle die eigene Stimme. Mit einem Satz heißt das: Dieselbe Person sagt in jedem Run denselben Satz, und in der anderen Hälfte klingt sie nach der allgemeinen Bank, also nach niemandem. Seb will ehrliche, flüssige und **abwechslungsreiche** Gespräche. Das hier ist der größte Hebel dafür.

Du schreibst für **jede der 200 Personen rund 50 neue eigene Antworten** auf die vier Sachfragen. Das sind etwa 10.000 Zeilen. Lass dir Zeit, Qualität vor Tempo.

Alles aus `regeln.md` und `bausteinformat.md` gilt (du statt Sie, deutsche Anführungszeichen, nichts Modernes, keine 0815-Floskeln). Zweig `codex/antworten` von `origin/main`.

## Wohin

Eine neue Datei pro Person: `content/stimmen/antworten/<slug>.jsonl`. Ein Baustein pro Zeile, im Format von `bausteinformat.md`, immer mit `"villager":"villager:<slug>"`. IDs: `antwort.<slug>.<dreistellige Nummer>` (`antwort.abel-ackroyd.001`).

Die bestehenden Signatursätze in `content/stimmen/figuren/` fasst du **nicht** an, auch keine Begrüßungen; daran arbeitet gerade jemand anders. Lies sie aber, damit du die Stimme triffst und nichts wiederholst.

## Was pro Person

| Frage (`occasion`) | `stance` | Anzahl | Pflicht im Satz |
|---|---|---|---|
| `whereabouts` „Wo warst du?“ | `truth` | 6 | `{Ort}`, zwei davon auch `{Zeuge}`, eine `{Zeit}` |
| | `lie` | 6 | `{Ort}`, zwei davon `{Zeuge}` |
| | `evade` | 2 | bezieht sich auf die Frage, nennt keinen Ort |
| `about_victim` „Was weißt du über {Opfer}?“ | `truth` | 6 | `{Opfer}`; 4 mit `"victimKind":["human"]`, 2 für Tiere, Dinge, Orte |
| | `lie` | 3 | `{Opfer}`, `"victimKind":["human"]` |
| | `evade` | 2 | bezieht sich auf {Opfer} |
| `suspicion` „Wer war's?“ | `truth` | 5 | `{Verdaechtiger}` |
| | `lie` | 4 | `{Verdaechtiger}` |
| | `feign` | 2 | tut unwissend, ohne Namen |
| `about_person` „Was hältst du von {Person}?“ | `truth` | 8 | `{Person}`; je 3 mit `"toward":"warm"` und `"toward":"cold"`, 2 `"neutral"` |
| | `lie` | 4 | `{Person}`; 2 `warm`, 2 `cold` |
| | `evade` | 2 | bezieht sich auf {Person} |

Zusammen 50. `feeling`: das Gefühl, das man dem Satz anhört (siehe `bausteinformat.md`), oder `"*"`, wenn er zu jedem passt. Verteile die Gefühle so, wie es zum Temperament passt: `soft` eher `grief`/`fear`, `hard` eher `anger`, `cold` eher `indifference`/`greed`, `sly` eher `glee`/`greed`, `mad` eher `madness`. Aber nicht nur eins.

## Die wichtigste Regel: die Antwort steht im ersten Satz

Das Spiel kürzt jede wahre oder gelogene Antwort **nach dem Satz, in dem der Platzhalter steht** (`{Ort}`, `{Verdaechtiger}`, `{Person}`, `{Opfer}`), und hängt manchmal einen eigenen passenden Satz an. Was nach dem Platzhalter-Satz kommt, geht also meistens verloren.

Darum: **Die Stimme der Person gehört in den Satz mit der Antwort**, nicht dahinter.

- Schlecht: „Ich war {Ort}. Mein Knie zwickt bei Nebel, da bleib ich, wo’s warm ist.“ → im Spiel bleibt nur „Ich war {Ort}.“
- Gut: „{Ort} war ich, mit dem Knie geht bei Nebel nichts anderes.“
- Gut: „Mit dem Knie bei dem Nebel? {Ort}, wo sonst.“ (Eine kurze Frage davor ist erlaubt.)

Ein zweiter Satz ist erlaubt, wenn er die Antwort weiterführt. Ein Satz über etwas ganz anderes ist verboten.

## Regeln für jede Antwort

1. **Sie beantwortet die Frage, die davor steht.** Lies die Zeile laut mit Bracks Frage davor. Auf „Was hältst du von {Person}?“ kommt eine Meinung über {Person}, nicht über das Wetter.
2. **`toward` stimmt.** `warm` mag {Person}, `cold` mag sie nicht, `neutral` hat keine klare Meinung. Die Engine wählt nach der echten Beziehung und dreht es bei einer Lüge um. Ein Satz mit `warm` darf nichts Böses sagen.
3. **Lügen klingen wie Wahrheiten.** Eine Lüge ist eine Behauptung, kein Zögern. Aber sie darf einen kleinen Lügner-Geruch haben: zu genau, zu schnell, ein Zeuge, der zu gut passt.
4. **`{Opfer}`-Sätze für Menschen mit `"victimKind":["human"]`.** Opfer können leben (Diebstahl, Fluch). Sätze mit Tod, Grab, „war ein …“ werden dann übersprungen. Schreib deshalb mindestens 2 der 4 menschlichen Wahrheiten so, dass sie auch für Lebende passen (Gegenwart oder zeitlos). Für Tiere, Dinge und Orte steht `{Opfer}` nur im Nominativ („{Opfer}? Das hat …“), siehe `bausteinformat.md`.
5. **Ausweichen hat Bezug.** Ein `evade` sagt, dass die Person auf **diese** Frage nicht antwortet, und warum, in ihrer Art: „Wo ich war, steht in meinem Buch, und das Buch ist zu.“ Verboten sind Sprünge zu Dingen, nach denen keiner gefragt hat („Die Kiste wackelt schon wieder.“).
6. **Sie passt zur Person.** Lies die ganze Personendatei: Beruf, Zuhause, Temperament, `voice`, `voiceRules`, Eigenheiten, Geheimnisse, Fehden, Bindungen. Ein Torfstecher sagt Ort und Zeit anders als ein Pfarrer. Die Antwort darf eine Eigenheit streifen, aber nicht jede Zeile.
7. **Nichts verraten.** Keine Geheimnisse der Person im Klartext, keine festen Namen anderer Personen (nur über die Platzhalter), keine Tat, die im Fall gar nicht passiert ist.
8. **Keine Anrede.** Kein `{Anrede}`, kein „Fremder“: der Stimmfilter hängt sie selbst an.
9. **Kurz:** ein oder zwei Sätze, höchstens 220 Zeichen.
10. **Verschieden.** Die sechs Ortsantworten einer Person fangen verschieden an und klingen nicht wie Umformulierungen. Und Person A klingt nicht wie Person B: Wenn du merkst, dass du eine Formel zum dritten Mal benutzt, streich sie.

## Platzhalter (Erinnerung)

`{Ort}` kommt mit Präposition („zu Hause“, „in der Taverne“, „bei Crowle“), also „Ich war {Ort}“, nicht „Ich war in {Ort}“. `{Zeit}` steht nach Präposition oder allein. `{Zeuge}`, `{Verdaechtiger}`, `{Person}` sind Namen. Mehr in `bausteinformat.md`.

## Vorgehen

- Stapel von 10 Personen, alphabetisch nach Dateiname.
- Nach jedem Stapel: `npm run check:stimmen` (0 Fehler; lies `NEAR_DUPLICATE`, `FORMAL_ADDRESS`, `SIGNATURE_ANY_STANCE`), committen, pushen.
- Nach jedem dritten Stapel eine Probe: `npm run probe:gespraech -- 1-30 gespraeche 1` und such deine Zeilen (`grep -B1 "<Stück deines Satzes>" gespraeche/*.md`). Lies zehn davon mit Bracks Frage davor. Wenn eine dort komisch steht, schreib sie um, und schau, ob dieselbe Schwäche bei anderen Personen auch drin ist.

## Abschlussnotiz (`docs/codex/antworten-notiz.md`)

Kurz: Zeilen insgesamt und je Frage, zehn Beispiele aus der Probe (Frage und Antwort), Personen, bei denen dir die Stimme schwerfiel, und was am Format gefehlt hat.

## Grenzen

Nur `content/stimmen/antworten/*.jsonl` und die Notiz. Nichts in `content/stimmen/figuren/`, nichts anderes unter `content/`, nichts unter `src/` oder `tests/`.
