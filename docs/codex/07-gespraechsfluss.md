# Auftrag 07: Spuren in vielen Fassungen, Übergänge im Gespräch (GPT Work)

Seb will **ehrliche, funktionierende und unterschiedliche Gespräche**. Zwei Dinge fehlen dafür noch, und beide sind Text:

1. **Spuren lesen sich in jedem Run gleich.** Jede Spur hat genau eine Fassung. Den „Zettel in Druckbuchstaben: Ich weiß es. Freitag. Allein.“ gibt es immer, wenn der Täter erpressen kann, und das kann das halbe Dorf. Das Tavernengerede beginnt immer mit „Am Tresen erzählt einer …“. Die Engine setzt Spurtexte jetzt **aus Bausteinen** zusammen (Ding × Stelle × Zustand × Rahmen). Du schreibst die Bausteine, keine ganzen Sätze.
2. **Antworten hängen nicht aneinander.** Hakt der Ermittler nach, oder antwortet er auf eine Gegenfrage, setzt die Engine jetzt einen kurzen Auftakt vor die Antwort („Hab ich doch gesagt.“, „Na schön.“). Davon gibt es bisher nur eine Handvoll.

Alles aus `regeln.md` und `bausteinformat.md` gilt. Zweig `codex/gespraechsfluss` von `origin/main`.

## Teil A: Spur-Bausteine (`content/dorf/hagsend/spuren.json`)

`npm run check:dorf -- --spuren` listet alle 61 Spuren: Merkmal (`feature`), Ort (`place`), Art (`physical`, `document`, `statement`, `body`, `supernatural`), wen sie meint, die eingebaute Fassung. Am Ende steht, wie viele Stellen, Zustände und Rahmen es je Ort und Art schon gibt, und bei jeder Spur, wie viele Texte daraus entstehen.

So baut die Engine einen Spurtext: Sie nimmt einen **Rahmen** der passenden Art und füllt `{Ding}`, `{Stelle}` und `{Zustand}` zufällig. Die **Deutung** kommt zufällig aus der Liste der Spur. Jeder Fall würfelt neu, der Rest des Falls bleibt gleich.

```json
{
  "spuren": [
    { "feature": "capable:blackmail", "place": "nachlass",
      "dinge": ["ein Kuvert ohne Absender, darin nur ein Datum, zweimal unterstrichen", "ein Zettel aus ausgeschnittenen Zeitungsbuchstaben"],
      "deutungen": ["Jemand hat das Opfer unter Druck gesetzt und wusste, wie man keine Handschrift hinterlässt."] }
  ],
  "stellen":   { "nachlass": ["zwischen den Rechnungen", "unter dem Futter der Schreibschatulle"] },
  "zustaende": { "document": ["die Tinte kaum trocken", "so oft gefaltet, dass die Knicke reißen"] },
  "rahmen":    { "document": ["{Stelle} steckt {Ding}, {Zustand}.", "{Stelle}, kaum zu sehen: {Ding}."] }
}
```

Wie viel du schreibst:

| Baustein | Wo | Menge |
|---|---|---|
| `dinge` | pro Spur (61) | **8** |
| `deutungen` | pro Spur | **5** |
| `stellen` | pro Ort (`tatort`, `weg`, `taverne`, `leiche`, `nachlass`, `kirchenbuch`, `schuldbuch`) | **15** |
| `zustaende` | pro Art (5) | **15** |
| `rahmen` | pro Art | **20** |

Das gibt pro Spur bis zu 8 × 15 × 15 × 20 = 36.000 Texte, mal 5 Deutungen.

Regeln, damit jede Kombination ein richtiger Satz wird:

