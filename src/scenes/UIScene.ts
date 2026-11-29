import * as Phaser from 'phaser';

/**
 * Screen-space overlay drawn above the world. Kept as its own scene so it
 * is not affected by the world camera's zoom and scrolling.
 */
export class UIScene extends Phaser.Scene {
  constructor() {
    super('UIScene');
  }

  create(): void {
    this.add
      .text(8, 8, 'Arrow keys / WASD to move', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ffffff',
        backgroundColor: '#00000088',
        padding: { x: 4, y: 2 },
      })
      .setAlpha(0.85);
  }
}
