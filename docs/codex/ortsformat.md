# Ortsformat: `content/dorf/hagsend/orte.json`

Eine Datei für das ganze Dorf: welche Gebiete es gibt, welche Orte darin stehen, wer wo wohnt und arbeitet und wo jede Person morgens, tagsüber, abends und nachts ist. Die Weltkarte (`src/welt`, Seite `/welt/`) wird daraus gebaut: jedes Gebiet wird eine Zelle im Raster, jeder Ort ein Haus mit Tür und Innenraum oder eine Fläche draußen. Prüfen mit `npm run check:orte`.

```json
{
  "gebiete": [ { "id": "kern", "name": "Kern", "lage": [1, 1], "boden": "pflaster", "weg": "0", "beschreibung": "..." } ],
  "orte": [ { "id": "wachstube", "name": "Wachstube", "gebiet": "kern", "art": "wache", "groesse": 2, "beschreibung": "...", "details": ["...", "..."], "offen": ["morgen", "tag", "abend", "nacht"] } ],
  "bewohner": {
    "villager:abel-ackroyd": { "zuhause": "waerterhaus-am-uebergang", "arbeit": "bahnhof", "tag": { "morgen": "arbeit", "tag": "arbeit", "abend": "taverne", "nacht": "zuhause" } }
  }
}
```

## Gebiete

| Feld | Bedeutung |
|---|---|
| `id` | slug (`a-z`, `0-9`, `-`). Es muss ein Gebiet `kern` geben (dort liegt die Start-Area). |
| `name` | wie das Dorf das Gebiet nennt |
| `lage` | `[spalte, zeile]` im Raster, Spalte 0 bis 3, Zeile 0 bis 2. Jede Zelle höchstens einmal. Leere Zellen werden Wiese. |
| `boden` | `pflaster` (Straßen gepflastert, Laternen), `gras`, `stein`, `moor` (Gras mit Tümpeln), `wasser` (offenes Wasser, Wege aus Planken) |
| `weg` | wie weit vom Kern, frei formuliert („kurz“, „lang, nachts gefährlich“) |
| `beschreibung` | 2 bis 4 Sätze: wie es dort aussieht, riecht, wer sich da herumtreibt |

Nachbarn im Raster liegen auf der Karte nebeneinander. Was zusammengehört, gehört nebeneinander (Mühle am Wasser, Friedhof neben der Kirche, Hafen am Moor oder an der Mühle).

## Orte

| Feld | Bedeutung |
|---|---|
| `id` | slug, eindeutig. Wohnhäuser nach dem Haus benannt, nicht nach der Familie, wenn das Dorf es anders nennt („haus-mit-dem-roten-giebel“). |
| `name` | wie die Leute den Ort nennen |
| `gebiet` | id eines Gebiets |
| `art` | siehe Tabelle unten |
| `groesse` | 1, 2 oder 3. Ein Haus ist so breit (6, 9, 13 Kacheln), eine Fläche so groß (10x5, 16x7, 22x9). In ein Gebäude passen höchstens `groesse × 4` Bewohner (Hof, Armenhaus, Gasthaus: 6 mehr). |
| `beschreibung` | 2 bis 4 Sätze, konkret und im Ton von `regeln.md`. Wird beim Betreten eingeblendet. |
| `details` | 2 bis 5 Dinge, die man drinnen oder dort sieht und die im Spiel etwas taugen (Versteck, Spur, Gerücht, Gefahr) |
| `offen` | in welchen Tagesabschnitten Fremde hineindürfen: `morgen`, `tag`, `abend`, `nacht`. Leer bei Wohnhäusern. |

### Arten

Gebäude (mit Tür und Innenraum): `wohnhaus`, `huette` (Kate, Verschlag, Wagen, Kahn), `hof` (Bauernhof), `laden` (Verkauf: Fleischerei, Krämer, Apotheke ...), `werkstatt` (Handwerk: Schuster, Gerber, Töpfer ...), `gasthaus`, `kirche`, `amt` (Post, Telegraf, Gemeindeschreiber), `wache`, `schule`, `praxis` (Arzt, Hebamme), `armenhaus`, `muehle`, `backstube`, `bahnhof`, `lager` (Schuppen, Speicher), `stall`, `leichenhalle`, `ruine`, `wrack`.

Flächen (draußen, ohne Tür): `platz` (Markt, Viehmarkt, mit Brunnen), `friedhof` (Gräber), `anleger` (Hafen: Kai, Stege, Wasser), `feld` (Acker mit Zaun), `torfstich` (Gruben, Tümpel).

Wer in einer Mühle wohnt oder eine im Gebiet hat, bekommt den Mühlbach dazu; das Gebiet mit dem Bahnhof bekommt die Gleise.

### Pflicht

- Mindestens: 1 `kirche`, 1 `gasthaus`, 1 `platz`, 1 `wache`, 1 `friedhof`, 1 `leichenhalle`, 1 `muehle`, 1 `bahnhof`, 1 `schule`, 1 `praxis`, 4 `laden`, 6 `werkstatt`.
- **Feste Orte**, auf die die Fälle zeigen. Diese ids müssen genau so heißen und diese Art haben: `wachstube` (wache, im Gebiet `kern`), `kirche` (kirche), `taverne` (gasthaus, „Zum Ersoffenen Hund“), `muehle` (muehle), `leichenhalle` (leichenhalle), `friedhof` (friedhof), `schulhaus` (schule), `lokschuppen` (ein Gebäude), `schleusenhaus` (ein Gebäude), `torfstich` (torfstich).
- **Gegenprüfung** (läuft in `check:orte`): Jeder Ort, den Fälle, Spuren und Alibis nennen, muss es geben: dazu ein `markt` (platz), ein Ort der Art `bahnhof` und das Gebiet `moorrand`. Wer laut `home`-Text am Friedhof, am Moor, an der Mühle oder am Bahnhof wohnt (die Spuren sagen das über ihn), braucht sein Zuhause im selben oder einem angrenzenden Gebiet, am Moor in einem Gebiet mit Boden `moor` oder `wasser`.

## Bewohner

Ein Eintrag pro Person im Register, Schlüssel ist die id (`villager:<dateiname>`).

| Feld | Bedeutung |
|---|---|
| `zuhause` | id eines Gebäudes (keine Fläche). Jede Person hat eins. Passt zum `home`-Text der Person. |
| `arbeit` | id eines Orts (auch eine Fläche) oder `null`, wer nicht arbeitet |
| `tag` | für `morgen` (6 bis 10 Uhr), `tag` (10 bis 17), `abend` (17 bis 22), `nacht` (22 bis 6) je ein Ziel |

Ziele: `zuhause`, `arbeit`, eine Orts-id (`taverne`, `markt`, `kirche`, ein anderes Haus), oder `draussen:<gebiet>` (irgendwo draußen im Gebiet, für Hirten, Hausierer, Nachtwächter). Kinder unter 14 schlafen zu Hause. Der Wachtmeister steht morgens und tagsüber ohnehin am Kutschenhalt, sein Eintrag gilt für Abend und Nacht.
