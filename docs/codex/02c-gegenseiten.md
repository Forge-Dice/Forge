# Auftrag 02c: Gegenseiten der Bindungen ausschreiben

Nach dem parallelen Schreiben der Personen hat Claude 124 fehlende Gegenseiten per Skript ergänzt (Familie, Schulden, Mitwisser). Deren `note` ist nur kopiert und beginnt mit „Aus Sicht von <Name>: …“, steht also in der falschen Perspektive.

- Zweig `codex/gegenseiten` von `origin/main`.
- Finde alle Bindungen in `content/dorf/hagsend/personen/*.json`, deren `note` mit „Aus Sicht von“ beginnt (`grep -l "Aus Sicht von"`).
- Schreib jede dieser `note` neu, aus Sicht der Person, in deren Datei sie steht: was sie über die andere Person denkt, konkret, mit einem Detail, im Ton von `docs/codex/regeln.md`. Ein bis zwei Sätze. Die Bindung muss zur Bindung der Gegenseite passen (lies deren Datei).
- `to`, `kind` und `strength` nicht ändern. Sonst nichts in den Dateien ändern.
- `npm run check:dorf` (0 FEHLER), committen, pushen. Wenn du nicht pushen kannst: die geänderten Dateien als ZIP ausgeben.
