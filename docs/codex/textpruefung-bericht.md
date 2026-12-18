# Auftrag 06 · Textprüfung der Verhöre in Hagsend

Stand vom 18. Dezember 2026 auf `codex/textpruefung`, ausgehend von `main` bei `23c26bd`.

Die Ausgangsprobe über die Seeds 1–40 enthielt 43.103 Wechsel in 200 Fällen. Alle sechs automatischen Markierungen betrafen dieselbe Standardlüge. Die häufigeren inhaltlichen Fehler blieben dabei unmarkiert. So konnte eine Figur einen Namen nennen und trotzdem keine Meinung äußern, oder ein Alibi nannte einen anderen Ort als den, den das Spiel der Aussage zugeordnet hatte.

Für den Vergleich habe ich die Wechsel nach Frage, Haltung und Baustein gruppiert und die Texte mit den ausgespielten Beispielen abgeglichen. In der Ausgangsprobe kamen 8.833 verschiedene Baustein-IDs vor, dazu Standardlügen und Gesprächsabbrüche. Für Personenurteile, Anreden, offene Signaturhaltungen und das Ende der Gegenfragen habe ich zusätzlich den Bestand geprüft. Die Wiederholungsprobe zieht durch die geänderte Auswahl teilweise andere Texte.

## Beispiele aus der Probe

| Seed · Fall | Frage und ursprüngliche Antwort | Änderung |
|---|---|---|
| 1 · 4 | „Was hältst du von Milly Needham?“ Hosea Vantry antwortete „Bei Milly bin ich mit dem lieben Gott einer Meinung. Ich hab nur versäumt, ihn zu fragen, welcher.“ | Der Witz in `figur.hosea-vantry.027` bleibt als `evade`. Im Kontrolllauf sagte Hosea „Vor dem Herrn ist Milly wie ich. Also auch nichts Besonderes.“ |
| 12 · 3 | Edith Scrope behauptete „Zu Hause, Brack. Hab Suppe gekocht. Für Lunt, mein Schätzchen. Der mochte sie nie.“ | `figur.edith-scrope.002` verwendet den behaupteten Ort und setzt weder eine Begegnung noch das Geschlecht des Opfers voraus. Im selben Fall beginnt das Alibi jetzt mit „Ich war bei Marl, Brack.“ |
| 1 · 1 | Victor Stannard sagte zum Opfer „Der Reihe nach. Ein bisschen hat’s mich schon gewundert, aber nicht auf Dauer.“ | `about_victim.indifference.truth.00101` gibt jetzt eine Einschätzung. Im Kontrolllauf, Seed 2 · Fall 2, sagt Theodore Twigg „Die Pfütze unter der Weide? Mir war nie klar, was die Leute da so Besonderes dran fanden.“ |
| 8 · 3 | Quentin Poynder sagte auf die Frage nach dem Täter „Ich könnt kotzen, wenn ich an Oliver Nettleby denk. Ganz ohne Gin!“ | `suspicion.anger.truth.00056` spricht den Verdacht aus. „Ich trau’s {Verdaechtiger} zu. Bei dem Gedanken könnt ich kotzen. Ganz ohne Gin!“ |
| 16 · 2 | Mercy Heskett fragte „Wer hat dir eigentlich ins Hirn geschissen?“ | Die neue Gegenfrage in `gpt3.about_victim.anger.deflect.00037` lässt sich beantworten. „Wenn ich dir den ganzen Mist erzähle, wem trägst du ihn dann hinterher?“ |
| 10 · 2 | Edith grüßte mit „Setz dich, Brack. Graupensuppe. Die mochte der Schmied. Der braucht sie nicht mehr.“ | Im Kontrolllauf sagt sie „Setz dich, Brack. Magst du Graupensuppe? Ich frag immer gern, was einer am liebsten isst, solang er’s mir noch sagen kann.“ |

## Umfang je Stapel

