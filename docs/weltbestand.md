# Weltbestand Hagsend

Bestandsaufnahme der Spielwelt, Stand 22.12.2026 (`main` bei `19ac138`). Beschrieben ist nur, was in Code, Texten und Docs dieses Repos steht. Das Dokument enthält alle Lösungen und Geheimnisse.

**Markierung**

- **[fest]**: steht in den Spieldaten oder im Regelcode und kommt so im Spiel vor. Geheimnisse einer Person (`secrets`) zählen dazu, weil das Spiel sie als wahr behandelt.
- **[angedeutet]**: steht nur in einer Behauptung, einem Nebensatz, einer Beispielzeile, einem Kommentar oder einer Arbeitsanweisung, oder es ist beschrieben, hat aber keine Wirkung im Spiel. Der Grund steht dabei.

**Fundstellen.** `dorf.json`, `orte.json` und `personen/<name>.json` liegen in `content/dorf/hagsend/`. Alle anderen Pfade gelten ab dem Repo-Stamm.

**Nicht enthalten** ist die alte Fallsammlung (`tests/fixtures/`, `src/play/cases.ts`, im Tester unter `/faelle`). Ihre acht Fälle haben eigene Figuren und erwähnen Hagsend nicht. Der Fall „nachtzug“ dort ist nicht der Nachtzug von Hagsend.

## 1. Orte

### Das Dorf als Ganzes

- **[fest]** Hagsend ist ein Moordorf am Ende einer stillgelegten Bahnlinie, mit Kern und Umland. Fundstelle: `dorf.json` (`description`)
- **[fest]** Es hat „zweihundert Seelen“. Wer von außen kommt, kommt mit der Postkutsche, weil die Bahn nicht mehr fährt. Fundstelle: `src/play/web-page.ts` (Startseite)
- **[fest]** Das Dorf besteht aus 11 Gebieten und 130 Orten, davon 116 betretbare Gebäude und 14 Außenflächen. Fundstelle: `orte.json`, Zählung in `docs/codex/orte-notiz.md`
- **[fest]** Der Mühlendamm hat die alten Torffelder überschwemmt. Vom alten Dorfteil stehen noch Schornsteine im Wasser, und auch die alte Ratsstube liegt darunter. Fundstelle: `orte.json` (`moorrand`, `moor`, `gemeinde`, `ratssteg`)
- **[fest]** Torf geht seit dem Zugunglück auf flachen Kähnen durch den alten Entwässerungskanal zum Fluss. Zurück kommen Salz und Briefe. Fundstelle: `orte.json` (`torfhafen`)
- **[angedeutet]** Die Zeit sind die 1880er Jahre, „viktorianisch-okkult“. Ein Jahr nennt das Spiel nicht, die Angabe steht nur in den Schreibaufträgen. Fundstelle: `docs/codex/01-dorfplan.md`, `docs/codex/regeln.md`

### Alle Gebiete und Orte

**[fest]** Jeder Ort hat in den Daten eine Beschreibung und sichtbare Details, auf der Karte ist er vorhanden. Raster: Spalte, Zeile. Fundstelle: `orte.json`, Karte in `src/welt/dorf/karte.js`

| Gebiet | Raster | Orte (Name aus `orte.json`) |
| --- | --- | --- |
| **Die drei Höfe** (`umland`) | 0,0 | Kesselhof · Dornhof · Dornhofer Pferdestall · Kreidehof · Käsekammer am Kesselhof · Schurtenne am Kreidehof · Dornacker · Weide am alten Rain · Koppel hinterm Kesselhof · Krähenwacht · Wagen unterm Stoppelfeld · Bienenhaus auf der Heide |
| **Kirchberg** (`kirchhof`) | 1,0 | Radkammer am Müllerweg · Dörrhaus am Kirchweg · Kranzstube an der Mauer · Kutschstall am Friedhofstor · Sargtischlerei Sherratt · Kirche am Kirchberg · Leichenhalle · Friedhof an der Kirchentür · Pfarrgarten · Pfarrhaus mit der Freitreppe · Küsterhaus im Turmschatten · Torhaus über der Friedhofsglocke · Haus am schiefen Apfelbaum · Spatzengiebel am Kirchweg |
| **An der Laderampe** (`gueterhof`) | 2,0 | Glaserei am Güterschuppen · Güterhalle · Fuhrhof an der Laderampe · Postremise · Steinmetz am Gleisende · Alter Lokschuppen · Bahnwaschhaus · Taubenschlag im Wasserturm · Alter Zollschuppen · Packwagen am Bruchweg |
| **Am großen Kran** (`steinbruch`) | 3,0 | Küche am Kran · Zahlstube am Bruch · Meisterhaus am Kran · Kranplatz im Steinbruch · Kalkweiße Hütte · Baracke über der Nordwand · Bude unterm Überhang |
| **Mühlgasse** (`muehle`) | 0,1 | Crowles Wassermühle · Werkstatt am Radhaus · Brennstofflager der Wassermühle · Kornspeicher mit der großen Darre · Pfeifenstube hinter dem Mehllager · Brückenschmiede · Mehlhandlung am Mühlhof · Fleischerei am Mühlplatz · Backhaus der Quicks · Hesketts Badestube · Bleiche am alten Graben · Mehlremise · Schleusenhaus am Mühlendamm · Viehmarkt am Mühlplatz · Wärterhaus am weißen Strich · Weidenhütte an der Sandrinne |
| **Am Markt** (`kern`) | 1,1 | Schule an der Kirchhofsmauer · Armenhaus am Schulhof · Arzthaus am Markt · Gelbe Apotheke an der Marktwaage · Ratsstube auf dem Trockenen · Wetherells Eckladen · Zum Ersoffenen Hund · Woolgars Barbierstube · Wachstube · Schusterei im Barbierhof · Kabinett der Wachsohren · Rahmenstube am Glasdach · Alte Post · Markt am gesperrten Brunnen · Häuschen am Gasbehälter · Waschküche am Arresthof |
| **Bahnsiedlung** (`bahnhof`) | 2,1 | Bahnhof Hagsend · Kiosk an der versiegelten Tür · Rasierstube am Fahrkartenschalter · Glasdachatelier am Bahnhofsvorplatz · Stillgelegtes Telegrafenamt · Schilderbude hinter der Bahnhofsuhr · Wartesaal dritter Klasse · Altes Bahnlazarett · Buchbinderei in der Fahrkartendruckerei · Polsterei im blauen Wagen · Stellwerk mit den grünen Lampen · Streckenhaus hinter der Kurve |
| **Torfhafen** (`torfhafen`) | 0,2 | Lohgerberei am Unterlauf · Brauhaus am unteren Mühlgraben · Küferhof am Brauhaus · Ibbots Fischbank · Zum halben Maß · Kahnflickerei unterm Reetdach · Eiskeller am Hechtloch · Netzschuppen am Fährsteg · Torfkai am Leinpfad · Fischmarkt am Hechtloch · Schilfhütte an Jaspers Liegeplatz · Egelkahn im Schlick · Pfahlstube am Hechtloch |
| **Bei den Stichen** (`moorrand`) | 1,2 | Schlämmplatz an der Lehmgrube · Torfstich am alten Damm · Kräuterhaus unterm grünen Glas · Trockenschuppen der Bettanys · Stichhaus am abgesoffenen Feld · Töpferei am schiefen Ofen · Korbmacherei an der Kopfweide · Kürschnerei am Moorweg · Rennstall am Moorweg · Schwarzes Doppelhaus am Binsensteg · Hütte mit den drei Hundelöchern · Hütte mit dem Ofenbett · Kate am versunkenen Bohlenweg · Lehmkate am Saumpfad · Lastkahn im alten Stich · Wärterküche am Torfweg · Messzelt auf der Lehmkuppe |
| **Das nasse Viertel** (`moor`) | 2,2 | Der letzte Wagen · Steg über der alten Ratsstube · Gänseanger am Bahndamm · Steinhaus unterm mittleren Bogen · Gelbes Haus am Bahndamm · Lockhütte unterm Damm · Verschlag am letzten Mast · Binshütte am Bahngraben · Gelbe Läden am letzten Steg |
| **Hinter der Klostermauer** (`kloster`) | 3,2 | Klosterruine · Schildmalerei im Speisesaal · Bienenhaus an der Klostermauer · Alte Pförtnerloge |

