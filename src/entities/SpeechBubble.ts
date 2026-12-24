import * as Phaser from 'phaser';
import { GAME_FONT } from '../config/font';

/** Above everything else in the world, but below the UI scene. */
const BUBBLE_DEPTH = 100_000;

/**
 * A short line of speech floating above someone's head, following them,
 * that disappears after a while.
 */
export class SpeechBubble extends Phaser.GameObjects.Container {
  /** Every bubble up now. */
  private static readonly showing = new Set<SpeechBubble>();

  /** Whether any bubble in this scene is on screen (one far off, or by someone out of sight, doesn't count). */
  static isAnyInView(scene: Phaser.Scene): boolean {
    const view = scene.cameras.main.worldView;
    return [...SpeechBubble.showing].some((b) => b.scene === scene && Phaser.Geom.Intersects.RectangleToRectangle(view, b.getBounds()));
  }

  private readonly background: Phaser.GameObjects.Graphics;

  constructor(
    scene: Phaser.Scene,
    private readonly speaker: Phaser.GameObjects.Components.Transform,
    text: string,
    durationMs: number,
  ) {
    super(scene, speaker.x, speaker.y);
    const label = scene.add
      .text(0, 0, text, {
        fontFamily: GAME_FONT,
        fontSize: '6px',
        color: '#1d1d1d',
        wordWrap: { width: 84 },
        align: 'center',
      })
      .setResolution(4)
      .setOrigin(0.5, 1);
    const padX = 3;
    const padY = 2;
    const width = label.width + padX * 2;
    const height = label.height + padY * 2;
    this.background = scene.add.graphics();
    this.background.fillStyle(0xffffff, 0.95).fillRoundedRect(-width / 2, -height, width, height, 3);
    this.background.lineStyle(1, 0x1d1d1d, 1).strokeRoundedRect(-width / 2, -height, width, height, 3);
    // A little tail pointing down at the speaker.
    this.background.fillStyle(0xffffff, 0.95).fillTriangle(-3, 0, 3, 0, 0, 3);
    label.setPosition(0, -padY);
    this.add([this.background, label]);
    this.setDepth(BUBBLE_DEPTH);
    scene.add.existing(this);
    this.follow();
    // Containers aren't updated by the scene, so follow the speaker each frame ourselves.
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.follow, this);
    SpeechBubble.showing.add(this);
    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      SpeechBubble.showing.delete(this);
      scene.events.off(Phaser.Scenes.Events.UPDATE, this.follow, this);
    });
    scene.time.delayedCall(durationMs, () => this.destroy());
  }

  /** Keeps the bubble just above the speaker's head. */
  follow(): void {
    this.setPosition(Math.round(this.speaker.x), Math.round(this.speaker.y - 10));
  }
}
