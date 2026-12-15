# Auftrag 02: alle Personen ausschreiben

Ziel: für jeden Eintrag in `content/dorf/hagsend/liste.json` eine volle Personendatei. In der Endfassung ist jede der ~200 Personen eine volle Figur, keine Statisten. Das ist der wichtigste Auftrag: Auf diesen Personen bauen alle Fälle auf.

Voraussetzung: Auftrag 01 ist fertig und `liste.json` liegt auf `main`. Wenn nicht, brich ab und sag es.

## Vorbereitung

1. `AGENTS.md`, Abschnitt „Vor jedem Auftrag“ (neuester Stand, Zweig `codex/personen` von `origin/main`).
2. Lies `docs/codex/regeln.md` und `docs/codex/personenformat.md` ganz.
3. Lies `liste.json`, `dorf.json` und **alle** vorhandenen Personen. Die 14 bisherigen sind der Maßstab, Nell Bunce und Prudence Crowle die besten Beispiele.

## Vorgehen in Stapeln

Arbeite in Stapeln von 15 bis 20 Personen, familien- oder nachbarschaftsweise, damit die Verbindungen stimmen:

1. Schreib die Dateien des Stapels nach `personenformat.md`. Name, Geschlecht, Alter, Beruf, Wohnort, Lager, Sekte und Temperament genau wie in `liste.json`. Die `idea` aus der Liste ist der Kern, du darfst sie ausbauen, aber nicht umdrehen.
2. Trag Gegenseitiges auf beiden Seiten ein: Familie, Liebe (wenn erwidert), Schulden (`owes` hier, `owed` dort). Bei schon geschriebenen Personen darfst du Bindungen, Feindschaften, Mitwisser und Eigenheiten **ergänzen**, aber nichts löschen oder umschreiben.
3. `npm run check:dorf`. Alle FEHLER beheben. Hinweise lesen und die meisten bis zum Ende abbauen.
4. Committen („Personen: Familie Marl und Nachbarn“), pushen, nächster Stapel.

Wenn du nach einer Pause weitermachst: `npm run check:dorf` zeigt unter ROSTER_OPEN, wie viele Personen fehlen. Mach mit denen weiter, nichts doppelt schreiben.

## Worauf es ankommt

- **Tiefe wie Nell Bunce.** 2 bis 4 Geheimnisse, eins davon ab Schwere 3, das ihr wirklich schaden würde. 2 bis 3 Eigenheiten, die im Spiel etwas bewirken (`behaviour`: ein Hinweis, eine Gefahr, ein Verhalten im Verhör). Eine Standardlüge, die eins der Geheimnisse schützt.
- **Das Netz.** Jedes Geheimnis hat, wo es Sinn ergibt, mindestens einen Mitwisser im Dorf. Jede Person hasst jemanden, wird von jemandem gehasst und deckt jemanden. Fälle entstehen aus diesem Netz: Wer mit niemandem verbunden ist, kommt in keinem Fall gut vor.
- **Taten müssen möglich sein.** Wer `capableOf` „murder“ hat, braucht ein Motiv im Netz (Feind, Schuld, Geheimnis, das jemand kennt). Wer `hasKilled` hat, braucht das passende Geheimnis.
- **Herzstücke.** 1 bis 3 pro Person, verschiedene Arten. Tiere, Gegenstände, Orte, die einen eigenen Fall tragen könnten („Wer hat die Ziege der Hebamme ersäuft?“). `genus` angeben, wenn der Name keinen Artikel hat oder Mehrzahl ist.
- **Preis.** `wealth` und `price` immer ausfüllen. Der Preis folgt aus der Person: Wer Geld verachtet, nimmt Gefallen; wer im Gewichtsbund ist, nimmt Gerede. `favourite` und `favourAsk` sind so konkret, dass man sie im Spiel als Auftrag geben kann. Bei den 14 vorhandenen Personen ergänzt du beides auch.
- **Stimme als Daten.** `voiceRules` immer ausfüllen: Anrede, Namensstil, bei mindestens der Hälfte ein Vor- oder Nachsatz oder ein Wortersatz, und `forbiddenTags`, wo etwas nicht zur Person passt. Zwei Personen dürfen nicht gleich klingen.
- **Die 8 ersten Figuren** (Dunnage, Gall, Vantry, Scrope, Marl, Rush, Bettany, Crowle) haben je nur eine Eigenheit. Gib jeder eine zweite, passend zu dem, was es schon gibt.
- **Kinder.** Können Geheimnisse, Herzstücke, Feinde und Bindungen haben, aber `capableOf` leer, keine Sekte unter 14, keine Liebesbindung unter 18.
- **Keine Wiederholung.** Bevor du ein Geheimnis oder eine Eigenheit schreibst, such im Ordner nach Ähnlichem (`grep`). 200 Personen, 200 verschiedene Abgründe.

## Abschluss

Alle Einträge aus `liste.json` haben eine Datei, `npm run check:dorf` zeigt keine FEHLER, `pendingPeople` in `dorf.json` enthält nur noch Tote. Committen, pushen, und eine Notiz in `docs/codex/personen-notiz.md`: welche Hinweise bewusst stehen bleiben und warum, welche Familien und Feindschaften die stärksten Fallgeschichten tragen.
