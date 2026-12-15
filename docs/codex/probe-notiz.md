# Probe 00 · Hagsend

## Sechs neue Personen

| Figur | Was sie mit dem Dorf verbindet |
|---|---|
| Prudence Crowle, 25 | Hamishs Tochter stiehlt beim Flicken der Bahnuniformen ganze Innentaschen. Rushs Aussage zu Jonahs Alibi steckt im Futter von Dunnages Dienstrock. Sie hasst Winifred Gall wegen des unterschlagenen Abschiedsbriefs. |
| Nell Bunce, 12 | Für eine Glasmurmel lässt die Balgtreterin die Orgel mitten im Vers verstummen. Wer dann hinten in der Kirche flüstert, ist bis zur Empore zu hören. Nell gehört keiner Sekte an und hat ein leeres `capableOf`. |
| Septimus Pettifer, 82 | Der Leichenbitter verkauft Lebenden die Gästeliste für ihr eigenes Begräbnis. Er hasst Cuthbert Marl, der ihm den Ring seiner Frau zurückverkaufen wollte, samt Aufpreis fürs Putzen. |
| Mercy Heskett, 46 | Die Badefrau gehört zur Witwenwache. Sie hat einen Fuhrmann ertränkt. Edith hat vorher die Zwiebeln für seine Suppe geschnitten. |
| Oswin Gedge, 39 | Der Verwalter der Fundsachen versteigert den Hinterbliebenen des Nachtzugs immer wieder denselben Koffer. Prudence hat ihm einen Brief abgenommen, für den schon drei Witwen bezahlt hatten. |
| Jasper Snaith, 34 | Der Aalfänger setzt Frauen über, die bei Mercy Schutz suchen. Auf der Rückfahrt verkauft er die Landestelle. Im Koffer seiner ertrunkenen Braut fand er sein eigenes, noch feuchtes Taschentuch. |

Jede neue Figur ist mit vier oder fünf der bisherigen Personen verstrickt. Alle 14 haben jetzt mindestens einen Feind, der sie in `feuds` nennt. Bei Cuthbert, Edith, Ezekiel und Winifred kam je eine Bindung hinzu. Hamishs Familienbindung war bereits vorhanden. In `dorf.json` entfiel allein Prudence unter `pendingPeople`.

Die Probe enthält acht Sektenmitglieder unter 14 Personen. Sieben waren schon im Dorf, Mercy kam als einziges neues Mitglied dazu. Auch die sechs Figuren mit übernatürlichem Kontakt oder eigener Betroffenheit stammen alle aus dem Bestand. Beide Anteile liegen damit noch über den Richtwerten fürs ausgebaute Dorf.

## Stimmen

Unter `content/stimmen/probe/` stehen 328 neue Bausteine. Pro Gefühl gibt es fünf Begrüßungen. Für jede der 48 Kombinationen aus Gefühl und Haltung gibt es drei Antworten zum Aufenthaltsort und drei zum Opfer.

- Von den 144 Opferantworten passen 48 zu allen Opferarten, 48 nur zu Menschen und je 16 zu Tieren, Gegenständen und Orten.
- 124 Bausteine haben einen Temperamentfilter. 278 kommen ohne `{Anrede}` und `{Zeuge}` aus.
- Ediths sieben Signatursätze blieben erhalten, 13 kamen hinzu. Hamish hat 20 und Prudence 15. Ich habe Prudence gewählt, weil sich Vater und Tochter beim Lügen gut vergleichen lassen. Er bietet ein Geschäft an, sie näht dem Ermittler den Kragen zu.

## Was mir am Format gefehlt hat

- Bei Begrüßungen steht `*` in `stance`. In der ID lässt der Prüfer das Sternchen nicht zu. Dort verwende ich `any`, etwa `greeting.grief.any.00001`.
- Für `secret_exposed` fehlt ein Filter auf die ID des aufgedeckten Geheimnisses. Die neuen Reaktionen lassen deshalb offen, welches Geständnis gerade gefallen ist. So verrät Prudence beim Auffliegen der Diebstähle nicht gleich, wo Rushs Aussage steckt.
- Ein Filter für Geschlecht und Zahl des Opfers wäre für Pronomen hilfreich. Bei Herzstücken steht `{Opfer}` in den neuen Zeilen im Nominativ. Zwei alte Ortsantworten von Edith enthalten bereits feste Orte und männliche Bezüge. Ihre alte Weigerung beginnt mit der Standardlüge. Diese Vorlagen habe ich wie beauftragt nur ergänzt.

## Abschlussprüfung

Beide Befehle liefen nach den Stapeln und zum Abschluss mit Exit-Code 0 durch.

| Prüfung | Ergebnis |
|---|---|
| `npm run check:dorf` | 14 Personen, 0 Fehler, 12 Hinweise |
| `npm run check:stimmen` | 28 Dateien, 486 Bausteine einschließlich 55 Signatursätzen, 0 Fehler, 0 leere Zellen |

Die Dorfhinweise betreffen die einzelne Eigenheit jeder bisherigen Figur, den noch ausstehenden Reynard Bettany und die drei Ausbauziele für Bevölkerung, mögliche Mörder und Personen, die schon getötet haben. In der Grundbank fehlt bei `basis.about_person.truth.003` weiterhin `{Person}`. Alle 320 Zellen liegen unter der späteren Zielgröße von 40 Bausteinen. Die beschriebenen Folgen der Eigenheiten habe ich nicht im Spiel erprobt.
