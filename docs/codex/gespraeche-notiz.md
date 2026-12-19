# Hagsend · 80 Fälle im Gespräch

[Paket 1](gespraeche/paket-1.md) · [Paket 2](gespraeche/paket-2.md) · [Paket 3](gespraeche/paket-3.md) · [Paket 4](gespraeche/paket-4.md) · [Paket 5](gespraeche/paket-5.md) · [Dateibilanz](#geänderte-zeilen-je-datei)

**480 Gespräche mit 171 verschiedenen Figuren** ergeben 7.387 gesprochene Zeilen. Brack beantwortet 49 Gegenfragen, setzt 154 Druckmittel ein und hakt 59-mal nach. In acht Zehnerstapeln habe ich die Dialoge gelesen, die Bausteine überarbeitet, dieselben Fälle neu erzeugt und die betroffenen Passagen im Zusammenhang geprüft.

**Ich würde zuerst die Vergabe der Druckmittel ändern.** In Seed 18, Fall 1 schickt Cyril den Ermittler zu Esther. Brack macht daraus einen Vorwurf gegen sie. Danach gilt Cyril als Lügner. In Seed 8, Fall 1 genügt ein freundliches Wort über Frank, und schon steht die Geschichte von einem Toten im Kessel im Notizbuch.

**Das Ziel von höchstens einer Stolperstelle pro Gespräch ist noch nicht überall erreicht.** Basil schickt Brack in Seed 1, Fall 1 zu „Nettleby und Nettleby“. Später geht es um die Mütze eines unbekannten Mannes. Beides stammt aus fest eingesetzten Texten außerhalb der Stimmenbank.

| Kontrolle in denselben 80 Fällen | Vorher | Nachher |
| --- | ---: | ---: |
| Gesprochene Zeiten im Format `H:MM` oder `HH:MM` | 27 | 0 |
| Gespräche mit mindestens zwei Vorkommen der persönlichen Anrede | 166 | 0 |
| Davon mit mindestens drei Vorkommen | 57 | 0 |
| Alibiwidersprüche mit hörbarem Vor- oder Nachnamen des Zeugen | 39 von 43 | 43 von 43 |

Für die Anreden zählt der Wortlaut aus `voiceRules.address` in den Antworten, unabhängig von Groß- und Kleinschreibung. Leere Anreden und der bloße Name „Brack“ bleiben außen vor. Die Zeugenprüfung zeigt, ob der Name gefallen ist. Gleichnamige kann man am Nachnamen allein weiterhin verwechseln.

**1.596 geänderte Zeilen in 224 Dateien, keine Löschungen.** Davon entfallen 341 auf Brack und die Reaktionen auf seinen Ton, 471 auf Signatursätze und 784 auf die allgemeine Bank. 1.595 Zeilen haben einen neuen Wortlaut, 28 davon auch andere Tags. Bei „Was {Besitzer} mit dem Zeug anfängt, ist mir Wurst.“ entfällt allein das Tag `food`, damit die Redensart keinen Anlass zum Dazusetzen gibt. Alle IDs und Reihenfolgen sind gleich geblieben.

## Wo die Engine ansetzen kann

Die Fundstellen beziehen sich auf `src/village/`. Zum Nachspielen dient `npm run probe:gespraech -- <seed>-<seed> docs/codex/gespraeche/nach <fall>`. Die zwei als „vor der Überarbeitung“ gekennzeichneten Stellen stammen aus `7a3121fe8284`. Die Pfeile verbinden die relevanten Ausschnitte. Dazwischen können weitere Sätze oder Gespräche liegen.

### 1. Wann das Buch mehr verrät als das Gespräch

**Seed 8, Fall 1 · Daniel Eldred**

> „Ich find Frank ganz nett. Zu mehr reicht’s bei mir selten.“ → „Daniel Eldred deutet an, was Frank Eldred verbirgt: Ließ seinen Gesellen im alten Kessel ersticken.“

Aus Daniels Urteil folgt nichts über einen Kessel. Dennoch schreibt `leverageFrom` bei einer ehrlichen Meinung das erste passende Geheimnis, das die Figur kennt, vollständig ins Notizbuch. In den 80 Fällen entstanden so 28 Einträge. Wenn erst ein Hinweis im Gespräch fällt, kann Brack nachfragen und das ganze Geheimnis erfahren. (`interrogation.ts:320–325`)

**Seed 10, Fall 5 · Gertrude Lunt**

> „Geh mal zu Theodora. Der Klatsch macht sowieso die Runde, spar dir den Umweg über mich.“ → „Gertrude Lunt beschuldigt Theodora Yeo.“

Eine Empfehlung, wen Brack noch befragen könnte, zählt als Beschuldigung. Bei 114 der 367 Beschuldigungen meldet das Spiel zugleich, die Person habe die Frage umgedreht. 29 dieser Einträge nutzt Brack später als Druckmittel. Alle 29 wertet das Spiel dann als falsch. Die 114 sind anhand der Spielmeldungen gezählt. Wie verschieden die Aussagen klingen, zeigt Seed 18. (`interrogation.ts:312–319`)

**Seed 18, Fall 1 · Cyril Enderby**

> „Pass auf, du hast mir die Frage nie gestellt. Du wolltest gleich zu Bickford.“ → „Cyril Enderby beschuldigt Esther Bickford.“ → „Das Druckmittel war falsch. Cyril Enderby hat dir etwas aufgebunden.“

Die letzte Meldung erscheint bei Esther. Das Spiel erzeugt nun ein Druckmittel gegen Cyril. Ein bloßer Verweis sollte den Namen ins Notizbuch bringen. Für ein Druckmittel sollte ein ausgesprochener Verdacht nötig sein. Bernard sagt im selben Fall ausdrücklich „Ich würd zuerst Rudge verdächtigen.“ Auch seine Zeile läuft unter `deflect`. Damit die Engine beide Fälle unterscheiden kann, brauchen Verweise und Verdächtigungen getrennte Kennzeichnungen. (`interrogation.ts:305–319, 358–364` und `investigation.ts:1080–1087`)

**Seed 31, Fall 1 · Hosea Vantry · vor der Überarbeitung**

> „Ich war am Moorrand. Mein Schatten ausnahmsweise auch.“ → „Hosea Vantry nennt Josiah Jopling als Zeugen, aber Josiah Jopling war woanders.“

Die zweite Zeile erscheint erst bei Josiah Jopling. Der Zeuge stand intern fest, obwohl er in der Antwort fehlte. Hier nennt Hosea ihn jetzt. Bei anderen Kombinationen kann der Fehler wiederkehren, weil `checkAlibis` auf die gespeicherten Angaben zugreift. Erst bei einem ausgesprochenen Namen oder auf Nachfrage sollte dieses Druckmittel entstehen. (`reaction.ts:337–346` und `interrogation.ts:331–342`)

**Seed 3, Fall 1 · Archibald Duggleby**

> „Zillah Twigg. Was fällt dir dazu ein?“ → „Mein Verdacht ist Twigg.“ → „Archibald Duggleby beschuldigt Sybil Twigg.“

Im Gespräch klingt es, als verdächtige Archibald das Opfer Zillah. Erst das Buch nennt Sybil. Bei gleichen Nachnamen im Fall hilft der Vorname. Das gilt auch, wenn der Zeuge denselben Nachnamen wie die sprechende Person trägt. (`reaction.ts:316, 331–332, 348–361`)

**Seed 1, Fall 1 · Basil Ainger**

> „Red mal mit Nettleby und Nettleby. Die wissen mehr, als sie sagen.“ → „Neu im Notizbuch: Nora Nettleby, Oliver Nettleby.“

Das Spiel hängt diesen Hinweis an die Begrüßung und kürzt beide Namen unabhängig voneinander. Bei acht der 297 angehängten Hinweise steht dadurch zweimal derselbe Name. Sind die Kurzformen gleich, kann das Spiel auf Vornamen ausweichen. (`investigation.ts:463–468, 1066–1077, 1095`)

**Seed 10, Fall 5 · Gertrude Lunt**

> „Theodora, war auch nicht weit weg. Nur damit du’s weißt.“

Sechsmal bleibt bei nur einem Namen das Komma der Mehrzahl stehen. Der Satz braucht eine eigene Einzahlform. Zudem wählt die Engine hier nach Bekanntschaft und Verfügbarkeit. Dass jemand in der Nähe war, sollte sie nur mit passendem Ortsbeleg behaupten. (`investigation.ts:466, 1070–1076`)

### 2. Was die Figur zu ihrer Antwort bringt

**Seed 1, Fall 1 · Basil Ainger**

> „Wenn dir einer die alte Geschichte vorhält, was sagst du dann? Ich hätt’s gern Wort für Wort.“ → „Als ich hinkam, hing schon bloß noch seine Mütze am Geländer. Hier, Eingang meiner Meldung, zwölf nach vier.“

Die neue Frage lädt zum wörtlichen Wiederholen ein. Wem die Mütze gehört, bleibt offen. Bei `own_secret` und `lie` setzt das Spiel unmittelbar `standingLie.claim` aus der Personendatei ein. In 164 der 179 Gespräche über das eigene Geheimnis steht die Standardlüge wörtlich. Ein kurzer Anlass pro Lüge könnte Bracks Frage vorbereiten, ohne das Geheimnis zu verraten. (`reaction.ts:407–409, 440–443`)

**Seed 36, Fall 1 · Elsie Firbank**

> „Elsie Firbank nennt Josiah Jopling als Zeugen, aber Josiah Jopling war woanders.“ → „Das mit den Briefen an den toten Mann von Bess muss ich dir jetzt auch sagen.“

Brack hält Elsie ihr falsches Alibi vor. Beim Zusammenbruch hängt das Spiel das kleinste offene Geheimnis an. Die weitere Aussage hat jetzt einen Übergang, aber Brack klärt das Alibi nie. Wenn die Auswahl die Art des Vorhalts berücksichtigt, kann Elsie zuerst darauf reagieren. Danach kann Brack nach den Briefen fragen. (`interrogation.ts:354–356, 367–386`)

**Seed 29, Fall 1 · Hubert Kilvert**

> „Jane Kilvert deutet an, was Hubert Kilvert verbirgt: Schrieb die alten Namen der Abtgräber ab.“

Brack liest den ganzen Notizbucheintrag in der dritten Person vor. Die neue Einleitung macht das Vorlesen hörbar. Für das Gespräch genügt ein kurzer Vorwurf in der Du-Form. Die Einzelheiten können im Buch bleiben. (`interrogation.ts:324, 477`)

**Seed 1, Fall 1 · Tobias Wetherell**

> „Ich geh die Nacht noch einmal durch. Wo warst du?“ → „Ich war in der Taverne. Amtlich festgestellt, und zwar von mir selbst!“

In allen 40 Gesprächen mit einem Opfer fragt Brack nach dem Aufenthalt. Alle diese Opfer leben noch. Eine eigene Frage danach, wann jemand den Verlust oder den Fluch bemerkt hat, wäre oft ergiebiger. Dafür brauchen Frage und Antwort die Rolle und den jeweiligen Tattyp. (`voice/gespraech.ts:80–82` und `reaction.ts:382–388`)

**Seed 3, Fall 1 · Owen Prowse · vor der Überarbeitung**

> „Um 0:32 Uhr war ich am Moorrand. Auf die Minute genau, da geb ich dir auch mit nassem Ärmel die Hand drauf.“

In diesen 80 Fällen taucht keine Uhrzeit in Ziffern mehr auf. Für die 19 Figuren mit der Zeitangabe `timetable` liefert `timeAs` weiterhin die genaue Minute, sobald ein anderer Baustein `{Zeit}` benutzt. Eine eigene Rundung für gesprochene Zeitangaben würde auch neue Zeilen abdecken. (`voice/voice.ts:48–53`)

### 3. Wie der vorige Satz verloren geht

**Seed 5, Fall 2 · Theodora Yeo**

> „Allein hab ich mich nie in die Nähe von Priscilla getraut. Zu zweit wär mir sogar auf dem Heimweg wohler.“ → „Mein Vater hat mich oft aus der Schmiede gescheucht. Vor lauter Fragen ließ ich ihn nicht zum Hämmern kommen.“

Theodora spricht von Angst. Brack wechselt zu seiner Kindheit. `erzaehlen` steht immer zur Wahl und macht 408 der 852 Einwürfe aus. In 101 Gesprächen kommt diese Art Einwurf mehrmals vor, bei Theodora viermal. Brack sollte auf die Angst eingehen. Eine eigene Geschichte pro Gespräch reicht. (`ermittler.ts:111–126` und `voice/gespraech.ts:67–75`)

**Seed 39, Fall 1 · Katherine Keeble**

> „Ganz sachte. Godfrey? Viel wüsst ich da nicht zu erzählen.“ → „Ganz sachte. Wende dich an Hester, wenn’s dir so wichtig ist.“

Zwei aufeinanderfolgende Antworten beginnen mit genau demselben Zusatz. Der Stimmfilter erlaubt zwei Vorkommen. Ein Vergleich mit dem letzten Vor- oder Nachsatz würde das direkte Echo verhindern. (`voice/voice.ts:156–159, 177–186`)

**Seed 10, Fall 1 · Silas Tredwell**

> „Mit Una Wetherell hatte ich wenig zu schaffen. Da gibt’s auch wenig zu erzählen.“ → „Ich verdächtige Newton Ormiston. Fühl mal. Mit so einem Puls würd ich jeden anderen sofort ins Bett schicken.“

Silas ist als gleichgültiger Beteiligter geführt. Der Satz `figur.silas-tredwell.022` gehört zur Angst. Bei der Auswahl kann ein Signatursatz für ein verwandtes Gefühl Vorrang vor einer allgemeinen Zeile im aktuellen Gefühl haben. Das andere Gefühl sollte erst bei einer Lücke oder einem konkreten Anlass zum Zug kommen. (`voice/voice.ts:26–35, 119–143`)

**Seed 39, Fall 1 · Godfrey Ingleby**

> „Schon recht. Frag nur weiter.“

Nach dieser Einladung endet das Gespräch. 107 Gespräche enden mit aufgebrauchter Geduld, fünf mit einer Flucht. In den übrigen 368 gibt es keinen eigenen Zug für den Abschied. Brack könnte sich verabschieden, wenn er von sich aus aufhört. (`voice/gespraech.ts:54–60, 96–106`)

### 4. Was die fünf frischen Fälle zusätzlich zeigen

**Seed 105, Fall 5 · Oliver Nettleby · Paket 5**

> „Was schätzt du an Lunt?“ → „Ich hätt an deiner Stelle auch gefragt. Mir geht’s darum, keinen Falschen zu beschuldigen.“

Oliver fragt nach Bracks Meinung. Brack erklärt sein Motiv. Die Gegenfrage steht in `pending`. Für Bracks Satz zählt nur die gewählte Art zu antworten. Die Auswahl könnte zusätzlich berücksichtigen, ob die Person nach Bracks Beweggrund oder nach seiner Meinung fragt. Bis dahin funktionieren offene Fragen nach Bracks Beweggrund am besten. (`interrogation.ts:236, 270–287, 478`)

**Seed 104, Fall 4 · Judith Haxby · Paket 4**

> „Guten Tag. Ich komme im Auftrag des Kreisrichters.“ → „Oben ist keiner. Grüß mich zuerst.“

Judith verlangt einen Gruß, den sie gerade bekommen hat. Ihr Gruß steht schon fest, wenn Brack den Einstieg wählt. Die Reaktion auf den Ton kommt gegebenenfalls davor. Im Text kann die Aufforderung weg. Für einen situationsabhängigen Konter müsste die Engine wissen, ob Brack wirklich gegrüßt hat. (`reaction.ts:385, 412` und `interrogation.ts:408–423`)

## Wo die Gespräche stockten

Jeweils zwei Beispiele pro Fehlerart. Die Ausschnitte stammen aus denselben Fällen vor und nach der Überarbeitung. Die letzte Spalte zeigt, worauf es an der Stelle ankommt.

| Fehlerart und Gespräch | Vorher | Nachher | Zusammenhang |
| --- | --- | --- | --- |
| **Frage und Antwort** · Seed 31, Fall 1 · Hosea Vantry | „Du hältst wohl viel von Elsie. Würdest du die Hand dafür ins Feuer legen, auch wenn’s nach dir schnappt?“ | „Warum fragst du mich nach Elsie? Hat dein drittes Ohr was überhört?“ | Brack fragt nach Elsie. Hosea fragt jetzt zurück, wozu Brack seine Meinung braucht. |
| **Frage und Antwort** · Seed 1, Fall 1 · Selma Whitcombe | „Mich hat wohl keiner unterrichtet. Wer soll denn schuld sein?“ | „Da fragst du mich was. Ich hab mir noch nicht mal überlegt, wem ich’s zutrauen würd.“ | Auf „Wen hast du im Verdacht?“ spielt Selma die Ahnungslose. Brack schuldet ihr jetzt keine Antwort mehr. |
| **Ton verfehlt** · Seed 1, Fall 1 · Tobias Wetherell | „Ellbogen von der Ware, Marktgast! Grüßen kannst du mich auch von unten.“ | „Reden können wir. Aber wehe, einer langt mir dabei über den Stand!“ | Auf „Können wir kurz reden?“ bleibt Tobias grob und lässt Brack zu Wort kommen. |
| **Ton verfehlt** · Seed 1, Fall 1 · Basil Ainger | „Hör auf, mir Honig ums Maul zu schmieren.“ | „Wenn du mir danken willst, lass mir ein bisschen Ruhe.“ | Basil weist Bracks Dank ab, ohne ihm Schmeichelei zu unterstellen. |
| **Bezug fehlt** · Seed 2, Fall 2 · Felix Dymond | „Wieso nimmst du jetzt das Kissen weg?“ | „Bloß nicht so streng gucken.“ | Brack hat nach der Dachkehle gefragt. Von einem Kissen war nie die Rede. |
| **Bezug fehlt** · Seed 18, Fall 1 · Cyril Enderby | „Zwei Schlüssel, Schönheit? Hast du dich vom Spiegel narren lassen? Soll ich dir auch zwei Kassen zeigen?“ | „Sieh mich an. Wär das denn das erste Mal, dass dir einer was vormacht? An der Sache ist kein wahres Wort.“ | Brack hält Cyril ein geplatztes Alibi vor. Von Schlüsseln war keine Rede. |
| **Widerspruch** · Seed 2, Fall 2 · Dinah Chislett | „Rachel soll ich kennen? Wenn du’s sagst.“ | „Rachel? Was weiß ich denn schon von den Leuten, außer wie sie heißen?“ | Dinah hat gerade Rachel verdächtigt. Sie kann bestreiten, sie gut zu kennen. |
| **Widerspruch** · Seed 39, Fall 1 · Godfrey Ingleby | „Das kannst du jedem sagen, Junggeselle. Wär mir freilich lieber, du würdest es nur für dich aufschreiben.“ | „Ich war am Moorrand. Ich flüster dir bloß noch ins Ohr, wer dir das bezeugen kann. Charlotte.“ | Godfrey bittet beim Gruß um Verschwiegenheit. Jetzt verrät er die Zeugin leise. |
| **Uhrzeiten wie im Fahrplan** · Seed 3, Fall 1 · Owen Prowse | „Um 0:32 Uhr war ich am Moorrand. Auf die Minute genau, da geb ich dir auch mit nassem Ärmel die Hand drauf.“ | „Ich war am Moorrand, so wahr das Wasser bergab läuft. Und wenn du’s schriftlich brauchst, trockne ich mir die Hände.“ | Owen nennt den Ort und bürgt dafür auf seine eigene Art. |
| **Uhrzeiten wie im Fahrplan** · Seed 19, Fall 1 · Ezekiel Rush | „23:31? Da war ich bei Bettany, pünktlich auf den Strich. Meinen Stempel geb ich dir drauf.“ | „Ich war bei Bettany. Wenn dir mein Wort nicht reicht, setz ich den Bahnstempel drunter.“ | Der Bahnstempel sagt mehr über Ezekiel als die Minute. |
| **Wiederholung** · Seed 11, Fall 1 · Dora Ackroyd | „Ich geb nach, Vordermann. Halt bloß den Kopf aus der Bahn. Auf Philip lass ich nichts kommen, Vordermann!“ | „Na schön, ich rück damit raus. Auf Philip lass ich nichts kommen!“ | Vorher stand die Anrede zweimal in derselben Antwort. |
| **Wiederholung** · Seed 1, Fall 1 · Nora Nettleby | „Ich war bei Oliver, lieber Schatz. So gewiss, wie ich dir bis morgen einen Handschuh spinnen und stricken kann.“ | „Ich war bei Oliver. So gewiss, wie ich dir bis morgen einen Handschuh stricken kann.“ | Beim Gruß reicht „lieber Schatz“. Der Handschuh bleibt. |
| **Zu gewolltes Bild** · Seed 7, Fall 4 · Mark Ormiston | „Lawrence hört jeden Krümel fallen. An einem Tisch mit so feinen Ohren schluck ich nur ganz leise.“ | „Lawrence hört jeden Krümel fallen. Wenn wir am selben Tisch essen, trau ich mich kaum zu schlucken.“ | Jetzt hat Lawrence die feinen Ohren und der Tisch bleibt ein Tisch. |
| **Zu gewolltes Bild** · Seed 33, Fall 1 · Cecily Blackett | „Mir zittert das Kinn, als würd ich das ganze Telegramm damit klopfen.“ | „Ich würd’s dir schreiben, wenn ich die Feder halten könnt.“ | Die Hand an der Feder zeigt, wie ungern sie Jasper nennt. |
| **Zeuge nur im Notizbuch** · Seed 31, Fall 1 · Hosea Vantry | „Ich war am Moorrand. Mein Schatten ausnahmsweise auch.“ | „Ich war am Moorrand. Mein Schatten ausnahmsweise auch. Josiah kann dir beides bestätigen.“ | Das Spiel führt Josiah Jopling als Zeugen. |
| **Zeuge nur im Notizbuch** · Seed 6, Fall 5 · Septimus Pettifer | „Gib’s zu, ein weniger sicheres ‚im Bett‘ hätt dir viel besser getan!“ | „Ich war im Bett. Und ehe du dir die nächste Frage zurechtlegst, sag ich dir gleich, wer mir das bezeugt. Edith Scrope!“ | Im Notizbuch steht Edith Scrope als Zeugin. |

## Fünf frische Fälle für Seb

Erst nach der letzten Textänderung habe ich die Seeds 101 bis 120 reihum für Fall 1 bis 5 erzeugt. Für die Auswahl zählten nur die Angaben zu Zügen und Gefühlen. Schon die ersten fünf erfüllten die Bedingungen. Die sieben vertretenen Gefühle sind Trauer, Wut, Schadenfreude, Angst, Gier, Gleichgültigkeit und Wahn.

Die Pakete liegen lokal im ignorierten Ordner `docs/codex/gespraeche/`. Für jedes Paket habe ich den einzelnen Seed noch einmal nach `docs/codex/gespraeche/nach/` ausgespielt. Bis zum angehängten Abschnitt `## Einschätzung` stimmt jedes Byte mit der neuen Ausgabe überein. Alle fünf Einschätzungen enthalten je drei wörtliche Belege.

| Paket | Seed | Fall | Zeilen | Gegenfragen beantwortet | Druckmittel vorgehalten | Nachgehakt | Byte verglichen |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Paket 1](gespraeche/paket-1.md) | 101 | 1 | 91 | 1 | 2 | 0 | 10.798 |
| [Paket 2](gespraeche/paket-2.md) | 102 | 2 | 89 | 2 | 2 | 0 | 10.605 |
| [Paket 3](gespraeche/paket-3.md) | 103 | 3 | 95 | 0 | 2 | 1 | 10.606 |
| [Paket 4](gespraeche/paket-4.md) | 104 | 4 | 90 | 1 | 1 | 1 | 10.707 |
| [Paket 5](gespraeche/paket-5.md) | 105 | 5 | 89 | 1 | 2 | 1 | 10.924 |
| **30 Gespräche** | | | **454** | **5** | **9** | **3** | **53.640** |

