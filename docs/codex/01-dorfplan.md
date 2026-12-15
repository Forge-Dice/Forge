# Auftrag 01: Dorfplan für alle Bewohner

Ziel: eine Liste aller ~200 Bewohner von Hagsend, bevor irgendwer ausgeschrieben wird. Die Liste sorgt dafür, dass Familien, Berufe, Lager und Sekten zusammenpassen und Auftrag 02 in Stapeln arbeiten kann, ohne sich zu widersprechen.

## Vorbereitung

1. Lies `AGENTS.md`, `docs/codex/regeln.md`, `docs/codex/personenformat.md`.
2. Lies `content/dorf/hagsend/dorf.json` und alle Personen in `content/dorf/hagsend/personen/`.
3. Zweig `codex/dorfplan`.

## Ergebnis: `content/dorf/hagsend/liste.json`

Ein JSON-Array. Ein Eintrag pro Person, auch für alle, die es schon als Datei gibt (mit genau deren Name, Geschlecht, Alter):

```json
{
  "slug": "edith-scrope",
  "name": "Edith Scrope",
  "sex": "f",
  "age": 61,
  "trade": "Totenwäscherin",
  "home": "Haus mit Apfelbaum am Friedhof",
  "faction": "faction:kirchspiel",
  "sect": "sect:witwenwache",
  "temperament": "soft",
  "family": ["villager:…"],
  "idea": "Zwei Sätze: wer sie ist, was sie verbirgt, was an ihr irre ist.",
  "capableOfMurder": true,
  "hasKilled": true
}
```

## Vorgaben für die Mischung

- **Anzahl:** 200 Personen, Personen aus `pendingPeople` eingeschlossen (Jonah Crowle ist tot und zählt nicht).
- **Alter:** etwa 15 % unter 18 (davon die Hälfte unter 14), 10 % über 70, 5 % über 75.
- **Geschlecht:** ungefähr halb und halb.
- **Familien:** 30 bis 45 Familien mit 2 bis 7 Mitgliedern, die meisten Leute gehören zu einer. Familien teilen den Nachnamen (angeheiratete Personen können ihren alten behalten). In `family` stehen die anderen Mitglieder.
- **Berufe:** höchstens 5 pro Beruf. Denk an ein Moordorf der 1880er: Torfstecher, Müllerknechte, Totengräber, Hebamme, Schmied, Krämer, Fallensteller, Lumpensammler, Rattenfänger, Bahnwärter ohne Bahn, Schulmeisterin, Kräuterweib, Schäfer, Steinbrecher, Dienstmägde, Waisen.
- **Lager:** alle 4 Lager etwa gleich groß, Kirchspiel und Mühle etwas größer.
- **Sekten:** insgesamt 15 bis 50 % in einer der 5 Sekten, jede Sekte mindestens 6 Mitglieder, Kinder unter 14 in keiner. Sekten gehen quer durch Lager und Familien: Das macht sie gefährlich.
- **Temperament:** alle 5 Temperamente vertreten, `mad` am seltensten (etwa 8 %).
- **Mord:** mindestens 30 Personen `capableOfMurder`, mindestens 12 `hasKilled`, keine unter 14.
- **Ideen:** Jede `idea` muss sich von allen anderen unterscheiden. Keine zwei Personen mit derselben Art Geheimnis (nicht zehnmal „hat heimlich Geld unterschlagen“).

## Abschluss

1. `npm run check:dorf` ohne FEHLER (es prüft die Liste gegen vorhandene Personen und meldet, wie viele noch fehlen).
2. Committen, Zweig pushen.
