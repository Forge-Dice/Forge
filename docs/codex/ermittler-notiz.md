# Auftrag 10 · Der Ermittler redet mit

**2.138 neue Zeilen** auf `codex/ermittler`, ausgehend von `origin/main` bei `7179312`. Davon entfallen 938 auf Brack und die Reaktionen auf seinen Ton, 400 auf allgemeine Auftakte und 800 auf die Stimmen der 200 Personen.

## Was man im Gespräch hört

Drei aufeinanderfolgende Wechsel mit Nora Nettleby aus Seed 1, Fall 1, Zeilen 30–32. Brack greift ihre Angst auf, bevor er zur Ortsangabe zurückkehrt.

| Brack | Nora |
|---|---|
| Der Ort genügt mir fürs Erste. Wo warst du, als es passierte? | Ich war bei Oliver, lieber Schatz. So gewiss, wie ich dir bis morgen einen Handschuh spinnen und stricken kann. |
| Wir haben keine Eile. Hol erst mal Luft. | Bleib so ruhig, lieber Schatz, dann schaff ich das auch. |
| Ich will mich da nicht irren. Wo bist du in der Nacht gewesen? | Wenn du’s noch mal hören musst, dann ganz leise. Bei Oliver war ich! Du machst mir doch keinen Ärger, wenn ich gleich die volle Wahrheit sag? |

## Umfang und Bestand

| Listen in `zeilen.json` | Ziel pro Liste | Vorher | Ergänzt | Gesamt |
|---|---:|---:|---:|---:|
| 5 Einstiege | 15 | 20 | 55 | 75 |
| 4 Töne mit je 2 Einstiegsreaktionen | 15 | 32 | 88 | 120 |
| 7 Fragen mit je 5 Fassungen einschließlich Kurzform | 10 | 95 | 255 | 350 |
| Nachfragen | 25 | 8 | 17 | 25 |
| 3 Antworten auf Gegenfragen | 12 | 12 | 24 | 36 |
| Verweigerung nach Gegenfrage | 20 | 8 | 12 | 20 |
| Einleitungen für Druckmittel | 12 | 4 | 8 | 12 |
| 13 Einwürfe mit je 3 Reaktionslisten | 15, bei `egal` 8 | 210 | 479 | 689 |
| **106 Listen** | | **389** | **938** | **1.327** |

Die 389 bisherigen Zeilen stehen in ursprünglicher Reihenfolge am Listenanfang. Schlüssel und Labels sind unverändert. `amtlich` ergibt immer `egal`, daher gibt es dafür keine gute oder schlechte Einstiegsreaktion. Drei ältere Einstiegsreaktionen enthalten noch `{Anrede}`. Beim Einstieg entfernt die Engine diese Anreden. Keine neue Einstiegsreaktion enthält den Platzhalter. Die Satzgrenzen gelten für die Ergänzungen. Im Bestand gibt es auch dreisätzige Einstiege und mehrsätzige Reaktionen.

In jeder der acht Gefühlsdateien stehen 25 neue Zeilen für `nachlegen` und 25 für `abwehren`. Jede Figur hat je zwei weitere Sätze für beide Anlässe. Alle bisherigen JSONL-Zeilen blieben bytegenau erhalten. Die 1.200 neuen IDs und Texte sind eindeutig.

## Gegenlesen und Korrekturen

Ich habe die Wechsel 1–220 ohne Auslassung als Dialog gelesen, jeweils zuerst `said`, dann `answer`. Von den ersten 200 enthielten sieben Schweigen und zwei keine verfügbare Antwort. Bis Zeile 220 waren es 211 gesprochene Paare. Nach der Überarbeitung habe ich die Probe wiederholt und die veränderten Stellen nachgelesen. In den ersten 200 änderten sich 53 Wechsel.

- In 20, 162 und 177 fragte Brack nach Vertrauenswürdigkeit. Die Antworten beschrieben allgemeine Eindrücke. „Wie siehst du {Person}?“ lässt Platz für beides.
- In 9 und 36 kündigte die Person völliges Schweigen an und verwies gleich darauf an jemand anderen. Die neuen Auftakte wehren das Bohren ab, ohne die anschließende Ablenkung vorwegzunehmen.
- In 172 versprach Verity genau einen Satz, dann kamen zwei. Sie kündigt ihren Nachtrag jetzt in der Sprache der Krankenwärterin an.
- Vor der letzten Korrektur enthielten in den Seeds 1–10 insgesamt 51 Antworten dieselbe persönliche Anrede mindestens zweimal. Bei 21 davon ließ sie sich in einem der neuen Auftakte einsparen. Die übrigen 30 Fälle betreffen bestehende Formulierungen.
- Bei den neuen allgemeinen Zeilen habe ich auch Wortersetzungen berücksichtigt. Zum Beispiel wird bei Miriam aus „Ohr“ ein „Knie“. Der Austausch innerhalb von „Ohren“ erzeugt „Knieen“, noch zu sehen in den bisherigen Antworten 6.744 und 9.533.

## Was die Engine besser verbinden könnte

Die Nummern beziehen sich auf die Schlussprobe mit den Seeds 1–10.

