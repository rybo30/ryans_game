import * as Phaser from 'phaser';
import { TILE_SIZE } from '../world/tiles';

const BUSH_EVERY = 13;

/**
 * Rings in the grass, one inside another, with little bushes growing along
 * them: the Greys have been here (story/grays.ts). Only drawn, so they can
 * be walked over. Nobody explains them until the very end.
 */
export function drawRings(scene: Phaser.Scene, centre: { x: number; y: number }, radii: readonly number[]): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x: (centre.x + 0.5) * TILE_SIZE, y: (centre.y + 0.5) * TILE_SIZE }).setDepth(0.6);
  g.fillStyle(0xd8d08a, 0.35).fillCircle(0, 0, 9).fillStyle(0x6b5a3a, 0.5).fillCircle(0, 0, 4);
  radii.forEach((tiles, ring) => {
    const r = tiles * TILE_SIZE;
    g.lineStyle(7, 0xc9c27a, 0.5).strokeCircle(0, 0, r).lineStyle(2, 0x8f8a4a, 0.5).strokeCircle(0, 0, r - 4);
    const bushes = Math.floor((2 * Math.PI * r) / BUSH_EVERY);
    for (let i = 0; i < bushes; i++) {
      const angle = ((i + (ring % 2) / 2) * 2 * Math.PI) / bushes;
      const [x, y] = [Math.cos(angle) * r, Math.sin(angle) * r];
      g.fillStyle(0x000000, 0.18).fillEllipse(x, y + 3, 9, 4).fillStyle(0x2f6b34).fillCircle(x, y, 4).fillStyle(0x4c9150).fillCircle(x - 1, y - 1.2, 2.2);
    }
  });
  return g;
}
