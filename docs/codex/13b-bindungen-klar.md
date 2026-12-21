# Auftrag 13b: Bindungen klar machen (zweiter Durchgang)

Auftrag 13 ist durch, alle 200 Personen haben `bonds[].said`, `bonds[].mourn` und `protects[].said`. Gelesen im Gespräch sind viele Sätze aber **Rätsel**: Sie verweisen auf Dinge, die der Zuhörer nicht kennt, und stopfen eine Eigenheit hinein, statt die Bindung zu sagen.

> **Brack:** Wo warst du in der Nacht?
> **Ernest Ackroyd:** Ich war zu Hause. Bei uns im Stall darf nur Großvater Abel den Fahrplan ändern. Selbst der Sonntag wartet, bis der Herr die Uhr zuklappt.

> **Louisa Kilvert:** Das große T auf meinem Rücken hat {Name} mir vorgezeichnet. An der Haltestelle zieh ich den Mantel aus, damit jeder sein Werk sieht.

Welcher Herr? Welche Uhr? Welches T? Der Spieler versteht nur Bahnhof. Du gehst **alle** drei Felder in allen 200 Personendateien noch einmal durch und schreibst jeden Satz um, der so ist. Gute Sätze bleiben stehen.

Zweig `codex/bindungen-klar` von `origin/main` (Auftrag 13 ist dann schon gemergt). Alle Regeln aus `13-bindungen.md` gelten weiter.

## So soll ein Satz sein

1. **Erst die Bindung, ausgesprochen.** Im ersten Halbsatz steht, was {Name} für die Person ist: „{Name} ist mein Schwiegervater“, „{Name} schuldet mir sechs Schilling“, „Mit {Name} hab ich zwölf Jahre im Torf gestanden“. Bei `complicity` steht da, dass die beiden etwas teilen, ohne es zu sagen.
2. **Dann genau ein konkretes Ding, das jeder versteht.** Eine Gewohnheit, ein Gegenstand, ein Streit, ein Gefallen. Es muss ohne Vorwissen verständlich sein: kein „der Herr“, „die Sache“, „das T“, „der Fahrplan“, wenn nicht im selben Satz steht, was das ist.
3. **Höchstens eine Eigenheit**, und nur, wenn sie im Satz erklärt ist. Lieber gar keine als eine, die man nicht versteht.
4. **Klingt wie gesprochen.** Lies den Satz laut hinter „Was hältst du von {Name}?“ oder hinter „Ich war zu Hause. Frag {Name}.“ Wenn ein Fremder nachfragen müsste, was gemeint ist, schreib ihn um.
5. **Kurz:** höchstens 160 Zeichen, ein bis zwei Sätze.
6. **Auf die Frage nach dem Opfer ist der Satz die ganze Antwort** (seit PR 146): `mourn` (und `said` bei lebenden Opfern) steht dann allein hinter „Was weißt du über {Name}?“. Er muss für sich stehen und den Menschen mit {Name} nennen, nicht nur „er“ oder „sie“. Bei Ort und Meinung hängt `said` dagegen hinter einer Antwort, die {Name} schon genannt hat: dort reicht {Name} einmal, am Anfang.

Vorher und nachher:

- „Bei uns im Stall darf nur Großvater Abel den Fahrplan ändern.“ → „{Name} ist mein Großvater. Wann bei uns gegessen wird, bestimmt er nach seiner Taschenuhr, nicht nach dem Hunger.“
- „Das große T auf meinem Rücken hat {Name} mir vorgezeichnet.“ → „{Name} malt die Schilder für den Bahnsteig, und mir hat er umsonst die Haustür gestrichen. So einen verpfeift man nicht.“
- `mourn`: „Mama {Name} hat mir die Bäuche auf den Bildern alle geschenkt.“ → „Meine Mama {Name} hat mir jeden Abend aus der Zeitung vorgelesen, auch die Todesanzeigen. Wer liest mir jetzt ihre vor?“

## Vorgehen

- Stapel von 25 Personen, alphabetisch.
- Nach jedem Stapel `npm run check:dorf` (0 Fehler), committen, pushen.
- Nach jedem zweiten Stapel `npm run probe:gespraech -- 1-30 gespraeche 1`, deine Sätze suchen und laut mit der Frage davor lesen.

## Abschlussnotiz (`docs/codex/bindungen-klar-notiz.md`)

Wie viele Sätze du umgeschrieben hast (je Feld) und zehn Beispiele vorher/nachher.

## Grenzen

Nur `bonds[].said`, `bonds[].mourn`, `protects[].said` in den Personendateien und die Notiz. Nichts unter `src/`, `tests/`, `content/stimmen/`.
