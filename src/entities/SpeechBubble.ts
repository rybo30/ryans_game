import * as Phaser from 'phaser';
import { GAME_FONT } from '../config/font';
import { TILE_SIZE } from '../world/tiles';
import { isNearView, placeBubble } from './bubblePlacement';

/** Above everything else in the world, but below the UI scene. */
const BUBBLE_DEPTH = 100_000;
/** Someone this far off screen, in pixels, still has their words brought onto it. Further off, they aren't for the player. */
const NEARLY_ON_SCREEN = 2 * TILE_SIZE;

/**
 * A short line of speech floating above someone's head, following them,
 * that disappears after a while. It stays wholly on screen, wherever they
 * stand (see bubblePlacement.ts).
 */
export class SpeechBubble extends Phaser.GameObjects.Container {
  /** Every bubble up now. */
  private static readonly showing = new Set<SpeechBubble>();

  /** Whether any bubble in this scene is on screen (one far off, or by someone out of sight, doesn't count). */
  static isAnyInView(scene: Phaser.Scene): boolean {
    const view = scene.cameras.main.worldView;
    return [...SpeechBubble.showing].some((b) => b.scene === scene && Phaser.Geom.Intersects.RectangleToRectangle(view, b.getBounds()));
  }

  /** Everyone in this scene stops talking at once. */
  static clearAll(scene: Phaser.Scene): void {
    for (const bubble of [...SpeechBubble.showing]) if (bubble.scene === scene) bubble.destroy();
  }

  private readonly background: Phaser.GameObjects.Graphics;
  private readonly size: { width: number; height: number };
  /** How the tail was last drawn, so it's only drawn again when it moves. */
  private tail = '';

  constructor(
    scene: Phaser.Scene,
    private readonly speaker: Phaser.GameObjects.Components.Transform,
    text: string,
    durationMs: number,
    /** For the story's lines: on screen even if the speaker is far off it. */
    private readonly alwaysOnScreen = false,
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
    this.size = { width, height };
    this.background = scene.add.graphics();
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

  /** Keeps the bubble by the speaker's head, and on screen. */
  follow(): void {
    // (Its time can run out during the very frame it's asked to move.)
    if (!this.scene) return;
    const { speaker } = this;
    const view = this.scene.cameras.main.worldView;
    if (!this.alwaysOnScreen && !isNearView(speaker, view, NEARLY_ON_SCREEN)) {
      this.setPosition(Math.round(speaker.x), Math.round(speaker.y - 10));
      this.drawBox(0, false);
      return;
    }
    const place = placeBubble(speaker, this.size, view);
    this.setPosition(Math.round(place.x), Math.round(place.y));
    this.drawBox(Math.round(place.tailX), place.under);
  }

  /** The white box, with a little tail pointing at the speaker: down, or up when the bubble is under them. */
  private drawBox(tailX: number, under: boolean): void {
    const tail = `${tailX},${under}`;
    if (tail === this.tail) return;
    this.tail = tail;
    const { width, height } = this.size;
    this.background.clear();
    this.background.fillStyle(0xffffff, 0.95).fillRoundedRect(-width / 2, -height, width, height, 3);
    this.background.lineStyle(1, 0x1d1d1d, 1).strokeRoundedRect(-width / 2, -height, width, height, 3);
    const [base, tip] = under ? [-height, -height - 3] : [0, 3];
    this.background.fillStyle(0xffffff, 0.95).fillTriangle(tailX - 3, base, tailX + 3, base, tailX, tip);
  }
}
