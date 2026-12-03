import * as Phaser from 'phaser';

const BOX_MARGIN = 16;
const BOX_HEIGHT = 84;
const BOX_PADDING = 12;
const CHOICE_WIDTH = 170;
const CHOICE_ROW_HEIGHT = 18;
const PANEL_WIDTH = 150;
const NEWS_WIDTH = 500;
const NEWS_HEIGHT = 250;

const BOX_FILL = 0x10141c;
const BOX_BORDER = 0xe8f5d0;

/** What the hint in the corner of the dialogue box says. */
export type DialogueHint = 'more' | 'end' | 'choose';

const HINT_TEXT: Readonly<Record<DialogueHint, string>> = {
  more: 'Space ▼',
  end: 'Space ✕',
  choose: '↑↓ choose · Space pick',
};

/** One creature as shown in the party panel. */
export interface PartyEntry {
  name: string;
  level: number;
  health: number;
}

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
  private choiceMenu?: Phaser.GameObjects.Container;
  private partyPanel?: Phaser.GameObjects.Container;
  private notice?: Phaser.GameObjects.Text;
  private noticeTimer?: Phaser.Time.TimerEvent;
  private dayText?: Phaser.GameObjects.Text;
  private newsPanel?: Phaser.GameObjects.Container;
  private textEntry?: Phaser.GameObjects.Container;

  constructor() {
    super('UIScene');
  }

  create(): void {
    const { width, height } = this.scale;

    this.add
      .text(8, 8, 'Arrows/WASD move · Space walk up to someone · Q power · N news · Esc menu', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ffffff',
        backgroundColor: '#00000088',
        padding: { x: 4, y: 2 },
      })
      .setAlpha(0.85);

    this.dayText = this.add
      .text(8, 28, '', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#f2e35c',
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

    this.notice = this.add
      .text(width / 2, height - 52, '', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#f2e35c',
        backgroundColor: '#000000cc',
        padding: { x: 8, y: 4 },
        align: 'center',
        wordWrap: { width: width - 80 },
      })
      .setOrigin(0.5)
      .setVisible(false);

    this.createDialogueBox();
  }

  /** Briefly show a message, e.g. a warning, above the prompt. */
  showNotice(text: string, durationMs = 3000): void {
    if (!this.notice) return;
    this.notice.setText(text).setVisible(true);
    this.noticeTimer?.remove();
    this.noticeTimer = this.time.delayedCall(durationMs, () => this.notice?.setVisible(false));
  }

  /** Show the status line in the corner: the day, and how the player is getting on. */
  setStatus(text: string): void {
    this.dayText?.setText(text);
  }

  get isNewsOpen(): boolean {
    return this.newsPanel !== undefined;
  }

  /**
   * Show the town news panel: a list of recent world happenings, newest
   * first. Entries that don't fit are left off the bottom.
   */
  showNews(day: number, entries: readonly string[]): void {
    this.hideNews();
    const { width, height } = this.scale;
    const left = (width - NEWS_WIDTH) / 2;
    const top = (height - NEWS_HEIGHT) / 2;

    const bg = this.add.graphics();
    bg.fillStyle(BOX_FILL, 0.96).fillRect(left, top, NEWS_WIDTH, NEWS_HEIGHT);
    bg.lineStyle(2, BOX_BORDER).strokeRect(left, top, NEWS_WIDTH, NEWS_HEIGHT);

    const title = this.add.text(left + 12, top + 10, `Town news · Day ${day}`, {
      fontFamily: 'monospace',
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#f2e35c',
    });
    const footer = this.add
      .text(left + NEWS_WIDTH - 12, top + NEWS_HEIGHT - 8, 'N close', {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#9fbf8f',
      })
      .setOrigin(1, 1);

    const rows: Phaser.GameObjects.Text[] = [];
    const bottom = top + NEWS_HEIGHT - 26;
    let y = top + 36;
    const lines = entries.length > 0 ? entries : ['Nothing has happened yet. Check back after a day has passed.'];
    for (const entry of lines) {
      const row = this.add.text(left + 12, y, entry, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ffffff',
        lineSpacing: 2,
        wordWrap: { width: NEWS_WIDTH - 24 },
      });
      if (y + row.height > bottom) {
        row.destroy();
        break;
      }
      rows.push(row);
      y += row.height + 6;
    }

    // Above the party panel, which is rebuilt whenever the party changes.
    this.newsPanel = this.add.container(0, 0, [bg, title, footer, ...rows]).setDepth(100);
  }

  /**
   * A box for typing a short name (say, a new gang's): the title, what's
   * been typed so far with a cursor, and a hint underneath (or what's wrong
   * with the name). The world scene sends it the keys.
   */
  showTextEntry(title: string, text: string, hint: string): void {
    this.hideTextEntry();
    const { width, height } = this.scale;
    const boxWidth = 360;
    const boxHeight = 104;
    const left = (width - boxWidth) / 2;
    const top = (height - boxHeight) / 2 - 30;
    const bg = this.add.graphics();
    bg.fillStyle(BOX_FILL, 0.96).fillRect(left, top, boxWidth, boxHeight);
    bg.lineStyle(2, BOX_BORDER).strokeRect(left, top, boxWidth, boxHeight);
    const heading = this.add.text(left + 12, top + 10, title, { fontFamily: 'monospace', fontSize: '14px', fontStyle: 'bold', color: '#f2e35c' });
    const field = this.add.graphics();
    field.fillStyle(0x000000, 0.6).fillRect(left + 12, top + 34, boxWidth - 24, 22);
    const typed = this.add.text(left + 18, top + 38, `the ${text}_`, { fontFamily: 'monospace', fontSize: '13px', color: '#ffffff' });
    const note = this.add.text(left + 12, top + 62, hint, { fontFamily: 'monospace', fontSize: '11px', color: '#9fbf8f', wordWrap: { width: boxWidth - 24 } });
    const footer = this.add
      .text(left + boxWidth - 12, top + boxHeight - 8, 'Enter done · Esc never mind', { fontFamily: 'monospace', fontSize: '11px', color: '#9fbf8f' })
      .setOrigin(1, 1);
    this.textEntry = this.add.container(0, 0, [bg, heading, field, typed, note, footer]).setDepth(110);
  }

  hideTextEntry(): void {
    this.textEntry?.destroy();
    this.textEntry = undefined;
  }

  hideNews(): void {
    this.newsPanel?.destroy();
    this.newsPanel = undefined;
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

  showDialogue(speaker: string, subtitle: string, line: string, hint: DialogueHint): void {
    if (!this.dialogueBox) return;
    this.speakerText.setText(speaker);
    this.subtitleText.setText(subtitle).setX(this.speakerText.x + this.speakerText.width + 8);
    this.lineText.setText(line);
    this.continueText.setText(HINT_TEXT[hint]);
    this.dialogueBox.setVisible(true);
  }

  hideDialogue(): void {
    this.dialogueBox?.setVisible(false);
    this.hideChoices();
  }

  /** Show a menu of options just above the dialogue box, with one highlighted. */
  showChoices(labels: readonly string[], selectedIndex: number): void {
    this.hideChoices();
    const { width, height } = this.scale;
    const boxHeight = labels.length * CHOICE_ROW_HEIGHT + BOX_PADDING;
    const top = height - BOX_MARGIN - BOX_HEIGHT - 6 - boxHeight;

    // Create the rows first so the box can grow to fit the longest one.
    const rows = labels.map((label, i) => {
      const selected = i === selectedIndex;
      const marker = selected ? '▶' : ' ';
      return this.add.text(0, top + BOX_PADDING / 2 + 2 + i * CHOICE_ROW_HEIGHT, `${marker} ${label}`, {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: selected ? '#f2e35c' : '#ffffff',
      });
    });
    const boxWidth = Math.max(CHOICE_WIDTH, ...rows.map((r) => r.width + 20));
    const left = width - BOX_MARGIN - boxWidth;
    for (const row of rows) row.setX(left + 10);

    const bg = this.add.graphics();
    bg.fillStyle(BOX_FILL, 0.94).fillRect(left, top, boxWidth, boxHeight);
    bg.lineStyle(2, BOX_BORDER).strokeRect(left, top, boxWidth, boxHeight);
    this.choiceMenu = this.add.container(0, 0, [bg, ...rows]);
  }

  hideChoices(): void {
    this.choiceMenu?.destroy();
    this.choiceMenu = undefined;
  }

  /** Show the player's creatures in the top-right corner. Hidden while the party is empty. */
  setParty(entries: readonly PartyEntry[]): void {
    this.partyPanel?.destroy();
    this.partyPanel = undefined;
    if (entries.length === 0) return;

    const { width } = this.scale;
    const left = width - 8 - PANEL_WIDTH;
    const top = 8;
    const panelHeight = 24 + entries.length * 30;

    const bg = this.add.graphics();
    bg.fillStyle(BOX_FILL, 0.85).fillRect(left, top, PANEL_WIDTH, panelHeight);
    bg.lineStyle(1, BOX_BORDER, 0.8).strokeRect(left, top, PANEL_WIDTH, panelHeight);

    const title = this.add.text(left + 8, top + 5, 'Party', {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: '#9fbf8f',
    });

    const rows = entries.flatMap((entry, i) => {
      const y = top + 22 + i * 30;
      const name = this.add.text(left + 8, y, entry.name, {
        fontFamily: 'monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffffff',
      });
      const stats = this.add
        .text(left + PANEL_WIDTH - 8, y + 1, `Lv ${entry.level}  HP ${entry.health}/${entry.level}`, {
          fontFamily: 'monospace',
          fontSize: '11px',
          color: '#f2e35c',
        })
        .setOrigin(1, 0);
      // Health bar. Level is max health.
      const barWidth = PANEL_WIDTH - 16;
      const fraction = entry.level > 0 ? Math.max(0, Math.min(1, entry.health / entry.level)) : 0;
      const bar = this.add.graphics();
      bar.fillStyle(0x3a3a48).fillRect(left + 8, y + 18, barWidth, 4);
      bar.fillStyle(0x5cd65c).fillRect(left + 8, y + 18, Math.round(barWidth * fraction), 4);
      return [name, stats, bar];
    });

    this.partyPanel = this.add.container(0, 0, [bg, title, ...rows]);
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