### Orte mit besonderem Gewicht

- **[fest]** **Kirche am Kirchberg.** Der Küster reicht jedem ein weißes Tuch, denn wer hier laut lügt, blutet aus der Nase. Sie ist zugleich Gericht des Kirchspiels. Fundstelle: `orte.json` (`kirche`), `src/village/trial.ts`
- **[fest]** **Leichenhalle.** Am Kopfende steht ein Stuhl für die erste Nacht. Hier werden Leichen untersucht und die Totennacht gehalten. Fundstelle: `orte.json` (`leichenhalle`), `src/welt/dorf/faelle.js` (`SPUR_HAEUSER`)
- **[fest]** **Zum Ersoffenen Hund.** Die Taverne von Winifred Gall ist abends Suchort für Gerede. Fundstelle: `orte.json` (`taverne`), `src/village/evidence.ts` (`PLACE_BASE`)
- **[fest]** **Crowles Wassermühle.** Im Schuldbuch stehen neben Mehlsäcken auch Beichten nach Gewicht. Sie ist Gericht der Mühle und Treffpunkt des Gewichtsbunds. Fundstelle: `orte.json` (`muehle`), `src/village/trial.ts`, `src/village/plot.ts`
- **[fest]** **Bahnhof Hagsend.** Ezekiel Rush hält im Wartesaal gedeckte Plätze für die Toten des Unglücks frei. Auf Bahnsteig zwei treffen sich die Fahrgäste. Fundstelle: `orte.json` (`bahnhof`), `src/village/plot.ts`
- **[fest]** **Der letzte Wagen.** Das Wrack des Unglückszugs steckt im Moor. Bei Neumond hört man dort um 0:14 die Schaffnerzange. Fundstelle: `orte.json` (`wrack`)
- **[fest]** **Klosterruine.** Der Haarbund verbrennt hier Zöpfe, und Leonard Kilvert vermietet die Zellen an gesuchte Männer. Fundstelle: `orte.json` (`kloster`), `personen/leonard-kilvert.json`
- **[fest]** **Wachstube.** Neun nummerierte Stricke hängen für neun Hinrichtungen, der zehnte Nagel ist vorbereitet. Fundstelle: `orte.json` (`wachstube`), `personen/reuben-dunnage.json`
- **[fest]** **Mühlendamm und Schleuse.** Owen Prowse bedient die Schleuse. Der Damm ist das Ziel der Schlammgemeinde. Fundstelle: `orte.json` (`schleusenhaus`), `dorf.json`, `src/village/plot.ts`
- **[fest]** **Küche hinter dem Waschhaus.** Treffpunkt der Witwenwache in der Neumondnacht. Einen eigenen Ort dieses Namens gibt es in `orte.json` nicht. Fundstelle: `src/village/plot.ts` (`PLACE`)

### Welt außerhalb

- **[angedeutet]** **Kreisstadt.** Dort sitzt offenbar das Kreisgericht. Sie steht als Ziel auf einer Fahrkarte und als Adresse für Meldungen, einen Namen hat sie nicht. Fundstelle: `src/village/evidence.ts`, `src/village/investigation.ts` (`rivalEvening`)
- **[angedeutet]** **London.** Sitz der Bahnleitung, bei der die Witwen Bittschriften einreichen, und Ziel von Reisen. Nur in Figurentexten. Fundstelle: `personen/ada-ackroyd.json`, `personen/cecily-blackett.json`, `personen/una-wetherell.json`
- **[angedeutet]** **Die Stadt mit der Fabrik.** Dorthin soll Reynard Bettany gegangen sein. Das ist Thomasins Lüge. Fundstelle: `personen/thomasin-bettany.json` (`standingLie`)
- **[angedeutet]** **Die „alte Welt“ des Ermittlers.** Er bringt Erinnerungen mit, und ihr Nebel schickt ihm später die Formeln. Mehr erfährt man nicht. Fundstelle: `src/play/web-page.ts`, `src/play/investigation-page.ts` (`formulaCard`)

## 2. Figuren

### Der Bestand in Zahlen

- **[fest]** 200 ausgeschriebene Personen, 100 Frauen und 100 Männer, 7 bis 86 Jahre alt. 30 sind unter 18. Fundstelle: `personen/`
- **[fest]** 38 Nachnamen kommen mehrfach vor. Am größten sind Ackroyd, Gawber und Mowbray mit je sieben Personen. Fundstelle: `personen/`
- **[fest]** Jede Person hat Geheimnisse, eine feste Lüge, Eigenheiten, Feinde, jemanden, den sie deckt, Bindungen und mindestens ein „Herzstück“ (Tier, Ding oder Ort). Fundstelle: `personen/`, Format in `src/village/register.ts`, Prüfung in `src/village/check.ts`
- **[fest]** 59 Personen sind zu Mord fähig, 17 haben schon getötet. Fundstelle: `personen/` (`capableOf`, `hasKilled`)
- **[fest]** Kinder unter 14 sind nie Täter und in keiner Sekte. Fundstelle: `src/village/check.ts`, `src/village/casting.ts`
- **[fest]** Die Personen sind in jedem Run dieselben. Opfer, Täter und Beteiligte der fünf Fälle wechseln. Fundstelle: `src/village/run.ts`, `src/village/plan.ts`

### Ankerfiguren

Diese drei sind nie Täter. Opfer sind sie höchstens, wenn es ihr Herzstück trifft (`tier: anchor`, `src/village/casting.ts`).

- **[fest]** **Hosea Vantry, Pfarrer.** Glaubt nicht mehr an Gott, sondern an das Moor, hält bei Neumond eine Messe am Moorrand und verkauft Beichten an den Müller. Fundstelle: `personen/hosea-vantry.json`
- **[fest]** **Reuben Dunnage, Wachtmeister.** Ließ sich vor neun Jahren bestechen und Jonah Crowle hängen, obwohl es ein Alibi gab. Liebt seit zwanzig Jahren Winifred Gall. Fundstelle: `personen/reuben-dunnage.json`
- **[fest]** **Winifred Gall, Wirtin.** Streckt den Gin mit Moorwasser und verkauft das Gehörte an Hamish Crowle. Jonahs letzten Brief hat sie nie zugestellt. Fundstelle: `personen/winifred-gall.json`

### Weitere tragende Figuren

- **[fest]** **Hamish Crowle, Müller.** Erschlug vor neun Jahren eine Magd und hängte die Tat seinem Bruder Jonah an. Leitet das Gericht der Mühle. Fundstelle: `personen/hamish-crowle.json`, `src/village/trial.ts`
- **[fest]** **Prudence Crowle, Sackflickerin.** Hamishs Tochter. Hat Rushs Aussage über Jonah aufschreiben lassen und in Dunnages Dienstrock eingenäht. Fundstelle: `personen/prudence-crowle.json`
- **[fest]** **Ezekiel Rush, Bahnhofswärter.** Stellte in der Unglücksnacht betrunken die Weiche falsch. Verkauft bei jedem Neumond eine Karte für den Nachtzug. Fundstelle: `personen/ezekiel-rush.json`
- **[fest]** **Edith Scrope, Totenwäscherin.** Hat ihren prügelnden Mann erschlagen und spricht mit den Toten in ihrer Todesnacht. Fundstelle: `personen/edith-scrope.json`
- **[fest]** **Cuthbert Marl, Totengräber.** Verkauft Haar und Nägel der Toten, das Material für jeden Fluch im Dorf, und führt eine Käuferliste. Fundstelle: `personen/cuthbert-marl.json`
- **[fest]** **Thomasin Bettany, Torfstecherin.** Leitet die Neumondmesse. Bezahlte eine Schuld beim Moor mit ihrem Mann Reynard und lebt mit einer zweitausend Jahre alten Moorleiche als Ehemann. Fundstelle: `personen/thomasin-bettany.json`
- **[fest]** **Mercy Heskett, Badefrau.** Ertränkte einen gewalttätigen Fuhrmann und verhilft Frauen zur Flucht. Fundstelle: `personen/mercy-heskett.json`
- **[fest]** **Silas Tredwell, Dorfarzt.** Verrät dem Gewichtsbund, wer den nächsten Zinstag noch erlebt. Fundstelle: `personen/silas-tredwell.json`
- **[fest]** **Gideon Gawber, Vorsteher der Torfstecher.** Ließ den alten Gutsverwalter im Moor versinken. Fundstelle: `personen/gideon-gawber.json`
- **[fest]** **Theodore Twigg, Gemeindeschreiber.** Ist per Nachtrag einziger Stimmberechtigter des überfluteten Viertels. Fundstelle: `personen/theodore-twigg.json`

