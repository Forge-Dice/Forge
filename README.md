# Forge

Kriminalfälle: Fall-Datenmodell, Lösbarkeitsprüfung, Spieltest-Bot, Zufallsfall-Generator und eine
Web-Oberfläche als Fall-Tester. Der frühere Forge-Prozesskern (`src/forge`, `forge/`) ist entfernt und
bleibt in der Git-Historie erhalten.

Online testen: https://forge-dice.github.io/Forge/ (wird bei jedem Push auf `main` aus `npm run build:web` gebaut).

Node 22, TypeScript, zod. `npm install`, then `npm run typecheck` and `npm test`.

## Dorfregister (Hagsend)

Die Schicht über den Fällen für Nebelakten 2: ein Dorf mit wiederkehrenden Personen, ihren Geheimnissen,
Lügen, Feindschaften, Vertrauen und Erinnerungen. Im Fall-Tester unter `/dorf`.

| Datei | Inhalt |
| --- | --- |
| `src/village/register.ts` | Datenmodell (Person, Lager, Gesetz, Dorfzustand) |
| `content/dorf/hagsend/` | Hagsend als Daten: `dorf.json` (4 Lager, 5 Geheimsekten, 6 Gesetze) und `personen/<slug>.json`, eine Datei pro Person |
| `src/village/load.ts`, `hagsend.ts` | lädt das Dorf aus den Dateien und meldet Fehler pro Datei |
| `src/village/check.ts` | automatische Regelprüfung nach den Dorfregeln (Fehler und Hinweise) |
| `src/village/casting.ts` | Fallbesetzung: Täter, Opfer, Beteiligte und wer warum lügt, je Seed |
| `src/village/outcome.ts` | Folgen einer Anklage zurück ins Register (Tod, Haft, Vertrauen, Erinnerungen) |
| `src/village/reaction.ts` | Reaktion einer Person auf einen Fall: Betroffenheit, Gefühl, Haltung pro Frage, Antworten |
| `src/village/voice/` | Textbausteine (Format, Laden, Prüfung) und Stimmfilter |
| `content/stimmen/` | die Textbausteine, eine JSON-Zeile pro Baustein, Signatursätze in `figuren/` |
| `src/village/run.ts` | Run: ein Seed schnitzt 5 aufeinander aufbauende Fälle, im Tester unter `/dorf/run` |

Prüfen: `npm run check:dorf` (Personen und Dorfregeln) und `npm run check:stimmen` (Textbausteine und Abdeckung).
Den Inhalt schreibt Codex nach den Aufträgen in [`docs/codex/`](docs/codex/README.md).

Noch offen: aus einer Besetzung einen spielbaren Fall bauen, die übrigen Figuren und die
Persönlichkeitsprüfung (Stimme, Wiedererkennbarkeit).

## Spielen und Fälle schreiben

### Spielen

```sh
npm run play                 # Terminal, Fall "vitrine"
npm run play -- geige        # anderer Fall: lernfall (Einstieg), vitrine, brieföffner (briefoeffner), geige, hüttenkasse, nachtzug, leuchtfeuer
npm run play -- geige --lang en   # auf Englisch (im Browser: Umschalter oben, die Wahl bleibt gespeichert)
npm run play:web             # Browser auf http://localhost:4173 (PORT=… für einen anderen Port)
npm run build:web            # eine einzige HTML-Datei (dist/kriminalfaelle.html), spielbar ohne Server
npm run play -- liste        # alle Fälle mit Schwierigkeit
```

Befehle im Terminal (`hilfe` zeigt sie im Spiel):

| Befehl | Wirkung |
| --- | --- |
| `fall` | Fallbeschreibung, Regeln und Auftrag |
| `bekannt` | alles, was du bisher kennst |
| `u`, `u <nr>` | Untersuchungen anzeigen, eine ausführen |
| `f`, `f <nr>` | Fragen anzeigen, eine stellen |
| `v`, `v <nr>` | einer Aussage einen Fund vorhalten |
| `j` | Journal: alle Funde und Aussagen, Zahl der Hinweise |
| `a`, `a <nr>` | Verdächtige anzeigen, anklagen |
| `h` | Hinweis; wiederholt wird er konkreter, er wird gezählt |
| `speichern [datei]`, `laden [datei]` | Spielstand (Standard: `<fall>.save.json`) |
| `ende` | beenden |

