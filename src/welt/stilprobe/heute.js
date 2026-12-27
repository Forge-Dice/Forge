// Dieselbe Szene mit den heutigen Platzhaltern der Weltkarte, zum Vergleich.
import { TEX_SCALE, TILE_INDEX, TILE_RAND, createCharacterSheet, createTextures } from '../engine/platzhalter.js';
import { BODEN, LICHTER, T } from './szene.js';
import { nachtlicht } from './werkzeug.js';

export default function heute(ctx, { nacht, dinge }) {
  const bild = {};
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  createTextures({ textures: { exists: (n) => n in bild, addCanvas: (n, c) => { bild[n] = c; }, createCanvas: (n, w, h) => { const c = bild[n] = canvas(w, h); return { getContext: () => c.getContext('2d'), refresh() {} }; } } });
  const S = T / TEX_SCALE;
  const kachel = (name, x, y) => ctx.drawImage(bild.tiles, TILE_INDEX[name] * (S + 2 * TILE_RAND) + TILE_RAND, TILE_RAND, S, S, x, y, T + 0.2, T + 0.2);
  const NAME = { g: 'gras', p: 'weg', '.': 'boden', '~': 'wasser', P: 'planken' };
  BODEN.forEach((z, j) => [...z].forEach((c, i) => kachel(NAME[c], (i - 1) * T, (j - 1) * T)));
  for (const d of dinge) {
    const tx = Math.floor(d.x / T);
    const ty = Math.ceil(d.y / T) - 1;
    const auf = (n) => kachel(n, tx * T, ty * T);
    if (d.art === 'haus') {
      const n = d.w / T;
      const x0 = Math.round((d.x - d.w / 2) / T);
      for (let i = 0; i < n; i++) {
        for (let r = 0; r < 3; r++) kachel('dach', (x0 + i) * T, (ty - 3 + r) * T);
        kachel(i === Math.floor(n / 2) ? 'tuer' : i % 3 === 1 ? 'fenster' : 'mauer', (x0 + i) * T, ty * T);
      }
    } else if (d.art === 'zaun') for (let i = 0; i < d.w / T; i++) kachel('zaun', d.x - d.w / 2 + i * T, ty * T);
    else if (d.art === 'brunnen') for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) kachel(b === 1 && (a === 1 || a === 2) ? 'wasser' : 'kai', d.x - 32 + a * T, d.y - 40 + b * T);
    else if (d.art === 'lampe') ctx.drawImage(bild.lampe, d.x - 8, d.y - 48, T, 48);
    else if (d.art === 'galgen') {
      ctx.save(); ctx.translate(d.x, d.y);
      const f = (c, ...r) => { ctx.fillStyle = c; ctx.fillRect(...r); };
      f('#4a3826', -18, -6, 36, 8); f('#5c4630', -14, -50, 3, 46); f('#5c4630', -14, -50, 24, 3); f('#c8b890', 6, -47, 1.2, 13);
      ctx.restore();
    } else if (d.art === 'figur') {
      const F = { ermittler: '#7a6040', witwe: '#3e3a52', magd: '#8a7a5a', wirt: '#8a7a5a', wachtmeister: '#3e3a52', kind: '#5a3a32', moormann: '#4a5a3a', dame: '#5a3a32' };
      createCharacterSheet({ textures: { exists: () => d.wer in bild, addSpriteSheet: (n, c) => { bild[n] = c; } } }, d.wer, { coat: F[d.wer] });
      const m = d.wer === 'kind' ? 0.8 : 1;
      ctx.drawImage(bild[d.wer], 0, (d.blick < 0 ? 1 : 2) * S * 2, S, S * 2, d.x - 8 * m, d.y - 32 * m, T * m, 32 * m);
    } else { const n = { grab: 'grab', baum: 'baum', fass: 'fass', kiste: 'kiste', stand: 'kiste', torf: 'schutt' }[d.art]; if (n) auf(n); }
  }
  if (nacht) nachtlicht(ctx, LICHTER, { farbe: 'rgb(38,42,58)', warm: '255,196,120', hof: 0.3 });
}