### Für den nächsten Textdurchgang

Diese Stellen sind beim Lesen der frischen Pakete aufgefallen. Der Stand der Stimmen blieb nach der Auswahl unverändert. Die Pfade beziehen sich auf `content/stimmen/`.

- **Seed 101, Fall 1 · Amelia** – „Die Nachtwache hat sich selber Striche gemacht.“ Der Vorhalt sagt bloß, wer Amelia beschuldigt. Wie die Nachtwache ins Spiel kommt, bleibt offen. Bei einem allgemeinen Vorwurf genügt es, die Beschuldigung abzustreiten. (`figuren/amelia-bickford.jsonl:11`)
- **Seed 102, Fall 2 · Katherine** – „Frag Solomon nach den Wegen hier, ja?“ Brack rechtfertigt sich, als hätte sie ihn nach seinem Grund gefragt. Eine Frage nach Bracks Beweggrund würde die Antwort vorbereiten. (`whereabouts/indifference.jsonl:1032`)
- **Seed 103, Fall 3 · Levi** – „Lydia Jopling und Lawrence Jopling hat so eine Art zu reden“ setzt zwei Namen vor ein Verb im Singular. Der Baustein filtert nur auf Menschen. Eine für beide Fälle mögliche Fassung wäre „{Opfer}? Beim Zuhören tropfen mir die Wörter aus den Ohren bis in die guten Schuhe.“ (`about_victim/madness.jsonl:180`)
- **Seed 104, Fall 4 · Violet** – Die Anrede „Musikant“ steht in drei Signatursätzen. Einmal beim Gruß reicht. Die zwei späteren Vorkommen zeigen, warum der Befund aus den 80 Fällen nicht auf alle Seeds übertragbar ist. (`figuren/violet-vickers.jsonl:1, 18, 25`)
- **Seed 105, Fall 5 · Jack** – „Wenn’s in der Predigt war, hab ich geschlafen.“ Brack fragt nach einem Verdächtigen. Jack kann sich unwissend geben, ohne eine Predigt vorauszusetzen. (`suspicion/indifference.jsonl:397`)