### Figuren von außen und Tote

- **[fest]** **Der Ermittler, Brack.** Ein „Pfadgänger im Dienst des Kreisrichters“ mit Bestallungsschreiben und kleiner Börse. Er kommt ohne Pfad an. Fundstelle: `src/play/web-page.ts`, `content/stimmen/ermittler/zeilen.json`
- **[fest]** **Der Rivale.** Ab dem zweiten Run ermittelt ein weiterer Pfadgänger mit: Silas Fenwick, Cordula Marsh, Ignaz Vellacott, Henrietta Sloane oder Barnaby Crane. Fundstelle: `src/village/paths.ts` (`RIVALS`), `src/village/investigation.ts`
- **[fest]** **Der Kreisrichter.** Auftraggeber, zahlt Honorar und fordert es bei Fehlurteilen zurück. Zugleich Gericht der Bahnleute. Namenlos. Fundstelle: `src/village/trial.ts`, `src/village/investigation.ts`
- **[fest]** **Jonah Crowle.** Hamishs Bruder, vor neun Jahren unschuldig gehenkt. Nicht spielbar. Fundstelle: `dorf.json` (`pendingPeople`), `personen/hamish-crowle.json`
- **[fest]** **Die 31 Toten des Zugunglücks** vor zwölf Jahren. Namentlich sind sie nirgends aufgelistet. Fundstelle: `dorf.json` (`sect:fahrgaeste`), `personen/ezekiel-rush.json`
- **[angedeutet]** **Die erschlagene Magd** und **der alte Gutsverwalter.** Beide Taten sind fest, die Toten bleiben namenlos. Fundstelle: `personen/hamish-crowle.json`, `personen/gideon-gawber.json`

### Alle 200 Personen

**[fest]** Dateiname ist Vor- und Nachname in Kleinschreibung mit Bindestrich, zum Beispiel `personen/abel-ackroyd.json`.

<details>
<summary>Vollständige Tabelle</summary>

