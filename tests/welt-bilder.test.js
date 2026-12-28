import { describe, expect, it } from 'vitest';
import { createCanvas, loadImage } from '@napi-rs/canvas';

// Die gemalten Bilder der Weltkarte: Jede Sorte lässt sich malen, hat ihr Maß und ist nicht leer.
const { maler } = await import('../src/welt/bilder/malen.js');
const { DING_PLATZ, FEIN, FIGUR, STUECK_E, hausFeld } = await import('../src/welt/bilder/masse.js');
const { aussehen } = await import('../src/welt/bilder/figur.js');

const m = maler();
/** Anteil der Bildpunkte, auf denen etwas gemalt ist. */
async function bild(bytes) {
  const img = await loadImage(bytes);
  const g = createCanvas(img.width, img.height).getContext('2d');
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, img.width, img.height).data;
  let voll = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 40) voll += 1;
  return { w: img.width, h: img.height, voll: voll / (d.length / 4) };
}

describe('gemalte Bilder', () => {
  it('jedes Haus, jede Person und jedes Bodenstück hat genau einen Namen', () => {
    expect(new Set(m.namen).size).toBe(m.namen.length);
    expect(m.namen.filter((n) => n.startsWith('haus-'))).toHaveLength(m.dorf.gebaeude.length);
    expect(m.namen.filter((n) => n.startsWith('figur-'))).toHaveLength(m.dorf.bewohner.length + 2);
  });

  it('Boden füllt sein Stück ganz', async () => {
    const b = await bild((await m.male('boden-4-4.webp'))['boden-4-4.webp']);
    expect([b.w, b.h]).toEqual([STUECK_E * FEIN, STUECK_E * FEIN]);
    expect(b.voll).toBeGreaterThan(0.99);
  });

  it('von jeder Hausart lässt sich eins malen, mit Nachtfenstern, wo es Fenster hat', async () => {
    const arten = new Map(m.dorf.gebaeude.map((h) => [h.ortArt, h]));
    for (const [art, h] of arten) {
      const out = await m.male(`haus-${h.id}.webp`);
      const b = await bild(out[`haus-${h.id}.webp`]);
      const f = hausFeld(h);
      expect([b.w, b.h], art).toEqual([f.w * FEIN, f.h * FEIN]);
      expect(b.voll, art).toBeGreaterThan(0.12);
      expect(`licht-${h.id}.webp` in out, art).toBe(out.katalog[h.id].licht);
      expect(out.katalog[h.id].licht, art).toBe(!['ruine', 'wrack'].includes(art));
    }
  });

  it('Figuren, Innenraum und Kleinkram', async () => {
    const f = await bild((await m.male('figur-ermittler.webp'))['figur-ermittler.webp']);
    expect([f.w, f.h]).toEqual([FIGUR.w * FIGUR.spalten * FEIN, FIGUR.h * FIGUR.zeilen * FEIN]);
    expect(f.voll).toBeGreaterThan(0.15);
    expect((await bild((await m.male('innen-kirche.webp'))['innen-kirche.webp'])).voll).toBeGreaterThan(0.99);
    expect((await bild((await m.male('dinge.webp'))['dinge.webp'])).w).toBe(DING_PLATZ.bogen.w * FEIN);
  });

  it('der Wachtmeister trägt Helm, Kinder tragen kein Werkzeug', () => {
    expect(aussehen(m.dorf.bewohner.find((b) => b.trade === 'Wachtmeister')).hut).toBe('helm');
    for (const b of m.dorf.bewohner.filter((x) => x.age < 14)) expect(aussehen(b).hand).toBeNull();
  });
});
