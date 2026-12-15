# Auftrag 02b: Personen parallel ausschreiben

Auftrag 02 läuft jetzt in mehreren Codex-Läufen gleichzeitig. Jeder Lauf hat einen eigenen Ordner, einen eigenen Zweig (`codex/personen-a` bis `codex/personen-d`) und eine eigene Liste von Slugs in `TEIL.txt` im Ordner. Alles aus `02-personen.md` gilt, mit diesen Abweichungen:

## Was du schreibst

- **Nur** `content/dorf/hagsend/personen/<slug>.json` für die Slugs in `TEIL.txt`. Keine andere Datei anlegen oder ändern: keine schon vorhandene Person, nicht `liste.json`, nicht `dorf.json`, nichts in `src/`, `tests/`, `docs/`.
- Personen aus anderen Teilen schreibt gleichzeitig ein anderer Lauf. Du darfst auf sie verweisen (Bindungen, Feinde, Mitwisser, `protects`), wenn sie in `liste.json` stehen. Lies ihre Zeile in `liste.json`, damit es zur `idea` passt.
- Gegenseitiges trägst du **nur auf deiner Seite** ein. Die Gegenseite (`owed` zu deinem `owes`, Familie, erwiderte Liebe) ergänzt Claude nach dem Zusammenführen per Skript. Verweise also genau und mit Notiz, damit die Gegenseite klar ist.
- Die zweite Eigenheit der 8 ersten Figuren und `wealth`/`price` der 14 alten Personen sind **nicht** Teil dieses Auftrags.

## Prüfen

`npm run check:dorf -- --offen`. Mit `--offen` sind Verweise auf noch ungeschriebene Personen aus `liste.json` nur der Hinweis OPEN_PERSON. Alle FEHLER beheben, wie gehabt.

## Stapel und Abschluss

Stapel von 10 bis 15 Personen, familienweise. Nicht selbst committen oder pushen; das Sicherungsskript im Ordner macht das. Fertig, wenn jeder Slug aus `TEIL.txt` eine Datei hat und `check:dorf -- --offen` 0 FEHLER zeigt. Dann eine kurze Notiz in `content/dorf/hagsend/notiz-<teil>.md` (Teil a bis d): welche Verweise in andere Teile gehen und welche Gegenseiten Claude ergänzen soll.
