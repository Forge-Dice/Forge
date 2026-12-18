# Klartext im Verhör · Auftrag 08

Auf `codex/klartext` wurden **7.167 verschiedene Antworttexte** und **352 Vor- und Nachsätze** geändert. Alle drei Beispiele aus dem Auftrag sind dabei. Die Zeilen sollen auch dann verständlich sein, wenn man nur die Frage und die einzelne Antwort sieht. Eine verdächtigte Person wird ausdrücklich benannt. Gefühle, Gerüchte und Aberglaube dürfen den Verdacht begründen, ohne dem Spieler eine neue Fallspur zu versprechen.

## Umfang

Ausgangspunkt war `origin/main` bei `a8e1f3e`. Nach `npm ci` lieferte `npm run probe:verhoer -- 1-80 probe.jsonl` 86.519 Wechsel. Davon enthielten 74.521 eine der 10.824 tatsächlich gezogenen Text-IDs. Dazu kamen 6.392 Einträge mit der Sammelkennung `standardluege`, 5.234 Mal Schweigen und 372 Mal „(dazu kommt nichts)“. Die Probe bleibt außerhalb des Repositorys.

| Auswahl | Geprüfte IDs | Geänderte IDs |
|---|---:|---:|
| Mindestens zwei Einsätze, zusammen 69.470 Vorkommen | 5.773 | 3.442 |
| Alle direkten Verdächtigungen, auch ungezogene | 5.399 | 4.300 |
| Davon Signatursätze | 400 | 346 |
| Überschneidung zwischen häufigen IDs und direkten Verdächtigungen | 636 | 587 |
| Beide Gruppen zusammen, jede ID einmal | 10.536 | 7.155 |
| Zusätzlich Sebs einmal gezogene Gegenfrage zum Opfer | 1 | 1 |
| Weitere einmal gezogene Zeilen aus der Schlusskontrolle | 11 | 11 |
| **In der Rangliste und zusätzlich bearbeitete IDs** | **10.548** | **7.167** |

Bei `suspicion` wurden alle 2.700 Zeilen mit `truth` und alle 2.699 mit `lie` geprüft. 665 davon kamen in der Ausgangsprobe genau einmal vor, 4.098 nie. Alle 5.399 enthalten im Endstand `{Verdaechtiger}`. Bei schwachen Andeutungen wurde die vorhandene Haltung im Wortlaut umgesetzt. Die Spielwerte blieben erhalten.

Die Änderungen verteilen sich auf 4.652 Zeilen zu `suspicion` einschließlich ablenkender und ausweichender Antworten, 1.059 zu `about_person`, 655 zu `whereabouts`, 529 zu `about_victim`, 210 Begrüßungen und 62 zu `own_secret`.

## Zehn Beispiele aus der Textbank

Die ersten drei Zeilen sind die Beispiele aus dem Auftrag. Das Glas aus Beispiel sechs stand direkt in Oliver Nettlebys Signatursatz.

| Frage und ID | Vorher | Nachher |
|---|---|---|
| Was weißt du über das Opfer? <br> `about_victim.indifference.truth.00205` | „Mir war sein Gruß genug.“ | „Kannte ihn nur vom Grüßen. Mehr wollt ich auch nicht.“ |
| Wer war es? <br> `suspicion.indifference.truth.00066` | „Bei {Verdaechtiger} frag ich mich’s manchmal. Dann vergess ich’s.“ | „Ich verdächtige {Verdaechtiger}. Bei dem falschen Lächeln wundert mich gar nichts mehr.“ |
| Was weißt du über das Opfer? <br> `about_victim.indifference.deflect.00012` | „Meine Meinung wiegt so viel wie deine. Weißt du noch was?“ | „Willst du wissen, wie gut ich das Opfer kannte, oder was hier darüber geredet wird?“ |
| Was hältst du von der Person? <br> `about_person.indifference.truth.00011` | „Ich hätt {Person} einen Teller hingestellt und mir am nächsten Tag überlegt, wer sonst noch da war. So viel macht das aus.“ | „{Person} ist still bei Tisch. Ob da ein Teller mehr steht, merk ich erst beim Abwasch.“ |
| Wer war es? <br> `figur.nell-bunce.019` | „Wenn ich dir den Ton pfeif, musst du nicken, Spürnase. Du hörst ja gar nichts. Also gut. Ich glaub, {Verdaechtiger} war’s. Bitte nick jetzt.“ | „Ich glaub, {Verdaechtiger} war’s, Spürnase. Ich wollt dir den Namen lieber pfeifen, aber vor lauter Angst kommt kein Ton raus.“ |
| Wo warst du? <br> `figur.oliver-nettleby.005` | „Sieh mir ruhig ins Auge, Probestück. Ich war {Ort}. Heb mir mal das Glas auf.“ | „Ich war {Ort}, Probestück. Schau mir beim Schwören ruhig fest ins Auge.“ |
| Eigenes Geheimnis <br> `figur.cyril-enderby.006` | „Würdest du’s sehr übel nehmen, wenn ich ausnahmsweise die Münze selber zwischen die Lippen nehm?“ | „Nein, darüber schweig ich. Ich klemm mir sogar eine Münze zwischen die Lippen, damit kein Wort rauskommt.“ |
| Was hältst du von der Person? <br> `about_person.indifference.feign.00039` | „{Person} ist zu schwierig für meinen armen Kopf. Da kannst du lachen, hilft dem Kopf auch nicht.“ | „Keine Ahnung, wer {Person} ist. Lach ruhig, davon fällt’s mir auch nicht ein.“ |
| Wer war es? <br> `basis.suspicion.deflect.003` | „Frag dich lieber, wer dich hergeholt hat. Und warum gerade jetzt.“ | „Wenn du mich fragst, solltest du dir {Verdaechtiger} vorknöpfen. Frag dort, wer’s war.“ |
| Wer war es? <br> `figur.isabel-jopling.017` | „Nicht mit dem Daumen über die Schrift, Trampel! Schreib {Verdaechtiger}, das ist mein Verdacht. Und jetzt lass die Tinte trocknen!“ | „Ich hab {Verdaechtiger} im Verdacht. Drück mir bloß keine Feder in die Hand, ich klecks vor Wut!“ |

