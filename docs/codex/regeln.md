# Regeln für alles, was du über Hagsend schreibst

## Das Dorf

Hagsend ist ein Moordorf am Ende einer stillgelegten Bahnlinie, viktorianisch-okkult: Nebel, Gaslaternen, Torf, Aberglaube, der echt ist. Kern mit Kirche, Taverne „Zum Ersoffenen Hund“, Markt und Wachstube. Umland mit Torfstecherei, Wassermühle, verfallenem Kloster, drei Einzelhöfen, Friedhof mit Leichenhalle und Steinbruch. Vor zwölf Jahren fuhr ein Zug ins Moor, 31 Tote.

Lies `content/dorf/hagsend/dorf.json` (4 Lager, 5 Geheimsekten, 6 übernatürliche Gesetze) und die vorhandenen Personen in `content/dorf/hagsend/personen/`. Edith Scrope, Hamish Crowle und Thomasin Bettany sind gute Vorbilder für Tiefe und Ton.

## Ton

- **Jeder lügt.** Jede Person hat Geheimnisse und eine Standardlüge. Misstrauen gegen den Ermittler und gegeneinander ist der Normalfall.
- **Brutal und konkret.** Groteske, greifbare Details statt Adjektive: nicht „sie ist unheimlich“, sondern „sie kocht jedem Toten seine Lieblingssuppe und isst sie selbst“.
- **Trockener, schwarzer Humor.** Leute sagen Schreckliches beiläufig.
- **Kein 0815.** Verboten sind Floskeln wie „Ich habe nichts gesehen“, „Das ist ja schrecklich“, „Er war ein guter Mann“, „Hier passiert doch sonst nie etwas“. Wenn ein Satz in jedem Krimi stehen könnte, streich ihn.
- **Irre ist erlaubt.** Jede Person hat mindestens eine Sache, die komplett verrückt ist, und diese Sache hat Folgen im Spiel.
- **Übernatürliches ist echt,** aber hinter fast jeder übernatürlichen Tat steht ein Mensch, der es benutzt hat.
- **Echte Folgen.** Unschuldige können hängen, der Ermittler kann verletzt, verflucht oder aus dem Dorf gejagt werden.

## Lehren aus der Probe

Die Probe (Dezember 2026) war gut. Daran hältst du dich:

- **Gut:** konkrete Dinge und Handgriffe. „{Zeit}? Ganz bestimmt {Ort}. Kinn hoch, dein oberster Knopf ist lose. So. Jetzt sitzt der für immer.“ „{Opfer}? Ich würd mir die Hände in die Taschen nähen, eh ich da auch nur den kleinen Finger dranleg.“ Jede Person hat ein Ding, mit dem sie redet (Faden, Waage, Fahrkarte, Suppe).
- **Zu viel:** Sätze, die nach Gedicht klingen statt nach Dorf. „Ich spür die Wörter schon mit den Füßen scharren.“ „Die Stunde hat der Nachtzug abgeholt.“ Ab und zu ist so ein Satz gut, bei Wahn sogar richtig. Aber höchstens jeder zehnte Satz darf so sein. Die Leute sind Torfstecher, Wirtinnen und Totengräber, keine Dichter.
- **Probe beim Schreiben:** Würde das jemand mit Dreck unter den Fingernägeln in einer Kneipe sagen? Wenn nicht, einfacher machen.
- **Abwechslung:** Kein Satzanfang mehr als dreimal pro Zelle (`check:stimmen` meldet NEAR_DUPLICATE). Nicht jeder Satz braucht eine Pointe, manche sind nur grob, kurz oder müde.

## Harte Grenzen

- Keine sexuelle Gewalt, in keiner Form, auch nicht angedeutet oder als Vergangenheit.
- Nichts Sexuelles mit oder über Personen unter 18. Das gilt auch für Andeutungen, Doppeldeutigkeiten und das Umfeld: Kein Kind bedient „Herren“, wartet auf ausgezogene Männer oder hilft bei etwas, das nach Bordell klingt. Wenn ein Satz über ein Kind bei einem Erwachsenen anzüglich wäre, schreib ihn um.
- Anzüglichkeit, Flirten und Necken unter Erwachsenen sind erwünscht, auch gegenüber dem Ermittler (Tag `flirt`).
- Kinder können Opfer oder Motiv sein. Gewalt gegen Kinder wird nie beschrieben.
- Keine echten Personen, Marken oder Orte aus der wirklichen Welt außer allgemeinen Dingen wie „London“.

## Namen

Englisch klingende Namen, passend zur Zeit (Edith, Cuthbert, Thomasin, Hamish, Ezekiel). Kein vollständiger Name aus `docs/codex/nebelakten-namen.txt`, gleiche Nachnamen nur mit gutem Grund. `check:dorf` prüft das. Familien teilen sich den Nachnamen.

## Sprache

Deutsch, mit ordentlichen Umlauten (ä, ö, ü, ß), deutsche Anführungszeichen „so“. Die Leute reden, wie Leute reden: kurze Sätze, abgebrochene Gedanken, Dialekt nur als Würze.
