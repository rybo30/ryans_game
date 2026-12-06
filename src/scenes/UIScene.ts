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
  /** Experience towards the next level, and how much that takes. */
  exp?: number;
  toNext?: number;
}

/**
 * Screen-space overlay drawn above the world. Kept as its own scene so it
 * is not affected by the world camera's zoom and scrolling.
 *
 * The world scene tells it what to show; it holds no game state itself.
 */
/** One line of a scrolling panel: its text, style, and the space above it. */
interface SheetRow {
  text: string;
  style: Phaser.Types.GameObjects.Text.TextStyle;
  gap: number;
}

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
  /** The place banner in the bottom right corner ("Welcome to Tin Street"), and when it goes. */
  private placeText?: Phaser.GameObjects.Text;
  private placeTimer?: Phaser.Time.TimerEvent;
  private dayText?: Phaser.GameObjects.Text;
  private newsPanel?: Phaser.GameObjects.Container;
  private textEntry?: Phaser.GameObjects.Container;
  /** A popup over the game (the world map, or the player's businesses), and which. */
  private popup?: { kind: 'map' | 'portfolio' | 'creatures'; container: Phaser.GameObjects.Container };
  /** The businesses or creatures panel's lines, and the first one shown (it scrolls when it's longer than the screen). */
  private sheet?: { kind: 'portfolio' | 'creatures'; title: string; footer: string; rows: SheetRow[]; start: number; more: boolean };

  constructor() {
    super('UIScene');
  }

  create(): void {
    const { width, height } = this.scale;

    // The mouse wheel scrolls the businesses or creatures panel, when it's open.
    this.input.on('wheel', (_pointer: unknown, _over: unknown, _dx: number, dy: number) => {
      if (dy !== 0) this.scrollSheet(dy > 0 ? 3 : -3);
    });

    this.add
      .text(8, 8, 'Arrows/WASD move · Space talk · Q power · N news · M map · B businesses · C creatures · Esc menu', {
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

    this.placeText = this.add
      .text(width - 12, height - 12, '', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#ffffff',
        backgroundColor: '#000000cc',
        padding: { x: 10, y: 6 },
      })
      .setOrigin(1, 1)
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

  /** The place banner in the bottom right corner, e.g. "Welcome to Tin Street", for three seconds. */
  showPlace(text: string, durationMs = 3000): void {
    if (!this.placeText) return;
    this.placeText.setText(text).setVisible(true);
    this.placeTimer?.remove();
    this.placeTimer = this.time.delayedCall(durationMs, () => this.placeText?.setVisible(false));
  }

  /** Show the status line in the corner: the day, and how the player is getting on. */
  setStatus(text: string): void {
    this.dayText?.setText(text);
  }

  /** Which popup is open, if any. */
  get openPopup(): 'map' | 'portfolio' | 'creatures' | null {
    return this.popup?.kind ?? null;
  }

  hidePopup(): void {
    this.popup?.container.destroy();
    this.popup = undefined;
  }

  /** A popup's box, title and footer, centred; returns where its contents go. */
  private popupFrame(width: number, height: number, title: string, footer: string): { left: number; top: number; parts: Phaser.GameObjects.GameObject[] } {
    const left = Math.round((this.scale.width - width) / 2);
    const top = Math.round((this.scale.height - height) / 2);
    const bg = this.add.graphics();
    bg.fillStyle(BOX_FILL, 0.97).fillRect(left, top, width, height);
    bg.lineStyle(2, BOX_BORDER).strokeRect(left, top, width, height);
    const heading = this.add.text(left + 12, top + 10, title, { fontFamily: 'monospace', fontSize: '14px', fontStyle: 'bold', color: '#f2e35c' });
    const foot = this.add
      .text(left + width - 12, top + height - 8, footer, { fontFamily: 'monospace', fontSize: '11px', color: '#9fbf8f' })
      .setOrigin(1, 1);
    return { left, top, parts: [bg, heading, foot] };
  }

  /**
   * The world map, full screen: the whole world drawn one pixel a tile (a
   * texture the world scene made), scaled up to fill the window, with the
   * towns named and the player's businesses in gold. Only the businesses of
   * one colour family are drawn when `shownColour` is set. Hovering a town
   * shows its panel (`panels` lines up with `towns`).
   */
  showMap(
    textureKey: string,
    size: { width: number; height: number },
    title: string,
    towns: readonly { x: number; y: number; name: string }[],
    player: { x: number; y: number },
    holdings: readonly { x: number; y: number }[],
    businesses: readonly { x: number; y: number; colour: number; owned: boolean }[],
    legend: readonly { colour: number; name: string }[],
    shownColour: number | null,
    panels: readonly { heading: string; lines: readonly string[] }[],
  ): void {
    this.hidePopup();
    const LEGEND_ROW = 14;
    const frameW = this.scale.width - 24;
    const frameH = this.scale.height - 24;
    // The legend: a row of swatches under the map (wrapping onto more rows if it must), the shown colour in white.
    const items: { x: number; y: number; colour: number; name: string; shown: boolean }[] = [];
    let cx = 0;
    let cy = 0;
    for (const entry of legend) {
      const itemWidth = 14 + entry.name.length * 7 + 16;
      if (cx > 0 && cx + itemWidth > frameW - 24) {
        cx = 0;
        cy += LEGEND_ROW;
      }
      items.push({ x: cx, y: cy, colour: entry.colour, name: entry.name, shown: entry.colour === shownColour });
      cx += itemWidth;
    }
    const legendRows = legend.length > 0 ? cy / LEGEND_ROW + 1 : 0;
    // The room the map has: the box, less its title, the legend and a margin. Whole-pixel scale when it fits, else
    // a fractional one, so the map never runs past the bottom of the screen.
    const room = { w: frameW - 16, h: frameH - 30 - 10 - legendRows * LEGEND_ROW - 14 };
    const fit = Math.min(room.w / size.width, room.h / size.height);
    const scale = fit >= 1 ? Math.floor(fit) : fit;
    const w = Math.floor(size.width * scale);
    const h = Math.floor(size.height * scale);
    const frame = this.popupFrame(frameW, frameH, title, 'F show one colour  ·  hover a town  ·  M close');
    const ox = frame.left + Math.round((frameW - w) / 2);
    const oy = frame.top + 30;
    const legendTop = oy + h + 10;
    const key = items.flatMap((item) => [
      this.add
        .rectangle(ox + item.x, legendTop + item.y, 8, 8, item.colour)
        .setOrigin(0, 0.5)
        .setStrokeStyle(item.shown ? 2 : 1, item.shown ? 0xffffff : 0x000000),
      this.add
        .text(ox + item.x + 12, legendTop + item.y, item.name, {
          fontFamily: 'monospace',
          fontSize: '11px',
          color: item.shown || shownColour === null ? '#eeeeee' : '#777777',
          fontStyle: item.shown ? 'bold' : 'normal',
        })
        .setOrigin(0, 0.5),
    ]);

    const dots = businesses.map((b) =>
      this.add.rectangle(ox + b.x * scale, oy + b.y * scale, 4, 4, b.colour).setStrokeStyle(b.owned ? 1 : 0, b.owned ? 0xf2c94c : 0x000000),
    );
    const image = this.add.image(ox, oy, textureKey).setOrigin(0, 0).setScale(scale);
    const labels = towns.map((t) =>
      this.add
        .text(ox + t.x * scale, oy + t.y * scale, t.name, { fontFamily: 'monospace', fontSize: '11px', color: '#ffffff', stroke: '#000000', strokeThickness: 3 })
        .setOrigin(0.5, 0.5),
    );
    const marks = holdings.map((p) => this.add.rectangle(ox + p.x * scale, oy + p.y * scale, 6, 6, 0xf2c94c).setStrokeStyle(1, 0x000000));
    const px = ox + player.x * scale;
    const py = oy + player.y * scale;
    const ring = this.add.circle(px, py, 7, 0xff3b30, 0.4);
    const dot = this.add.circle(px, py, 3.5, 0xff3b30).setStrokeStyle(1, 0xffffff);
    const you = this.add.text(px + 7, py - 16, 'You', { fontFamily: 'monospace', fontSize: '11px', fontStyle: 'bold', color: '#ff6b60', stroke: '#000000', strokeThickness: 3 });
    this.tweens.add({ targets: ring, scale: 2, alpha: 0, duration: 900, repeat: -1 });

    // The hover panel: the town nearest the pointer (within 40 screen pixels) and its businesses.
    const tip = this.add
      .text(0, 0, '', { fontFamily: 'monospace', fontSize: '11px', color: '#eeeeee', backgroundColor: '#000000e6', padding: { x: 6, y: 4 }, lineSpacing: 3 })
      .setOrigin(0, 0)
      .setDepth(1)
      .setVisible(false);
    const image2 = image.setInteractive();
    image2.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      const near = towns
        .map((t, i) => ({ i, d: Math.hypot(ox + t.x * scale - pointer.x, oy + t.y * scale - pointer.y) }))
        .sort((a, b) => a.d - b.d)[0];
      const panel = near && near.d <= 40 ? panels[near.i] : undefined;
      if (!panel) {
        tip.setVisible(false);
        return;
      }
      tip.setText([panel.heading, ...panel.lines].join('\n')).setVisible(true);
      const x = Math.min(pointer.x + 14, this.scale.width - tip.width - 8);
      const y = Math.min(pointer.y + 14, this.scale.height - tip.height - 8);
      tip.setPosition(Math.max(4, x), Math.max(4, y));
    });
    image2.on('pointerout', () => tip.setVisible(false));

    const container = this.add
      .container(0, 0, [...frame.parts, image, ...labels, ...dots, ...marks, ...key, ring, dot, you, tip])
      .setDepth(105);
    this.popup = { kind: 'map', container };
  }

  /** The player's businesses, shares and loans: a summary line or two, then sections. */
  showPortfolio(summary: readonly string[], sections: readonly { title: string; lines: readonly string[] }[]): void {
    this.showSheet('portfolio', 'Your businesses', 'R run · S sell · P buy buildings · L your buildings · I clean your image · B close', summary, sections);
  }

  /** The player's creatures: the party, the vet and store if there are any here, and what they carry. */
  showCreatures(summary: readonly string[], sections: readonly { title: string; lines: readonly string[] }[], footer: string): void {
    this.showSheet('creatures', 'Your creatures', footer, summary, sections);
  }

  /**
   * A full-screen popup of a summary line or two, then titled sections of
   * lines ("!!" marks a line in red). When it's longer than the screen it
   * scrolls (`scrollSheet`), and shown again (after a choice, say) it keeps
   * its place.
   */
  private showSheet(
    kind: 'portfolio' | 'creatures',
    title: string,
    footer: string,
    summary: readonly string[],
    sections: readonly { title: string; lines: readonly string[] }[],
  ): void {
    const rows: SheetRow[] = [];
    for (const line of summary) rows.push({ text: line, style: { fontSize: '11px', color: '#ffffff', fontStyle: 'bold' }, gap: 0 });
    let gap = 4;
    for (const section of sections) {
      rows.push({ text: section.title, style: { fontSize: '11px', color: '#f2e35c', fontStyle: 'bold' }, gap });
      for (const line of section.lines) {
        const color = line.includes('!!') ? '#ff8a7a' : line.includes('(weak)') ? '#f2c94c' : '#d8e8d0';
        rows.push({ text: `  ${line.replace('!! ', '')}`, style: { fontSize: '10px', color }, gap: 0 });
      }
      gap = 4;
    }
    const start = this.popup?.kind === kind && this.sheet ? Math.min(this.sheet.start, Math.max(0, rows.length - 1)) : 0;
    this.sheet = { kind, title, footer, rows, start, more: false };
    this.drawSheet();
  }

  /** Draws the open sheet from its first shown row, as many rows as fit. */
  private drawSheet(): void {
    const sheet = this.sheet;
    if (!sheet) return;
    this.popup?.container.destroy();
    const width = this.scale.width - 24;
    const height = this.scale.height - 24;
    const frame = this.popupFrame(width, height, sheet.title, sheet.footer);
    const parts: Phaser.GameObjects.GameObject[] = [];
    const bottom = frame.top + height - 26;
    let y = frame.top + 36;
    let shown = sheet.start;
    for (let i = sheet.start; i < sheet.rows.length; i++) {
      const row = sheet.rows[i];
      // (A section's gap above it isn't needed at the very top.)
      if (i > sheet.start) y += row.gap;
      const t = this.add.text(frame.left + 14, y, row.text, { fontFamily: 'monospace', wordWrap: { width: width - 28 }, ...row.style });
      if (y + t.height > bottom) {
        t.destroy();
        break;
      }
      parts.push(t);
      y += t.height + 2;
      shown = i + 1;
    }
    sheet.more = shown < sheet.rows.length;
    if (sheet.start > 0 || sheet.more) {
      const hint = `${sheet.start > 0 ? '▲' : ' '}${sheet.more ? '▼' : ' '} ↑↓ scroll`;
      parts.push(this.add.text(frame.left + 14, frame.top + height - 8, hint, { fontFamily: 'monospace', fontSize: '11px', color: '#f2e35c' }).setOrigin(0, 1));
    }
    const container = this.add.container(0, 0, [...frame.parts, ...parts]).setDepth(105);
    this.popup = { kind: sheet.kind, container };
  }

  /** Scrolls the open sheet (the businesses or creatures panel) by `rows` lines, down for positive. Does nothing past either end. */
  scrollSheet(rows: number): void {
    const sheet = this.sheet;
    if (!sheet || this.popup?.kind !== sheet.kind) return;
    const start = rows > 0 && !sheet.more ? sheet.start : Math.max(0, Math.min(sheet.rows.length - 1, sheet.start + rows));
    if (start === sheet.start) return;
    sheet.start = start;
    this.drawSheet();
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
    // Below the line of controls along the top, which runs under it otherwise.
    const top = 52;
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
      // Experience bar, thinner, under the health bar.
      const learnt = entry.toNext ? Math.max(0, Math.min(1, (entry.exp ?? 0) / entry.toNext)) : 0;
      bar.fillStyle(0x3a3a48).fillRect(left + 8, y + 23, barWidth, 2);
      bar.fillStyle(0x6cb4ff).fillRect(left + 8, y + 23, Math.round(barWidth * learnt), 2);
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
