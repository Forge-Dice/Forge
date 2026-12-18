# Format: Textbausteine

Ein Baustein ist ein Satzmuster, das das Spiel einer Person in den Mund legt. Das Spiel entscheidet, **was** jemand fühlt und ob er lügt. Der Baustein liefert nur, **wie** das klingt. Danach färbt der Stimmfilter der Person den Satz (Anrede, Vor- und Nachsätze, Wortersatz).

Dateien: `content/stimmen/<occasion>/<feeling>.jsonl`, eine Zeile = ein JSON-Objekt. Höchstens 5000 Zeilen pro Datei, danach `<feeling>-2.jsonl`. Leere Zeilen und Zeilen mit `//` am Anfang werden übersprungen. Signatursätze einer Person: `content/stimmen/figuren/<slug>.jsonl`.

Beispiel:

```
{"id":"whereabouts.fear.lie.00017","occasion":"whereabouts","feeling":"fear","stance":"lie","text":"{Ort}! Den ganzen Abend {Ort}. Frag {Zeuge}. Bitte frag {Zeuge}.","tags":[]}
```

## Felder

| Feld | Pflicht | Inhalt |
|---|---|---|
| `id` | ja | Eindeutig im ganzen Repo. Schema: `<occasion>.<feeling>.<stance>.<fünfstellige Nummer>`, für `*` steht in der ID `any`. Signatursätze `figur.<slug>.<nummer>`. |
| `occasion` | ja | Anlass, siehe unten. |
| `feeling` | ja | Gefühl, siehe unten, oder `"*"` für alle. |
| `stance` | ja | Haltung (bei Fragen), Reaktion (bei `pressured`) oder `"*"`. |
| `text` | ja | Der Satz, 2 bis 320 Zeichen, mit Platzhaltern in `{}`. |
| `temperament` | nein | Nur für diese Temperamente, zum Beispiel `["hard","sly"]`. |
| `victimKind` | nein | Nur wenn das Opfer das ist: `"human"`, `"animal"`, `"object"`, `"place"`. |
| `victimForm` | nein | Nur wenn das Opfer grammatisch das ist: `"f"`, `"m"`, `"n"`, `"pl"` (zwei Opfer oder „die neun Stricke“). Pflicht, sobald der Satz ein Pronomen für das Opfer benutzt („er“, „sie“, „ihn“, „es“). |
| `tags` | nein | Stil-Tags, siehe unten. Personen können Tags verbieten. |
| `villager` | nur bei Signatursätzen | `"villager:<slug>"`: nur diese Person sagt den Satz. |
| `secret` | nein, nur bei Signatursätzen | ID eines Geheimnisses dieser Person: Der Satz kommt nur, wenn es um genau dieses Geheimnis geht (`secret_exposed`, `own_secret`, `pressured`). |
| `weight` | nein | Relatives Gewicht (Standard 1). |

## Anlässe (`occasion`)

| Wert | Wann | `stance` |
|---|---|---|
| `greeting` | erste Begegnung in einem Fall | `*` |
| `whereabouts` | „Wo warst du zur Tatzeit?“ | Haltung |
| `about_victim` | „Was weißt du über das Opfer?“ | Haltung |
| `suspicion` | „Wer war es deiner Meinung nach?“ | Haltung |
| `about_person` | „Was hältst du von {Person}?“ | Haltung |
| `own_secret` | auf das eigene Geheimnis angesprochen | Haltung |
| `pressured` | mit einem Druckmittel unter Druck gesetzt | Reaktion |
| `out_of_patience` | Geduld aufgebraucht | `*` |
| `secret_exposed` | das eigene Geheimnis ist aufgeflogen | `*` |
| `heartpiece_lost` | das eigene Herzstück ist getötet, gestohlen oder geschändet | `*` |
| `nachhaken` | Auftakt, wenn dieselbe Frage noch einmal kommt und die Person dieselbe Aussage wiederholt: Ort, Name („Hab ich doch gesagt.“) | `*` |
| `einlenken` | Auftakt, wenn die Person nachgibt („Na schön.“) | `*` |
| `nachlegen` | Auftakt, wenn bei einer Meinung nachgehakt wird und die Person noch etwas dazu sagt („Was willst du noch hören?“) | `*` |
| `abwehren` | Auftakt, wenn die Person auch beim zweiten Mal ausweicht („Du lässt nicht locker.“) | `*` |

**Haltungen:** `truth` (sagt die Wahrheit), `lie` (lügt, als Behauptung formuliert), `evade` (weicht aus), `refuse` (verweigert), `deflect` (dreht um, lenkt auf jemand anderen oder auf den Ermittler), `feign` (tut unwissend).

**Was eine Antwort sein muss (seit 2026-12-18):**