## Stimme der 200 Personen

Alle 192 vorhandenen Vorsätze und 191 Nachsätze wurden einzeln geprüft. 170 Vorsätze und 182 Nachsätze wurden geändert. Bei 192 Personen änderte sich mindestens ein Eintrag, bei acht keiner. Die Länge und Reihenfolge der Listen blieben erhalten. Ein Vergleich der JSON-Daten bestätigt, dass alle anderen Felder unverändert sind.

| Person | Vorher | Nachher |
|---|---|---|
| Stanley Wragge | „Sie warten draußen!“ | „Psst.“ |
| Louisa Kilvert | „Achtung am Tor.“ | „Achtung!“ |
| Frank Eldred | „Zuschlag.“ | „Ohne Umschweife.“ |
| Mabel Ormiston | „Langt.“ | „Das wär’s von mir.“ |

Bei Mabel Ormiston endete die Antwort über Clement Ackroyd in Seed 10, Fall 5 früher mit „Das langt. Langt.“. Dieselbe Antwort endet jetzt mit „Das langt. Das wär’s von mir.“

## Gegenprobe und Nachbesserung

Nach der Überarbeitung der Stimmen ergaben die Seeds 1–40 erneut 42.491 Wechsel. Davon hatten 39.826 in beiden Fassungen eine `blockId`, einschließlich `standardluege`. Verglichen wurden dieselben Begegnungen anhand von Seed, Fall, Sprecher, Frage samt Zielperson, Nachhaken und Antwort auf eine Gegenfrage. So bleibt der Vergleich gültig, wenn die Engine einen anderen Baustein zieht.

Aus diesen Paaren wurden mit Python und `random.Random(81218).sample(keys, 100)` in der Reihenfolge der Ausgangsprobe 100 Wechsel ohne Zurücklegen gezogen und beide Fassungen gelesen. Darunter waren 56 Fragen zu Personen, zwölf zum Opfer, neun zum eigenen Geheimnis, acht zum Verdacht, acht zum Aufenthaltsort und sieben Begrüßungen. 52 waren Nachfragen, drei Reaktionen auf eine beantwortete Gegenfrage.

- Vor der Nachbesserung unterschieden sich 53 der 100 Antworten vom Ausgangstext. Vier Wechsel hatten eine andere ID.
- Aus der Lektüre folgten 33 Korrekturen. Beispielsweise fragte Judith Haxby nach einer rückwärts aufgesagten Beichte. Jetzt fragt sie „Willst du wissen, wo ich war, oder wo mich der Pfarrer im Traum gesehen hat?“ Bei Sarah Sturges erfährt man zuerst, dass sie das Opfer an der Stimme erkannte. Danach sagt sie, dass sie es immer noch hört.
- Die erneute Probe bestätigte alle 33 Korrekturen an denselben Stellen. Im Endstand unterscheiden sich 73 der 100 Antworten von der Ausgangsfassung. Das ist eine Änderungsquote, keine Bewertung der Textqualität.
- Über die gesamten Seeds 1–40 änderte sich bei 21.402 der 39.826 Paare der sichtbare Text, bei 1.786 auch die gewählte ID. Die vollständige Schlusskontrolle mit den Seeds 1–40 und 41–80 ergab 42.491 und 44.028 Wechsel ohne automatische Beanstandung. Alle 1.990 Gegenfragen außerhalb von `suspicion` endeten mit einem Fragezeichen.

