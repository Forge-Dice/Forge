# Codex-Aufträge für Hagsend

Codex schreibt den Inhalt (Personen und Textbausteine), das Repo prüft ihn. Reihenfolge:

| Nr. | Auftrag | Ergebnis | Zweig |
|---|---|---|---|
| 00 | [Probe](00-probe.md) | 6 Personen, ~330 Bausteine, Signatursätze für 3 Figuren, zum Drüberschauen | `codex/probe` |
| 01 | [Dorfplan](01-dorfplan.md) | `liste.json` mit allen ~200 Bewohnern | `codex/dorfplan` |
| 02 | [Personen](02-personen.md) | eine volle Personendatei pro Eintrag in der Liste | `codex/personen` |
| 03 | [Textbausteine](03-textbausteine.md) | die gemeinsame Bank, Ziel weit über 100.000 Zeilen | `codex/stimmen` |
| 04 | [Signatursätze](04-signatursaetze.md) | 15 bis 25 eigene Sätze pro Person | `codex/figuren` |
| 05 | [Signatursätze Verdacht/Opfer](05-signatursaetze-verdacht-opfer.md) | 6 bis 8 Sätze pro Person für „Wer war es?“ und „Über das Opfer“, in zwei Hälften parallel | `codex/figuren-verdacht`, `codex/figuren-verdacht-b` |

03 kann parallel zu 01 und 02 laufen. 04 braucht die fertigen Personen.

Jeder Auftrag ist so geschrieben, dass man ihn Codex wörtlich geben kann: „Führe docs/codex/0X-….md aus.“

Gemeinsame Grundlagen: [regeln.md](regeln.md), [personenformat.md](personenformat.md), [bausteinformat.md](bausteinformat.md).