| Name | Alter | Beruf | Lager | Sekte | Übernatürliches | Hat getötet |
| --- | --- | --- | --- | --- | --- | --- |
| Abel Ackroyd | 73 | Schrankenwärter | Bahnleute | Die Fahrgäste | glaubt daran | – |
| Ada Ackroyd | 20 | Ausbesserin von Waggonpolstern | Bahnleute | – | glaubt nicht daran | – |
| Agatha Clegg | 66 | Krankenwärterin | Kirchspiel | Die Witwenwache | glaubt daran | – |
| Alfie Chislett | 12 | Stalljunge | Bahnleute | – | glaubt nicht daran | – |
| Alice Blackett | 7 | Kind der Telegrafistin | Bahnleute | – | glaubt daran | – |
| Ambrose Dymond | 50 | Postillon | Bahnleute | – | glaubt nicht daran | – |
| Amelia Bickford | 12 | Schuhputzerin | Bahnleute | – | glaubt nicht daran | – |
| Annie Eldred | 78 | Bahnwäscherin im Ruhestand | Bahnleute | Die Schlammgemeinde | glaubt daran | – |
| Archibald Duggleby | 58 | Wagenbauer | Mühle | – | glaubt nicht daran | – |
| Basil Ainger | 60 | Brückenprüfer außer Dienst | Bahnleute | – | glaubt nicht daran | ja |
| Beatrice Ackroyd | 71 | Kassenwartin der Bahnwitwen | Kirchspiel | – | glaubt nicht daran | – |
| Ben Blackett | 17 | Drahtsammler | Moorleute | – | glaubt nicht daran | – |
| Bernard Chislett | 26 | Pferdescherer | Bahnleute | Der Haarbund | betroffen | – |
| Bert Bickford | 41 | Rattenfänger | Mühle | – | glaubt daran | – |
| Bess Dymond | 53 | Paketmeisterin | Kirchspiel | Die Fahrgäste | glaubt daran | – |
| Cecily Blackett | 52 | Telegrafistin | Bahnleute | – | glaubt nicht daran | – |
| Charles Cripps | 47 | Schildermaler | Bahnleute | Die Fahrgäste | Kontakt | – |
| Charlotte Dacre | 28 | Dochtflechterin | Moorleute | Die Schlammgemeinde | glaubt daran | – |
| Clara Dymond | 30 | Briefträgerin | Mühle | – | glaubt nicht daran | – |
| Clement Ackroyd | 45 | Streckenläufer | Bahnleute | – | glaubt nicht daran | – |
| Constance Chislett | 46 | Stallmeisterin | Kirchspiel | – | glaubt daran | – |
| Cuthbert Marl | 38 | Totengräber | Bahnleute | Der Haarbund | Kontakt | – |
| Cyril Enderby | 48 | Barbier der Bahnsiedlung | Bahnleute | Der Haarbund | glaubt nicht daran | – |
| Daniel Eldred | 35 | Heizer am Kornspeicher | Mühle | – | glaubt daran | – |
| David Forster | 43 | Fotograf | Kirchspiel | – | glaubt nicht daran | – |
| Delia Butters | 32 | Drehorgelspielerin | Bahnleute | – | glaubt nicht daran | – |
| Dinah Chislett | 22 | Eseltreiberin | Moorleute | – | glaubt daran | – |
| Dora Ackroyd | 41 | Fassrollerin im Mehllager | Mühle | Die Witwenwache | glaubt daran | ja |
| Dorcas Blackett | 31 | Schirmflickerin | Kirchspiel | – | glaubt daran | – |
| Douglas Blencowe | 86 | Gepäckträger im Ruhestand | Bahnleute | Der Gewichtsbund | glaubt nicht daran | – |
| Edgar Dymond | 81 | Postmeister im Ruhestand | Bahnleute | – | glaubt daran | – |
| Edith Scrope | 61 | Totenwäscherin | Kirchspiel | Die Witwenwache | Kontakt | ja |
| Edmund Dacre | 35 | Lampenwärter | Bahnleute | – | glaubt nicht daran | – |
| Edwin Blackett | 49 | Leitungsaufseher | Bahnleute | Der Gewichtsbund | glaubt nicht daran | – |
| Elijah Cripps | 50 | Glaser | Bahnleute | – | glaubt nicht daran | – |
| Eliza Eldred | 51 | Rußhändlerin | Bahnleute | – | glaubt nicht daran | – |
| Ellen Forster | 39 | Retuscheurin | Bahnleute | Der Haarbund | glaubt daran | – |
| Elsie Firbank | 37 | Brieftaubenzüchterin | Bahnleute | Die Schlammgemeinde | glaubt daran | – |
| Emmie Ackroyd | 9 | Schülerin | Moorleute | – | glaubt daran | – |
| Ernest Ackroyd | 15 | Gänsehirt am Bahndamm | Bahnleute | – | glaubt daran | – |
| Esther Bickford | 38 | Vermieterin von Schlafstellen | Bahnleute | Die Witwenwache | glaubt daran | – |
| Euphemia Duckett | 48 | Händlerin für Reisebedarf | Bahnleute | – | glaubt nicht daran | – |
| Ezekiel Rush | 70 | Bahnhofswärter | Bahnleute | Die Fahrgäste | betroffen | – |
| Fanny Forster | 8 | Schülerin | Bahnleute | – | glaubt daran | – |
| Felix Dymond | 14 | Laufbursche der Post | Bahnleute | – | glaubt daran | – |
| Florence Cripps | 44 | Fahrkartendruckerin außer Dienst | Kirchspiel | – | glaubt daran | – |
| Francis Chislett | 44 | Frachtfuhrmann | Mühle | Der Gewichtsbund | glaubt nicht daran | – |
| Frank Eldred | 55 | Kesselflicker | Bahnleute | – | glaubt nicht daran | ja |
| Frederick Forster | 16 | Gehilfe in der Dunkelkammer | Bahnleute | – | glaubt nicht daran | – |
| Georgina Grimshaw | 77 | Entenzüchterin | Bahnleute | Der Gewichtsbund | glaubt nicht daran | – |
| Gertrude Lunt | 37 | Binsenflechterin | Moorleute | – | glaubt daran | – |
| Gideon Gawber | 74 | Vorsteher der Torfstecher | Moorleute | Die Schlammgemeinde | glaubt daran | ja |
| Gilbert Haxby | 28 | Steinmetz | Bahnleute | – | glaubt nicht daran | – |
| Giles Latchford | 45 | Fallensteller | Moorleute | – | glaubt nicht daran | – |
| Godfrey Ingleby | 27 | Torfstecher | Moorleute | – | glaubt daran | – |
| Grace Ibbot | 38 | Fischhändlerin | Moorleute | Die Witwenwache | glaubt daran | – |
| Gwendolen Hodd | 39 | Perlenfischerin | Moorleute | Die Witwenwache | glaubt nicht daran | – |
| Hamish Crowle | 58 | Müller | Mühle | Der Gewichtsbund | glaubt nicht daran | ja |
| Hannah Jopling | 48 | Kräuterweib | Moorleute | – | glaubt nicht daran | ja |
| Harold Haxby | 54 | Bruchmeister | Mühle | Die Schlammgemeinde | glaubt daran | – |
| Harriet Gawber | 72 | Torfausgeberin | Moorleute | – | glaubt daran | – |
| Henrietta Grimshaw | 8 | Eiersucherin | Moorleute | – | glaubt nicht daran | – |
| Henry Gawber | 41 | Torfknecht der Mühle | Mühle | – | glaubt nicht daran | – |
| Hester Haxby | 24 | Steinklopferin | Moorleute | – | glaubt nicht daran | – |
| Horace Harbottle | 73 | Töpfer | Kirchspiel | – | glaubt daran | – |
| Hosea Vantry | 66 | Pfarrer | Kirchspiel | Die Schlammgemeinde | Kontakt | – |
| Hubert Kilvert | 12 | Selbsternannter Klosterschüler | Moorleute | – | glaubt daran | – |
| Isaac Ibbot | 33 | Reusenflechter | Moorleute | – | glaubt daran | – |
| Isabel Jopling | 17 | Blumenbinderin | Moorleute | – | glaubt nicht daran | – |
| Ivor Grimshaw | 54 | Vogelfänger | Moorleute | – | glaubt daran | – |
| Ivy Gawber | 9 | Kind vom Torffeld | Moorleute | – | glaubt daran | – |
| Jack Latchford | 17 | Frettchenführer | Moorleute | – | glaubt nicht daran | – |
| James Gawber | 16 | Torfwender | Moorleute | – | glaubt nicht daran | – |
| Jane Kilvert | 32 | Schildermalerin | Moorleute | – | glaubt nicht daran | – |
| Jasper Snaith | 34 | Aalfänger | Moorleute | – | glaubt daran | – |
| Jemima Latchford | 42 | Kürschnerin | Mühle | Die Witwenwache | glaubt daran | – |
| John Ibbot | 30 | Eisschneider | Moorleute | Die Fahrgäste | glaubt daran | – |
| Jonathan Laverick | 35 | Steinbrecher | Moorleute | – | glaubt nicht daran | – |
| Joseph Lunt | 41 | Reetdecker | Moorleute | – | glaubt nicht daran | – |
| Josephine Kershaw | 27 | Lohnschreiberin im Steinbruch | Mühle | Der Gewichtsbund | glaubt nicht daran | – |
| Josiah Jopling | 49 | Gärtner im Pfarrgarten | Kirchspiel | Die Schlammgemeinde | glaubt daran | – |
| Judith Haxby | 52 | Köchin im Steinbruch | Kirchspiel | Der Haarbund | Kontakt | – |
| Kate Harbottle | 36 | Lehmstecherin | Moorleute | – | glaubt daran | – |
| Katherine Keeble | 44 | Imkerin | Kirchspiel | – | glaubt daran | – |
| Kenelm Gorell | 50 | Feldmesser | Moorleute | – | glaubt nicht daran | – |
| Kezia Gawber | 38 | Schrankenwärterwitwe | Bahnleute | Die Fahrgäste | betroffen | – |
| Kitty Ibbot | 11 | Chorkind | Kirchspiel | – | glaubt daran | – |
| Lavinia Jukes | 60 | Lumpensammlerin | Bahnleute | – | glaubt nicht daran | – |
| Lawrence Jopling | 21 | Sammler von Blutegeln | Moorleute | – | glaubt nicht daran | – |
| Lemuel Ibbot | 84 | Fischer im Ruhestand | Moorleute | – | glaubt daran | – |
| Leonard Kilvert | 57 | Hüter der Klosterruine | Kirchspiel | – | glaubt nicht daran | – |
| Lettice Gawber | 46 | Moorführerin | Moorleute | Der Gewichtsbund | glaubt nicht daran | – |
| Levi Kibble | 32 | Moorbote | Moorleute | – | betroffen | – |
| Lionel Harbottle | 34 | Pfeifenmacher | Mühle | Der Haarbund | glaubt nicht daran | – |
| Louisa Kilvert | 56 | Sammlerin von Altmetall | Bahnleute | Die Fahrgäste | glaubt daran | – |
| Lucy Haxby | 14 | Wasserträgerin | Moorleute | – | glaubt daran | – |
| Luke Haxby | 31 | Steinbrecher | Moorleute | – | glaubt daran | ja |
| Lydia Jopling | 26 | Schönheitspflegerin | Mühle | Der Haarbund | glaubt daran | – |
| Mabel Ormiston | 44 | Milchbäuerin | Mühle | Die Witwenwache | glaubt nicht daran | ja |
| Margaret Nettleby | 20 | Lämmerhirtin | Moorleute | – | glaubt nicht daran | – |
| Marian Mowbray | 49 | Kornbäuerin | Mühle | Der Gewichtsbund | glaubt daran | – |
| Mark Ormiston | 17 | Stallknecht | Mühle | – | glaubt daran | – |
| Martha Quick | 31 | Pastetenbäckerin | Mühle | – | glaubt daran | – |
| Martin Prowse | 27 | Dammmaurer | Mühle | – | glaubt daran | – |
| Mary Newbold | 53 | Obstdörrerin | Kirchspiel | Der Haarbund | Kontakt | – |
| Matilda Parslow | 32 | Mühlenbauerin | Mühle | – | glaubt nicht daran | – |
| Matthew Mowbray | 73 | Altbauer | Mühle | – | glaubt daran | – |
| Mercy Heskett | 46 | Badefrau | Moorleute | Die Witwenwache | glaubt daran | ja |
| Michael Parslow | 35 | Mühlsteinschärfer | Mühle | – | glaubt nicht daran | – |
| Miles Prowse | 35 | Müllerknecht | Mühle | – | glaubt nicht daran | – |
| Milly Needham | 21 | Dienstmagd | Mühle | – | glaubt nicht daran | – |
| Minnie Rawdon | 15 | Abschreiberin | Mühle | – | glaubt nicht daran | – |
| Miriam Nettleby | 79 | Schäferwitwe | Kirchspiel | – | Kontakt | – |
| Morris Pilbeam | 29 | Pachtschreiber | Mühle | – | glaubt nicht daran | – |
| Nancy Ormiston | 14 | Käselehrling | Mühle | – | glaubt nicht daran | – |
| Naomi Quick | 46 | Bäckerin | Mühle | Der Gewichtsbund | glaubt nicht daran | – |
| Nathaniel Mowbray | 52 | Pferdezüchter | Bahnleute | – | glaubt nicht daran | – |
| Nell Bunce | 12 | Balgtreterin der Kirchenorgel | Kirchspiel | – | glaubt daran | – |
| Newton Ormiston | 23 | Schweinehirt | Bahnleute | Die Fahrgäste | glaubt daran | – |
| Nicholas Melling | 26 | Fleischergeselle | Mühle | – | glaubt nicht daran | – |
| Noah Rawdon | 19 | Schmiedegeselle | Mühle | – | glaubt nicht daran | – |
| Nora Nettleby | 51 | Wollspinnerin | Mühle | Die Witwenwache | glaubt daran | – |
| Olive Mowbray | 16 | Gänsemagd | Kirchspiel | – | glaubt daran | – |
| Oliver Nettleby | 31 | Schafscherer | Mühle | Der Haarbund | glaubt daran | – |
| Orpah Rudge | 36 | Brauerin | Mühle | – | glaubt nicht daran | – |
| Osmond Ridout | 78 | Vogelscheucher | Mühle | – | glaubt daran | – |
| Oswin Gedge | 39 | Verwalter der Fundsachen | Bahnleute | – | glaubt daran | – |
| Owen Prowse | 62 | Schleusenwärter | Mühle | – | glaubt daran | ja |
| Patience Melling | 72 | Wurstmacherin | Mühle | Die Witwenwache | glaubt daran | – |
| Pearl Nettleby | 12 | Hütehilfe | Mühle | – | glaubt nicht daran | – |
| Percival Musgrove | 33 | Fassbinder | Mühle | – | glaubt daran | – |
| Peregrine Rawdon | 48 | Schmied | Bahnleute | – | glaubt nicht daran | – |
| Peter Mowbray | 9 | Bauernkind | Mühle | – | glaubt nicht daran | – |
| Philip Quick | 43 | Ofenheizer | Mühle | – | betroffen | – |
| Phineas Nettleby | 56 | Schäfer | Mühle | Der Gewichtsbund | glaubt nicht daran | – |
| Phoebe Radlett | 38 | Ährenleserin | Mühle | – | glaubt nicht daran | – |
| Polly Prowse | 30 | Mehlfahrerin | Bahnleute | Die Fahrgäste | glaubt daran | – |
| Priscilla Oldacre | 42 | Imkerin | Moorleute | – | glaubt daran | – |
| Prudence Crowle | 25 | Sackflickerin | Mühle | – | glaubt nicht daran | – |
| Quentin Poynder | 28 | Landvermesser | Mühle | – | glaubt nicht daran | – |
| Rachel Ormiston | 37 | Milchfrau | Mühle | – | glaubt nicht daran | – |
| Ralph Quick | 75 | Altbäcker | Kirchspiel | – | glaubt nicht daran | – |
| Rebecca Prowse | 60 | Reisigbinderin | Moorleute | Die Schlammgemeinde | glaubt daran | – |
| Reginald Melling | 46 | Schlachter | Kirchspiel | – | glaubt daran | – |
| Reuben Dunnage | 54 | Wachtmeister | Kirchspiel | – | glaubt daran | – |
| Reynard Bettany | 33 | Bohlenleger | Moorleute | – | glaubt daran | – |
| Rhoda Rudge | 23 | Mälzerin | Mühle | Die Fahrgäste | Kontakt | – |
| Roland Mowbray | 24 | Pflüger | Moorleute | Die Schlammgemeinde | glaubt daran | ja |
| Rose Rawdon | 39 | Nagelschmiedin | Mühle | Der Gewichtsbund | glaubt nicht daran | – |
| Ruth Mowbray | 27 | Saatreinigerin | Mühle | Der Haarbund | Kontakt | – |
| Sally Sproat | 21 | Dienstmagd | Kirchspiel | Der Gewichtsbund | glaubt nicht daran | – |
| Sam Vickers | 17 | Rattenfänger | Mühle | – | glaubt nicht daran | – |
| Sarah Sturges | 84 | Waisenpflegerin | Kirchspiel | – | glaubt daran | – |
| Selina Sproat | 48 | Schankköchin | Kirchspiel | Die Witwenwache | glaubt daran | – |
| Selma Whitcombe | 36 | Kirchendienerin | Kirchspiel | – | glaubt daran | – |
| Septimus Pettifer | 82 | Leichenbitter | Kirchspiel | – | glaubt nicht daran | – |
| Seth Sherratt | 26 | Leichenträger | Kirchspiel | – | glaubt daran | ja |
| Sidney Yarrow | 40 | Rahmenmacher | Kirchspiel | Die Fahrgäste | betroffen | – |
| Silas Tredwell | 49 | Dorfarzt | Kirchspiel | Der Gewichtsbund | glaubt nicht daran | ja |
| Simon Upton | 37 | Glöckner | Bahnleute | Die Fahrgäste | Kontakt | – |
| Solomon Wetherell | 53 | Krämer | Mühle | Die Fahrgäste | glaubt daran | – |
| Sophy Upton | 13 | Chorsängerin | Kirchspiel | – | glaubt daran | – |
| Stanley Wragge | 61 | Apotheker | Kirchspiel | – | glaubt daran | – |
| Stephen Vickers | 31 | Nachtwächter | Kirchspiel | – | glaubt nicht daran | – |
| Susan Wetherell | 30 | Eierhändlerin | Mühle | – | glaubt nicht daran | – |
| Susannah Tredwell | 45 | Hebamme | Moorleute | Die Witwenwache | glaubt nicht daran | – |
| Suzanna Woolgar | 25 | Handschuhnäherin | Kirchspiel | – | glaubt nicht daran | – |
| Sybil Twigg | 58 | Schulmeisterin | Kirchspiel | – | glaubt nicht daran | – |
| Sylvia Upton | 41 | Organistin | Kirchspiel | Der Haarbund | glaubt daran | – |
| Tabitha Tredwell | 16 | Botin der Hebamme | Bahnleute | – | glaubt daran | – |
| Temperance Sherratt | 39 | Kranzbinderin | Kirchspiel | – | glaubt daran | – |
| Theodora Yeo | 28 | Korbmacherin | Moorleute | – | glaubt nicht daran | – |
| Theodore Twigg | 34 | Gemeindeschreiber | Kirchspiel | Der Haarbund | Kontakt | – |
| Theophilus Upton | 63 | Küster | Kirchspiel | – | glaubt daran | – |
| Thomasin Bettany | 29 | Torfstecherin | Moorleute | Die Schlammgemeinde | Kontakt | ja |
| Tilly Yarrow | 9 | Tochter der Wachsbildnerin | Kirchspiel | – | glaubt daran | – |
| Titus Vickers | 55 | Laternenanzünder | Kirchspiel | Die Schlammgemeinde | glaubt daran | ja |
| Tobias Wetherell | 32 | Marktaufseher | Kirchspiel | Die Schlammgemeinde | glaubt daran | – |
| Una Wetherell | 27 | Putzmacherin | Kirchspiel | – | glaubt nicht daran | – |
| Unity Toller | 32 | Vorleserin im Armenhaus | Kirchspiel | – | glaubt nicht daran | – |
| Uriah Sherratt | 42 | Leichenkutscher | Mühle | Der Gewichtsbund | glaubt nicht daran | – |
| Ursula Vickers | 54 | Schornsteinfegerin | Kirchspiel | – | glaubt nicht daran | – |
| Vashti Underdown | 35 | Wäscherin | Moorleute | Die Schlammgemeinde | glaubt daran | – |
| Vera Yarrow | 38 | Wachsbildnerin | Kirchspiel | – | glaubt daran | – |
| Verity Tredwell | 73 | Krankenwärterin | Kirchspiel | – | glaubt nicht daran | – |
| Victor Stannard | 47 | Buchbinder | Bahnleute | – | glaubt nicht daran | – |
| Victoria Woolgar | 52 | Schusterin | Kirchspiel | Die Witwenwache | glaubt daran | ja |
| Vincent Wetherell | 80 | Ehemaliger Hausierer | Bahnleute | – | glaubt daran | – |
| Violet Vickers | 29 | Lumpensammlerin | Moorleute | Der Haarbund | Kontakt | – |
| Wallace Sproat | 50 | Kellermeister | Mühle | – | glaubt nicht daran | – |
| Walter Tredwell | 24 | Gehilfe des Arztes | Kirchspiel | – | glaubt nicht daran | – |
| Warren Woolgar | 30 | Gerber | Mühle | – | glaubt daran | – |
| Watkin Sykes | 43 | Gemeindediener | Kirchspiel | – | glaubt nicht daran | – |
| Wesley Wetherell | 7 | Krämerenkel | Kirchspiel | – | glaubt daran | – |
| Wilfred Woolgar | 57 | Barbier | Kirchspiel | – | glaubt daran | – |
| William Sherratt | 64 | Sargtischler | Kirchspiel | – | glaubt nicht daran | – |
| Wilmot Sproat | 28 | Geiger | Bahnleute | – | glaubt nicht daran | – |
| Winifred Gall | 47 | Wirtin „Zum Ersoffenen Hund“ | Mühle | Der Gewichtsbund | Kontakt | – |
| Winnie Sherratt | 14 | Gehilfin der Kranzbinderin | Kirchspiel | – | glaubt daran | – |
| Zillah Twigg | 72 | Ehemalige Gouvernante | Moorleute | – | glaubt daran | – |

