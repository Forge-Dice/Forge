// Übernommen aus Nebelakten (src/world/Lighting.js). Geändert: Die Dunkelheit wird mit dem Bild multipliziert statt
// darübergelegt, damit die gemalten Farben nachts nicht grau werden.
import Phaser from 'phaser';

// Nachtbeleuchtung: eine bildschirmgroße Dunkelheits-Textur, aus der jede Lichtquelle
// ein weiches Loch "radiert". Darunter liegen additive Farbschimmer (warmes Gaslicht),
// sodass Nebel und Pflaster um die Laternen herum aufglühen.
// Dynamisch (world/lichtPlan.js, setLage): Dunkelheit und Farbe folgen Tageszeit, Dämmerung und Wetter; Fensterlicht
// (nacht: 1) erlischt am Tag; Zauber leuchten kurz auf (puls); Gewitterblitze hellen die Nacht auf.

export const DEPTH = { glow: 2000, fog: 2100, dark: 2200, vision: 2300 };

const NEUTRAL = { alpha: 0.88, color: 0x070914, grad: 1, radius: 1, kraft: 1, schimmer: 1, flackern: true, blitz: false, statisch: false };

export class Lighting {
  constructor(scene, { width, height }) {
    this.scene = scene;
    this.lights = [];
    this.nightColor = 0x070914;
    this.nightAlpha = 0.88;
    this.lage = NEUTRAL;
    this.blitz = 0; // 0..1, von außen gesetzt (Gewitterblitz)
    this.darkness = scene.add.renderTexture(0, 0, width, height).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH.dark).setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.brush = scene.make.image({ key: 'light', add: false }).setOrigin(0.5);
    this.statischGefuellt = null;
  }

  /** Lichtlage aus lichtPlan.lichtLage übernehmen (Dunkelheit, Farbe, Faktoren). */
  setLage(lage) {
    this.lage = lage ?? NEUTRAL;
    this.nightAlpha = this.lage.alpha;
    this.nightColor = this.lage.color;
  }

  /**
   * @param {object} opts x, y, radius, intensity (0..1), color (Glanzfarbe), glowAlpha,
   *   flicker (0..1), follow (GameObject mit x/y), offsetX/Y, active () => bool,
   *   nacht (0..1: wie sehr das Licht nur nachts brennt, z. B. Fenster), until/fade (ms: kurzes Licht, siehe puls)
   */
  add(opts) {
    const light = {
      radius: 60, intensity: 1, color: 0xffc070, glowAlpha: 0.22, flicker: 0, nacht: 0,
      offsetX: 0, offsetY: 0, active: () => true, seed: Math.random() * 1000, ...opts,
    };
    light.glow = this.scene.add.image(light.x ?? 0, light.y ?? 0, 'glow')
      .setBlendMode(Phaser.BlendModes.ADD).setTint(light.color).setDepth(DEPTH.glow);
    this.lights.push(light);
    return light;
  }

  /** Kurzes Licht (Zauber, Funkenflug): leuchtet auf und verlischt nach ms von selbst. */
  puls(opts, ms = 800) {
    if (this.lage.statisch) return null;
    const now = this.scene.time?.now ?? 0;
    const max = this.lage.flackern ? 6 : 2; // sparsam: höchstens zwei gleichzeitig
    const kurz = this.lights.filter((l) => l.until);
    if (kurz.length >= max) this.remove(kurz[0]);
    return this.add({ ...opts, until: now + ms, fade: ms });
  }

  /** Nimmt ein Licht wieder heraus (z. B. die Laterne eines Passanten, der die Karte verlässt). */
  remove(light) {
    const i = this.lights.indexOf(light);
    if (i >= 0) this.lights.splice(i, 1);
    light?.glow?.destroy();
  }

  update(time) {
    const cam = this.scene.cameras.main;
    const view = cam.worldView;
    const L = this.lage;
    if (L.statisch) { this.updateStatisch(); return; }
    this.statischGefuellt = null;
    const alpha = L.blitz && this.blitz > 0 ? this.nightAlpha * (1 - 0.55 * this.blitz) : this.nightAlpha;
    // Ohne Dunkelheit (heller Tag, nightAlpha 0) muss die bildschirmgroße Textur weder neu gefüllt noch gezeichnet werden
    const dark = alpha > 0.005;
    if (this.darkness.visible !== dark) this.darkness.setVisible(dark);
    if (dark) {
      this.darkness.clear();
      this.darkness.fill(this.nightColor, alpha);
    }
    // Alle Lichtlöcher in einem Durchgang radieren (früher je Licht ein eigener Zeichendurchgang mit Framebuffer-Wechsel)
    let batch = false;
    for (let i = this.lights.length - 1; i >= 0; i--) {
      const l = this.lights[i];
      let k = 1;
      if (l.until) {
        const rest = l.until - time;
        if (rest <= 0) { this.remove(l); continue; }
        k = Math.min(1, rest / l.fade * 1.6); // erst voll, dann verlöschen
      }
      if (l.follow) { l.x = l.follow.x + l.offsetX; l.y = l.follow.y + l.offsetY; }
      if (l.nacht) k *= 1 - l.nacht * (1 - L.grad); // Fensterlicht: am Tag aus, in der Dämmerung gehen die Lichter an
      const r = l.radius * L.radius;
      // Außerhalb des Bildes: weder Schimmer noch Loch (spart je Licht das Setzen von Lage, Größe und Deckkraft)
      const off = l.x + r * 1.3 < view.x || l.x - r * 1.3 > view.right || l.y + r * 1.3 < view.y || l.y - r * 1.3 > view.bottom;
      const on = k > 0.02 && !off && l.active();
      if (l.glow.visible !== on) l.glow.setVisible(on);
      if (!on) continue;
      const f = l.flicker && L.flackern
        ? 1 - l.flicker * (0.5 + 0.5 * Math.sin(time * 0.011 + l.seed) * Math.sin(time * 0.0037 + l.seed * 3))
        : 1;
      const rr = r * (0.96 + 0.04 * f);
      l.glow.setPosition(l.x, l.y).setScale((rr * 1.3) / 32).setAlpha(Math.min(1, l.glowAlpha * f * L.schimmer * k));
      if (!dark) continue;
      if (!batch) { batch = true; this.darkness._eraseMode = true; this.darkness.beginDraw(); }
      this.brush.setScale((rr * 2) / 128).setAlpha(Math.min(1, l.intensity * f * L.kraft * k));
      this.darkness.batchDraw(this.brush, l.x - view.x, l.y - view.y);
    }
    if (batch) { this.darkness.endDraw(true); this.darkness._eraseMode = false; }
  }

  /** Stufe „aus“: keine Lichtkreise, keine Schimmer; die Dunkelheit wird nur neu gefüllt, wenn sich Stärke oder Farbe ändern. */
  updateStatisch() {
    const key = `${this.nightColor}:${this.nightAlpha}`;
    if (this.statischGefuellt !== key) {
      this.statischGefuellt = key;
      const dark = this.nightAlpha > 0.005;
      this.darkness.setVisible(dark);
      this.darkness.clear();
      if (dark) this.darkness.fill(this.nightColor, this.nightAlpha);
      for (const l of this.lights) if (l.glow.visible) l.glow.setVisible(false);
    }
    for (let i = this.lights.length - 1; i >= 0; i--) {
      const l = this.lights[i];
      if (l.until) { this.remove(l); continue; }
      if (l.glow.visible) l.glow.setVisible(false); // neu hinzugekommene Lichter (Passanten) bleiben unsichtbar
    }
  }
}
