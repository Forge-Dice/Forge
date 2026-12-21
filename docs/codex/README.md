# Codex-Aufträge für Hagsend

Codex schreibt den Inhalt (Personen und Textbausteine), das Repo prüft ihn. Reihenfolge:

| Nr. | Auftrag | Ergebnis | Zweig |
|---|---|---|---|
| 00 | [Probe](00-probe.md) | 6 Personen, ~330 Bausteine, Signatursätze für 3 Figuren, zum Drüberschauen | `codex/probe` |
| 01 | [Dorfplan](01-dorfplan.md) | `liste.json` mit allen ~200 Bewohnern | `codex/dorfplan` |
| 02 | [Personen](02-personen.md) | eine volle Personendatei pro Eintrag in der Liste | `codex/personen` |
| 03 | [Textbausteine](03-textbausteine.md) | die gemeinsame Bank, Ziel weit über 100.000 Zeilen | `codex/stimmen` |
| 04 | [Signatursätze](04-signatursaetze.md) | 15 bis 25 eigene Sätze pro Person | `codex/figuren` |
| 07 | [Gesprächsfluss](07-gespraechsfluss.md) | Spur-Bausteine (`spuren.json`: Dinge, Stellen, Zustände, Rahmen), Auftakt-Sätze fürs Nachhaken und Einlenken | `codex/gespraechsfluss` |
| 09 | [Neue Spuren](09-neue-spuren.md) | Bausteine für die 54 neuen Spurarten (Berufe, Gerüche, Tiere, Nähe zum Opfer), erst nach 07 | `codex/neue-spuren` |
| 10 | [Ermittler](10-ermittler.md) | Zeilen des Ermittlers (Einstiege, Fragen in Tonlagen, Einwürfe), Reaktionen darauf, Auftakte `nachlegen` und `abwehren`; kann parallel zu 07 bis 09 laufen | `codex/ermittler` |
| 08 | [Klartext](08-klartext.md) | abstrakte und angedeutete Antworten in Klartext, Vor- und Nachsätze der Personen | `codex/klartext` |
| 06 | [Textprüfung](06-textpruefung.md) | Verhöre durchspielen, unpassende Antworten reparieren (Sie→du, `toward`, Haltungen), Bericht | `codex/textpruefung` |
| 05 | [Orte](05-orte.md) | `orte.json`: Gebiete, Läden, Werkstätten, Hafen, jedes Zuhause, Tagesablauf aller 200 | `codex/orte` |

03 kann parallel zu 01 und 02 laufen. 04 braucht die fertigen Personen.

Jeder Auftrag ist so geschrieben, dass man ihn Codex wörtlich geben kann: „Führe docs/codex/0X-….md aus.“

05 braucht die fertigen Personen, kann parallel zu 03 und 04 laufen.

Gemeinsame Grundlagen: [regeln.md](regeln.md), [personenformat.md](personenformat.md), [bausteinformat.md](bausteinformat.md), [ortsformat.md](ortsformat.md).

11 [Gespräche](11-gespraeche.md): ganze Gespräche mit `npm run probe:gespraech` lesen, holprige Zeilen reparieren, fünf Pakete (`docs/codex/gespraeche/paket-1..5.md`) für Seb. Zweig `codex/gespraeche`.

12 [Ausreden](12-ausreden.md): 8 ganze Antworten auf „Was verschweigst du?“ je Person (`standingLie.answers`), parallel zu 11. Zweig `codex/ausreden`.

13 [Bindungen](13-bindungen.md): Bindungen und gedeckte Personen in eigenen Worten (`bonds[].said`, `bonds[].mourn`, `protects[].said`). Zweig `codex/bindungen`.

14 [Eigene Antworten](14-eigene-antworten.md): rund 50 eigene Antworten je Person auf die vier Sachfragen, neuer Ordner `content/stimmen/antworten/`. Parallel zu 13. Zweig `codex/antworten`.

13b [Bindungen klar](13b-bindungen-klar.md): zweiter Durchgang über die Sätze aus 13, Bindung zuerst aussprechen, keine Rätsel. Nach 13. Zweig `codex/bindungen-klar`.

15 [Ausweichen](15-ausweichen.md): Ausweich-Zeilen (evade/feign) der allgemeinen Bank zu den fünf Fragen mit Bezug zur Frage, Unsinn löschen. Parallel zu 13b und 14. Zweig `codex/ausweichen`.