</details>

## 3. Fraktionen und Geheimbünde

### Die vier Lager

**[fest]** Jede Person gehört zu genau einem Lager, und jedes Lager hasst ein anderes. Fundstelle: `dorf.json` (`factions`), Gerichte in `src/village/trial.ts` (`COURT_OF`)

| Lager | Wer | Personen | Hasst | Warum | Gericht |
| --- | --- | --- | --- | --- | --- |
| Kirchspiel | Alteingesessene um Pfarrer und Kirche | 54 | Moorleute | Sie opfern dem Moor. | Dorfversammlung in der Kirche |
| Mühle | Wer Land, Arbeit oder Schulden bei den Crowles hat | 54 | Bahnleute | Sie zahlen nichts und gehen nicht. | Die Waage in der Mühle |
| Moorleute | Torfstecher und Hütten am Moorrand | 46 | Mühle | Der Damm hat das halbe Moor ertränkt. | Moorurteil, nachts über den Bohlenweg |
| Bahnleute | Reste der Bahngesellschaft | 46 | Kirchspiel | Es gibt ihnen die Schuld am Unglück. | Kreisrichter in der alten Wartehalle |

- **[fest]** Der alte Hass zwischen Lagern kann ein Tatmotiv sein. Fundstelle: `src/village/casting.ts` (`motivesOf`)
- **[fest]** Wer Hamish Crowle etwas schuldet, wird vor der Waage geschont. Wer einem Lager sein Gericht nimmt, verliert Ruf. Fundstelle: `src/village/trial.ts`, `src/village/investigation.ts`
- **[angedeutet]** Gemeinderat und Ratsherren regieren das Dorf. Gesichert sind nur Ratsstube und Schreiber, die Ratsherren haben keine Namen, und im Spiel entscheidet der Rat nichts. Fundstelle: `orte.json` (`gemeinde`, `schulhaus`), `personen/theodore-twigg.json`

