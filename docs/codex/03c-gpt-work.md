# Auftrag 03c: Textbank Stufe 3, 20.000 Bausteine für GPT Work

Stufe 1 und 2 sind fertig (jede Zelle hat mindestens 150). Der Laptop-Lauf schreibt weiter in `content/stimmen/<anlass>/<gefühl>.jsonl`. Dieser Auftrag läuft parallel und darf dort **nichts** ändern. Alles aus `03-textbausteine.md` (vor allem „Stufe 3“ und „Abwechslung erzwingen“) und `bausteinformat.md` gilt, mit diesen Abweichungen:

- Zweig `codex/stimmen-gpt3` von `origin/main`.
- Schreib nur in den eigenen Ordner `content/stimmen/gpt3/<anlass>/<gefühl>.jsonl`.
- Jede `id` beginnt mit `gpt3.` (zum Beispiel `gpt3.about_victim.grief.any.00001`).
- **Ziel: 20.000 neue Bausteine**, verteilt auf alle 10 Anlässe und alle 8 Gefühle (je Anlass etwa 2.000). Jeder Baustein muss mindestens eins davon haben, sonst zählt er nicht:
  1. `victimForm` (f, m, n, pl) mit Pronomen fürs Opfer,
  2. `victimKind` animal, thing oder place mit einem Satz, der nur dafür passt,
  3. `temperament`-Filter (soft, hard, cold, sly, mad), sodass derselbe Anlass bei jedem Temperament anders klingt,
  4. einen der Tags `flirt` (nur Erwachsene), `crude`, `threat`, `laugh`, `money`, `gossip`, `occult`, `religious`, `child` (Sprecher unter 16), `old` (über 70), `moor`, `food`, `drink`.
- Lies vor jeder Zelle die vorhandenen Bausteine dieser Zelle (auch im Laptop-Ordner). Nichts wiederholen, keine Satzanfänge in Serie.
- Arbeite in Stapeln von etwa 1.000. Nach jedem Stapel `npm run check:stimmen` (0 FEHLER), committen („Stimmen GPT3: about_victim, 1.000“) und pushen. Wenn du nicht pushen kannst: am Ende den Ordner `content/stimmen/gpt3/` als ZIP ausgeben.