## Prüfung

- Die Stichprobe umfasst Fall 1 für die Seeds 1 bis 40 und die Fälle 2 bis 5 für die Seeds 1 bis 10. Die lokalen Ausgaben zum Vergleich liegen in `gespraeche/vorher/` und `gespraeche/geprueft/`.
- Nach jedem Zehnerstapel liefen `npm run check:stimmen` und `npm run check:dorf` ohne Fehler. Die Tests für Gespräch, Verhör und Ermittlung bestanden mit **61 von 61**. Bei einer zusätzlichen Wiederholung überschritten zwei Tests die Fünf-Sekunden-Grenze. Mit mehr Zeit pro Test waren beide grün.
- Die Stimmenprüfung zählt 143.336 Bausteine, davon 6.820 Signatursätze. Es gibt keine leeren Zellen. Wie vor dem Auftrag sind 16 der 352 Zellen dünn. Bei `nachlegen` und `abwehren` kommen je Gefühl 38 Bausteine infrage. Die Dorfprüfung fand bei 200 Personen weder Fehler noch Hinweise.
- In allen fünf Fällen jedes Seeds von 1 bis 10 habe ich zusätzlich die Frage zum eigenen Geheimnis unmittelbar wiederholt. Alle zehn Kurzfragen kamen vor. Bei 400 von 446 Wiederholungen war die erste Antwort eine Standardlüge. Sie blieb in allen 400 Fällen wörtlich erhalten.