| Stapel | Bearbeitete Zeilen | Ergebnis |
|---|---:|---|
| 1 · Anrede | 424 Bausteine und 1 Standardlüge | 423 Signaturen und eine allgemeine Begrüßung. Die 418 Hinweise `FORMAL_ADDRESS` sind beseitigt. Auch Verweise auf Dritte wurden bei Bedarf umgestellt, damit der Filter sie erkennt. Bei Victor Stannard heißt es jetzt „Lös mir mal aus einem Brei ein ganzes Kapitel heraus.“ |
| 2 · Beziehung | 4.011 | Unveränderte Aussagen erhielten 2.500-mal `warm`, 821-mal `cold` und 690-mal `neutral`. Zusätzlich zur Hauptbank und den Signaturen sind die ebenfalls ausgespielten Bestände in `basis` und `gpt3` einbezogen. |
| 3 · Antwort oder Ausweichen | 2.105 | 1.390 Personenurteile, 447 Opferzeilen, 233 Verdachtszeilen und 35 Ortsantworten. 555 Zeilen wurden zu `evade`, davon eine auch umformuliert. Die übrigen 1.550 wurden umgeschrieben. 1.062 Personenurteile bekamen dabei ein `toward`. |
| 4 · Signaturen | 210 | Alle offenen Haltungen bei Fragen waren Personenfragen. 166-mal `evade`, 44-mal `truth` mit Bewertung. Zehn der 44 Urteile wurden verdeutlicht. |
| 5 · Gegenfragen | 6.506 und 1 Rücknahme | Von 6.351 Zeilen ohne abschließendes Fragezeichen wurden 2.353 zu Fragen und 3.998 zu `evade`. Unter den Zeilen mit Fragezeichen wurden weitere 154 umgeschrieben und eine zu `evade`. Eine Änderung aus Stapel 3 an der Verdachtsfrage wurde zurückgenommen, siehe unten. |
| 6 · Begrüßungen | 214 | 107 Signaturen und 107 allgemeine Zeilen. 186 IDs kamen 449-mal in der Ausgangsprobe vor. Dazu kamen weitere, nach der Anredekorrektur zugängliche Texte und die Auftragsbeispiele mit Festnahme und Sarg. |
| Nachprüfung der neuen Auswahl | 204 | 116 Opferantworten, 71 Gegenfragen und 17 Verdachtszeilen präzisiert. |
| Nachprüfung häufiger Urteile | 63 | Die 63 neutralen Antworten kamen in den Seeds 1–40 zusammen 4.527-mal vor. Sie benennen deutlicher, was die Figur an ihrem Gegenüber beobachtet oder wie sie mit ihm auskommt. |

Gegenüber dem Ausgangsstand änderten sich **13.553 verschiedene Bausteine** in 318 Dateien und **eine** Angabe unter `standingLie.claim`. Einige Zeilen waren in mehreren Stapeln betroffen. Insgesamt änderten sich 4.875 Texte und 4.764 Haltungen. Alle 5.117 verbliebenen Personenurteile mit `truth` oder `lie` haben eine Bewertung. IDs, Reihenfolge und Anzahl der Bausteine sind gleich geblieben. Die Probe liegt außerhalb der Versionsverwaltung.

| Geäußerte Haltung | Warm | Kalt | Neutral | Gesamt |
|---|---:|---:|---:|---:|
| `truth` | 1.138 | 985 | 651 | 2.774 |
| `lie` | 1.631 | 311 | 401 | 2.343 |

## Prüfung

Nach `npm ci` lief die Ausgangsprobe mit `npm run probe:verhoer -- 1-40 verhoer-probe.jsonl`. Für jeden Stapel liefen die Dorf- und Stimmenprüfung sowie `npx vitest run tests/village-interrogation.test.ts tests/village-run.test.ts`. Die Kontrollläufe verwendeten separate Ausgabedateien.

