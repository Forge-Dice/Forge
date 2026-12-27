// Stilprobe für die Weltkarte: eine Dorfszene als Daten, die jeder Stil auf seine Art zeichnet.
// Maße in Welteinheiten wie in der Engine (Kachel 16, Figur 1 Kachel breit und 2 hoch). Der Ausschnitt entspricht
// einem Handy hochkant (270 x 585). Die Szene ist gestellt; Hagsend selbst kommt aus content/dorf/hagsend/orte.json.
export const T = 16;
export const BILD = { w: 270, h: 585 };

/** Boden als Kartenzeichen: g Gras, p Weg, . Pflaster, ~ Wasser, P Planken. Reicht ringsum eine Kachel über das Bild. */
export const BODEN = [
  'ggggggggggggggggggg',
  'ggggggggggggggggggg',
  'ggggggggggggggggggg',
  'ggggggggggggggggggg',
  'ggggggggggggggggggg',
  'ggggggggggggggggggg',
  'ggggggggggggggggggg',
  'ggggggggggggggggggg',
  'ggggggggggggggggggg',
  'ggggppppppppggggggg',
  'ggggpppppppppppgggg',
  'ggggggggpppppgggggg',
  'gggggggggpppggggggg',
  'gggggggggpppggggggg',
  'gggggggggpppggggggg',
  'gggggggggpppggggggg',
  '...................',
  '...................',
  '...................',
  '...................',
  '...................',
  '...................',
  '...................',
  '...................',
  '...................',
  '...................',
  'ggggggggppppggggggg',
  'gggggggggpppggggggg',
  'gggggggggpppggggggg',
  'gggggggggpppggggggg',
  'ggpppppppppgggggggg',
  'gggggggggPPgggggggg',
  'ggggg~~~~PP~~~~~ggg',
  'g~~~~~~~~PP~~~~~~~~',
  '~~~~~~~~~PP~~~~~~~~',
  '~~~gg~~~~PP~~~~~~~~',
  '~~ggg~~~~PPPPPP~~~~',
  '~~~g~~~~~~~~~PP~~~~',
  '~~~~~~~~~~~~~PP~~~~',
];
export const bodenAn = (tx, ty) => BODEN[ty + 1]?.[tx + 1];

// x, y: Fußpunkt (Mitte unten) in Welteinheiten; nach y wird sortiert.
const k = (tx, ty) => [tx * T, ty * T];
const ding = (art, tx, ty, mehr = {}) => { const [x, y] = k(tx, ty); return { art, x, y, ...mehr }; };

export const DINGE = [
  ding('haus', 4.1, 8.4, { typ: 'kirche', w: 7 * T, seed: 11 }),
  ding('haus', 3.7, 14.6, { typ: 'taverne', w: 8 * T, seed: 12 }),
  ding('haus', 14, 14.6, { typ: 'laden', w: 6 * T, seed: 13 }),
  ding('haus', 3.7, 28.4, { typ: 'kate', w: 6 * T, seed: 14 }),

  ding('grab', 10.3, 4.6, { form: 0, seed: 1 }), ding('grab', 12, 4.5, { form: 1, seed: 2 }), ding('grab', 13.7, 4.7, { form: 2, seed: 3 }),
  ding('grab', 10.4, 6.8, { form: 1, seed: 4 }), ding('grab', 12.1, 6.9, { form: 2, frisch: true, seed: 5 }), ding('grab', 14, 6.7, { form: 0, seed: 6 }),
  ding('zaun', 13.2, 8.5, { w: 8 * T, seed: 7 }),
  ding('baum', 15.7, 6.4, { hoch: 78, seed: 21 }), ding('baum', 1.6, 33.7, { hoch: 62, seed: 22 }), ding('baum', 15.9, 29.4, { hoch: 70, seed: 24 }),

  ding('lampe', 10.6, 15.7, { seed: 31 }), ding('lampe', 1, 23.7, { seed: 32 }), ding('lampe', 8, 9.2, { seed: 33 }), ding('lampe', 10.4, 30, { seed: 34 }),
  ding('brunnen', 8.2, 20.5, { r: 23, seed: 41 }),
  ding('galgen', 13.7, 21, { seed: 42 }),
  ding('stand', 3, 20.4, { seed: 43 }),
  ding('fass', 7.9, 15.2, { seed: 44 }), ding('kiste', 11.2, 24.2, { seed: 45 }), ding('fass', 12.2, 24.4, { seed: 46 }),
  ding('torf', 12.6, 28, { seed: 47 }), ding('torf', 14.2, 27.2, { seed: 48 }),
  ding('boot', 5.1, 34.7, { seed: 49 }),
  ...[[8, 31.4], [0.6, 31.6], [15.6, 31.7], [11.2, 31.2], [4.4, 36], [10.6, 36.2], [16.3, 34], [3.6, 31.2], [13.4, 31.4]].map(([x, y], i) => ding('schilf', x, y, { seed: 60 + i })),

  ding('figur', 9.1, 23.6, { wer: 'ermittler', blick: 1, seed: 71 }),
  ding('figur', 13, 7.9, { wer: 'witwe', blick: -1, seed: 72 }),
  ding('figur', 5.2, 21.4, { wer: 'magd', blick: -1, seed: 73 }),
  ding('figur', 6.3, 16.4, { wer: 'wirt', blick: 1, seed: 74 }),
  ding('figur', 11.4, 21.7, { wer: 'wachtmeister', blick: 1, seed: 75 }),
  ding('figur', 9.6, 17.6, { wer: 'kind', blick: -1, seed: 76 }),
  ding('figur', 9.1, 33.3, { wer: 'moormann', blick: -1, seed: 77 }),
  ding('figur', 15.9, 16.1, { wer: 'dame', blick: -1, seed: 78 }),
].sort((a, b) => a.y - b.y);

/** Lichtquellen bei Nacht: Laternen, Fenster und Türen, die Handlaterne des Moormanns. */
export const LICHTER = [
  ...DINGE.filter((d) => d.art === 'lampe').map((d) => ({ x: d.x, y: d.y - 40, r: 86, kraft: 1 })),
  { x: 30, y: 214, r: 48, kraft: 0.8 }, { x: 92, y: 214, r: 48, kraft: 0.8 }, { x: 222, y: 216, r: 58, kraft: 0.85 },
  { x: 66, y: 116, r: 40, kraft: 0.55 }, { x: 42, y: 438, r: 44, kraft: 0.7 },
  { x: 9.1 * T + 8, y: 33.3 * T - 12, r: 52, kraft: 0.9 }, { x: 9.1 * T, y: 23.6 * T - 14, r: 46, kraft: 0.55 },
];
