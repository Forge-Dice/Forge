# Format: eine Person

Datei: `content/dorf/hagsend/personen/<slug>.json`. Der Dateiname ist die ID: `edith-scrope.json` ist `villager:edith-scrope`. Slug = Vor- und Nachname, klein, mit Bindestrich, ohne Umlaute.

Felder, die das Spiel selbst setzt, gehören **nicht** in die Datei: `id`, `status`, `trust`, `memories`, `rumoursHeard`.

Vollständiges Beispiel: `content/dorf/hagsend/personen/edith-scrope.json`.

## Felder

| Feld | Inhalt |
|---|---|
| `tier` | Immer `"core"`. `"anchor"` nur für die festen Ankerfiguren, die nie Täter sind (gibt es schon). |
| `name` | Vor- und Nachname. |
| `sex` | `"f"` oder `"m"`. |
| `age` | 0 bis 120. Das Dorf braucht Kinder, Jugendliche und Alte über 75. |
| `trade` | Beruf oder Rolle („Torfstecherin“, „Kind des Müllers“). Höchstens 5 Personen pro Beruf. |
| `home` | Wo die Person wohnt, konkret („Hütte am Moorrand“, „Kammer über der Leichenhalle“). |
| `faction` | Eins der 4 Lager aus `dorf.json`, zum Beispiel `"faction:muehle"`. |
| `sect` | Eine der 5 Sekten aus `dorf.json` oder `null`. Nur 15 bis 50 % des Dorfes sind in einer Sekte, Kinder unter 14 nie. |
| `temperament` | Wie die Person Gefühle zeigt: `"soft"` (weich, zeigt Trauer offen), `"hard"` (hart, wird wütend), `"cold"` (kalt, gleichgültig, rechnet), `"sly"` (verschlagen, Schadenfreude, Gier), `"mad"` (wahnhaft, sieht Zeichen). |
| `secrets` | 2 bis 4 Geheimnisse: `{ "id": "slug", "text": "…", "severity": 1-5, "knownBy": ["villager:…"], "exposed": false }`. Mindestens eins ab Schwere 3. `knownBy` verbindet Personen: wer weiß davon? |
| `standingLie` | `{ "claim": "der Satz, den sie immer sagt", "protects": "<id eines eigenen Geheimnisses>", "answers": ["8 ganze Antworten auf „Was verschweigst du?“, siehe Auftrag 12"] }`. |
| `quirks` | 2 bis 3 Eigenheiten: `{ "text": "was irre ist", "behaviour": "was das im Spiel bewirkt, zum Beispiel ein Hinweis oder eine Gefahr" }`. Keine Eigenheit darf zweimal im Dorf vorkommen. |
| `voice` | `{ "syntax": "Satzbau", "favouriteWord": "…", "tic": "…", "addressesInvestigatorAs": "…", "sampleLines": ["2 bis 4 Beispielsätze"] }`. Beschreibung der Stimme für Menschen. |
| `voiceRules` | Die Stimme als Daten, siehe unten. Ohne sie klingen generierte Sätze nach niemandem. |
| `pressureResponse` | Was passiert, wenn sie mit einem Druckmittel konfrontiert wird: `"confess"`, `"lie_again"`, `"rage"`, `"break_down"`, `"attack"`, `"flee"`. |
| `pressureText` | Was genau sie dann tut. |
| `patience` | 1 bis 12: wie viele Fragen, bis „Für dich bin ich fertig“. |
| `capableOf` | Wozu sie fähig ist: `"murder"`, `"theft"`, `"curse"`, `"arson"`, `"blackmail"`, `"poison"`. Kinder unter 14: leer. Mindestens 20 Personen im Dorf sollen zu Mord fähig sein. |
| `hasKilled` | Hat schon getötet (mindestens 10 im Dorf). Dann darf `capableOf` nicht leer sein. |
| `supernatural` | `"none"`, `"believer"`, `"contact"` (hat echten Kontakt), `"afflicted"` (selbst betroffen). Kontakt und betroffen zusammen nur etwa ein Zehntel des Dorfes. |
| `feuds` | Mindestens eine Feindschaft: `{ "with": "villager:…", "cause": "…" }`. Jede Person soll auch von jemandem gehasst werden. |
| `protects` | Mindestens eine Person, die sie decken würde: `{ "who": "villager:…", "why": "…", "said": "…" }`. `said` (Auftrag 13): was sie sagt, um {Name} herauszuhalten. |
| `bonds` | Mindestens 2 weitere Bindungen: `{ "to": "villager:…", "kind": "…", "strength": 1-5, "note": "…" }`. Arten: `family`, `love` (nicht unter 18), `loyalty`, `owes` (diese Person schuldet der anderen), `owed` (die andere schuldet ihr), `feud`, `complicity` (gemeinsames Geheimnis). Familie in beide Richtungen eintragen. Optional `said` (die Bindung in eigenen Worten, Gegenwart, `{Name}`) und `mourn` (dieselbe in der Vergangenheit, wenn {Name} tot ist), siehe Auftrag 13. |
| `heartpieces` | 1 bis 3 Herzstücke: `{ "id": "slug", "kind": "animal" \| "object" \| "place", "name": "Kater Pfennig", "text": "…", "strength": 1-5 }`. Etwas, das ihr unersetzlich ist. Ein ganzer Fall kann sich darum drehen („Wer hat Ediths Kater vergiftet?“). `name` so, wie andere es im Satz sagen würden („die Feinwaage“, „Kater Pfennig“). Optional `"genus": "f" \| "m" \| "n" \| "pl"`, Pflicht, wenn der Name keinen Artikel hat („Kater Pfennig“: `"m"`) oder „die“ Mehrzahl ist („die neun Stricke“: `"pl"`). |

