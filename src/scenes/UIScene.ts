import * as Phaser from 'phaser';

const BOX_MARGIN = 16;
const BOX_HEIGHT = 84;
const BOX_PADDING = 12;

/**
 * Screen-space overlay drawn above the world. Kept as its own scene so it
 * is not affected by the world camera's zoom and scrolling.
 *
 * The world scene tells it what to show; it holds no game state itself.
 */
export class UIScene extends Phaser.Scene {
  private prompt?: Phaser.GameObjects.Text;
  private dialogueBox?: Phaser.GameObjects.Container;
  private speakerText!: Phaser.GameObjects.Text;
  private subtitleText!: Phaser.GameObjects.Text;
  private lineText!: Phaser.GameObjects.Text;
  private continueText!: Phaser.GameObjects.Text;

  constructor() {
    super('UIScene');
  }

  create(): void {
    const { width, height } = this.scale;

    this.add
      .text(8, 8, 'Arrow keys / WASD to move · Space to talk', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ffffff',
        backgroundColor: '#00000088',
        padding: { x: 4, y: 2 },
      })
      .setAlpha(0.85);

    this.prompt = this.add
      .text(width / 2, height - 24, '', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#ffffff',
        backgroundColor: '#000000aa',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5)
      .setVisible(false);

    this.createDialogueBox();
  }

  /** Show a short hint like "Space  Talk to Marta", or hide it with null. */
  setPrompt(text: string | null): void {
    if (!this.prompt) return; // Not created yet.
    if (text === null) {
      this.prompt.setVisible(false);
    } else if (!this.prompt.visible || this.prompt.text !== text) {
      this.prompt.setText(text).setVisible(true);
    }
  }

  showDialogue(speaker: string, subtitle: string, line: string, hasMore: boolean): void {
    if (!this.dialogueBox) return;
    this.speakerText.setText(speaker);
    this.subtitleText.setText(subtitle).setX(this.speakerText.x + this.speakerText.width + 8);
    this.lineText.setText(line);
    this.continueText.setText(hasMore ? 'Space ▼' : 'Space ✕');
    this.dialogueBox.setVisible(true);
  }

  hideDialogue(): void {
    this.dialogueBox?.setVisible(false);
  }

  private createDialogueBox(): void {
    const { width, height } = this.scale;
    const boxWidth = width - BOX_MARGIN * 2;
    const top = height - BOX_MARGIN - BOX_HEIGHT;

    const bg = this.add.graphics();
    bg.fillStyle(0x10141c, 0.94).fillRect(BOX_MARGIN, top, boxWidth, BOX_HEIGHT);
    bg.lineStyle(2, 0xe8f5d0).strokeRect(BOX_MARGIN, top, boxWidth, BOX_HEIGHT);

    const left = BOX_MARGIN + BOX_PADDING;
    this.speakerText = this.add.text(left, top + 8, '', {
      fontFamily: 'monospace',
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#f2e35c',
    });
    this.subtitleText = this.add.text(left, top + 10, '', {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: '#9fbf8f',
    });
    this.lineText = this.add.text(left, top + 30, '', {
      fontFamily: 'monospace',
      fontSize: '13px',
      color: '#ffffff',
      lineSpacing: 4,
      wordWrap: { width: boxWidth - BOX_PADDING * 2 },
    });
    this.continueText = this.add
      .text(BOX_MARGIN + boxWidth - BOX_PADDING, top + BOX_HEIGHT - 8, '', {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#9fbf8f',
      })
      .setOrigin(1, 1);

    this.dialogueBox = this.add
      .container(0, 0, [bg, this.speakerText, this.subtitleText, this.lineText, this.continueText])
      .setVisible(false);
  }
}