**Der vollständige Vitest-Lauf bleibt rot.** In der Wiederholung bestanden 2.254 Tests, 65 schlugen fehl, zwei wurden übersprungen. Vier Testdateien scheiterten schon beim Einlesen. Keine der 20 betroffenen Dateien ist ein `village-*`-Test. Der zunächst ebenfalls fehlgeschlagene HTTP-Test für den Nachtzug bestand bei der Wiederholung der betroffenen Dateien und im zweiten Gesamtlauf.

| Ursache | Befund und Gegenprobe |
| --- | --- |
| Windows-Pfade | 60 Tests und die vier Ladefehler betreffen Pfade zu Testfällen. Aus `new URL(…).pathname` wird etwa `C:\C:\…\tests\fixtures\geige`. Mit nativen Windows-Pfaden erkennt der Editor alle acht Fälle und `checkCaseFolder` bestätigt alle acht. Beispiele in `tests/check-case.test.ts:8` und `src/play/editor.ts:32`. |
| Unterprozesse | Drei CLI-Tests erhalten beim Aufruf über `spawnSync` keinen Exit-Code. Ein separater Aufruf von `spawnSync` ergibt `EPERM`. Als eigenständige Aufrufe liefern die Programme die erwarteten Ergebnisse für die drei Fallordner und die ungültige Seed-Angabe. |
| Zeilenenden | Zwei Tests scheitern an CRLF. Nach Umstellung auf LF im Arbeitsspeicher stimmen beide Prüfsummen aus `tests/vitrine.test.ts:65–66` und die Zeichenprüfung aus `tests/evidence-presentation.security.test.ts:250`. |

