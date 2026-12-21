# Auftrag 13: Bindungen in eigenen Worten

Seit PR 89 erzählen die Leute ihre Fehden selbst (`feuds[].said`), und das sind die Stellen, an denen ein Gespräch lebendig wird: Jemand nennt einen Namen und sagt gleich, was zwischen den beiden war. Alle anderen Bindungen sind noch stumm. 1100 Bindungen (`bonds`) und 206 Personen, die jemand deckt (`protects`), stehen nur als Notiz für Menschen in den Dateien. Du gibst ihnen Worte.

Alles aus `regeln.md` gilt (du statt Sie, deutsche Anführungszeichen, nichts Modernes, kurze Sätze, keine 0815-Floskeln). Zweig `codex/bindungen` von `origin/main`.

## Was du schreibst

In jeder der 200 Dateien `content/dorf/hagsend/personen/<slug>.json`:

```json
"bonds": [
  {
    "to": "villager:beatrice-ackroyd", "kind": "family", "strength": 4,
    "note": "Beatrice ist seine Frau. Bei jeder Ablösung grüßt er sie mit der Mütze, auch nachts im Bett.",
    "said": "{Name} ist meine Frau. Ich grüß sie mit der Mütze, wenn ich vom Dienst komm, auch nachts, auch wenn sie schläft.",
    "mourn": "{Name} war meine Frau. Dreißig Jahre hab ich die Mütze gezogen, wenn ich heimkam. Jetzt häng ich sie an den Haken und weiß nicht, für wen."
  }
],
"protects": [
  {
    "who": "villager:ezekiel-rush",
    "why": "Wenn Rush drankommt, muss er erklären, warum er einen Betrunkenen an der Weiche ließ.",
    "said": "Lass {Name} in Ruh. Der hat seinen Dienst getan, ich steh dafür gerade."
  }
]
```

- **`bonds[].said`** für jede Bindung: die Bindung in der Gegenwart, so wie die Person sie einem Fremden sagt.
- **`bonds[].mourn`** für jede Bindung der Arten `family`, `love`, `loyalty`, `owes`, `owed`: dieselbe Bindung in der Vergangenheit, wenn {Name} tot ist. Bei `complicity` und `feud` kein `mourn`.
- **`protects[].said`** für jeden Eintrag: was die Person sagt, um {Name} aus der Sache herauszuhalten.

`to`, `kind`, `strength`, `note`, `who`, `why` bleiben unverändert. Nur die drei neuen Felder kommen dazu.

## Wann das Spiel sie sagt

Das musst du wissen, damit die Sätze an der Stelle passen:

| Feld | Brack hat gerade gefragt | Davor steht |
|---|---|---|
| `bonds.said` | „Wo warst du?“, und die Person nennt {Name} als Zeugen | „Ich war zu Hause. Frag {Name}.“ |
| `bonds.said` | „Was hältst du von {Name}?“ | ein Satz über {Name}, warm, kalt oder neutral |
| `bonds.said` | „Was weißt du über {Name}?“, wenn {Name} bestohlen oder verflucht wurde und lebt | ein Satz über {Name} |
| `bonds.mourn` | „Was weißt du über {Name}?“, wenn {Name} ermordet oder verschwunden ist | ein Satz über {Name} |
| `protects.said` | „Was hältst du von {Name}?“ | ein Satz über {Name} |

Der Satz kommt also immer **nach** einer Antwort, die {Name} schon genannt hat. Er ist der zweite Satz, nicht die Antwort selbst.

## Regeln

1. **Nur `{Name}`** als Platzhalter, und er kommt in jedem Satz vor, möglichst am Anfang. Das Spiel setzt den Namen so ein, wie die Person andere nennt (Vorname, Nachname oder ganz). Keine anderen Namen außer denen, die schon in `note` oder `why` stehen.
2. **Man versteht ihn ohne Vorwissen.** Sag, was die beiden verbindet: „{Name} ist meine Schwester“, „{Name} schuldet mir drei Schilling seit Lichtmess“, „Ich hab {Name} das Schwimmen beigebracht“. Kein „die Sache damals“ ohne zu sagen, welche.
3. **`complicity` verrät nichts.** Ein gemeinsames Geheimnis wird angedeutet, nicht erzählt: „{Name} und ich, wir haben dieselbe Schicht im Buch. Mehr musst du nicht wissen.“ Wer zuhört, soll stutzig werden.
4. **`protects.said` schützt.** Die Person lenkt ab, bürgt, droht oder lügt für {Name}. Sie verrät nie, wovor sie {Name} schützt (`why` ist nur für dich).
5. **`mourn` ist Vergangenheit und konkret.** Kein „Er war ein guter Mann“, keine Floskel. Ein Ding, eine Gewohnheit, ein Satz, der jetzt fehlt. Die Trauer passt zum Temperament: `soft` weint, `hard` wird grob, `cold` rechnet, `sly` denkt ans Erbe, `mad` hört {Name} noch.
6. **`said` ist Gegenwart** und darf nichts von Tod, Leiche oder Grab sagen: {Name} lebt, wenn der Satz kommt.
7. **In ihrer Stimme.** Lies `voice` und `voiceRules` (Lieblingswort, Tic, Satzbau) und ein paar Zeilen aus `content/stimmen/figuren/<slug>.jsonl`. Keine Anrede des Ermittlers in diesen Sätzen.
8. **Kurz:** ein oder zwei Sätze, höchstens 200 Zeichen (die Prüfung warnt ab 260).
9. **Beide Seiten.** Familie steht in beiden Dateien. Abel über Beatrice und Beatrice über Abel sind zwei verschiedene Sätze aus zwei Mündern; lies beide Einträge, damit sie zusammenpassen und sich nicht widersprechen.
10. **Verschieden.** Nicht 572-mal „{Name} ist mein Bruder“. Fang mit der Sache an, mit einer Erinnerung, mit einem Vorwurf, mit einer Zahl.

## Vorgehen

- Stapel von 20 Personen, alphabetisch nach Dateiname.
- Nach jedem Stapel: `npm run check:dorf` (0 Fehler, achte auf `TIE_SAID_*`), committen, pushen.
- Probe nach jedem zweiten Stapel: `npm run probe:gespraech -- 1-40 gespraeche 1` und such deine Sätze mit `grep -B2 -A1 "<ein Stück deines Satzes>" gespraeche/*.md`. Lies den Satz zusammen mit Bracks Frage und der Antwort davor. Wenn er dort komisch steht, schreib ihn um.

## Abschlussnotiz (`docs/codex/bindungen-notiz.md`)

Kurz: Anzahl der Sätze je Feld, zehn Beispiele mit Frage und Antwort aus der Probe, und Bindungen, deren `note` so dünn oder widersprüchlich war, dass du raten musstest.

## Grenzen

Nur die Felder `bonds[].said`, `bonds[].mourn`, `protects[].said` in den 200 Personendateien und die Notiz. Nichts anderes in den Personendateien ändern, nichts unter `src/`, `tests/` oder `content/stimmen/`.
