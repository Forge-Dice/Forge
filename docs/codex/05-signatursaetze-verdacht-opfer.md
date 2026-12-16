# Auftrag 05: Signatursätze für „Wer war es?“ und „Über das Opfer“

Ziel: Bei den zwei Fragen, die im Verhör am häufigsten fallen, spricht bisher immer die allgemeine Bank, weil Auftrag 04 dafür keine Signatursätze verlangt hat. Jede Person bekommt jetzt **6 bis 8** eigene Sätze dafür, damit das Verhör nach ihr klingt.

## Vorbereitung

1. `AGENTS.md`, Abschnitt „Vor jedem Auftrag“: neuester Stand, Zweig `codex/figuren-verdacht` (Hälfte A) oder `codex/figuren-verdacht-b` (Hälfte B) frisch von `origin/main`.
2. Lies `docs/codex/regeln.md` und `docs/codex/bausteinformat.md` ganz, vor allem die Platzhalter `{Verdaechtiger}` und `{Opfer}`, `victimKind`, `victimForm` und „keine Fakten erfinden“.
3. Lies als Muster zwei fertige Dateien in `content/stimmen/figuren/`, zum Beispiel `hamish-crowle.jsonl` und `prudence-crowle.jsonl`, und dazu die zugehörigen Personendateien.

## Welche Personen

- **Hälfte A:** alle Dateien in `content/stimmen/figuren/`, deren Name mit **a bis l** beginnt.
- **Hälfte B:** alle, deren Name mit **m bis z** beginnt.

Laufen zwei Codex-Sitzungen parallel, nimmt jede eine Hälfte. Läuft nur eine, macht sie A und danach B.

Eine Person, deren Datei schon Sätze mit `"occasion":"suspicion"` **und** `"occasion":"about_victim"` hat, überspringst du (dann war schon jemand da).

## Pro Person

Die Sätze kommen **hinten an die bestehende Datei** `content/stimmen/figuren/<slug>.jsonl`. Ändere oder lösche keine bestehende Zeile. `id` läuft weiter: Hat die Datei als höchste Nummer `figur.<slug>.019`, ist der nächste Satz `figur.<slug>.020`. Jeder Satz hat `"villager": "villager:<slug>"`.

Lies vorher die Personendatei genau: Feinde (`feuds`), wen sie deckt (`protects`), Bindungen, Geheimnisse, Temperament, Eigenheiten, Stimme.

| Anlass | Anzahl | Haltungen | Hinweis |
|---|---|---|---|
| `suspicion` („Wer war es?“) | 3 bis 4 | mindestens `truth`, `lie` und `deflect`; dazu `evade` oder `refuse` | Bei `truth`, `lie` und `deflect` **immer** mit `{Verdaechtiger}`. Wer lügt oder ablenkt, klingt genauso überzeugt wie bei der Wahrheit; der Unterschied darf nur im Ton liegen, nicht im Inhalt. Nie einen festen Namen. |
| `about_victim` („Was weißt du über das Opfer?“) | 3 bis 4 | mindestens `truth` und `feign`; dazu `evade` oder `refuse` | Mit `{Opfer}`. Sätze, die nur für Menschen passen, bekommen `"victimKind":["human"]`. Mindestens einer soll ohne `victimKind` auch für Tiere, Dinge und Orte passen (dann `{Opfer}` nur im Nominativ). Pronomen fürs Opfer nur mit `victimForm`. |

Gefühle: verteil sie so, wie die Person fühlt. Eine schadenfrohe Person bekommt `glee`, eine ängstliche `fear`; jede Person mindestens zwei verschiedene Gefühle über die 6 bis 8 Sätze. `"feeling":"*"` ist erlaubt, wenn der Satz zu jedem Gefühl passt.

Regeln:

- Die Sätze sind in der Stimme der Person geschrieben: Lieblingswort, Tick, Anrede, Satzbau, Eigenheiten.
- **Keine Fakten über den Fall** außer Platzhaltern: keine Uhrzeiten, Orte, Waffen, Wunden, Namen. „{Verdaechtiger}. Der hat mit dem Moor geredet, letzten Winter schon.“ ist erlaubt (Klatsch, Meinung); „{Verdaechtiger} hatte Blut am Ärmel“ nicht (erfindet eine Spur).
- Kein Geheimnis verraten, nur andeuten.
- `{Verdaechtiger}` und `{Opfer}` können jede Person im Dorf sein, auch eine Freundin oder ein Kind. Schreib so, dass der Satz bei jedem Namen trägt.
- Kinder unter 16: Ton passend, kein `flirt`, keine Gewalt gegen Kinder.

## Vorgehen

Stapel von 20 Personen: schreiben, `npm run check:stimmen`, Fehler beheben, committen („Signatursätze Verdacht/Opfer: Stapel N“), pushen. Hinweise der Prüfung lesen, FEHLER beheben.

## Abschluss

Jede Person deiner Hälfte hat Sätze für `suspicion` und `about_victim`, `npm run check:stimmen` ohne FEHLER. Committen, pushen, kurze Abschlussnotiz: wie viele Personen, wie viele Sätze, was am Format nicht gereicht hat.