- Eine Antwort beantwortet die Frage. Auf „Was hältst du von {Person}?“ sagt `truth` und `lie` etwas über {Person}: mag ich, mag ich nicht, trau ich nicht, ist fleißig. Ein Satz, der nur {Person} nennt und dann über etwas anderes redet, ist `evade`.
- `deflect` bei allen Fragen außer `suspicion` ist eine **Gegenfrage** und endet mit „?“. Der Ermittler kann darauf antworten (ehrlich, bestimmt oder abwinken). Bei `suspicion` lenkt `deflect` auf {Verdaechtiger}.
- Ein Signatursatz mit Haltung `*` zu einer Frage zählt im Spiel nur als Ausweichen, nie als Wahrheit oder Lüge. Echte Antworten bekommen ihre Haltung.
- **Alle duzen den Ermittler.** Der Ermittler duzt jeden, also antwortet jeder mit „du“. Sätze mit „Sie“, „Ihnen“, „Ihr“ als Anrede werden im Spiel übersprungen (Prüfung: `FORMAL_ADDRESS`).
- `toward` (nur `about_person`, freiwillig): `warm` (die sprechende Person mag {Person}), `cold` (mag sie nicht), `neutral`. Das Spiel wählt nach der echten Beziehung; bei einer Lüge dreht es um. Ohne `toward` passt der Satz zu jeder Beziehung, deshalb gilt: ein Satz ohne `toward` darf keine klare Zu- oder Abneigung zeigen.

**Reaktionen** bei `pressured`: `confess`, `lie_again`, `rage`, `break_down`, `attack`, `flee`.

## Gefühle (`feeling`)

`grief` (Trauer), `anger` (Wut), `glee` (Schadenfreude), `relief` (Erleichterung), `fear` (Angst), `greed` (Gier), `indifference` (Gleichgültigkeit), `madness` (Wahn: sieht Zeichen, das Moor redet).

Das Gefühl muss man dem Satz anhören, ohne dass es drinsteht. Nicht „Ich bin traurig“, sondern „Ich hab die Kerze für {Opfer} noch nicht ausgemacht.“

## Platzhalter

| Platzhalter | Wird zu |
|---|---|
| `{Anrede}` | wie die Person den Ermittler anspricht. Kann leer sein, dann fällt es samt Komma weg. Schreib Sätze so, dass sie auch ohne Anrede funktionieren. |
| `{Opfer}` | Name des Opfers, bei Herzstücken „Kater Pfennig“, „die Feinwaage“, „der Apfelbaum“ (mit Artikel im Nominativ). Sätze, die nur für Menschen passen („hat mir Holz gebracht“, „wegen {Opfer}“), bekommen `"victimKind":["human"]`. Sätze für Tiere, Dinge und Orte benutzen {Opfer} nur im Nominativ: „{Opfer}? …“, „{Opfer} ist weg.“ |
| `{Besitzer}` | bei Herzstück-Fällen: wem es gehörte. |
| `{Tat}` | „der Mord“, „das Verschwinden“, „der Diebstahl“, „der Tod“, „die Schändung“. |
| `{Zeit}` | Tatzeit in der Sprechweise der Person: „gegen elf“, „kurz nach Mitternacht“ oder „23:04“. Steht nach Präposition oder allein: „{Zeit}? Da war ich …“ |
| `{Ort}` | wo die Person war oder zu sein behauptet, mit Präposition: „zu Hause“, „in der Taverne“, „bei Crowle“. |
| `{Zeuge}` | wer das bestätigen soll (ein Name). |
| `{Verdaechtiger}` | wen die Person beschuldigt (ein Name). |
| `{Person}` | über wen gefragt wird (bei `about_person`). |
| `{Herzstueck}` | das Herzstück der sprechenden Person. |
| `{Druckmittel}` | womit der Ermittler Druck macht. |

Ein Baustein wird nur gewählt, wenn das Spiel **alle** seine Platzhalter füllen kann. Wenn du `{Zeuge}` benutzt, schreib auch Varianten ohne `{Zeuge}`.

## Die wichtigste Regel: keine Fakten erfinden

Ein Baustein darf über den Fall nur sagen, was in den Platzhaltern steckt. Keine Uhrzeiten, Orte, Namen, Waffen, Wunden oder Spuren im Text selbst. Sonst könnte ein Satz die Lösung verraten oder dem Fall widersprechen.

- Gut: „{Ort}, {Zeit}. Frag {Zeuge}, der war dabei und hat geschnarcht.“
- Schlecht: „Ich war in der Taverne, als der Schuss fiel.“ (erfindet Ort und Tatwaffe)

Allgemeines über das Dorf, das Moor, das Wetter, die eigene Laune ist erlaubt und erwünscht.

## Tags

`sitting` (bietet Platz an oder setzt sich), `food`, `drink`, `religious`, `moor`, `occult`, `crude`, `flirt` (nur Erwachsene, nie gegenüber Kindern), `threat`, `violence` (nie gegen Kinder), `laugh`, `money`, `gossip`, `child` (Ton für Sprecher unter 16), `old` (Ton für Sprecher über 70).

## Was die Prüfung meldet

`npm run check:stimmen` meldet kaputte Zeilen, unbekannte Platzhalter, falsche Haltung zum Anlass, verbotene Floskeln, doppelte IDs und doppelte Texte. Danach zeigt es die **dünnen Zellen**: Kombinationen aus Anlass, Gefühl und Haltung mit weniger als 40 Bausteinen, die dünnsten zuerst. Dort muss der nächste Stapel hin.
