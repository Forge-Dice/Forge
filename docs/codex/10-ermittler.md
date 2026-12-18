# Auftrag 10: Der Ermittler redet mit (GPT Work)

Seb will, dass der Ermittler nicht mehr trocken eine Frage nach der anderen abliest. Die Engine kann das seit diesem Stand:

- **Einstieg mit Ton.** Beim ersten Ansprechen wählt der Spieler einen Ton: amtlich, freundlich, mitfühlend, locker, schroff. Je nach Person (Temperament und Gefühl im Fall) kommt er gut an (+1 Geduld), schlecht (−1) oder gar nicht. Die Person sagt dazu einen Satz, danach ihre Begrüßung.
- **Fragen in einer Tonlage.** Jede Frage gibt es sachlich, sanft (bei Trauer und Angst), fest (bei Wut) und locker (bei Schadenfreude und Gier). Beim Nachhaken sagt der Ermittler erst einen kurzen Satz („Das reicht mir nicht.“) und dann die Frage in Kurzform.
- **Einwürfe.** Nach jeder Zeile der Person kann der Spieler einmal auf ihren Ton eingehen: Beileid, beruhigen, Kontra geben, ruhig bleiben, zurückflirten, abblitzen lassen, fromm antworten, mitlachen, auf das Seltsame eingehen, sich dazusetzen, sich bedanken, gut zureden, von sich erzählen. Die Person antwortet mit einem Satz: gut, egal oder schlecht.
- **Auftakte beim Nachhaken** passen jetzt zur Lage: `nachhaken` nur noch, wenn dieselbe Aussage wiederholt wird (Ort, Name). Neu: `nachlegen` (zu einer Meinung kommt noch ein Satz dazu) und `abwehren` (die Person weicht auch beim zweiten Mal aus).

Von allem gibt es bisher nur eine Handvoll Zeilen. Du schreibst die Menge. Alles aus `regeln.md` gilt, besonders: Klartext, du statt Sie, nichts Modernes, keine Verweise auf Dinge, die im Gespräch nicht vorkommen.

Zweig `codex/ermittler` von `origin/main`.

## Teil A: Zeilen des Ermittlers und Reaktionen (`content/stimmen/ermittler/zeilen.json`)

Eine JSON-Datei. Lies sie zuerst ganz, die vorhandenen Zeilen sind der Maßstab. Du **ergänzt** die Listen, du löschst und benennst nichts um. Schlüssel und `label` bleiben, wie sie sind.

| Liste | Was | Ziel je Liste |
|---|---|---|
| `einstiege.<ton>.saetze` | Was der Ermittler als Erstes sagt | **15** |
| `einstiegAntwort.gut.<ton>` und `.schlecht.<ton>` | Ein Satz der Person auf den Ton, **vor** ihrer Begrüßung. Muss vor jeder Begrüßung stehen können. Keine `{Anrede}` hier. | **15** |
| `fragen.<frage>.<tonlage>` | Die Frage in dieser Tonlage. `{Opfer}` bei `about_victim`, `{Person}` bei `about_person` muss vorkommen. `kurz` = nur die Frage, ohne Vorrede. | **10** |
| `nachfragen` | Kurzer Satz vor der wiederholten Frage | **25** |
| `gegenfrage.ehrlich`, `.bestimmt`, `.abwinken` | Antwort des Ermittlers auf eine Gegenfrage. Muss auf **jede** Gegenfrage passen. | **12** |
| `gegenfrageBleibtZu` | Satz der Person, wenn der Ermittler auf ihre Gegenfrage geantwortet hat und sie trotzdem nichts sagt. Muss auf jede Antwort des Ermittlers passen. | **20** |
| `druck` | Satz, bevor er ein Druckmittel vorhält. Danach folgt der Inhalt als eigener Satz. | **12** |
| `einwuerfe.<ton>.saetze` | Was der Ermittler einwirft | **15** |
| `einwuerfe.<ton>.gut`, `.egal`, `.schlecht` | Ein Satz der Person darauf. `{Anrede}` ist erlaubt, höchstens in jeder vierten Zeile. | **15** (egal: 8) |

Regeln für den Ermittler: Er heißt Brack, kommt vom Kreisrichter, ist fremd in Hagsend, duzt alle. Er redet schlicht und kurz, höchstens zwei Sätze. Er behauptet nichts über den Fall, das er nicht wissen kann (kein Täter, kein Ort, keine Uhrzeit). Bei `erzaehlen` darf er von sich erzählen: Herkunft aus einem Dorf, Vater Schmied, zwölf Jahre im Amt, ein früherer Irrtum. Bleib dabei und erfinde nichts, das dem widerspricht.

Regeln für die Reaktionen: Sie müssen zu **jeder** Person passen, die so reagiert, also kein Beruf, kein Name, kein Geschlecht. `gut` heißt: die Person wird zugänglicher. `schlecht`: sie fühlt sich bedrängt, verspottet oder durchschaut. `egal`: sie nimmt es hin. Bei `flirten` und `abblitzen` nichts Anzügliches über Körper, nur Necken.

## Teil B: Auftakte `nachlegen` und `abwehren` (`content/stimmen/uebergaenge/<gefühl>.jsonl`)

Dieselben Dateien wie in Auftrag 07. Format wie dort: Anlass `nachlegen` oder `abwehren`, Haltung `*`, ein kurzer Satz, der **vor** der Antwort steht.

- `nachlegen`: Die Person hat schon gesagt, was sie von jemandem oder vom Opfer hält, und sagt jetzt noch einen Satz dazu. „Was willst du noch hören?“, „Viel mehr ist da nicht.“ Nie „wie gesagt“ oder „dasselbe“, denn es folgt ein neuer Satz.
- `abwehren`: Die Person ist ausgewichen und weicht wieder aus. „Du lässt nicht locker.“, „Auch beim zweiten Mal nicht.“ Kein Nachgeben, kein „na gut“.

Menge: je Anlass und Gefühl **25** allgemeine Zeilen (2 × 8 × 25 = 400). Dazu je Person **2** Signatursätze je Anlass in `content/stimmen/figuren/<slug>.jsonl` (rund 800), in ihrer Stimme, mit neuen ids.

## Prüfen

```
npm run check:stimmen
npx vitest run tests/village-interrogation.test.ts tests/village-investigation.test.ts
npm run probe:verhoer -- 1-10 probe.jsonl   # Felder said (Ermittler), answer, outcome; nicht committen
```

Lies in der Probe 200 Wechsel am Stück als Dialog: erst `said`, dann `answer`. Jede Stelle, an der die Antwort nicht auf den Satz davor passt, ist ein Fehler in einer deiner Zeilen oder ein Hinweis für die Abschlussnotiz.

## Grenzen

Nur die genannten Dateien. Nichts unter `src/` und `tests/`. Wenn ein Ton fehlt oder eine Reaktion nach Person unterschieden werden müsste (zum Beispiel eigene Reaktionen je Temperament), schreib es in die Abschlussnotiz `docs/codex/ermittler-notiz.md`.
