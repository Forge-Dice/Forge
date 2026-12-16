# Auftrag 04d: Signatursätze ergänzen (Wer war es?, Über das Opfer, Über jemanden)

Alle 200 Personen haben Signatursätze, aber drei Anlässe fehlen fast ganz. Dort spricht im Verhör immer die allgemeine Bank. Alles aus `04-signatursaetze.md` und `bausteinformat.md` gilt, mit diesen Abweichungen:

- Zweig `codex/figuren-plus` von `origin/main`.
- **Nur anhängen**: neue Zeilen ans Ende der vorhandenen Datei `content/stimmen/figuren/<slug>.jsonl`. Nichts Vorhandenes ändern oder löschen. Neue `id`s weiter nummerieren (höchste vorhandene Nummer der Person + 1).
- Pro Person:

| Anlass | Anzahl | Hinweis |
|---|---|---|
| `suspicion` | 3 | je einmal `truth`, `lie` und `deflect`. Mit `{Verdaechtiger}`, nie mit einem festen Namen. Bei `deflect` lenkt sie ab, auf ihre Art. |
| `about_victim` | 3 | verschiedene Gefühle, mindestens einmal `victimKind` `human` mit `{Opfer}` und einmal ohne Einschränkung, der für Tier, Ding und Ort passt. |
| `about_person` | 2 | `truth`, mit `{Person}`. Was sie über andere so sagt, im eigenen Ton. |

- Ton und Grenzen aus `regeln.md`. Kinder: kein `flirt`, keine Gewaltschilderung.
- Arbeite in Stapeln von 25 Personen in der Reihenfolge von `liste.json`. Nach jedem Stapel `npm run check:stimmen` (0 FEHLER), committen („Signatursätze ergänzt: Stapel N“) und pushen.
