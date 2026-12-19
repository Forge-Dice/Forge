# Auftrag 12: Ausreden mit Zusammenhang (GPT Work)

Fragt Brack „Was verschweigst du mir?“, antworten fast alle mit ihrer **Standardlüge** (`standingLie.claim`). In 798 von 892 Fällen kommt dieser eine Satz, und er steht da wie ein Rätsel, weil er ein Geheimnis voraussetzt, das Brack nicht kennt:

> **Brack:** Was verschweigst du mir?
> **Archibald Duggleby:** Maß vom Sarg genommen, wie sich das gehört. Wenn das Tor seitdem kleiner geworden ist, frag den Maurer.

Seb nennt das „schwammig, hat nix miteinander zu tun“. Du schreibst für **jede der 200 Personen 8 ganze Antworten** auf diese Frage. Jede erzählt dieselbe Lüge, aber so, dass man sie ohne Vorwissen versteht.

Alles aus `regeln.md` gilt (Klartext, du statt Sie, nichts Modernes, kurze Sätze). Zweig `codex/ausreden` von `origin/main`. Läuft parallel zu Auftrag 11, denn du änderst nur Personendateien.

## Was du schreibst

In `content/dorf/hagsend/personen/<slug>.json` bekommt `standingLie` ein neues Feld `answers`:

```json
"standingLie": {
  "claim": "Maß vom Sarg genommen, wie sich das gehört. Wenn das Tor seitdem kleiner geworden ist, frag den Maurer.",
  "protects": "umrundung",
  "answers": [
    "Verschweigen? Ich nehm bei jeder Beerdigung Maß vom Sarg, wie sich das gehört. Wenn er dann nicht durchs Friedhofstor passt, frag den Maurer, nicht mich.",
    "…"
  ]
}
```

`claim` und `protects` bleiben unverändert. Nur `answers` kommt dazu.

## Regeln für jede Antwort

1. **Sie antwortet auf „Was verschweigst du?“** In jeder Antwort streitet die Person erst ab oder lenkt ab, dann kommt die Lüge. Abstreiten kann so klingen: „Gar nichts.“, „Was soll da sein?“, „Wenn du's genau wissen willst:“ oder ein Gegenangriff. Mach den Einstieg jedes Mal anders.
2. **Sie ist ohne Vorwissen verständlich.** Nenn die Sache, um die es geht: welche Arbeit, welcher Ort, welche Gelegenheit. Aus „Der Doktor ist durch, kaum dass er geklingelt hat“ wird „In der Unglücksnacht? Der Doktor ist durch die Schranke, kaum dass er geklingelt hat. Die Uhrzeit hat er mir selber zugerufen.“ Kein „die zwei“, „der da“ oder „damals“ ohne Bezug.
3. **Es ist dieselbe Lüge wie `claim`.** Lies das Geheimnis, das sie schützt (`secrets[]` mit der id aus `protects`). Die Antwort lenkt davon ab, ohne es zu verraten, und sie widerspricht dem `claim` nicht. Andere Worte und andere Einzelheiten sind erlaubt, eine andere Geschichte nicht.
4. **Nichts Wahres über das Geheimnis.** Wer die Antwort hört, darf stutzig werden, aber nichts erfahren. Ein kleiner Widerspruch, eine zu genaue Uhrzeit oder ein zu schneller Zeuge dürfen vorkommen. Das ist ein guter Lügner-Geruch.
5. **In ihrer Stimme.** Lies `voice` und `voiceRules` (Lieblingswort, Tic, Satzbau) und ein paar ihrer Signatursätze in `content/stimmen/figuren/<slug>.jsonl`. Die Anrede (`addressesInvestigatorAs`) darf vorkommen, aber höchstens in zwei der acht Antworten.
6. **Kurz:** ein bis drei Sätze, höchstens 260 Zeichen. Keine Platzhalter, keine geschweiften Klammern, keine Namen anderer Personen außer denen, die schon im `claim` oder im Geheimnis stehen.
7. **Verschieden:** Die acht Antworten fangen verschieden an und klingen nicht wie Umformulierungen voneinander. Mal knapp und gereizt, mal ausschweifend, mal mit einem Witz, mal mit einem Gegenangriff („Frag lieber, was der Wirt verschweigt.“), je nach Temperament.

Die Engine nimmt beim ersten Fragen eine der **ersten beiden** Antworten, beim Nachhaken eine andere. Die ersten beiden müssen deshalb ganz für sich verständlich sein (Sache, Ort, Gelegenheit genannt); die übrigen dürfen darauf aufbauen. Alle müssen hintereinander passen, ohne sich zu widersprechen.

## Vorgehen

- Arbeite in Stapeln von 20 Personen, alphabetisch nach Dateiname.
- Nach jedem Stapel: `npm run check:dorf` (0 Fehler; achte auf `LIE_ANSWER_*`), committen, pushen.
- Lies am Ende jedes Stapels fünf Personen zur Probe im Spiel: `npm run probe:gespraech -- 1-30 gespraeche 1` und such mit `grep -A1 "verschweig\|geheim\|für dich behalt" gespraeche/*.md` die Antworten. Lies jede laut zusammen mit Bracks Frage davor. Wenn eine ohne den Rest des Gesprächs nicht verständlich ist, schreib sie um.

## Abschlussnotiz (`docs/codex/ausreden-notiz.md`)

Kurz: Anzahl, fünf Beispiele vorher/nachher (der alte `claim` und zwei neue Antworten) und Personen, bei denen das Geheimnis so speziell ist, dass sich keine verständliche Lüge ohne Verrat bauen ließ.

## Grenzen

Nur das Feld `standingLie.answers` in den 200 Personendateien und die Notiz. Nichts anderes in den Personendateien ändern, nichts unter `src/`, `tests/` oder `content/stimmen/`.
