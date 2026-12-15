# Auftrag 03b: Textbank Stufe 2, Teil für GPT Work

Der Laptop-Lauf von Auftrag 03 schreibt in `content/stimmen/<anlass>/<gefühl>.jsonl`. Dieser Teil läuft parallel und darf dort **nichts** ändern. Alles aus `03-textbausteine.md` gilt, mit diesen Abweichungen:

- Zweig `codex/stimmen-gpt` von `origin/main`.
- Schreib nur in den eigenen Ordner `content/stimmen/gpt/<anlass>/<gefühl>.jsonl`.
- Jede `id` beginnt mit `gpt.` (zum Beispiel `gpt.pressured.anger.0001`), damit es keine Überschneidung mit dem Laptop gibt.
- Nur diese Anlässe, in dieser Reihenfolge: `pressured`, `secret_exposed`, `heartpiece_lost`, `out_of_patience`, `own_secret`. Ziel: jede Zelle (Anlass × Gefühl × Haltung) aus diesen Anlässen kommt zusammen mit der vorhandenen Bank auf mindestens 150 Bausteine.
- Lies vorher die vorhandenen Bausteine derselben Zelle. Nichts wiederholen, keine gleichen Satzanfänge in Serie (NEAR_DUPLICATE).
- Nach jedem Anlass `npm run check:stimmen` (0 FEHLER), committen („Stimmen GPT: pressured“) und pushen. Wenn du nicht pushen kannst: am Ende den Ordner `content/stimmen/gpt/` als ZIP ausgeben.