### Die fünf Geheimsekten

- **[fest]** 68 der 200 Personen gehören zu einer Sekte. Die Mitgliedschaft geht quer durch die Lager. Fundstelle: `personen/` (`sect`)
- **[fest]** Jede Sekte hat eine eigene Gunst gegenüber dem Ermittler. Sinkt sie, folgen Warnung, Anschlag und Mord. Fundstelle: `src/village/sects.ts`, `src/village/investigation.ts`
- **[fest]** In jedem Run ist eine Sekte der Drahtzieher der „Hauptakte“. In der Neumondnacht nach dem fünften Fall kann man sie aufhalten, umstimmen, unterstützen oder gewähren lassen. Fundstelle: `src/village/plot.ts`, `src/village/finale.ts`

**Die Schlammgemeinde** **[fest]** (13 Mitglieder). Fundstelle: `dorf.json`, `src/village/plot.ts`
- Glaube: Das Moor ist der einzige Gott, der antwortet.
- Ritual: Neumondmesse am Moorrand, barfuß, mit Torf auf der Zunge. Zeichen: ein Torfkrümel im Gebetbuch oder Hutband.
- Ziel: den Mühlendamm einreißen.
- Mitglieder: Annie Eldred, Charlotte Dacre, Elsie Firbank, Gideon Gawber, Harold Haxby, Hosea Vantry, Josiah Jopling, Rebecca Prowse, Roland Mowbray, Thomasin Bettany, Titus Vickers, Tobias Wetherell, Vashti Underdown

**Die Fahrgäste** **[fest]** (13 Mitglieder). Fundstelle: `dorf.json`, `src/village/plot.ts`
- Glaube: Die 31 Toten kommen zurück, wenn genug Lebende einsteigen.
- Ritual: bei Neumond um 0:14 auf Bahnsteig zwei warten, mit gelöster Karte. Zeichen: eine gelochte Fahrkarte ohne Datum.
- Ziel: den Zug voll machen.
- Mitglieder: Abel Ackroyd, Bess Dymond, Charles Cripps, Ezekiel Rush, John Ibbot, Kezia Gawber, Louisa Kilvert, Newton Ormiston, Polly Prowse, Rhoda Rudge, Sidney Yarrow, Simon Upton, Solomon Wetherell

**Der Haarbund** **[fest]** (13 Mitglieder). Fundstelle: `dorf.json`, `src/village/plot.ts`
- Glaube: Jeder Mensch lässt sich mit einem Stück von ihm lenken.
- Ritual: Zöpfe aus dem Haar von Toten und Schlafenden flechten und im Kloster verbrennen. Zeichen: ein fremdes Haar ums Handgelenk.
- Ziel: jeden im Dorf einmal in der Hand haben.
- Mitglieder: Bernard Chislett, Cuthbert Marl, Cyril Enderby, Ellen Forster, Judith Haxby, Lionel Harbottle, Lydia Jopling, Mary Newbold, Oliver Nettleby, Ruth Mowbray, Sylvia Upton, Theodore Twigg, Violet Vickers

**Der Gewichtsbund** **[fest]** (15 Mitglieder, im Code `sect:waage`). Fundstelle: `dorf.json`, `src/village/plot.ts`
- Glaube: Alles hat ein Gewicht, auch Schuld, und wer wiegt, herrscht.
- Ritual: Am Monatsersten wird in der Mühle gewogen, was man über andere weiß, und in Mehl bezahlt. Zeichen: ein Mehlfleck am linken Ärmel.
- Ziel: das Dorf über Schulden und Geheimnisse besitzen.
- Mitglieder: Douglas Blencowe, Edwin Blackett, Francis Chislett, Georgina Grimshaw, Hamish Crowle, Josephine Kershaw, Lettice Gawber, Marian Mowbray, Naomi Quick, Phineas Nettleby, Rose Rawdon, Sally Sproat, Silas Tredwell, Uriah Sherratt, Winifred Gall

**Die Witwenwache** **[fest]** (14 Mitglieder, alle Frauen). Fundstelle: `dorf.json`, `src/village/plot.ts`
- Glaube: Ein Mann, der schlägt, ist schon tot und weiß es nur noch nicht.
- Ritual: Totenwache für Lebende. Der Mann bekommt seine Lieblingssuppe, bevor er stirbt. Zeichen: ein Lorbeerblatt in der Schürzentasche.
- Ziel: Keine Frau soll noch einen Winter mit Fäusten erleben.
- Mitglieder: Agatha Clegg, Dora Ackroyd, Edith Scrope, Esther Bickford, Grace Ibbot, Gwendolen Hodd, Jemima Latchford, Mabel Ormiston, Mercy Heskett, Nora Nettleby, Patience Melling, Selina Sproat, Susannah Tredwell, Victoria Woolgar

**Feindschaften der Sekten** **[fest]**: Gewichtsbund gegen Schlammgemeinde und Haarbund, Fahrgäste gegen Witwenwache. Das Spiel rechnet damit, der Kommentar im Code nennt die Paare aber noch einen unbestätigten Vorschlag, und `dorf.json` kennt sie nicht. Fundstelle: `src/village/sects.ts` (`SECT_ENEMIES`)

### Die Pfadgänger

- **[fest]** Wer einen Trank braut und trinkt, betritt einen von zehn Pfaden: Laterne, Faden, Echo, Maske, Kessel, Eisen, Schlüssel, Waage, Moor, Uhr. Das geht ab dem dritten Fall. Die Namen stammen aus Nebelakten, die Wirkung ist eigen. Fundstelle: `src/village/paths.ts`
- **[fest]** Ein Pfad beginnt auf Sequenz 9 und steigt im Run bis 7. Laut Text gibt es kein Zurück. Fundstelle: `src/village/paths.ts` (`SEQUENCE_NOTE`), `src/play/investigation-page.ts`
- **[angedeutet]** Pfadgänger sind ein eigener Dienst am Kreisgericht. Man kennt nur den Ermittler, den Rivalen und vier Ränge. Fundstelle: `src/village/paths.ts` (`RANKS`), `src/village/investigation.ts`

