import * as Phaser from 'phaser';

/**
 * Placeholder scene proving the project builds and renders.
 * Will be replaced by the first world scene in Phase 1.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create(): void {
    const { width, height } = this.scale;

    this.add
      .text(width / 2, height / 2 - 12, 'ryans_game', {
        fontFamily: 'monospace',
        fontSize: '32px',
        color: '#e8f5d0',
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height / 2 + 24, `Phaser ${Phaser.VERSION} is running`, {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#9fbf8f',
      })
      .setOrigin(0.5);
  }
}
