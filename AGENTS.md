# Hinweise für Coding-Agenten (Codex)

Dieses Repo enthält den Fall-Tester für „Nebelakten 2“: ein Moordorf namens Hagsend mit rund 200 festen Bewohnern, aus denen jeder Run fünf Fälle schnitzt.

## Was du hier tust

Du schreibst **Inhalt**, keinen Code:

- Personen: `content/dorf/hagsend/personen/<slug>.json`, eine Datei pro Person
- Dorfplan: `content/dorf/hagsend/liste.json`
- Textbausteine: `content/stimmen/**/*.jsonl`, ein Baustein pro Zeile
- Signatursätze: `content/stimmen/figuren/<slug>.jsonl`
- Orte und Tagesablauf: `content/dorf/hagsend/orte.json`
- Spur-Bausteine: `content/dorf/hagsend/spuren.json` (Auftrag 07)
- Zeilen des Ermittlers und Reaktionen darauf: `content/stimmen/ermittler/zeilen.json` (Auftrag 10)
- Gesprächspakete zum Lesen: `docs/codex/gespraeche/` (Auftrag 11)

Die Aufträge stehen in `docs/codex/` (00 bis 11). Lies vor jedem Auftrag `docs/codex/regeln.md` und die Formatbeschreibung, auf die der Auftrag verweist.

## Vor jedem Auftrag

1. Hol den neuesten Stand: `git fetch origin` und leg deinen Zweig frisch von `origin/main` an (`git checkout -b codex/<auftrag> origin/main`). Die Formatbeschreibung ändert sich zwischen den Aufträgen, ein alter Stand führt zu Fehlern.
2. Lies `docs/codex/regeln.md` ganz, vor allem „Lehren aus der Probe“.
3. Lies die Probe als Maßstab: die Personen `nell-bunce`, `prudence-crowle`, `septimus-pettifer`, `mercy-heskett` in `content/dorf/hagsend/personen/`, die Bausteine in `content/stimmen/probe/` und `docs/codex/probe-notiz.md`.

## Was du nicht anfasst

- Nichts unter `src/` oder `tests/`, keine `package.json`. Wenn das Format nicht reicht, schreib es in deine Abschlussnotiz.
- `content/dorf/hagsend/dorf.json` (Lager, Sekten, Gesetze) nur, wenn der Auftrag es ausdrücklich sagt.

## Prüfen, bis alles grün ist

```
npm ci            # einmal
npm run check:dorf
npm run check:stimmen
npm run check:orte   # nur für Auftrag 05 (Orte)
```

Beide Befehle enden mit Exit-Code 1, solange es FEHLER gibt. Hinweise sind erlaubt, aber lies sie. Arbeite in Stapeln: schreiben, prüfen, Fehler beheben, committen.

## Git

- Arbeite auf einem eigenen Zweig `codex/<auftrag>` (zum Beispiel `codex/probe`), nie auf `main`.
- Committe nach jedem grünen Stapel mit einer kurzen deutschen Nachricht und pushe den Zweig.
- Wenn Commit oder Push in deiner Umgebung nicht gehen (Sandbox), arbeite trotzdem weiter und lass die Dateien liegen. Ein Skript außerhalb committet sie, wenn beide Prüfungen grün sind. Ändere dann nur, was der Auftrag erlaubt.
- Kein Force-Push, kein Rebase fremder Commits.
