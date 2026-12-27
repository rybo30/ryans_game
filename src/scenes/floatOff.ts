import type * as Phaser from 'phaser';
import type { NpcSprite } from '../entities/NpcSprite';
import { TILE_SIZE } from '../world/tiles';

/** The dead go up, with a halo on. `gone` is told once they've gone, for the scene to stop drawing them. */
export function floatOff(scene: Phaser.Scene, victim: NpcSprite, gone: () => void = () => {}): void {
  const ghost = scene.add.image(victim.x, victim.y, victim.texture.key).setAlpha(0.8).setDepth(victim.y + 4 * TILE_SIZE);
  const halo = scene.add.ellipse(victim.x, victim.y - TILE_SIZE, 9, 3).setStrokeStyle(1, 0xffe066).setDepth(ghost.depth);
  victim.setVisible(false);
  scene.tweens.add({
    targets: [ghost, halo],
    y: `-=${3 * TILE_SIZE}`,
    alpha: 0,
    duration: 2600,
    onComplete: () => {
      ghost.destroy();
      halo.destroy();
      gone();
    },
  });
}