## 4. Götter und Glaube

- **[fest]** **Der christliche Gott.** Es gibt Kirche, Pfarrer, Küster, Beichte, Taufe und Friedhof. Er handelt an keiner Stelle erkennbar selbst. Fundstelle: `orte.json` (`kirche`), `personen/hosea-vantry.json`, `personen/theophilus-upton.json`
- **[fest]** **Das Kirchspiel** glaubt an Ordnung, Beichte und daran, dass der Herr Hagsend vergessen hat. Fundstelle: `dorf.json` (`faction:kirchspiel`)
- **[fest]** **Das Moor als Gott.** Die Schlammgemeinde verehrt es, und auch der Pfarrer glaubt nur noch daran. Fundstelle: `dorf.json` (`sect:schlammgemeinde`), `personen/hosea-vantry.json`
- **[fest]** **Die Moorleute** glauben an das Moor, „das nimmt und gibt“, und lassen es beim Moorurteil richten. Fundstelle: `dorf.json` (`faction:moorleute`), `src/village/trial.ts`
- **[angedeutet]** **Das Moor als Person.** Thomasin nennt es „er“ und sagt, es höre zu. Ob es wirklich einen Willen hat, sagt kein Text sicher. Fundstelle: `personen/thomasin-bettany.json`, `content/stimmen/figuren/thomasin-bettany.jsonl`
- **[fest]** **Die Mühle** glaubt an Geld und Gewicht, **die Bahnleute** „an gar nichts mehr“. Fundstelle: `dorf.json` (`factions`)
- **[angedeutet]** **Das „zweite Buch der Ertrunkenen“.** Vantry zitiert daraus: „Was das Moor nimmt, zählt es nicht.“ Es kommt nur in dieser Beispielzeile vor, und er erfindet Bibelverse. Fundstelle: `personen/hosea-vantry.json` (`sampleLines`, `quirks`)
- **[angedeutet]** **Das alte Kloster.** Es gab Mönche und einen Abt. Orden, Alter und Grund des Verfalls fehlen. Fundstelle: `personen/hubert-kilvert.json`, `orte.json` (`kloster`)
- **[fest]** **Pilger** kaufen am Klostertor Mauerstücke und Wachssiegel. Die Siegel sind Schwindel. Fundstelle: `orte.json` (`kloster`, `klosterbienen`), `personen/katherine-keeble.json`
- **[fest]** **Haltung zum Übernatürlichen:** 90 Personen glauben daran, 90 nicht, 14 haben echten Kontakt, 6 sind selbst betroffen. Fundstelle: `personen/` (`supernatural`)

Weitere Götter gibt es nicht. „Götter“ kommt in den Textbausteinen nur in der Redensart „ein Bild für die Götter“ vor (`content/stimmen/`).

## 5. Regeln der Welt

### Die sechs Gesetze

Alle sechs stehen wörtlich in `dorf.json` (`laws`) und im Tester unter `/dorf` (`src/play/village-page.ts`). Unterschiedlich ist, ob das Spiel sie auch anwendet.

| Gesetz | Markierung | Was das Spiel damit macht | Fundstelle der Wirkung |
| --- | --- | --- | --- |
| **Moorwasser lässt vergessen.** Ein Schluck kostet die letzte Stunde, viel davon Gesichter. | **[fest]** | Gästen der Taverne fehlt manchmal die Stunde der Tat; Winifred Gall verkauft, was sie ihr erzählt haben. Der Ermittler kann selbst ein Glas einschenken: Das erste kostet die letzte Stunde, das zweite die Gesichter. Moorleute und alle mit Kontakt riechen es. Ediths Suppe bleibt Erzählstoff. | `src/village/moor.ts`, `src/village/nacht.ts` (`lost`), `personen/winifred-gall.json`, `personen/edith-scrope.json` |
| **In der Kirche blutet die Lüge.** Wer dort laut lügt, bekommt Nasenbluten. | **[fest]** | Entscheidet Prozesse in der Kirche. Schweigen beweist nichts. | `src/village/trial.ts` (`hold`) |
| **Tote sprechen eine Nacht lang**, nur mit dem, der sie zuletzt berührt hat. | **[fest]** | Bei Mord gibt die Nacht in der Leichenhalle einen Hinweis. Wer zuletzt berührt hat, prüft der Code nicht. | `src/village/evidence.ts` (`totennacht`) |
| **Der Nachtzug kommt bei Neumond um 0:14.** Wer einsteigt, kommt nicht zurück. Wer ihn ruft, muss jemanden mitschicken. | **[fest]** | Täter fliehen damit, und die Fahrgäste ermorden so den Ermittler. Das Mitschicken ist keine Spielregel. | `src/village/investigation.ts` (`wayOut`), `src/village/sects.ts` |
| **Ein Fluch braucht etwas vom Körper:** Haar, Zahn, Blut oder Nagel. | **[fest]** | Fluch ist eine Tatart, Haarknoten und Zahn sind Spuren. | `src/village/casting.ts`, `src/village/evidence.ts` |
| **Wer im Moor einen Namen ruft, schuldet dem Moor einen Menschen.** Es trifft nicht unbedingt den Rufer. | **[fest]** | Der Ermittler kann abends und nachts das tote oder verschwundene Opfer rufen. Er bekommt ein Wort als Spur, und das Moor holt dafür einen Unschuldigen des Falls. In manchen Runs holt es zwischen zwei Fällen auch Levis Schuld: ihn oder Godfrey Ingleby. | `src/village/moor.ts`, `src/village/investigation.ts` (`call`, `collect`), `personen/thomasin-bettany.json`, `personen/levi-kibble.json` |

### Magie und Übernatürliches

- **[fest]** Eine Tat ist menschlich, gemischt oder übernatürlich, zu gleichen Teilen ausgelost. Auch hinter einer übernatürlichen Tat steht immer ein Mensch. Fundstelle: `src/village/casting.ts` (`MECHANISMS`, `canCommit`)
- **[angedeutet]** Falscher Spuk: Manche menschliche Tat soll wie ein Fluch aussehen. Der Fall wird so markiert, aber nur die Übersichten im Tester zeigen es. Fundstelle: `src/village/casting.ts` (`fakeHaunting`), `src/play/run-page.ts`, `src/play/village-page.ts`
- **[fest]** Übernatürliche Spuren kann nur deuten, wer Kontakt hat oder betroffen ist. Ausnahme ist der Pfad des Kessels. Fundstelle: `src/village/evidence.ts`, `src/village/investigation.ts`
- **[fest]** Der Haarbund kann Menschen lenken. Drei Männer aus dem Bruch und Philip Quick gingen gegen ihren Willen zum Streik. Fundstelle: `personen/judith-haxby.json`, `personen/philip-quick.json`
- **[angedeutet]** „Wer einen Pakt hat, blutet vielleicht nicht.“ Betroffene, die fluchen können, bluten in der Kirche nicht. Was ein Pakt ist und mit wem, steht nirgends. Fundstelle: `src/village/trial.ts` (`hold`)
- **[fest]** Der Kreisrichter lässt keine übernatürlichen Beweise zu. Fundstelle: `src/village/trial.ts` (`exhibitsFor`)

### Nebel

- **[fest]** Nebel liegt sichtbar über der Weltkarte und über der Seite des Testers. Er ist reine Darstellung. Fundstelle: `src/welt/engine/WeltSzene.js`, `src/welt/engine/platzhalter.js`, `src/play/web-page.ts`
- **[fest]** Im Nebel ruft man keine Namen, sondern klopft oder ahmt das Geräusch eines Handwerks nach. Fundstelle: `orte.json` (`moorrand`), `personen/thomasin-bettany.json`
- **[fest]** Titus Vickers lockte im Nebel einen Mann mit der Laterne in den Steinbruch. Fundstelle: `personen/titus-vickers.json`
- **[angedeutet]** Der Nebel als handelnde Macht: „Der Nebel aus deiner alten Welt hat dich gefunden.“ Nur dieser Text zum Formelpaket. Die Weltkarte lässt den Satz weg. Fundstelle: `src/play/investigation-page.ts` (`formulaCard`), `src/village/meta.ts`, `src/welt/dorf/tafel.js`
- **[angedeutet]** In der Unglücksnacht pfiff hinter Kezia Gawbers Mann noch etwas im Nebel. Was, bleibt offen. Fundstelle: `personen/kezia-gawber.json`

