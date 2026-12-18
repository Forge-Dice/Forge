# Auftrag 09: Bausteine für die neuen Spurarten (GPT Work)

Seb nach zehn Runs: „Bis jetzt war immer nur Mehl, ein Schloss und ein Fußabdruck.“ Die Engine kennt jetzt **54 Spuren mehr** (115 statt 61): Berufsgruppen (Stall, Feuer, Faden, Feder, Stein und Holz, Heilen, Wasser, Schlachten und Jagen, Nachtdienst), Armut und Geld, ein Tier, an dem jemand hängt, wer dem Opfer nahestand, wer mit ihm etwas ausgeheckt hat, Gerüche an der Leiche für die vier Lager, Dietrich und Ablagezettel am Weg. Jede hat bisher nur ihre eingebaute Fassung. Du schreibst die Bausteine dafür.

**Erst nach Auftrag 07.** 07 legt `content/dorf/hagsend/spuren.json` an, mit Stellen, Zuständen und Rahmen für alle Orte und Arten. Dieser Auftrag ergänzt nur `spuren`-Einträge, und nur für Spuren, die noch keine haben. Läuft 07 noch, warte, bis sein Zweig in `main` ist.

Alles aus `regeln.md` und aus `07-gespraechsfluss.md`, Teil A, gilt (Kasus, Länge, keine Namen, keine Klammern, nichts doppelt). Zweig `codex/neue-spuren` von `origin/main`.

## Was zu tun ist

1. `npm run check:dorf -- --spuren` listet alle Spuren. Bearbeite jede, hinter der **„nur eingebaut“** steht. Das sind die neuen (`trade:*`, `wealth:*`, `has:pet`, `motive:close`, `motive:complicity`, `faction:*` am Ort `leiche`, `capable:theft` und `capable:blackmail` am Ort `weg`) und alles, was 07 ausgelassen hat.
2. Pro Spur **8 `dinge`** und **5 `deutungen`**, wie in 07 beschrieben. Das Ding trägt den Hinweis und muss auf **genau dieselben Leute** passen wie die eingebaute Fassung: Ändere die Sache, nie die Aussage.
3. Fehlen für einen Ort oder eine Art noch Stellen, Zustände oder Rahmen (die Zeile am Ende von `--spuren` zeigt die Zahlen), ergänze sie bis 15 / 15 / 20.

## Worauf es bei den neuen Spuren ankommt

- **Berufsgruppen** (`trade:*`): Das Ding muss nach dem Handwerk aussehen, ohne es zu nennen. Gut: „ein Büschel Rosshaar, an einem Nagel hängen geblieben“ (Stall). Schlecht: „ein Stallknecht-Haar“. Der Kundige liest es, der Ermittler sieht nur die Sache. Bleib in der Gruppe: Wer am Feuer arbeitet, ist Schmied, Bäckerin, Glaser, Ofenheizer, Schornsteinfegerin, Brauerin und so weiter, also Ruß, Brandlöcher, Talg, Funken, Hitze, nicht Mehl allein. Die Gruppen stehen in `src/village/spurarten.ts` (`TRADE_GROUPS`), lies sie, damit jedes Ding auf alle Gewerbe der Gruppe passt.
- **Gerüche** (`trade:heil`, `trade:blut` am Tatort, die Lager an der Leiche): Ein Geruch ist ein Ding wie jedes andere („ein Hauch Kampfer und Essig“). Er verfliegt bis Mittag oder bis zur Waschung, das macht die Engine.
- **Nachtdienst** (`trade:nacht`): Die Spur sagt etwas über die **Uhrzeit**, nicht über die Person: Tau, heruntergebrannte Kerzen, eine Laterne mit Blende, eine Spur, die über den Reif läuft. Die Deutung schließt von der Stunde auf Leute, die um die Zeit unterwegs sein müssen.
- **Tier** (`has:pet`): Pfoten-, Krallen- oder Hufspuren neben den Schritten, Federn, Haare, ein Pfiff, auf den etwas antwortet. Nie die Art festlegen, denn die Leute haben Hunde, Gänse, Aale, Molche, Bienen, Spinnen.
- **Armut und Geld** (`wealth:*`): gestopfte Sohlen, aufgehobene Rinden, Silber, gutes Tuch, Duftwasser. Kein Spott über Arme.
- **Nähe zum Opfer** (`motive:close`, `motive:complicity`): Dinge, die Vertrautheit zeigen (zwei Tassen, ein Kosename im Brief, ein Versteck, das nur zwei kannten). Nichts, das einen Verwandtschaftsgrad nennt.
- **Leiche** (`place: "leiche"`): Stellen sind Körperstellen und Kleidung des Toten. Nur bei Mord.
- **Tatort**: Ein Tatort kann drinnen oder draußen sein (Friedhof, Lokschuppen, Torfstich, Stube). Dinge, die nur in einer Stube gehen („auf den Dielen“), gehören in die Stelle, nicht ins Ding.

## Prüfen und abliefern

- Nach je 15 Spuren: `npm run check:dorf` (0 Fehler), `npx vitest run tests/village-spurarten.test.ts tests/village-investigation.test.ts` grün, committen, pushen.
- `npm run check:dorf -- --spuren` zeigt am Ende **keine** Spur mehr „nur eingebaut“.
- `npm run check:dorf -- --spuren --beispiele` lesen: je Spur 5 Texte. Holpert einer, Baustein allgemeiner machen.
- Kurzer Bericht in `docs/codex/neue-spuren-notiz.md`: wie viele Spuren, drei gute Beispiele, was nicht passte.

## Grenzen

- Nur `content/dorf/hagsend/spuren.json` und die Notiz. Nichts unter `src/` oder `tests/`.