Ein Spielstand ist das Ereignisprotokoll der Session; Laden spielt es neu ab. Auf Englisch heißen die
Befehle `case`, `known`, `i`, `q`, `c`, `j`, `a`, `h`, `save`, `load`, `quit` (`help`); beide Sätze
gelten in beiden Sprachen. Ein Spielstand lädt auch in der anderen Sprache.

### Fälle schreiben

Ein Fall ist ein Ordner mit JSON-Dateien (Beispiele unter `tests/fixtures/`):

| Datei | Inhalt |
| --- | --- |
| `case.json` | `{ "refSalt": "<32 Hex-Zeichen>" }`, fest, damit Spielstände gültig bleiben |
| `truth.json` | die Wahrheit: Personen, Orte, Gegenstände, Ereignisse, Aussagen, Beweise |
| `solution.json` | die Lösung und die geforderten Schlüsse |
| `evidence-access.json` | welche Untersuchung welchen Fund liefert |
| `evidence-presentation.json` | wie ein Fund dem Spieler gezeigt wird |
| `questions.json` | Fragenkatalog |
| `npc-<name>.json`, `interrogation-<name>.json` | Wissen und Antwortregeln je befragbarer Person (Lügen: Regel `act: "lie"`) |
| `initial-setup.json` | was der Spieler zu Beginn kennt |
| `challenge.json` | die Anklage-Aufgabe |
| `public-content.json` | Titel, Einleitung, Regeln, Namen, Fragetexte, optional Epilog |
| `release-manifest.json` | der Lösungsweg (Zeuge): Schritte mit `{"$playerRefOf": {kind, id}}` |
| `proof-profile.json` | der Beweis, dass der Lösungsweg den Fall entscheidet |

Hashes, die das Werkzeug berechnet, schreibt man als `"TO_BE_COMPUTED_FROM_FINAL_ARTIFACT"`.

```sh
npm run check-case -- tests/fixtures/geige          # prüft Dateien, Bindungen und Lösbarkeit
npm run check-case -- --fix tests/fixtures/geige    # trägt berechnete Hashes ein
```

Sprachfassungen: ein Unterordner je Sprache (`en/`) mit übersetzter `public-content.json` und
`evidence-presentation.json`. Nur Texte ändern sich (Titel, Einleitung, Namen, Rollen, Fragen, Regeln,
Fundtexte, Epilog); Wahrheit, Lösung, Personen und Beweis bleiben gemeinsam. `check-case` prüft jede
Sprachfassung nach dem Grundfall: reine Übersetzung, keine internen IDs, lösbar. `en/source.json` hält
fest, welchen deutschen Text die Übersetzung wiedergibt; ändert sich der Grundtext, meldet `check-case`
das, bis die Übersetzung nachgezogen und mit `--fix` bestätigt ist. Die Texte der
Oberfläche stehen in `src/play/messages.ts`.

Exit-Code 0 heißt: gültig und lösbar. Jeder Fehler nennt Datei und Feld. Spielbar wird ein Fall mit
einem Eintrag in `PLAY_CASES` (`src/play/cases.ts`).

Ist der Fall gültig, spielt ihn `check-case` zusätzlich mit dem Spieltest-Bot und gibt dessen
Balance-Warnungen als Hinweise aus (`--ohne-spieltest` lässt das weg). Ausführlich:

```sh
npm run playtest -- geige       # oder: all; --seeds N für mehr oder weniger Läufe
```

Vier simulierte Spielstile (systematisch, neugierig, voreilig, hinweise) spielen über die echte
Session. Ein Bot klagt richtig an, sobald sein eigenes Wissen den Beweis des Falls trägt. Daraus
folgen Kennzahlen, eine Schwierigkeit von 1 bis 5 und Warnungen (zu früh lösbar, falsche Fährte nie
berührt, Fund ohne Rolle im Beweis, Raten lohnt sich). Die Schwierigkeit steht als `difficulty` in
`PLAY_CASES`; ein Test hält sie gleich dem gemessenen Wert, `npm run playtest` nennt bei Abweichung
den neuen Wert.

Regelversionen (v1, v2, v3) sind an einer Stelle erklärt: `RULESET_VERSIONS` in
`src/domain/case-package.ts`. Kurz: v1 ohne Lügen, v2 mit Lügen und Vorhalten, v3 zusätzlich mit
Hinweisen. `check-case` zertifiziert unter v1 oder v2, gespielt wird jeder Fall unter v3.