Ein Gesetz über den Nebel gibt es nicht.

### Tod und Strafe

- **[fest]** Tote bleiben innerhalb eines Runs tot. Ein neuer Run beginnt wieder mit allen 200. Fundstelle: `src/village/plan.ts`, `src/village/run.ts`
- **[fest]** Auf Mord, Fluch und Verschwinden steht der Galgen, auf Diebstahl die Verbannung, auf ein zerstörtes Herzstück die Wachstube. Fundstelle: `src/village/trial.ts` (`hold`)
- **[fest]** Unschuldige können gehenkt werden. Bei dünnen Beweisen irrt das Moor in einem von drei Fällen. Wächst die Furcht, hängt der Mob jemanden an der Mühlenwinde. Fundstelle: `src/village/trial.ts`, `src/village/investigation.ts` (`mob`)
- **[fest]** Der Ermittler kann verletzt und von einer Sekte ermordet werden. Dann endet der Run. Fundstelle: `src/village/investigation.ts`, `src/village/sects.ts`
- **[fest]** Verfluchte Opfer leben weiter und können befragt werden. Fundstelle: `src/village/casting.ts`, `src/village/plan.ts`
- **[angedeutet]** Rückkehr der Toten. Die Fahrgäste glauben daran. Simon Upton und Kezia Gawber hörten Tote aus dem Zug sprechen, zurückgekommen ist niemand. Fundstelle: `dorf.json`, `personen/simon-upton.json`, `personen/kezia-gawber.json`

### Zeit und Geld

- **[fest]** Ein Tag hat Morgen, Tag, Abend und Nacht. Die fünf Fälle liegen einige Tage auseinander, Neumond fällt in den Zeitraum des letzten. Fundstelle: `src/village/clock.ts`
- **[fest]** Bezahlt wird mit Schilling, Gaben, Gefallen oder Gerede. Geld kauft Antworten, keine Wahrheit. Fundstelle: `src/village/purse.ts`

## 6. Ton und Stil

- **[fest]** **Jeder lügt.** Alle 200 haben Geheimnisse und eine feste Lüge. Jede Besetzung zielt darauf, dass mindestens zwei Drittel der Befragbaren lügen. Fundstelle: `personen/`, `src/village/casting.ts`
- **[fest]** **Kein Krimi-Einerlei.** Sätze wie „Ich habe nichts gesehen“ sind verboten und werden bei Personen automatisch geprüft. Fundstelle: `docs/codex/regeln.md`, `src/village/check.ts` (`FORBIDDEN_PHRASES`)
- **[fest]** **Mindestens eine verrückte Eigenheit pro Person,** und keine doppelt. Fundstelle: `src/village/check.ts`
- **[fest]** **Alle duzen den Ermittler.** Zeilen mit „Sie“ als Anrede überspringt das Spiel. Fundstelle: `docs/codex/bausteinformat.md`, `src/village/voice/voice.ts` (`formalAddress`)
- **[fest]** **Eigene Stimme je Person:** Anrede, Lieblingswort, Vor- und Nachsätze, dazu eigene Sätze. Fundstelle: `personen/` (`voice`, `voiceRules`), `content/stimmen/figuren/`, `content/stimmen/antworten/`
- **[fest]** **Acht Gefühle** färben die Antworten: Trauer, Wut, Schadenfreude, Erleichterung, Angst, Gier, Gleichgültigkeit, Wahn. Fundstelle: `src/village/voice/blocks.ts` (`FEELINGS`)
- **[fest]** **Der Ermittler hat fünf Einstiegstöne:** amtlich, freundlich, mitfühlend, locker, schroff. Fundstelle: `src/village/ermittler.ts` (`OPEN_TONES`)

Die folgenden Punkte sind Schreibregeln. Sie prägen die Texte, das Spiel erzwingt sie aber nicht. Fundstelle für alle: `docs/codex/regeln.md`

- **[angedeutet]** Brutal und konkret, mit greifbaren grotesken Details statt Adjektiven.
- **[angedeutet]** Trockener, schwarzer Humor. Schreckliches wird beiläufig gesagt.
- **[angedeutet]** Dorf statt Gedicht. Höchstens jeder zehnte Satz darf poetisch klingen.
- **[angedeutet]** Harte Grenzen: keine sexuelle Gewalt, nichts Sexuelles mit Minderjährigen, Gewalt gegen Kinder wird nie beschrieben. Flirten unter Erwachsenen ist erwünscht.
- **[angedeutet]** Englisch klingende Namen der Zeit, keine vollen Namen aus Nebelakten. Die Namensprüfung läuft über `src/village/check-cli.ts`.
- **[angedeutet]** Grafikstil: Die Weltkarte benutzt Platzhalter, der Stil ist ausdrücklich offen. Fundstelle: `src/welt/README.md`

## 7. Offene Fragen

Markiert ist hier, worauf die Frage beruht: auf festem Bestand oder auf einer Andeutung.

### Widersprüche im Bestand

- **[fest]** **Ist Reynard Bettany tot?** Laut Thomasins Geheimnis hat sie ihn dem Moor gegeben. Das Register führt ihn trotzdem als lebend, mit Tagesablauf. Fundstelle: `personen/thomasin-bettany.json`, `personen/reynard-bettany.json`, `docs/codex/orte-notiz.md`
- **[angedeutet]** **Warum blutete Jonah nicht?** Laut Hamish gestand er in der Kirche, ohne zu bluten, obwohl er unschuldig war. Das bricht das Kirchengesetz, falls Hamish hier nicht lügt. Fundstelle: `personen/hamish-crowle.json` (`sampleLines`), `dorf.json`
- **[angedeutet]** **Welches Gleis hat der Nachtzug?** Sekte und Finale nennen Bahnsteig zwei, Rush sagt „0:14, Gleis eins“. Fundstelle: `personen/ezekiel-rush.json` (`sampleLines`), `src/village/plot.ts`
- **[fest]** **Welche Strafe gilt fürs Verschwindenlassen?** Im Prozess der Galgen, in der älteren Folgenrechnung Haft. Diese wird nur noch von Tests benutzt. Fundstelle: `src/village/trial.ts`, `src/village/outcome.ts`
- **[fest]** **„Waage“ meint drei Dinge:** das Gericht der Mühle, die Kennung des Gewichtsbunds und einen Pfad des Ermittlers. Ein Zusammenhang wird nirgends erklärt. Fundstelle: `src/village/trial.ts`, `dorf.json`, `src/village/paths.ts`

### Lücken

- **[angedeutet]** Was ist der Nebel, und warum erreicht er den Ermittler aus dessen alter Welt? Fundstelle: `src/play/investigation-page.ts`
- **[angedeutet]** Woher kommt Brack genau? Über seine alte Welt sagt das Spiel nichts. Fundstelle: `src/play/web-page.ts`
- **[angedeutet]** Wer antwortet, wenn man im Moor einen Namen ruft: der Gerufene oder etwas anderes? Das Spiel sagt ausdrücklich, dass man es nicht weiß. Fundstelle: `src/village/investigation.ts` (`call`)
- **[angedeutet]** Hat das Moor einen eigenen Willen? Und mit wem schließt man den „Pakt“? Fundstelle: `dorf.json`, `src/village/trial.ts`
- **[fest]** Seit wann fährt der Nachtzug? Das Gesetz sagt nicht, ob er älter ist als das Unglück. Fundstelle: `dorf.json`
- **[fest]** Wann wurde der Mühlendamm gebaut? Ein Jahr fehlt. Fundstelle: `orte.json`, `personen/lettice-gawber.json`
- **[angedeutet]** Wer sitzt im Gemeinderat, und gibt es einen Bürgermeister? Bekannt ist nur sein Stuhl unter Wasser. Fundstelle: `orte.json` (`ratssteg`)
- **[angedeutet]** Wie heißen Kreisrichter und Kreisstadt? Fundstelle: `src/village/trial.ts`, `src/village/evidence.ts`
- **[angedeutet]** Welcher Orden lebte im Kloster, und warum verfiel es? Fundstelle: `orte.json` (`kloster`)
- **[fest]** Lässt sich ein Fluch wieder lösen? Eine Regel dafür fehlt. Fundstelle: `src/village/plan.ts`