## Was beim Spielen noch auffällt

**Eine Ablenkung kann als Anschuldigung zählen.** In Seed 9, Fall 1 legte die Engine Gideon Gawber als Ziel fest, obwohl Lawrence Jopling früher nur fragte, wer den Ermittler hergeholt hatte. Die Spielnotiz verbuchte bereits ein Druckmittel gegen Gideon. `basis.suspicion.deflect.003` nennt das Ziel jetzt ausdrücklich. Auch bei Elsie Firbank in Seed 47 und Thomasin Bettany in Seed 59 passt der ausgesprochene Name zum Druckmittel. Ob ein bloßer Verweis denselben Druck erzeugen soll wie eine direkte Anschuldigung, bleibt eine Frage für die Spielmechanik.

**Die festen Lügen brauchen eigenen Kontext.** Bei `own_secret` liest die Engine für `standardluege` direkt `standingLie.claim` aus der Personendatei. Acht der 100 Stichproben waren solche Lügen. Olive Mowbray sagt in Seed 32, Fall 2 „Das bimmelt schon, seit die geschlüpft ist.“ Auf die isolierte Frage bleibt offen, was bimmelt. Diese Texte liegen außerhalb der erlaubten Personenfelder. Hier würde es helfen, das betreffende Geheimnis in der Frage zu nennen oder den Gegenstand in der Lüge selbst einzuführen.

**Nachhaken kann mehrere Floskeln zusammenbringen.** Die Engine setzt den Auftakt und die eigentliche Antwort getrennt zusammen. Bei Dinah Chislett in Seed 38, Fall 5 steht vor der Opferauskunft „Sachte. Dasselbe wie vorhin“ und hinter ihr „In aller Ruhe.“ Die einzelnen Bausteine sind kurz. Im fertigen Wechsel können daraus mehr als drei Sätze werden. Ein gemeinsames Limit von einer persönlichen Floskel für Auftakt und Antwort würde das kürzen.

**Die Uhrzeit hat zwei Formen.** 19 Personen sagen etwa „22:34“, die übrigen 181 etwa „kurz nach zehn“. Deshalb passt „Ich war {Zeit} {Ort}“ nur für einen Teil der Stimmen. Bei festen Ziffernzeiten steht jetzt zum Beispiel „Um {Zeit} Uhr war ich {Ort}“. In allgemeinen Vorlagen kann die Zeit als Rückfrage stehen. In allen 235 Antworten zum Aufenthaltsort mit Ziffernzeit in der Schlussprobe steht danach „Uhr“ oder ein Satzzeichen.

## Zahlen je Stapel

Die Rangfolge richtet sich nach der Häufigkeit in der ersten Probe, bei Gleichstand nach ID. Die Tabelle zählt jede ID einmal. Die letzte Spalte enthält die späteren Korrekturen an dieser Ranggruppe. Die elf zusätzlichen Einzelfunde außerhalb der Rangliste folgen darunter.

