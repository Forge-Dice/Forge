# Hinweise für Coding-Agenten (Codex)

Dieses Repo enthält den Fall-Tester für „Nebelakten 2“: ein Moordorf namens Hagsend mit rund 200 festen Bewohnern, aus denen jeder Run fünf Fälle schnitzt.

## Was du hier tust

Du schreibst **Inhalt**, keinen Code:

- Personen: `content/dorf/hagsend/personen/<slug>.json`, eine Datei pro Person
- Dorfplan: `content/dorf/hagsend/liste.json`
- Textbausteine: `content/stimmen/**/*.jsonl`, ein Baustein pro Zeile
- Signatursätze: `content/stimmen/figuren/<slug>.jsonl`

Die Aufträge stehen in `docs/codex/` (00 bis 04). Lies vor jedem Auftrag `docs/codex/regeln.md` und die Formatbeschreibung, auf die der Auftrag verweist.

## Was du nicht anfasst

- Nichts unter `src/` oder `tests/`, keine `package.json`. Wenn das Format nicht reicht, schreib es in deine Abschlussnotiz.
- `content/dorf/hagsend/dorf.json` (Lager, Sekten, Gesetze) nur, wenn der Auftrag es ausdrücklich sagt.

## Prüfen, bis alles grün ist

```
npm ci            # einmal
npm run check:dorf
npm run check:stimmen
```

Beide Befehle enden mit Exit-Code 1, solange es FEHLER gibt. Hinweise sind erlaubt, aber lies sie. Arbeite in Stapeln: schreiben, prüfen, Fehler beheben, committen.

## Git

- Arbeite auf einem eigenen Zweig `codex/<auftrag>` (zum Beispiel `codex/probe`), nie auf `main`.
- Committe nach jedem grünen Stapel mit einer kurzen deutschen Nachricht und pushe den Zweig.
- Kein Force-Push, kein Rebase fremder Commits.