| `wealth` | Wie viel Geld ihr bedeutet: `"poor"`, `"modest"`, `"rich"`. Mischung im Dorf: etwa die Hälfte arm, ein Zehntel reich. |
| `price` | Wofür sie redet: `{ "takes": [...], "insultedBy": [...], "favourite": "…", "favourAsk": "…" }`. `takes` und `insultedBy` aus `"coin"` (Schilling), `"gift"` (Gaben), `"favour"` (Gefallen), `"gossip"` (Gerede über andere); nie dasselbe in beiden. `favourite`: die eine konkrete Gabe, für die sie fast alles tut („eine Flasche Wacholdergin“, „ein Band für den Kater“). `favourAsk`: der konkrete Gefallen, den sie vom Ermittler verlangt („Bring Jonahs Strick aus der Wachstube“). Beispiel Pfarrer: nimmt Gaben und Gerede, Geld beleidigt ihn. |

## voiceRules

| Feld | Inhalt |
|---|---|
| `address` | Anrede als Wort, das im Satz nach einem Komma stehen kann: „Fremder“, „mein Kind“, „Kundschaft“. Kein Pronomen wie „Sie“. `"{Nachname}"` für den Nachnamen des Ermittlers. Leer, wenn sie ihn nie anspricht. |
| `nameStyle` | Wie sie andere nennt: `"full"`, `"surname"` (nur Nachname), `"firstname"`. |
| `timeStyle` | `"plain"` („gegen elf“) oder `"timetable"` („23:04“). |
| `prefixes` | Was sie manchmal vor eine Antwort setzt („Entschuldigung.“). |
| `suffixes` | Was sie manchmal anhängt („Vermerkt.“, „Was wiegt das?“). |
| `affixChance` | Wie oft (0 bis 1, Standard 0,35). |
| `forbiddenTags` | Baustein-Tags, die nie zu ihr passen (Winifred setzt sich nie: `["sitting"]`). Liste der Tags in `bausteinformat.md`. |
| `replace` | Wortersatz: `[{ "from": "Gott", "to": "er da draußen" }]`. |

## Das Netz

Personen sind erst dann gut, wenn sie miteinander verstrickt sind. Jede neue Person braucht Verbindungen zu Leuten, die es schon gibt: Wer kennt ihr Geheimnis, wem schuldet sie Geld, wen hasst sie seit wann? Verweise nur auf Personen, die es gibt oder die in `liste.json` geplant sind.
