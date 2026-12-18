# Auftrag 08: Klartext im Verhör (GPT Work)

Auftrag 06 hat geprüft, ob eine Antwort zur Frage **passt**. Seb hat danach weitergespielt und sagt: „Schon besser, aber seehr random Text immer noch.“ Viele Zeilen passen formal, sind aber so abstrakt, poetisch oder angedeutet, dass man nicht versteht, was die Person sagen will. Dieser Auftrag macht aus ihnen Klartext.

Alles aus `regeln.md` und `bausteinformat.md` gilt, besonders „Was eine Antwort sein muss“. Zweig `codex/klartext` von `origin/main`.

## Sebs Beispiele

| Frage | Antwort im Spiel | Was nicht stimmt |
|---|---|---|
| Über das Opfer | „Mir war sein Gruß genug.“ | Gemeint ist „ich kannte ihn kaum“. Klingt aber, als wäre vorher von einem Gruß die Rede gewesen. |
| Wer war es? | „Bei {Verdaechtiger} frag ich mich’s manchmal. Dann vergess ich’s.“ | Zählt im Spiel als Anschuldigung (Druckmittel!), ist aber kaum eine. |
| Über das Opfer | „Meine Meinung wiegt so viel wie deine. Weißt du noch was?“ | Gegenfrage ohne Bezug zur Frage. Worauf soll man antworten? |

## Die Probe für jede Zeile

Stell dir einen Spieler vor, der **nur die Frage und diese eine Antwort** liest, ohne das Gespräch davor. Versteht er sofort, was die Person meint?

- **Ja:** Zeile bleibt.
- **Nein:** umschreiben, sodass sie es tut. Der Witz, die Bosheit und die Stimme der Person bleiben, aber die **Aussage kommt zuerst** und ist eindeutig. Ein Bild pro Zeile reicht, keine verschachtelten Metaphern.

## Regeln je Frage

| Frage | `truth` / `lie` muss enthalten | Beispiel |
|---|---|---|
| `about_victim` | etwas Konkretes über das Opfer: wie man es kannte, was es tat, was man von ihm hielt | „Kannte ihn nur vom Grüßen. Mehr wollte ich auch nicht.“ |
| `suspicion` | eine klare Beschuldigung mit `{Verdaechtiger}` **und** einen Grund oder ein Gefühl dazu. Wer nur andeutet, ist `evade`. | „{Verdaechtiger}. Der hatte Streit mit ihm, das ganze Dorf hat’s gehört.“ |
| `whereabouts` | den Ort `{Ort}`, kurz, ohne Rätsel | „War {Ort}. Frag {Zeuge}, wenn du mir nicht glaubst.“ |
| `about_person` | eine Meinung über `{Person}`, die zum `toward` passt | „{Person}? Fleißig, aber redet zu viel.“ |
| `own_secret` | ein Leugnen oder Zugeben, das man als solches erkennt | |
| `deflect` (außer `suspicion`) | eine Gegenfrage, die **sich auf die gestellte Frage bezieht** und die man beantworten kann | Über das Opfer: „Warum willst du das wissen? Hat dich einer geschickt?“ |
| `evade`, `refuse`, `feign` | erkennbares Ausweichen, Verweigern, Dummstellen | „Dazu sag ich nichts.“ |

Und für alle:

- **Keine Verweise auf Dinge, die nicht im Gespräch vorkommen**: kein „vorhin“, „sein Gruß“, „die Suppe“, „wie gesagt“, außer bei `nachhaken`.
- **Konkret statt abstrakt**: Dinge aus dem Dorf (Moor, Mühle, Taverne, Kirche, Torf, Netze), Taten, Zeiten. Nicht „Meine Meinung wiegt so viel wie deine“, sondern was die Person wirklich denkt.
- **Kurz**: ein bis drei Sätze.
- Dunkler Humor, Lügen, Grobheit bleiben erwünscht. Klar heißt nicht brav.

## Stimme der Person (`voiceRules` in `content/dorf/hagsend/personen/*.json`)

Die Engine hängt manchmal einen Vorsatz (`prefixes`) oder Nachsatz (`suffixes`) der Person an eine allgemeine Antwort. Steht dort eine Handlung oder Szene („Heb mir mal das Glas auf.“), wirkt das hinter jeder Antwort zufällig. Prüfe alle 200 Personen: Vor- und Nachsätze müssen **hinter jeder beliebigen Antwort** passen, also kurze Floskeln, Ausrufe, Anreden („Ehrlich.“, „Pah.“, „Merk dir das.“). Sätze mit Sie oder mit einer Szene umschreiben. Nur `prefixes` und `suffixes` ändern, sonst nichts in den Personendateien.

## Ablauf

1. `npm ci`, `npm run probe:verhoer -- 1-80 probe.jsonl` (nicht committen).
2. Zähle, wie oft jede `blockId` vorkommt. Arbeite **die häufigsten zuerst** ab, in Stapeln von 300 ids. Ziel: alle ids, die in der Probe mindestens zweimal vorkommen, dazu **alle** `suspicion`-Zeilen mit `truth`/`lie` (in `content/stimmen/**` und den Signatursätzen).
3. Danach die `voiceRules`.
4. Nach jedem Stapel: `npm run check:stimmen` und `npm run check:dorf` (0 Fehler), `npx vitest run tests/village-interrogation.test.ts tests/village-investigation.test.ts tests/village-run.test.ts` grün, committen, pushen.
5. Zum Schluss neue Probe 1-40, 100 zufällige Wechsel mit der Probe von oben lesen. Was durchfällt, nachbessern.
6. Bericht `docs/codex/klartext-bericht.md`: Zahlen je Stapel, 10 Vorher-Nachher-Beispiele, was dir an der Engine auffällt.

## Grenzen

- Nur `content/stimmen/**`, `voiceRules.prefixes`/`suffixes` in den Personendateien und der Bericht. Nichts unter `src/` oder `tests/`.
- ids, `stance`, `toward`, Bedingungen bleiben. Ändert sich durch dein Umschreiben die Haltung (eine Andeutung wird `evade`), trag die neue Haltung ein.
- Läuft parallel zu Auftrag 07 auf einem eigenen Zweig. Wenn beide dieselbe Signaturdatei ändern, löst Claude das beim Mergen.
