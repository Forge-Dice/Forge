// Zeigt die Szene in einem Stil: ?stil=tusche|gouache|papier|heute&nacht=1&k=4 (k = Bildpunkte je Welteinheit).
import { BILD, DINGE } from './szene.js';

const q = new URLSearchParams(location.search);
const k = Number(q.get('k') ?? 4);
const nacht = q.get('nacht') === '1';
const lader = { tusche: () => import('./tusche.js'), gouache: () => import('./gouache.js'), papier: () => import('./papier.js'), heute: () => import('./heute.js') };
const { default: stil } = await lader[q.get('stil') ?? 'tusche']();
const c = document.getElementById('c');
c.width = BILD.w * k;
c.height = BILD.h * k;
const ctx = c.getContext('2d');
ctx.setTransform(k, 0, 0, k, 0, 0);
stil(ctx, { nacht, k, dinge: DINGE });
document.title = 'fertig';