| Abschlussprüfung | Ergebnis |
|---|---|
| `npm run check:dorf` | 200 Personen, 0 Fehler, 0 Hinweise |
| `npm run check:stimmen` | 425 Dateien, 140.603 Bausteine, davon 5.220 Signaturen. 0 Fehler, 0 Hinweise, 0 leere oder dünne Zellen von 320 |
| Vitest | 2 Testdateien, 31 von 31 Tests bestanden |
| Probe 1–40 | 43.103 Wechsel, 0 markierte Probleme. Alle 20.294 direkten Personenurteile stimmen im `toward` mit der Auswahlvorgabe überein. |
| Zusätzlicher automatischer Lauf 41–80 | 43.590 Wechsel, 0 markierte Probleme. Auch hier stimmen alle 21.112 direkten Personenurteile mit der Auswahlvorgabe überein. |
| Bestandsvergleich | Alle 9.068 `deflect`-Bausteine außerhalb von `suspicion` enden mit „?“. Alle direkten Orts- und Verdachtsantworten mit `truth` oder `lie` enthalten den jeweiligen Platzhalter. Keine Frage einer Figur hat noch `stance: "*"`. |

## Was offen bleibt

Die folgenden Beobachtungen betreffen die Spielausgabe. Die Zahlen beziehen sich auf die abschließende Probe 1–40. Die Engine und die Stimmfilter der Figuren sind unverändert.

- **Verdacht ohne Ziel.** Bei Seed 5 · Fall 1 hat Charles Cripps für `suspicion / deflect` kein `Verdaechtiger` in den Fakten, obwohl es weitere Beteiligte gibt. In `reaction.ts` wählt `pickOther` aus einer gefilterten Liste mit einem Index für die ungefilterte Länge. Bei mehreren Tätern kann der Index ins Leere zeigen. Mit einem Pflichtnamen auch in `basis.suspicion.deflect.003` erschienen beim Fragen und Nachhaken zwei `NO_BLOCK`. Deshalb blieb diese vorhandene allgemeine Ablenkung in ihrer ursprünglichen Form. Für eine durchgehend namentliche Verdächtigung braucht die Engine hier ein gültiges Ziel.
- **Zusätze hinter Fragen.** Bei 127 von 1.135 Gegenfragen hängt `renderBlock` hinter das Fragezeichen noch einen Nachsatz. Beispiel aus Seed 1 · Fall 1 bei Temperance Sherratt „Was glaubst du, was Victoria von uns hält? Ich leg dir was dazu.“ Der Textbaustein selbst endet mit dem Fragezeichen.
- **Anrede aus dem Stimmfilter.** Stanley Wragges Vorsatz „Sie warten draußen!“ kommt achtmal vor, erstmals in Seed 24 · Fall 1. Er spricht laut Figurenbeschreibung mit seiner rechten Hand. Der Vorsatz kann wie ein Wechsel zum Sie wirken. Er steht in `voiceRules.prefixes`, außerhalb der erlaubten Personenänderung.
- **Gefühl und verfügbare Aussagen.** Die Auswahl bevorzugt Signaturen auch aus benachbarten Gefühlen. Bei 834 Begrüßungen weicht das feste Gefühl des Figurentextes vom protokollierten Gefühl ab. So erhält Reuben Dunnage in Seed 1 · Fall 1 bei `indifference` einen Gruß aus `glee`. Außerdem wählt `towardOf` bei einer Lüge ausschließlich warm oder kalt. Die 401 neutral formulierten Lügen sind über diesen Auswahlweg derzeit nicht erreichbar.
- **Grenzen der Probe.** 3.583 Wechsel enden nach Gesprächsschluss mit „(schweigt)“. 92-mal erhält die Opferfigur bei der Frage über das Opfer „(dazu kommt nichts)“. In diesen Fällen liegt kein ausgewählter Antworttext vor. Beide Abschlussläufe zusammen haben 10.900 verschiedene Baustein-IDs ausgespielt. Die automatische Prüfung kann Ton und inhaltliche Passung aller möglichen Kombinationen nicht bestätigen.