| Stapel | Rang | Einsätze je ID | Geprüft | Davon direkter Verdacht | Im ersten Durchgang geändert | Im Endstand geändert |
|---:|---:|---:|---:|---:|---:|---:|
| 01 | 1–300 | 295 bis 50 | 300 | 0 | 106 | 121 |
| 02 | 301–600 | 50 bis 19 | 300 | 15 | 158 | 178 |
| 03 | 601–900 | 19 bis 12 | 300 | 42 | 158 | 175 |
| 04 | 901–1.200 | 12 bis 9 | 300 | 43 | 174 | 186 |
| 05 | 1.201–1.500 | 9 bis 8 | 300 | 21 | 166 | 180 |
| 06 | 1.501–1.800 | 8 bis 7 | 300 | 22 | 172 | 183 |
| 07 | 1.801–2.100 | 7 bis 6 | 300 | 39 | 157 | 175 |
| 08 | 2.101–2.400 | 6 bis 5 | 300 | 29 | 193 | 200 |
| 09 | 2.401–2.700 | 5 bis 4 | 300 | 28 | 156 | 162 |
| 10 | 2.701–3.000 | 4 | 300 | 33 | 172 | 180 |
| 11 | 3.001–3.300 | 4 bis 3 | 300 | 23 | 183 | 190 |
| 12 | 3.301–3.600 | 3 | 300 | 21 | 197 | 210 |
| 13 | 3.601–3.900 | 3 | 300 | 95 | 167 | 171 |
| 14 | 3.901–4.200 | 3 bis 2 | 300 | 3 | 132 | 145 |
| 15 | 4.201–4.500 | 2 | 300 | 0 | 178 | 194 |
| 16 | 4.501–4.800 | 2 | 300 | 15 | 185 | 200 |
| 17 | 4.801–5.100 | 2 | 300 | 24 | 168 | 173 |
| 18 | 5.101–5.400 | 2 | 300 | 82 | 161 | 166 |
| 19 | 5.401–5.700 | 2 | 300 | 101 | 195 | 202 |
| 20 | 5.701–6.000 | 2 bis 1 | 300 | 226 | 252 | 258 |
| 21 | 6.001–6.300 | 1 | 300 | 300 | 230 | 240 |
| 22 | 6.301–6.600 | 1 bis 0 | 300 | 300 | 238 | 244 |
| 23 | 6.601–6.900 | 0 | 300 | 300 | 219 | 221 |
| 24 | 6.901–7.200 | 0 | 300 | 300 | 229 | 231 |
| 25 | 7.201–7.500 | 0 | 300 | 300 | 218 | 225 |
| 26 | 7.501–7.800 | 0 | 300 | 300 | 239 | 244 |
| 27 | 7.801–8.100 | 0 | 300 | 300 | 222 | 225 |
| 28 | 8.101–8.400 | 0 | 300 | 300 | 231 | 236 |
| 29 | 8.401–8.700 | 0 | 300 | 300 | 234 | 237 |
| 30 | 8.701–9.000 | 0 | 300 | 300 | 239 | 243 |
| 31 | 9.001–9.300 | 0 | 300 | 300 | 193 | 199 |
| 32 | 9.301–9.600 | 0 | 300 | 300 | 233 | 242 |
| 33 | 9.601–9.900 | 0 | 300 | 300 | 196 | 202 |
| 34 | 9.901–10.200 | 0 | 300 | 300 | 240 | 241 |
| 35 | 10.201–10.500 | 0 | 300 | 300 | 238 | 242 |
| 36 | 10.501–10.537 | 0 | 37 | 37 | 34 | 35 |
| **Summe** | | | **10.537** | **5.399** | **6.863** | **7.156** |

| Stapel nach der Rangliste | Umfang | Erstmals geändert | Erneut bearbeitet |
|---|---|---:|---:|
| 37 · Gegenlektüre der häufigen Zeilen | 300 IDs | 172 | 128 |
| 38 · Gegenlektüre der Beschuldigungen | 135 IDs | 74 | 61 |
| 39 · Personen | 383 Einträge geprüft | 352 Einträge | 0 |
| 40 · 100 gelesene Paare | 33 IDs korrigiert | 23, davon 5 außerhalb der Rangliste | 10 |
| 41 · Zeitformen und weitere Klarstellungen | 79 IDs korrigiert | 35, davon 6 außerhalb der Rangliste | 44 |
| 42 · Bericht | 1 Markdown-Datei | 0 Text-IDs | 0 |

## Prüfungen

Jeder Stapel wurde vor dem Commit mit beiden Inhaltsprüfungen und den drei angeforderten Testsuiten geprüft. Beim parallelen Laden der Textbank reichte das normale Zeitlimit anfangs vereinzelt nicht aus. Für die Stapelläufe wurde dann das Zeitlimit über die Kommandozeile auf 30 Sekunden erhöht. Der zusätzliche Abschlusslauf mit dem unveränderten Befehl bestand ebenfalls.

| Prüfung | Ergebnis |
|---|---|
| `npm run check:stimmen` | 426 Dateien, 140.628 Bausteine, davon 5.220 Signatursätze, 0 Fehler |
| `npm run check:dorf` | 200 Personen, 0 Fehler, 0 Hinweise |
| `npx vitest run tests/village-interrogation.test.ts tests/village-investigation.test.ts tests/village-run.test.ts` | 3 Dateien, 66 von 66 Tests bestanden |
| Vergleich mit dem Ausgangsstand | 274 Textdateien, 192 Personendateien und dieser Bericht |

Die Textbank hat keine leeren Zellen. 16 von 336 Zellen enthalten weniger als 40 Bausteine. Sie betreffen `nachhaken` und `einlenken` aus Auftrag 07. In den geänderten JSONL-Zeilen unterscheidet sich ausschließlich `text`. IDs, Haltungen, Beziehungen, Bedingungen und alle bisherigen Platzhalter blieben erhalten. In 17 Zeilen kam `{Opfer}` hinzu, in einer `{Verdaechtiger}`. An der Engine und den Tests wurde nichts geändert.