- **Ding**: eine Sache mit unbestimmtem Artikel und Beschreibung, klein, ohne Punkt („ein Fetzen Binsengeflecht, auf Schulterhöhe abgerissen“). Bei `physical`, `document`, `body`, `supernatural` im **Nominativ**. Bei `statement` (Gerede) im **Akkusativ**, als Person, die gesehen wurde („jemanden mit Torf an den Stiefeln“). Das Ding trägt den Hinweis: es muss auf **dieselben Leute passen** wie die eingebaute Fassung (dasselbe Merkmal). Ändere die Sache, nie die Aussage.
- **Deutung**: was ein Kundiger daraus liest, ein bis zwei Sätze mit Punkt, ohne Namen. Muss zu **jedem** Ding der Spur passen.
- **Stelle**: eine Ortsangabe mit Präposition, klein, ohne Punkt („unter dem Fensterbrett“, „hinten beim Würfeltisch“). Muss zu **jedem** Ding passen, das an diesem Ort liegen kann. Bei `leiche` Körperstellen („am linken Handgelenk“), bei `taverne` Stellen in der Schankstube.
- **Zustand**: ein Nachsatz, der nach einem Komma stehen kann, klein, ohne Punkt („noch feucht“, „halb verwischt, als hätte jemand mit dem Ärmel drübergewischt“). Muss zu **jedem** Ding dieser Art passen. Bei `statement` beschreibt er den Erzähler („und er war dabei sogar nüchtern“).
- **Rahmen**: ein ganzer Satz mit `{Ding}`, Platzhalter nur `{Ding}`, `{Stelle}`, `{Zustand}`. Jeder Rahmen braucht `{Ding}`, `{Stelle}` und `{Zustand}` sind frei. Stellt das Ding an eine Stelle, an der der Kasus stimmt (Nominativ bzw. bei `statement` Akkusativ: „{Stelle} schwört einer, er habe in der Nacht {Ding} gesehen, {Zustand}.“). Typischer Fehler: „Wer sucht, findet {Stelle} {Ding}.“ verlangt Akkusativ, das Ding steht aber im Nominativ („findet … ein Zettel“). Solche Rahmen nicht. Der Satz darf mit `{Stelle}` beginnen, der erste Buchstabe wird groß gemacht. Gerede beginnt jedes Mal anders: wer erzählt es, wie betrunken, wem.
- Sekten-Spuren benutzen das Zeichen der Sekte aus `content/dorf/hagsend/dorf.json` (`sects[].sign`) im Ding, in anderen Worten.
- Keine Namen von Personen. Nichts doppelt. Keine geschweiften Klammern in Dingen, Deutungen, Stellen, Zuständen.
- Probe: `npm run check:dorf -- --spuren --beispiele` zeigt je Spur 5 zusammengesetzte Texte. Lies sie laut. Holpert eine, ist der Baustein zu eng. Mach ihn allgemeiner, statt Sonderfälle zu bauen.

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

- Nach jedem Stapel (Teil A: erst alle Stellen, Zustände und Rahmen, dann die Spuren in Stapeln von 15; Teil B je Gefühl) `npm run check:dorf` und `npm run check:stimmen` (0 Fehler), `npx vitest run tests/village-investigation.test.ts tests/village-interrogation.test.ts` grün, committen, pushen.
- Für Teil A: `npm run check:dorf -- --spuren` muss bei jeder Spur eine Zahl zeigen, keine „nur eingebaut“. `npm run check:dorf -- --spuren --beispiele` setzt je Spur 5 Texte zusammen: alle lesen, was holpert, umschreiben.
- Zum Schluss: `npm run probe:verhoer -- 1-20 probe.jsonl` und 30 zufällige Nachhak-Wechsel (`"again":true`) lesen. Passt der Auftakt zur Antwort dahinter? Was nicht passt, umschreiben.
- Kurzer Bericht in `docs/codex/gespraechsfluss-notiz.md`: Zahlen, Beispiele, was dir an der Engine aufgefallen ist.

## Grenzen

- Nur `content/dorf/hagsend/spuren.json`, `content/stimmen/uebergaenge/`, `content/stimmen/figuren/` (nur anhängen) und die Notiz. Nichts unter `src/` oder `tests/`.
