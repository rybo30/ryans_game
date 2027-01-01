import * as Phaser from 'phaser';

/** The colour of each hybrid's glow. */
const GLOW_COLORS: Readonly<Record<string, number>> = {
  bearnacle: 0xff9a3d,
  crocamel: 0x5dffa0,
  coop: 0xff5a7a,
  jaggededge: 0x4de8ff,
  tigron: 0xb06bff,
  stingwolf: 0xff3b2f,
  'little-grey': 0x9dffd0,
};

/**
 * A hybrid's mystical glow: soft light that breathes, with wisps drifting up
 * from it. `size` is how many pixels across the creature is drawn. Goes
 * behind the creature. Destroying it stops everything.
 */
export function createHybridGlow(scene: Phaser.Scene, x: number, y: number, size: number, speciesId: string): Phaser.GameObjects.Container {
  const color = GLOW_COLORS[speciesId] ?? 0xffffff;
  const light = scene.add.graphics();
  for (let i = 8; i >= 1; i--) light.fillStyle(color, 0.09).fillCircle(0, 0, size * (0.32 + i * 0.055));
  light.lineStyle(Math.max(1, size / 40), 0xffffff, 0.35).strokeCircle(0, 0, size * 0.62);
  const wisps = Array.from({ length: 9 }, (_, i) => {
    const angle = (i / 9) * Math.PI * 2;
    const wisp = scene.add.circle(Math.cos(angle) * size * 0.55, size * 0.45 * Math.sin(angle) + size * 0.2, Math.max(1, size / 26), i % 3 === 0 ? 0xffffff : color, 0.95);
    scene.tweens.add({ targets: wisp, y: wisp.y - size * 0.7, x: wisp.x + (i % 2 ? 1 : -1) * size * 0.1, alpha: 0, duration: 1300 + i * 130, delay: i * 210, repeat: -1, ease: 'Sine.out' });
    return wisp;
  });
  scene.tweens.add({ targets: light, scale: 1.14, alpha: 0.7, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  const glow = scene.add.container(x, y, [light, ...wisps]);
  glow.once(Phaser.GameObjects.Events.DESTROY, () => scene.tweens.killTweensOf([light, ...wisps]));
  return glow;
}