Vitest lief über den mit npm gelieferten `npx-cli.js` mit `--pool=threads`, weil der normale Prozessstart mit `spawn EPERM` scheiterte. Im letzten Gesamtlauf kamen `--maxWorkers=2 --testTimeout=120000` dazu. Die Tests und die Konfiguration im Repo blieben unverändert.

## Geänderte Zeilen je Datei

Alle Pfade sind relativ zu `content/stimmen/`. Gezählt sind die im Vergleich zu `7a3121fe8284` ersetzten Zeilen, jede nur einmal, auch nach mehreren Überarbeitungen. Die Werte für gelöschte Zeilen betreffen ersatzlos entfernte Einträge. Keine Datei wurde umsortiert.

### Brack und die Reaktionen auf seinen Ton (341 Zeilen in 1 Datei)

| Datei | Geändert | Gelöscht |
| --- | ---: | ---: |
| `ermittler/zeilen.json` | 341 | 0 |

### Signatursätze (471 Zeilen in 150 Dateien)

| Datei | Geändert | Gelöscht |
| --- | ---: | ---: |
| `figuren/abel-ackroyd.jsonl` | 2 | 0 |
| `figuren/ada-ackroyd.jsonl` | 3 | 0 |
| `figuren/alfie-chislett.jsonl` | 3 | 0 |
| `figuren/alice-blackett.jsonl` | 1 | 0 |
| `figuren/ambrose-dymond.jsonl` | 6 | 0 |
| `figuren/amelia-bickford.jsonl` | 1 | 0 |
| `figuren/annie-eldred.jsonl` | 2 | 0 |
| `figuren/archibald-duggleby.jsonl` | 3 | 0 |
| `figuren/basil-ainger.jsonl` | 3 | 0 |
| `figuren/beatrice-ackroyd.jsonl` | 2 | 0 |
| `figuren/ben-blackett.jsonl` | 2 | 0 |
| `figuren/bernard-chislett.jsonl` | 8 | 0 |
| `figuren/bess-dymond.jsonl` | 3 | 0 |
| `figuren/cecily-blackett.jsonl` | 3 | 0 |
| `figuren/charles-cripps.jsonl` | 6 | 0 |
| `figuren/charlotte-dacre.jsonl` | 4 | 0 |
| `figuren/clara-dymond.jsonl` | 3 | 0 |
| `figuren/clement-ackroyd.jsonl` | 3 | 0 |
| `figuren/constance-chislett.jsonl` | 8 | 0 |
| `figuren/cuthbert-marl.jsonl` | 10 | 0 |
| `figuren/cyril-enderby.jsonl` | 6 | 0 |
| `figuren/daniel-eldred.jsonl` | 2 | 0 |
| `figuren/david-forster.jsonl` | 1 | 0 |
| `figuren/dinah-chislett.jsonl` | 1 | 0 |
| `figuren/dora-ackroyd.jsonl` | 6 | 0 |
| `figuren/dorcas-blackett.jsonl` | 3 | 0 |
| `figuren/edith-scrope.jsonl` | 4 | 0 |
| `figuren/edmund-dacre.jsonl` | 5 | 0 |
| `figuren/edwin-blackett.jsonl` | 1 | 0 |
| `figuren/elijah-cripps.jsonl` | 2 | 0 |
| `figuren/eliza-eldred.jsonl` | 4 | 0 |
| `figuren/ellen-forster.jsonl` | 6 | 0 |
| `figuren/elsie-firbank.jsonl` | 6 | 0 |
| `figuren/emmie-ackroyd.jsonl` | 2 | 0 |
| `figuren/ernest-ackroyd.jsonl` | 3 | 0 |
| `figuren/esther-bickford.jsonl` | 5 | 0 |
| `figuren/euphemia-duckett.jsonl` | 2 | 0 |
| `figuren/ezekiel-rush.jsonl` | 7 | 0 |
| `figuren/felix-dymond.jsonl` | 4 | 0 |
| `figuren/florence-cripps.jsonl` | 2 | 0 |
| `figuren/francis-chislett.jsonl` | 3 | 0 |
| `figuren/frank-eldred.jsonl` | 3 | 0 |
| `figuren/georgina-grimshaw.jsonl` | 1 | 0 |
| `figuren/gertrude-lunt.jsonl` | 1 | 0 |
| `figuren/gideon-gawber.jsonl` | 3 | 0 |
| `figuren/gilbert-haxby.jsonl` | 4 | 0 |
| `figuren/giles-latchford.jsonl` | 1 | 0 |
| `figuren/godfrey-ingleby.jsonl` | 1 | 0 |
| `figuren/grace-ibbot.jsonl` | 1 | 0 |
| `figuren/gwendolen-hodd.jsonl` | 2 | 0 |
| `figuren/hamish-crowle.jsonl` | 3 | 0 |
| `figuren/hannah-jopling.jsonl` | 1 | 0 |
| `figuren/harold-haxby.jsonl` | 2 | 0 |
| `figuren/harriet-gawber.jsonl` | 1 | 0 |
| `figuren/henrietta-grimshaw.jsonl` | 2 | 0 |
| `figuren/henry-gawber.jsonl` | 5 | 0 |
| `figuren/hester-haxby.jsonl` | 4 | 0 |
| `figuren/horace-harbottle.jsonl` | 2 | 0 |
| `figuren/hosea-vantry.jsonl` | 10 | 0 |
| `figuren/hubert-kilvert.jsonl` | 3 | 0 |
| `figuren/isaac-ibbot.jsonl` | 2 | 0 |
| `figuren/ivor-grimshaw.jsonl` | 1 | 0 |
| `figuren/ivy-gawber.jsonl` | 3 | 0 |
| `figuren/jack-latchford.jsonl` | 4 | 0 |
| `figuren/james-gawber.jsonl` | 4 | 0 |
| `figuren/jane-kilvert.jsonl` | 2 | 0 |
| `figuren/jemima-latchford.jsonl` | 3 | 0 |
| `figuren/jonathan-laverick.jsonl` | 2 | 0 |
| `figuren/joseph-lunt.jsonl` | 1 | 0 |
| `figuren/josephine-kershaw.jsonl` | 2 | 0 |
| `figuren/josiah-jopling.jsonl` | 2 | 0 |
| `figuren/judith-haxby.jsonl` | 10 | 0 |
| `figuren/kate-harbottle.jsonl` | 2 | 0 |
| `figuren/katherine-keeble.jsonl` | 2 | 0 |
| `figuren/kenelm-gorell.jsonl` | 3 | 0 |
| `figuren/kezia-gawber.jsonl` | 3 | 0 |
| `figuren/kitty-ibbot.jsonl` | 2 | 0 |
| `figuren/lavinia-jukes.jsonl` | 5 | 0 |
| `figuren/lawrence-jopling.jsonl` | 4 | 0 |
| `figuren/leonard-kilvert.jsonl` | 4 | 0 |
| `figuren/lettice-gawber.jsonl` | 3 | 0 |
| `figuren/levi-kibble.jsonl` | 4 | 0 |
| `figuren/lionel-harbottle.jsonl` | 6 | 0 |
| `figuren/louisa-kilvert.jsonl` | 3 | 0 |
| `figuren/lucy-haxby.jsonl` | 4 | 0 |
| `figuren/luke-haxby.jsonl` | 4 | 0 |
| `figuren/lydia-jopling.jsonl` | 8 | 0 |
| `figuren/mabel-ormiston.jsonl` | 2 | 0 |
| `figuren/marian-mowbray.jsonl` | 3 | 0 |
| `figuren/mark-ormiston.jsonl` | 5 | 0 |
| `figuren/mary-newbold.jsonl` | 5 | 0 |
| `figuren/matthew-mowbray.jsonl` | 2 | 0 |
| `figuren/mercy-heskett.jsonl` | 3 | 0 |
| `figuren/michael-parslow.jsonl` | 2 | 0 |
| `figuren/miles-prowse.jsonl` | 4 | 0 |
| `figuren/milly-needham.jsonl` | 2 | 0 |
| `figuren/morris-pilbeam.jsonl` | 1 | 0 |
| `figuren/nancy-ormiston.jsonl` | 3 | 0 |
| `figuren/naomi-quick.jsonl` | 3 | 0 |
| `figuren/nell-bunce.jsonl` | 2 | 0 |
| `figuren/newton-ormiston.jsonl` | 2 | 0 |
| `figuren/noah-rawdon.jsonl` | 2 | 0 |
| `figuren/nora-nettleby.jsonl` | 2 | 0 |
| `figuren/olive-mowbray.jsonl` | 1 | 0 |
| `figuren/oliver-nettleby.jsonl` | 7 | 0 |
| `figuren/oswin-gedge.jsonl` | 3 | 0 |
| `figuren/owen-prowse.jsonl` | 2 | 0 |
| `figuren/peregrine-rawdon.jsonl` | 3 | 0 |
| `figuren/philip-quick.jsonl` | 2 | 0 |
| `figuren/polly-prowse.jsonl` | 3 | 0 |
| `figuren/prudence-crowle.jsonl` | 4 | 0 |
| `figuren/quentin-poynder.jsonl` | 2 | 0 |
| `figuren/ralph-quick.jsonl` | 4 | 0 |
| `figuren/reuben-dunnage.jsonl` | 2 | 0 |
| `figuren/reynard-bettany.jsonl` | 4 | 0 |
| `figuren/rhoda-rudge.jsonl` | 3 | 0 |
| `figuren/roland-mowbray.jsonl` | 3 | 0 |
| `figuren/rose-rawdon.jsonl` | 1 | 0 |
| `figuren/sally-sproat.jsonl` | 1 | 0 |
| `figuren/sarah-sturges.jsonl` | 2 | 0 |
| `figuren/selina-sproat.jsonl` | 1 | 0 |
| `figuren/selma-whitcombe.jsonl` | 1 | 0 |
| `figuren/septimus-pettifer.jsonl` | 2 | 0 |
| `figuren/sidney-yarrow.jsonl` | 1 | 0 |
| `figuren/silas-tredwell.jsonl` | 9 | 0 |
| `figuren/simon-upton.jsonl` | 1 | 0 |
| `figuren/solomon-wetherell.jsonl` | 1 | 0 |
| `figuren/stanley-wragge.jsonl` | 1 | 0 |
| `figuren/stephen-vickers.jsonl` | 7 | 0 |
| `figuren/susannah-tredwell.jsonl` | 2 | 0 |
| `figuren/sybil-twigg.jsonl` | 1 | 0 |
| `figuren/sylvia-upton.jsonl` | 5 | 0 |
| `figuren/theodora-yeo.jsonl` | 3 | 0 |
| `figuren/theodore-twigg.jsonl` | 3 | 0 |
| `figuren/thomasin-bettany.jsonl` | 11 | 0 |
| `figuren/tilly-yarrow.jsonl` | 2 | 0 |
| `figuren/tobias-wetherell.jsonl` | 2 | 0 |
| `figuren/una-wetherell.jsonl` | 1 | 0 |
| `figuren/uriah-sherratt.jsonl` | 3 | 0 |
| `figuren/vashti-underdown.jsonl` | 5 | 0 |
| `figuren/victor-stannard.jsonl` | 7 | 0 |
| `figuren/victoria-woolgar.jsonl` | 1 | 0 |
| `figuren/violet-vickers.jsonl` | 4 | 0 |
| `figuren/wallace-sproat.jsonl` | 1 | 0 |
| `figuren/warren-woolgar.jsonl` | 3 | 0 |
| `figuren/wilfred-woolgar.jsonl` | 1 | 0 |
| `figuren/william-sherratt.jsonl` | 2 | 0 |
| `figuren/wilmot-sproat.jsonl` | 3 | 0 |
| `figuren/winifred-gall.jsonl` | 2 | 0 |
| `figuren/winnie-sherratt.jsonl` | 1 | 0 |

