# Hagsend · Gesprächsfluss und Spuren

## Was hinzugekommen ist

- Alle acht Gefühle haben je 40 neue Auftakte für `nachhaken` und `einlenken`. Zu den 640 allgemeinen Zeilen kommen 800 Signatursätze für 200 Figuren. Die bisherigen Figurenzeilen sind bytegenau erhalten.
- 105 Stellen, 75 Zustände und 100 Rahmen lassen sich mit je acht Dingen und fünf Deutungen verbinden. Jeder Rahmen nutzt alle drei Platzhalter. Für jede der 61 Spuren ergab das Durchzählen 36.000 verschiedene Texte.
- Auf dem Zweig stehen 60 Spuren mit 480 Dingen und 300 Deutungen. Die vollständige Arbeitsfassung mit 488 Dingen und 305 Deutungen enthält auch `sex:m` am Tatort. Der Grund für die Trennung steht unten.

## Leseprobe

Alle 305 zusammengesetzten Beispiele gelesen. „Mit Ruß … mit Ruß gesprenkelt“ ist beseitigt. Im Wirtshaus steht der Zustand direkt beim Erzähler. So bleibt klar, wer getrunken hat. Bei der Erpressung kann jetzt etwa eine „Rechnung über eine Woche Schweigen mit Zuschlag für die nächste“ im Sonntagsrock stecken.

Die Verhörprobe über die Seeds 1 bis 20 umfasste 100 Fälle und 20.749 Wechsel, davon 9.716 mit `again: true`. In der Zufallsstichprobe von 30 blieben drei stumm. Dazu kamen sechs weitere mit gesprochener Antwort. Nach dem Abgleich der ganzen Probe auf Wortwiederholungen habe ich 22 Auftakte geglättet und die Probe wiederholt.

- Grace Ibbot lenkt ein. „Gut, der Hering darf mithören. Meinen Segen hat Simon Upton. Hat heut jeder.“
- Amelia Bickford bleibt beim Alibi. „Und jetzt fürs Ohr am rechten Schuh: Auf dem Markt. Den ganzen Abend.“
- Bei Owen Prowse (Seed 18, Fall 4) setzt der Stimmfilter „Stand von heute.“ vor den Auftakt und noch einmal vor die Antwort. Beide Zusätze stehen außerhalb der neuen Zeile.

## Befund zur Engine

Beide Inhaltsprüfungen melden in beiden Fassungen null Fehler. Im gepushten Stand bestehen alle 51 Tests. Mit der letzten Spur bestehen 50. Bei Seed 2, Fall 5 endet die Anklage im Gerichtstest mit `mob` statt `verdict` oder `fled`.

Bei der Auswahl der Nebenspuren vergleicht `generateEvidence` den fertigen Text mit dem eingebauten Wortlaut. Ein neu formulierter Fund kann dadurch ein zweites Mal gezogen werden. Bei Seed 2, Fall 4 (Fallseed 22728467) erscheint `sex:m` am Tatort zweimal. Das verändert die Bewertung der Fallkandidaten. Im Vergleich mit den eingebauten Texten enthielten fünf der ersten 20 Fälle doppelte Nebenspuren und drei Fallseeds wechselten. Ein Vergleich nach Merkmal und Ort würde die Auswahl vom Wortlaut trennen. Engine und Tests blieben unverändert.
