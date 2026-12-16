// Bewohner aus dem Dorfregister laden: nur die Felder, die die Weltkarte braucht.
// Läuft in Node (Tests, Vite-Plugin); der Browser bekommt die schlanke Liste über das virtuelle Modul `virtual:bewohner`.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export function ladeBewohner(dir) {
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => {
    const p = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    return { id: `villager:${f.replace(/\.json$/, '')}`, name: p.name, home: p.home, trade: p.trade, age: p.age, sex: p.sex, faction: p.faction };
  });
}
