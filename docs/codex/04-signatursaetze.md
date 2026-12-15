# Auftrag 04: Signatursätze für jede Person

Ziel: Jede Person bekommt 15 bis 25 eigene Sätze für die Momente, in denen sie unverwechselbar klingen muss. Das Spiel nimmt sie bevorzugt, wenn sie passen, sonst die gemeinsame Bank.

## Vorbereitung

1. Lies `AGENTS.md`, `docs/codex/regeln.md`, `docs/codex/bausteinformat.md`.
2. Lies `content/stimmen/figuren/edith-scrope.jsonl` als Muster.
3. Zweig `codex/figuren`.

## Pro Person

Datei `content/stimmen/figuren/<slug>.jsonl`, jeder Satz mit `"villager": "villager:<slug>"` und `id` `figur.<slug>.<nummer>`. Lies vorher die Personendatei genau: Geheimnisse, Standardlüge, Eigenheiten, Stimme, Herzstücke, Feinde.

Pflicht-Anlässe:

| Anlass | Anzahl | Hinweis |
|---|---|---|
| `greeting` | 2 bis 3 | verschiedene Gefühle |
| `whereabouts` | 3 bis 4 | mindestens einmal `truth`, einmal `lie` |
| `own_secret` | 2 bis 3 | `refuse`, `evade` oder `deflect`. Nie die Standardlüge wörtlich, die setzt das Spiel selbst ein. |
| `pressured` | 2 | genau ihre `pressureResponse` |
| `secret_exposed` | 1 pro Geheimnis | Hier darf das Geheimnis offen ausgesprochen werden. Mit `"secret": "<id>"`, damit der Satz nur beim richtigen Geheimnis kommt. Dazu 1 Satz ohne `secret`, der zu jedem passt. |
| `heartpiece_lost` | 1 pro Herzstück | mit `victimKind` passend zum Herzstück. Den Namen des Herzstücks nur wörtlich nennen, wenn sie genau ein Herzstück dieser Art hat, sonst `{Opfer}`. |
| `out_of_patience` | 1 bis 2 | |
| `about_person` | 1 bis 2 | mit `{Person}`, nie mit einem festen Namen |

Regeln:

- Signatursätze sind schon in der Stimme geschrieben. Die Person nutzt ihr Lieblingswort, ihren Tick, ihre Anrede, ihren Satzbau.
- Außer bei `secret_exposed` verraten sie kein Geheimnis. Andeuten ist erlaubt und erwünscht, als Hinweis für aufmerksame Spieler.
- Keine Fakten über den Fall außer Platzhaltern.
- Eigenheiten zeigen sich: Edith bietet Suppe an, Hamish wiegt, Ezekiel sagt Uhrzeiten.

## Vorgehen

Stapel von 20 Personen, dann `npm run check:stimmen`, Fehler beheben, committen, pushen.

## Abschluss

Jede Person in `content/dorf/hagsend/personen/` hat eine Datei, keine FEHLER. Committen, pushen.