| Stelle | Beobachtung und mögliche Änderung |
|---|---|
| 10–11, 37–38, 64–65, 93–94, 121–122, 148–149, 175–176 und 202–203 | Die feste Lüge setzt Wissen über ein Geheimnis voraus. Bei Nora beginnt sie mit „Die zwei waren grad noch da.“ Brack hat nach keinem Paar gefragt. 798 von 892 Fragen zu `own_secret` verwenden `standardluege`. Ein Stichwort aus dem Geheimnis in der Frage würde die Antwort verständlicher machen. |
| 60–61 | Brack fragt Tobias Wetherell nach Tobias Wetherell. Alle 56 Vorkommen von „(dazu kommt nichts)“ betreffen eine Opferfrage an das Opfer selbst. Bei diesen 28 Begegnungen sollte nur eine passende Frage zur eigenen Erfahrung angeboten werden. |
| 65–71, 151–157 | Nach Verbrauch der Vorräte kann Brack mehrmals kurz hintereinander „Noch einmal, langsam.“ sagen. Eine kurze Sperre für den zuletzt gehörten Auftakt würde auch nach dem ersten Durchlauf helfen. |
| 81–83, 146–147, 173–174 | Tobias wechselt von Wut zu Trauer. Dorcas und Verity zittern erst und klingen beim selben Verdacht gleichgültig. Beim Nachhaken wäre das zuletzt hörbare Gefühl ein besserer Anhaltspunkt für den Auftakt als das ursprüngliche Fallgefühl. |
| 95–96 | Auf „Will Nettleby überhaupt, dass du fragst?“ erklärt Brack seine Unsicherheit. Eine zusätzliche Unterscheidung zwischen Fragen nach Erlaubnis, Absicht und eigener Meinung würde konkretere ehrliche Antworten ermöglichen. |
| 104–111, 170 | Basil beendet das Gespräch in `closing`, die Probe fragt trotzdem weiter. Umgekehrt sagt Verity „Ich geh jetzt.“ im normalen Antworttext und bleibt ansprechbar. Den tatsächlichen Abgang sollte allein der Gesprächsabschluss auslösen. |
| 139, 193, 196 | Auf Mitgefühl kann ein Flirt folgen, auf einen schroffen Einstieg erst Ärger und dann eine Einladung. Beim Hinsetzen antwortet Sarah mit einem Essensangebot. Begrüßungen und Sitzangebote könnten den zuletzt gewählten Ton und den konkreten Anlass des Einwurfs berücksichtigen. |
| 198–199 | Sarah kennt angeblich nur den Namen des Opfers und erzählt sofort danach von dessen Wissen über sie. Ein gemeinsames Merkmal für den Grad der Bekanntschaft würde beide Aussagen zusammenhalten. |
| 1.485 und 2.333 | Ältere Reaktionen setzen eine bestimmte Brack-Zeile voraus. Josephine antwortet auf einen Scherz übers Weglaufen mit „Der Nebel mag dich auch nicht“. Beim Mitspielen wird aus Bracks Offenheit „Dann hast du’s auch gesehen.“ Solche Reaktionen sollten nur auf eine passende Vorlage folgen. |

Es fehlt kein Einwurfston. Am meisten würde eine gezieltere Auswahl der Reaktion helfen. Eine misstrauische Person könnte bei einer freundlichen Eröffnung erst die Absicht prüfen, eine verängstigte um Zeit bitten. Das ließe sich innerhalb derselben Wirkung auf die Geduld abbilden.

## Prüfung

| Prüfung | Ergebnis |
|---|---|
| `npm run check:stimmen` | 434 Dateien, 143.336 Bausteine einschließlich 6.820 Signatursätzen, 0 Fehler und 0 leere Zellen |
| `npm run check:dorf` | 200 Personen, 0 Fehler und 0 Hinweise |
| `npx vitest run tests/village-interrogation.test.ts tests/village-investigation.test.ts` | 58 von 58 Tests bestanden |
| `npm run probe:verhoer -- 1-10 probe.jsonl` | 11.966 Wechsel, keine automatischen Beanstandungen, keine offenen Platzhalter |
| Einstiege und Einwürfe mit `outcome` | 446 Einstiege und 892 Einwürfe, zusammen 589 gut, 471 egal und 278 schlecht |

Der Prüfer zählt 13 bestehende allgemeine Auftakte und 25 neue je Gefühl und Anlass. Mit 38 bleiben alle 16 Kombinationen unter seiner Hinweisschwelle von 40. Der Prüfer zählt die persönlichen Sätze gesondert.

Die Standardprobe beantwortet Gegenfragen nur ehrlich. Ergänzend habe ich in den Seeds 1–5 über die Engine 15 bestimmte Antworten, 11 Fälle von Abwinken, 219 offene Personenfragen, fünf Fragen zum verlorenen Herzstück und 197 Vorhalte mit allen zwölf Druckeinleitungen geprüft. Außerdem wurden alle 350 Fragevarianten, die neuen Reaktionen mit den 200 Stimmen und die Auftakte mit ihren Personen auf leere oder fehlerhaft eingesetzte Texte geprüft. Die Probedatei und die Hilfsskripte liegen außerhalb des Repositorys.
