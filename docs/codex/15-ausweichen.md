# Auftrag 15: Ausweichen mit Bezug

Wenn eine Person einer Frage ausweicht, nimmt das Spiel meistens einen Satz aus der allgemeinen Bank. Viele dieser Sätze haben mit der Frage nichts zu tun:

> **Brack:** Was verschweigst du mir?
> **Person:** Weichere Stühle gab’s auch mal.

> **Brack:** Wo warst du in der Nacht?
> **Person:** Stell dir den Büttel im Badezuber vor!

> **Brack:** Was weißt du über Victor Stannard?
> **Person:** Du und dein Schatten, bringt sie her!

So liest sich ein Ausweichen wie Unsinn, und Seb liest das Gespräch nicht mehr weiter. Ausweichen ist erlaubt und gut, aber man muss **hören, dass die Person dieser Frage ausweicht**.

Du gehst alle Ausweich-Zeilen der allgemeinen Bank zu den fünf Fragen durch, behältst die guten, schreibst die reparierbaren um und löschst den Rest.

Alles aus `regeln.md` und `bausteinformat.md` gilt. Zweig `codex/ausweichen` von `origin/main`.

## Welche Zeilen

In diesen Ordnern, alle Dateien `content/stimmen/<ordner>/*.jsonl`, **und** dieselben Ordner unter `content/stimmen/gpt/` und `content/stimmen/gpt3/` (zum Beispiel `content/stimmen/gpt3/whereabouts/`, `content/stimmen/gpt/own_secret/`). Die werden im Spiel genauso gezeigt:

| Ordner | Frage |
|---|---|
| `own_secret` | „Was verschweigst du mir?“ / Brack sagt ein Gerücht über die Person |
| `whereabouts` | „Wo warst du in der Nacht?“ |
| `about_victim` | „Was weißt du über {Opfer}?“ |
| `suspicion` | „Wer war es deiner Meinung nach?“ |
| `about_person` | „Was hältst du von {Person}?“ |

Nur Zeilen mit `stance` `evade` oder `feign` und **ohne** `villager`. Alles andere (truth, lie, refuse, deflect, Signatursätze) bleibt, wie es ist.

## Wann eine Zeile gut ist

Lies sie laut direkt hinter der Frage. Sie ist gut, wenn ein Zuhörer ohne Vorwissen sofort merkt:

1. **Die Person geht auf diese Frage ein** und gibt keine Antwort. Sie nennt die Sache (die Nacht, den Ort, das Opfer, den Täter, die Person, das Geheimnis) oder spricht sie klar an („Wo ich war?“, „Über die red ich nicht.“, „Wer’s war, sollst du rausfinden, nicht ich.“).
2. **Warum** sie ausweicht, in ihrer Art: Angst, Trotz, Spott, Gier („Das kostet“), Gleichgültigkeit, Wahn. Das Gefühl der Datei (`feeling`) muss man hören.
3. **`feign`** tut unwissend, und zwar über genau das Gefragte: „Welche Nacht? Für mich war’s eine wie jede.“ Nicht: „Die Frage ist unverständlich!“ (Floskel).
4. **Ein Themenwechsel ist erlaubt, wenn er hörbar einer ist:** „Victor? Lass uns lieber vom Wetter reden, das ist gesünder.“ Verboten ist der stumme Sprung zu Hüten, Stühlen, Tee, Schatten oder Mond.
5. **Keine Floskel, nichts aus jedem Krimi.** „Kein Kommentar“, „Ich weiß von nichts“, „Das geht dich nichts an“ allein sind zu wenig. Mit einem konkreten Grund dahinter dürfen sie bleiben.
6. **Die Antwort steht im ersten Satz.** Das Spiel kürzt Ausweich-Zeilen auf etwa 110 Zeichen. Höchstens zwei kurze Sätze.
7. **Bei `own_secret`** hat Brack gerade ein Gerücht über die Person gesagt, das du nicht kennst („Deine Laterne soll immer zur selben Hütte führen.“). Die Zeile muss zu jedem Gerücht passen: auf Gerede, Leute, Neid, Tratsch, „das hast du von wem?“ eingehen, nicht auf eine bestimmte Sache. Und sie fängt **nicht** mit einem Abwinken an wie „Lass doch die Leute reden.“ oder „Gerede.“: so einen Satz setzt das Spiel beim ersten Fragen schon davor, sonst steht es doppelt da.
8. Platzhalter nur, wenn sie zur Frage gehören: `{Opfer}` und `{Tat}` bei `about_victim`, `{Person}` bei `about_person`, `{Zeit}` bei `whereabouts`. Kein `{Verdaechtiger}` und kein `{Besitzer}` in einem Ausweichen, die sind dort oft leer oder falsch.

## Was du tust

- **Behalten**, was gut ist. Nicht umformulieren, nur weil es geht.
- **Umschreiben**, wenn der Ton oder ein Bild gut ist, aber der Bezug zur Frage fehlt. Die `id` bleibt dann gleich.
- **Löschen**, was nicht zu retten ist (ganze Zeile entfernen).
- **Neu schreiben**, wenn in einer Datei für eine Haltung weniger als **150 gute Zeilen** übrig bleiben. Neue IDs fortlaufend nach dem Schema in `bausteinformat.md`, keine bestehende ID doppelt.

Achte bei `about_victim` auf `victimKind`: Ein Satz, der nur für Menschen passt, bekommt `["human"]`. Das Opfer kann auch leben (Diebstahl, Fluch): Sätze mit Tod, Grab oder „war ein …“ nur mit Bedacht, das Spiel überspringt sie dann.

## Vorgehen

- Ordner für Ordner, in der Reihenfolge der Tabelle. Innerhalb eines Ordners Datei für Datei (ein Gefühl pro Datei).
- Nach jeder Datei `npm run check:stimmen` (0 Fehler), nach jedem Ordner committen und pushen.
- Nach jedem Ordner eine Probe: `npm run probe:gespraech -- 1-40 gespraeche 1`, dann `grep -B1 "weicht der Frage aus\|stellt sich unwissend" gespraeche/*.md | head -80` und die Zeilen mit Bracks Frage davor lesen. Wenn noch Sprünge drin sind, such ähnliche Zeilen in den Dateien und reparier sie mit.

## Abschlussnotiz (`docs/codex/ausweichen-notiz.md`)

Je Ordner: Zeilen vorher, behalten, umgeschrieben, gelöscht, neu. Zehn Beispiele vorher/nachher mit der Frage davor.

## Grenzen

Nur `evade`- und `feign`-Zeilen ohne `villager` in den fünf Ordnern oben (auch unter `gpt/` und `gpt3/`), und die Notiz. Nichts in `content/stimmen/figuren/`, `content/stimmen/antworten/`, `greeting/`, nichts unter `src/`, `tests/`, `content/dorf/`.
