# Auftrag 00: Probe

Kleiner Probelauf, damit Seb Ton und Qualität prüfen kann, bevor die großen Aufträge laufen. **Halte dich genau an den Umfang und hör danach auf.**

## Vorbereitung

1. Lies `AGENTS.md`, `docs/codex/regeln.md`, `docs/codex/personenformat.md` und `docs/codex/bausteinformat.md`.
2. Lies alle Dateien in `content/dorf/hagsend/` und `content/stimmen/`.
3. Lege den Zweig `codex/probe` an.

## Teil A: 6 neue Personen

Schreib 6 Personen in voller Tiefe nach `personenformat.md` in `content/dorf/hagsend/personen/`:

- **Prudence Crowle** (`prudence-crowle`): Tochter von Hamish Crowle, stiehlt bei den Bahnleuten. Sie steht schon in `dorf.json` unter `pendingPeople`; nimm sie dort heraus, sobald ihre Datei existiert. Das ist die einzige erlaubte Änderung an `dorf.json`.
- **ein Kind oder eine Jugendliche unter 16**
- **eine Person über 75**
- **3 weitere nach deiner Wahl**, mindestens eine davon in einer Sekte, mindestens eine, die schon getötet hat.

Jede neue Person ist mit mindestens drei der vorhandenen Personen verstrickt (Geheimnis bekannt, Schuld, Feindschaft, Familie). Winifred Gall und Cuthbert Marl haben noch niemanden, der sie hasst: Gib jeder von ihnen einen Feind unter den neuen Personen.

Bei den vorhandenen 8 Personen darfst du nur ergänzen: eine Bindung, Feindschaft oder einen Mitwisser, der auf eine neue Person zeigt. Nichts löschen, nichts umschreiben.

## Teil B: etwa 330 Textbausteine

Nach `bausteinformat.md`, in `content/stimmen/probe/`:

- `greeting`: 5 pro Gefühl (40)
- `whereabouts`: 3 für jede Kombination aus 8 Gefühlen und 6 Haltungen (144)
- `about_victim`: ebenso 3 pro Kombination (144), davon mindestens 20 mit `victimKind` `animal`, `object` oder `place`

Mindestens ein Viertel der Bausteine mit `temperament`-Filter. Mindestens 30 ohne `{Anrede}` und ohne `{Zeuge}`, damit es für jeden passt.

## Teil C: Signatursätze

Nach `docs/codex/04-signatursaetze.md`, aber nur für 3 Figuren: Edith Scrope (ergänzen auf 20), Hamish Crowle (20) und eine deiner neuen Personen (15).

## Abschluss

1. `npm run check:dorf` und `npm run check:stimmen` ohne FEHLER.
2. Committen, Zweig `codex/probe` pushen.
3. Schreib `docs/codex/probe-notiz.md`: was du geschrieben hast, was dir am Format gefehlt hat, welche Entscheidungen du getroffen hast.
