# Auftrag 07: Spuren in vielen Fassungen, Übergänge im Gespräch (GPT Work)

Seb will **ehrliche, funktionierende und unterschiedliche Gespräche**. Zwei Dinge fehlen dafür noch, und beide sind Text:

1. **Spuren lesen sich in jedem Run gleich.** Jede Spur hat genau eine Fassung. Den „Zettel in Druckbuchstaben: Ich weiß es. Freitag. Allein.“ gibt es immer, wenn der Täter erpressen kann, und das kann das halbe Dorf. Das Tavernengerede beginnt immer mit „Am Tresen erzählt einer …“.
2. **Antworten hängen nicht aneinander.** Hakt der Ermittler nach, oder antwortet er auf eine Gegenfrage, setzt die Engine jetzt einen kurzen Auftakt vor die Antwort („Hab ich doch gesagt.“, „Na schön.“). Davon gibt es bisher nur eine Handvoll.

Alles aus `regeln.md` und `bausteinformat.md` gilt. Zweig `codex/gespraechsfluss` von `origin/main`.

## Teil A: Spurfassungen (`content/dorf/hagsend/spuren.json`)

- `npm run check:dorf -- --spuren` listet alle 61 Spuren: Merkmal (`feature`), Ort (`place`), Art, wen sie meint, die eingebaute Fassung (Text und Deutung).
- Schreib für **jede** Spur **8 weitere Fassungen** in `content/dorf/hagsend/spuren.json`, eine Liste von Objekten:

```json
[
  { "feature": "capable:blackmail", "place": "nachlass", "text": "Zwischen den Rechnungen ein Kuvert ohne Absender, darin nur ein Datum, zweimal unterstrichen.", "reading": "Jemand hat das Opfer unter Druck gesetzt und wusste, wie man keine Spuren hinterlässt." }
]
```

- **Gleicher Hinweis, andere Sache.** Die Fassung muss auf dieselben Leute passen wie die eingebaute (dasselbe Merkmal: wohnt am Moor, kann mit Gift umgehen, gehört zur Sekte X …). Ändere das Ding, den Fundort im Raum, die Beschreibung, nie die Aussage. Die Deutung sagt, was ein Kundiger daraus liest, ohne Namen.
- `place` genau wie in der Liste. Gerede (`taverne`) beginnt jedes Mal anders: wer erzählt es, wo, wie betrunken.
- Sekten-Spuren benutzen das Zeichen der Sekte aus `content/dorf/hagsend/dorf.json` (`sects[].sign`), in anderen Worten und an anderen Stellen.
- Keine Namen von Personen. Kein Text doppelt. `npm run check:dorf` muss 0 Fehler zeigen (die Prüfung meldet unbekannte Merkmal-Ort-Paare und doppelte Texte).

## Teil B: Übergänge (`content/stimmen/uebergaenge/<gefühl>.jsonl`)

Zwei neue Anlässe, beide mit `"stance":"*"`:

| Anlass | Wann | Beispiel |
|---|---|---|
| `nachhaken` | Der Ermittler stellt dieselbe Frage noch einmal, die Person bleibt bei ihrer Aussage. Steht **vor** der Antwort. | „Hab ich doch gesagt.“ · „Zum letzten Mal:“ |
| `einlenken` | Die Person gibt nach: nach Nachhaken, nach einer ehrlichen oder bestimmten Antwort des Ermittlers auf ihre Gegenfrage. Steht **vor** der Antwort, die jetzt kommt. | „Na schön.“ · „Gut, gut. Aber das hast du nicht von mir.“ |

- Pro Gefühl und Anlass **40 Zeilen** (8 Gefühle × 2 Anlässe × 40 = 640), Datei je Gefühl, ids `uebergang.<anlass>.<gefühl>.<nr>`.
- **Kurz**: ein Satz, höchstens zwei, endet so, dass die eigentliche Antwort direkt folgen kann (Punkt oder Doppelpunkt). Kein Inhalt, keine Fakten, keine Platzhalter außer `{Anrede}`.
- Man muss das Gefühl hören (Wut: gereizt, Angst: stockend, Gier: will was dafür, Wahn: das Moor redet mit).
- Dazu pro Person **2 Signatursätze** je Anlass (`content/stimmen/figuren/<slug>.jsonl`, anhängen, ids weiterzählen) in ihrer eigenen Stimme.
- Alle duzen den Ermittler.

## Prüfen und abliefern

- Nach jedem Stapel (Teil A in Stapeln von 15 Spuren, Teil B je Gefühl) `npm run check:dorf` und `npm run check:stimmen` (0 Fehler), `npx vitest run tests/village-investigation.test.ts tests/village-interrogation.test.ts` grün, committen, pushen.
- Zum Schluss: `npm run probe:verhoer -- 1-20 probe.jsonl` und 30 zufällige Nachhak-Wechsel (`"again":true`) lesen. Passt der Auftakt zur Antwort dahinter? Was nicht passt, umschreiben.
- Kurzer Bericht in `docs/codex/gespraechsfluss-notiz.md`: Zahlen, Beispiele, was dir an der Engine aufgefallen ist.

## Grenzen

- Nur `content/dorf/hagsend/spuren.json`, `content/stimmen/uebergaenge/`, `content/stimmen/figuren/` (nur anhängen) und die Notiz. Nichts unter `src/` oder `tests/`.