### Allgemeine Bausteine und Übergänge (784 Zeilen in 73 Dateien)

| Datei | Geändert | Gelöscht |
| --- | ---: | ---: |
| `about_person/anger.jsonl` | 2 | 0 |
| `about_person/fear.jsonl` | 20 | 0 |
| `about_person/glee.jsonl` | 3 | 0 |
| `about_person/grief.jsonl` | 7 | 0 |
| `about_person/indifference.jsonl` | 83 | 0 |
| `about_person/madness.jsonl` | 19 | 0 |
| `about_person/relief.jsonl` | 3 | 0 |
| `about_victim/anger.jsonl` | 5 | 0 |
| `about_victim/fear.jsonl` | 45 | 0 |
| `about_victim/glee.jsonl` | 5 | 0 |
| `about_victim/greed.jsonl` | 1 | 0 |
| `about_victim/grief.jsonl` | 4 | 0 |
| `about_victim/indifference.jsonl` | 74 | 0 |
| `about_victim/madness.jsonl` | 34 | 0 |
| `about_victim/relief.jsonl` | 3 | 0 |
| `basis/grundbank.jsonl` | 3 | 0 |
| `gpt/out_of_patience/fear.jsonl` | 2 | 0 |
| `gpt/out_of_patience/indifference.jsonl` | 3 | 0 |
| `gpt/own_secret/fear.jsonl` | 2 | 0 |
| `gpt/pressured/anger.jsonl` | 38 | 0 |
| `gpt/pressured/fear.jsonl` | 1 | 0 |
| `gpt/pressured/relief.jsonl` | 1 | 0 |
| `gpt/secret_exposed/fear.jsonl` | 2 | 0 |
| `gpt3/about_person/anger.jsonl` | 1 | 0 |
| `gpt3/about_person/fear.jsonl` | 1 | 0 |
| `gpt3/about_person/indifference.jsonl` | 8 | 0 |
| `gpt3/about_victim/fear.jsonl` | 1 | 0 |
| `gpt3/about_victim/glee.jsonl` | 1 | 0 |
| `gpt3/about_victim/indifference.jsonl` | 10 | 0 |
| `gpt3/about_victim/madness.jsonl` | 6 | 0 |
| `gpt3/greeting/fear.jsonl` | 14 | 0 |
| `gpt3/greeting/grief.jsonl` | 2 | 0 |
| `gpt3/greeting/indifference.jsonl` | 35 | 0 |
| `gpt3/greeting/madness.jsonl` | 12 | 0 |
| `gpt3/greeting/relief.jsonl` | 2 | 0 |
| `gpt3/pressured/anger.jsonl` | 4 | 0 |
| `gpt3/suspicion/fear.jsonl` | 2 | 0 |
| `gpt3/suspicion/grief.jsonl` | 1 | 0 |
| `gpt3/suspicion/indifference.jsonl` | 3 | 0 |
| `gpt3/suspicion/madness.jsonl` | 2 | 0 |
| `gpt3/whereabouts/fear.jsonl` | 1 | 0 |
| `gpt3/whereabouts/grief.jsonl` | 1 | 0 |
| `gpt3/whereabouts/indifference.jsonl` | 1 | 0 |
| `greeting/anger.jsonl` | 1 | 0 |
| `greeting/fear.jsonl` | 5 | 0 |
| `greeting/glee.jsonl` | 1 | 0 |
| `greeting/grief.jsonl` | 2 | 0 |
| `greeting/indifference.jsonl` | 30 | 0 |
| `greeting/madness.jsonl` | 6 | 0 |
| `out_of_patience/indifference.jsonl` | 3 | 0 |
| `out_of_patience/madness.jsonl` | 1 | 0 |
| `out_of_patience/relief.jsonl` | 1 | 0 |
| `own_secret/fear.jsonl` | 1 | 0 |
| `own_secret/grief.jsonl` | 1 | 0 |
| `pressured/anger.jsonl` | 37 | 0 |
| `pressured/fear.jsonl` | 4 | 0 |
| `probe/about_victim/madness.jsonl` | 1 | 0 |
| `probe/greeting/indifference.jsonl` | 1 | 0 |
| `suspicion/anger.jsonl` | 4 | 0 |
| `suspicion/fear.jsonl` | 51 | 0 |
| `suspicion/glee.jsonl` | 2 | 0 |
| `suspicion/grief.jsonl` | 8 | 0 |
| `suspicion/indifference.jsonl` | 86 | 0 |
| `suspicion/madness.jsonl` | 22 | 0 |
| `uebergaenge/indifference.jsonl` | 1 | 0 |
| `uebergaenge/madness.jsonl` | 2 | 0 |
| `whereabouts/fear.jsonl` | 15 | 0 |
| `whereabouts/glee.jsonl` | 1 | 0 |
| `whereabouts/greed.jsonl` | 1 | 0 |
| `whereabouts/grief.jsonl` | 10 | 0 |
| `whereabouts/indifference.jsonl` | 9 | 0 |
| `whereabouts/madness.jsonl` | 8 | 0 |
| `whereabouts/relief.jsonl` | 1 | 0 |
