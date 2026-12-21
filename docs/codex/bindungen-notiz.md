# Auftrag 13 · Bindungen in eigenen Worten

In allen 200 Personendateien enthält jeder neue Eintrag genau einmal `{Name}` und bleibt auch mit vollem Namen unter 200 Zeichen.

| Feld | Einträge | Sätze |
| --- | ---: | ---: |
| `bonds[].said` | 1100 | 2134 |
| `bonds[].mourn` | 771 | 1534 |
| `protects[].said` | 206 | 349 |
| **Gesamt** | 2077 | 4017 |

`check:dorf` meldet 0 Fehler und 0 Hinweise. In den 40 Mitschriften zu Fall 1 stehen 28 Aussagen und zwei Erinnerungen. In den Fällen 2 bis 5 derselben Läufe kamen auch sechs Schutzantworten vor.

## Was im Verhör stumm bleibt

- Die [Auswahl im Verhör](../../src/village/interrogation.ts#L586-L624) lässt `complicity` nur bei neutralem Urteil über eine Person zu. Die [Bewertung](../../src/village/reaction.ts#L285-L292) der 310 Bindungen ergibt 291 warme, 19 kalte und kein neutrales Urteil. Eine Lüge kehrt den Ton um. Auch bei 270 gezielten Nachfragen kam keine dieser Andeutungen vor.
- Die Auswahl nimmt die erste passende Bindung und gibt Schutz bei direkter Nachfrage Vorrang. Das verdeckt weitere fünf Aussagen und sechs Erinnerungen. In beiden Richtungen betrifft das die Schulden von Matilda und Michael Parslow sowie die Liebe von Stephen und Violet Vickers. Bei Orpah Rudge über Percival Musgrove entfallen beide Texte zu `owed`, umgekehrt nur die Erinnerung zu `owed`.

## Wo die Notizen Spielraum ließen

- **Hamish und Prudence Crowle.** Bei ihm steht nur „Seine Tochter.“ Den Stopfunterricht nennt sie. Der erste Penny fürs Garn ist ergänzt.
- **Cuthbert Marl und Edith Scrope.** Beide nennen nur das Loch unterm Apfelbaum. Er redet von Äpfeln, sie von der Seife für seine Hände.
- **Isaac und Lemuel Ibbot.** Beim Enkel sind die „Kinderstuben“ aus Weide, beim Großvater aus Binsen. Im Gespräch sind es geflochtene Körbchen für junge Hechte.
- **Josiah und Lydia Jopling.** Den anderen Vater beim Notar ordne ich Lydias Erbschwindel zu. Josiah spricht weiter von seiner ältesten Tochter.
- **Nell Bunce und Ivy Gawber.** Die „Zweite“ ist wohl die von Ivy versprochene Mutter. Nell hält den Platz frei, ohne eine Frau zu benennen.
- **Ralph und Martha Quick.** Mit „dem Mann“ meint Ralph das eigene Gesicht auf Marthas erster Pastete.
- **Reuben Dunnage und Winifred Gall.** „Seit zwanzig Jahren, nie ausgesprochen.“ Seinen Grund fürs Ausrücken verrät der Wachtmeister auch dem Dienstbuch nicht.
- **Sarah Sturges und Tabitha Tredwell.** Eine Antwort geht zur Mutter, eine kommt von ihr. Ich lese die Wege als Hin- und Rückweg.
- **Stephen Vickers und Walter Tredwell.** Mit „seiner Aussage“ ist laut beiden Figurenakten Walters Aussage gemeint. Stephen schuldet ihm für die Abschrift fünf Minuten allein mit dem Gefangenen.
- **Thomasin und Reynard Bettany.** Sie hat ihn dem Moor bezahlt, er plant den nächsten Winter. Das Brett und der Bleistiftstrich am Ofenpfosten lassen offen, ob er wiederkommt.

## Zehn Gesprächsausschnitte aus Fall 1

Die Fragen und vollständigen Antworten stammen aus `npm run probe:gespraech -- 1-40 gespraeche 1`.

### Seed 5 · Familie

**Brack:** Noch mal zu Titus. Wie ist dein Verhältnis zu Titus Vickers?

**Stephen Vickers:** Ich kann Titus schon leiden. Vor der Wache geht mein Vater Titus auf der andern Straßenseite an mir vorbei. Aber die Laterne vor meiner Küche dreht er abends immer noch ein Stück vom Fenster weg.

### Seed 7 · Familie

**Brack:** Sag mir bitte, wo du warst, als es geschah.

**Kate Harbottle:** Kurz nach zwei? Da war ich jedenfalls schon zu Hause. Vater Horace klopft bei uns an jeden Krug und hört gleich, ob ich den Lehm mit dem Fuß gestampft hab. Für seinen nehm ich die Faust.

### Seed 10 · Treue

**Brack:** Ich geh die Nacht noch einmal durch. Wo warst du?

**Newton Ormiston:** Ich war zu Hause. Charles Cripps hat den Namen von meinem Ferkel an die Stubentür gemalt, das „Herr“ so groß wie den Rest. Dafür gebührt dem Maler der Fensterplatz, wenn der Herr geruht, ein Stück zu rücken.

### Seed 14 · Familie

**Brack:** Na gut. Weiter. Francis Chislett. Was ist das für ein Mensch?

**Alfie Chislett:** Ich hab Francis gern. Beim Froschspringen trägt mein Vater Francis den Kampfrichterhut. Ohne den Hut darf er bloß zugucken.

### Seed 18 · Treue

**Brack:** Wo hast du dich in der fraglichen Nacht aufgehalten?

**Selma Whitcombe:** So sei’s denn gesagt, zu Hause. Vor meiner Tür wartet Edgar nach jeder Trauung mit den beiden Sträußen, seinem und dem vom Bräutigam. Das letzte Stück zur alten Post gehen wir Arm in Arm, sonst schafft er’s nicht.

### Seed 19 · Erinnerung

**Brack:** Gut, bei Bettany. Raus damit: Was weißt du über Ivy Gawber?

**Gideon Gawber:** Gewiss, sie hat Fehler gemacht. Aber was die Leute im Dorf dazuerfinden, macht mich krank! Ivy hat mir den ersten Torf in der Ofenecke zerdrückt. Wer im Mai die schwarzen Fingerabdrücke meiner Enkelin wegschrubbt, den setz ich mit dem Eimer vor die Tür!

### Seed 20 · Familie

**Brack:** Wo warst du selbst in der Nacht?

**Marian Mowbray:** Matthew weiß, dass ich zu Hause war. Bei guter Ernte rückt mir mein Schwiegervater Matthew den Stuhl ans Kopfende. Kommt der Schreiber, muss ich wieder aufstehen, AUFSTEHEN am eigenen Tisch!

### Seed 22 · Treue

**Brack:** Ich geh die Nacht noch einmal durch. Wo warst du?

**Patience Melling:** Ich war zu Hause. Für die Suppe schneidet mir Edith die Zwiebeln und für den Gang zur Wache lässt sie mir eine halbe übrig.

### Seed 30 · Treue

**Brack:** Wo hätte man dich in jener Nacht gefunden?

**Levi Kibble:** Da war ich zu Hause. Selbst daheim behalt ich den linken Schuh an, seit Ben Blackett ihn mir mit Draht geflickt hat. Der Zettel drin bleibt trocken, bis morgen bestimmt, bis morgen Mittag sogar.

### Seed 31 · Erinnerung

**Brack:** Bei Tobias, sagst du. Nur was du sagen magst: Was weißt du über Una Wetherell und Verity Tredwell?

**Susan Wetherell:** Ja, Una und Verity. Das hat mir die ganze Nacht verdorben und das Aufstehn gleich mit. Meine Schwägerin Una hat mir beim Haubennähen gezeigt, wie man das Reisegeld in die Krempe schiebt. Ihre letzte Naht lass ich ganz, auch wenn ich die Münzen brauchen könnt.
