# Auftrag 02: alle Personen ausschreiben

Ziel: für jeden Eintrag in `content/dorf/hagsend/liste.json` eine volle Personendatei. In der Endfassung ist jede der ~200 Personen eine volle Figur, keine Statisten.

## Vorbereitung

1. Lies `AGENTS.md`, `docs/codex/regeln.md`, `docs/codex/personenformat.md`.
2. Lies `liste.json`, `dorf.json` und alle vorhandenen Personen.
3. Zweig `codex/personen`.

## Vorgehen in Stapeln

Arbeite in Stapeln von 15 bis 20 Personen, am besten familien- oder nachbarschaftsweise, damit die Verbindungen stimmen:

1. Schreib die Dateien des Stapels nach `personenformat.md`. Name, Geschlecht, Alter, Beruf, Wohnort, Lager, Sekte und Temperament genau wie in `liste.json`.
2. Trag Gegenseitiges auf beiden Seiten ein: Familie, Liebe (wenn erwidert), Schulden (`owes` hier, `owed` dort). Du darfst dafür bei schon geschriebenen Personen Bindungen, Feindschaften und Mitwisser **ergänzen**, aber nichts löschen oder umschreiben.
3. `npm run check:dorf`. Alle FEHLER beheben. Hinweise lesen, die meisten bis zum Ende abbauen.
4. Committen („Personen: Familie Marl und Nachbarn“), pushen, nächster Stapel.

## Worauf es ankommt

- **Tiefe wie Edith Scrope.** 2 bis 4 Geheimnisse, eins davon ab Schwere 3, das ihr wirklich schaden würde. 2 bis 3 Eigenheiten, die im Spiel etwas bewirken. Eine Standardlüge, die eins der Geheimnisse schützt.
- **Das Netz.** Jedes Geheimnis hat mindestens einen Mitwisser im Dorf, wo es Sinn ergibt. Jede Person hasst jemanden und wird von jemandem gehasst. Jede deckt jemanden.
- **Herzstücke.** 1 bis 3 pro Person, verschiedene Arten. Tiere, Gegenstände, Orte, die eine Fallgeschichte tragen könnten („Wer hat die Ziege der Hebamme ersäuft?“).
- **Stimme als Daten.** `voiceRules` immer ausfüllen: Anrede, Namensstil, und bei mindestens der Hälfte ein Vor- oder Nachsatz oder ein Wortersatz. Zwei Personen dürfen nicht gleich klingen.
- **Kinder.** Können Geheimnisse, Herzstücke, Feinde und Bindungen haben, aber `capableOf` leer, keine Sekte unter 14, keine Liebesbindung unter 18.
- **Keine Wiederholung.** Bevor du ein Geheimnis oder eine Eigenheit schreibst, schau, ob es etwas Ähnliches schon gibt.

## Abschluss

Alle Einträge aus `liste.json` haben eine Datei, `npm run check:dorf` zeigt keine FEHLER, `pendingPeople` in `dorf.json` enthält nur noch Tote. Zum Schluss committen, pushen, und eine kurze Notiz in `docs/codex/personen-notiz.md`, welche Hinweise bewusst stehen bleiben und warum.
