// Maße der gemalten Bilder: gemeinsam für das Malen (Node) und das Anzeigen (Browser). Ohne Abhängigkeiten.

/** Bildpunkte je Welteinheit, so fein wie die Karte höchstens zeichnet (WeltSzene FEINHEIT). */
export const FEIN = 3;
/** Kantenlänge eines Bodenstücks in Kacheln und Welteinheiten. */
export const STUECK = 16;
export const STUECK_E = STUECK * 16;
/** Übersichtskarte: Bildpunkte je Welteinheit. */
export const FEIN_UEBERSICHT = 0.6;

/** Figur: Bildfeld in Einheiten, der Fußpunkt liegt FUSS über dem unteren Rand. */
export const FIGUR = { w: 24, h: 40, fuss: 4, spalten: 3, zeilen: 4 };

/** Bildfeld eines Hauses um seinen Grundriss (h.x, h.y, h.w in Kacheln; Grundlinie = Unterkante des Grundrisses). */
export const HAUS_RAND = 26;
export const HAUS_UNTEN = 12;
export const hausHoehe = (h) => (h.ortArt === 'kirche' ? 164 : 118);
export const hausFeld = (h) => ({ x: h.x * 16 - HAUS_RAND, y: (h.y + 4) * 16 - hausHoehe(h), w: h.w * 16 + 2 * HAUS_RAND, h: hausHoehe(h) + HAUS_UNTEN });
/** Mitte eines Fensters über der Grundlinie, wo nachts das Licht herkommt. */
export const FENSTER_HOCH = 21;

/** Kleinkram auf einem Bogen: [Breite, Höhe] in Einheiten, Fußpunkt unten in der Mitte (4 über dem Rand). */
export const DINGE = {
  baum0: [76, 92], baum1: [76, 92], baum2: [76, 92], baum3: [76, 92], tanne0: [52, 92], tanne1: [52, 92], tanne2: [52, 92], weide0: [76, 80], weide1: [76, 80],
  lampe: [24, 58], lampe_an: [24, 58], galgen: [66, 96], stand: [66, 64], grab_kreuz: [26, 34], grab_brett: [26, 34], tuch: [26, 34], bretter: [22, 22], tuerbretter: [26, 34], fackel: [12, 24], rauch: [28, 28], frischfleck: [40, 20],
};
export const DING_FUSS = 4;
/** Platz jedes Dings auf dem Bogen (Einheiten), der Reihe nach in Zeilen gepackt. */
export const DING_PLATZ = (() => {
  const out = {};
  let [x, y, hoch] = [0, 0, 0];
  for (const [n, [w, h]] of Object.entries(DINGE)) {
    if (x + w > 480) { x = 0; y += hoch + 2; hoch = 0; }
    out[n] = { x, y, w, h };
    x += w + 2;
    hoch = Math.max(hoch, h);
  }
  out.bogen = { w: 480, h: y + hoch };
  return out;
})();
/** Welche Sorte Baum auf einer Kachel steht. */
export const baumSorte = (zufall, moor) => (moor ? ['baum0', 'weide0', 'baum2', 'weide1', 'baum3'] : ['tanne0', 'baum0', 'tanne1', 'baum1', 'tanne2', 'weide0', 'baum3', 'tanne0'])[Math.floor(zufall * (moor ? 5 : 8))];
