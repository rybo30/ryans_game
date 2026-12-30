import type { Paper } from '../npc/newspaper';
import * as Phaser from 'phaser';
import type { GangMap } from '../npc/gangMap';
import { GAME_FONT } from '../config/font';

const BOX_MARGIN = 16;
const BOX_HEIGHT = 84;
const BOX_PADDING = 12;
const CHOICE_WIDTH = 170;
const CHOICE_ROW_HEIGHT = 18;
/** The least space a choice menu keeps above it, to the top of the screen. */
const CHOICE_SCREEN_MARGIN = 8;
const NEWS_WIDTH = 500;
const NEWS_HEIGHT = 250;
const PAPER_WIDTH = 560;
/** How long a new badge is shown. */
const BADGE_MS = 5000;
const PAPER_HEIGHT = 312;

/** How long the lines at the top of the screen take to fade out and back in. */
const TOP_LINES_FADE_MS = 200;

const BOX_FILL = 0x10141c;
/** The corner radius of the popup and panel boxes, in game pixels: softer than square. */
const BOX_RADIUS = 10;
const BOX_BORDER = 0xe8f5d0;

/** What the hint in the corner of the dialogue box says. */
export type DialogueHint = 'more' | 'end' | 'choose';

const HINT_TEXT: Readonly<Record<DialogueHint, string>> = {
  more: 'Space ▼',
  end: 'Space ✕',
  choose: '↑↓ choose · Space pick',
};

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
  /** A table row: each cell drawn at its column (see TABLE_X), in place of `text`. */
  cells?: { x: number; text: string; right: boolean; colour: string }[];
  bold?: boolean;
}

/** The spreadsheet's figures: the label, then one cell for each column. */
export interface SheetTable {
  columns: readonly string[];
  groups: readonly { title: string; rows: readonly { label: string; cells: readonly string[]; flag: boolean }[] }[];
  totals: readonly string[];
}

/** Where each column of a sheet table lines up: the label's left edge, then each figure's right edge (from the box's left). */
const TABLE_LABEL_X = 14;
const TABLE_LABEL_WIDTH = 220;
const TABLE_X = [350, 440, 530, 602];

export class UIScene extends Phaser.Scene {
  private prompt?: Phaser.GameObjects.Text;
  /** The story's current goal, under the day line (story/rockBottom.ts). */
  private objective?: Phaser.GameObjects.Text;
  /** The lines at the top of the screen (controls, day and coins, goal), with how solid each usually is. */
  private topLines: { text: Phaser.GameObjects.Text; alpha: number }[] = [];
  private topLinesHidden = false;
  private dialogueBox?: Phaser.GameObjects.Container;
  private speakerText!: Phaser.GameObjects.Text;
  private subtitleText!: Phaser.GameObjects.Text;
  private lineText!: Phaser.GameObjects.Text;
  private continueText!: Phaser.GameObjects.Text;
  private choiceMenu?: Phaser.GameObjects.Container;
  private notice?: Phaser.GameObjects.Text;
  private noticeTimer?: Phaser.Time.TimerEvent;
  /** The place banner in the bottom right corner ("Welcome to Tin Street"), and when it goes. */
  private placeText?: Phaser.GameObjects.Text;
  private placeTimer?: Phaser.Time.TimerEvent;
  private dayText?: Phaser.GameObjects.Text;
  private newsPanel?: Phaser.GameObjects.Container;
  private readonly badgeQueue: { name: string; won: string }[] = [];
  private textEntry?: Phaser.GameObjects.Container;
  /** A popup over the game (the world map, or the player's businesses), and which. */
  private popup?: { kind: 'map' | 'portfolio' | 'creatures' | 'stats' | 'gangs' | 'badges' | 'relationships'; container: Phaser.GameObjects.Container };
  /** The businesses or creatures panel's lines, and the first one shown (it scrolls when it's longer than the screen). */
  private sheet?: { kind: 'portfolio' | 'creatures' | 'stats' | 'gangs' | 'badges' | 'relationships'; title: string; footer: string; rows: SheetRow[]; start: number; more: boolean };

  constructor() {
    super('UIScene');
  }

  create(): void {
    const { width, height } = this.scale;

    // The mouse wheel scrolls the businesses or creatures panel, when it's open.
    this.input.on('wheel', (_pointer: unknown, _over: unknown, _dx: number, dy: number) => {
      if (dy !== 0) this.scrollSheet(dy > 0 ? 3 : -3);
    });

    // Two lines, so the controls fit the 640px-wide screen with a margin at each edge.
    const controls = this.add
      .text(8, 8, 'Arrows/WASD move · Space talk · Q power · N news · M map · R relationships\nB businesses · C creatures · G council · K gangs · T town stats · J badges · Esc menu', {
        fontFamily: GAME_FONT,
        fontSize: '12px',
        color: '#ffffff',
        backgroundColor: '#00000088',
        padding: { x: 4, y: 2 },
      })
      .setAlpha(0.85);

    this.dayText = this.add
      .text(8, controls.y + controls.height + 4, '', {
        fontFamily: GAME_FONT,
        fontSize: '12px',
        color: '#f2e35c',
        backgroundColor: '#00000088',
        padding: { x: 4, y: 2 },
      })
      .setAlpha(0.85);

    this.objective = this.add
      .text(8, this.dayText.y + 24, '', {
        fontFamily: GAME_FONT,
        fontSize: '12px',
        color: '#9ff59a',
        backgroundColor: '#000000aa',
        padding: { x: 4, y: 2 },
        wordWrap: { width: 380 },
      })
      .setVisible(false);

    this.topLines = [controls, this.dayText, this.objective].map((text) => ({ text, alpha: text.alpha }));
    this.topLinesHidden = false;

    this.prompt = this.add
      .text(width / 2, height - 24, '', {
        fontFamily: GAME_FONT,
        fontSize: '13px',
        color: '#ffffff',
        backgroundColor: '#000000aa',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5)
      .setVisible(false);

    this.notice = this.add
      .text(width / 2, height - 52, '', {
        fontFamily: GAME_FONT,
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
        fontFamily: GAME_FONT,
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

  /** Clears the lines at the top of the screen away while people speak, or brings them back. */
  hideTopLines(hidden: boolean): void {
    if (hidden === this.topLinesHidden || this.topLines.length === 0) return;
    this.topLinesHidden = hidden;
    for (const { text, alpha } of this.topLines) {
      this.tweens.killTweensOf(text);
      this.tweens.add({ targets: text, alpha: hidden ? 0 : alpha, duration: TOP_LINES_FADE_MS });
    }
  }

  /** Show the status line in the corner: the day, and how the player is getting on. */
  setStatus(text: string): void {
    this.dayText?.setText(text);
  }

  /** Which popup is open, if any. */
  get openPopup(): 'map' | 'portfolio' | 'creatures' | 'stats' | 'gangs' | 'badges' | 'relationships' | null {
    return this.popup?.kind ?? null;
  }

  hidePopup(): void {
    this.popup?.container.destroy();
    this.popup = undefined;
  }

  /**
   * A popup's box, title and footer, centred. The footer wraps onto more
   * lines if it must (`foot` is its text, so the contents can stop above it).
   */
  private popupFrame(width: number, height: number, title: string, footer: string): { left: number; top: number; foot: Phaser.GameObjects.Text; parts: Phaser.GameObjects.GameObject[] } {
    const left = Math.round((this.scale.width - width) / 2);
    const top = Math.round((this.scale.height - height) / 2);
    const bg = this.add.graphics();
    bg.fillStyle(BOX_FILL, 0.97).fillRoundedRect(left, top, width, height, BOX_RADIUS);
    bg.lineStyle(2, BOX_BORDER).strokeRoundedRect(left, top, width, height, BOX_RADIUS);
    const heading = this.add.text(left + 12, top + 10, title, { fontFamily: GAME_FONT, fontSize: '14px', fontStyle: 'bold', color: '#f2e35c' });
    const foot = this.add
      .text(left + width - 12, top + height - 8, footer, {
        fontFamily: GAME_FONT,
        fontSize: '11px',
        color: '#9fbf8f',
        align: 'right',
        wordWrap: { width: width - 24 },
      })
      .setOrigin(1, 1);
    return { left, top, foot, parts: [bg, heading, foot] };
  }

  /**
   * The world map, full screen: the whole world drawn one pixel a tile (a
   * texture the world scene made), scaled up to fill the window, with the
   * towns named and the player's businesses in gold. Only the businesses of
   * one colour family are drawn when `shownColour` is set. Hovering a town
   * shows its panel (`panels` lines up with `towns`). With `gangs`, it's
   * the gang view instead (see npc/gangMap.ts): turf, wars and who's who.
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
    gangs: GangMap | null = null,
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
    const frame = this.popupFrame(frameW, frameH, title, gangs ? 'G businesses  ·  hover a town  ·  M close' : 'G gangs  ·  F show one colour  ·  hover a town  ·  M close');
    const ox = frame.left + Math.round((frameW - w) / 2);
    const oy = frame.top + 30;
    const legendTop = oy + h + 10;
    const legendLeft = frame.left + 12;
    const key = items.flatMap((item) => [
      this.add
        .rectangle(legendLeft + item.x, legendTop + item.y, 8, 8, item.colour)
        .setOrigin(0, 0.5)
        .setStrokeStyle(item.shown ? 2 : 1, item.shown ? 0xffffff : 0x000000),
      this.add
        .text(legendLeft + item.x + 12, legendTop + item.y, item.name, {
          fontFamily: GAME_FONT,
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
        .text(ox + t.x * scale, oy + t.y * scale, t.name, { fontFamily: GAME_FONT, fontSize: '11px', color: '#ffffff', stroke: '#000000', strokeThickness: 3 })
        .setOrigin(0.5, 0.5),
    );
    const marks = holdings.map((p) => this.add.rectangle(ox + p.x * scale, oy + p.y * scale, 6, 6, 0xf2c94c).setStrokeStyle(1, 0x000000));
    const turf = gangs ? this.gangLayer(gangs, { ox, oy, width: w, height: h, scale, left: frame.left + 12, right: ox + w + 40, rightWidth: frame.left + frameW - (ox + w) - 52, leftWidth: ox - frame.left - 24 }) : { under: [], over: [] };
    const px = ox + player.x * scale;
    const py = oy + player.y * scale;
    const ring = this.add.circle(px, py, 7, 0xff3b30, 0.4);
    const dot = this.add.circle(px, py, 3.5, 0xff3b30).setStrokeStyle(1, 0xffffff);
    const you = this.add.text(px + 7, py - 16, 'You', { fontFamily: GAME_FONT, fontSize: '11px', fontStyle: 'bold', color: '#ff6b60', stroke: '#000000', strokeThickness: 3 });
    this.tweens.add({ targets: ring, scale: 2, alpha: 0, duration: 900, repeat: -1 });

    // The hover panel: the town nearest the pointer (within 40 screen pixels) and its businesses.
    const tip = this.add
      .text(0, 0, '', { fontFamily: GAME_FONT, fontSize: '11px', color: '#eeeeee', backgroundColor: '#000000e6', padding: { x: 6, y: 4 }, lineSpacing: 3 })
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
      .container(0, 0, [...frame.parts, image, ...turf.under, ...labels, ...dots, ...marks, ...key, ...turf.over, ring, dot, you, tip])
      .setDepth(105);
    this.popup = { kind: 'map', container };
  }

  /** The gang view's own drawing: tinted towns and turf under the names, wars over them, and the lists either side of the map. */
  private gangLayer(
    gangs: GangMap,
    at: { ox: number; oy: number; width: number; height: number; scale: number; left: number; leftWidth: number; right: number; rightWidth: number },
  ): { under: Phaser.GameObjects.GameObject[]; over: Phaser.GameObjects.GameObject[] } {
    const RED = 0xff3b30;
    const x = (n: number) => at.ox + n * at.scale;
    const y = (n: number) => at.oy + n * at.scale;
    const g = this.add.graphics();
    // The land is dimmed, so the gangs' colours stand out.
    g.fillStyle(0x0b1220, 0.6).fillRect(at.ox, at.oy, at.width, at.height);
    for (const a of gangs.areas) {
      g.fillStyle(a.colour, a.tint).fillRect(x(a.x), y(a.y), a.width * at.scale, a.height * at.scale);
      g.lineStyle(1, a.colour, 1).strokeRect(x(a.x), y(a.y), a.width * at.scale, a.height * at.scale);
    }
    for (const t of gangs.turf) g.fillStyle(0x000000).fillRect(x(t.x) - 2.5, y(t.y) - 2.5, 5, 5).fillStyle(t.colour).fillRect(x(t.x) - 1.5, y(t.y) - 1.5, 3, 3);
    g.lineStyle(1.5, RED);
    for (const r of gangs.ruins) g.lineBetween(x(r.x) - 2.5, y(r.y) - 2.5, x(r.x) + 2.5, y(r.y) + 2.5).lineBetween(x(r.x) + 2.5, y(r.y) - 2.5, x(r.x) - 2.5, y(r.y) + 2.5);

    const over: Phaser.GameObjects.GameObject[] = [];
    const lines = this.add.graphics();
    over.push(lines);
    for (const f of gangs.fights) {
      const colour = f.fighting ? RED : 0xffa726;
      if (f.from) lines.lineStyle(2, colour, 0.9).lineBetween(x(f.from.x), y(f.from.y), x(f.x), y(f.y));
      const ring = this.add.circle(x(f.x), y(f.y), 9).setStrokeStyle(2, colour);
      if (f.fighting) this.tweens.add({ targets: ring, scale: 1.7, alpha: 0.2, duration: 600, yoyo: true, repeat: -1 });
      const label = this.add
        .text(x(f.x), y(f.y) - 18, f.label, { fontFamily: GAME_FONT, fontSize: '11px', fontStyle: 'bold', color: f.fighting ? '#ff6b60' : '#ffb74d', stroke: '#000000', strokeThickness: 3 })
        .setOrigin(0.5, 0.5);
      over.push(ring, label);
    }

    const write = (left: number, top: number, width: number, text: string, color: string, bold = false) => {
      const line = this.add.text(left, top, text, { fontFamily: GAME_FONT, fontSize: '11px', color, fontStyle: bold ? 'bold' : 'normal', wordWrap: { width } });
      over.push(line);
      return top + line.height + 3;
    };
    let top = write(at.left, at.oy, at.leftWidth, gangs.gangs.length > 0 ? 'Gangs, and businesses that pay' : 'No gangs anywhere. Enjoy it.', '#f2e35c', true);
    for (const gang of gangs.gangs) {
      if (gang.colour !== 0) over.push(this.add.rectangle(at.left + 4, top + 7, 8, 8, gang.colour).setStrokeStyle(1, 0x000000));
      top = write(at.left + 14, top, at.leftWidth - 14, gang.name, '#eeeeee');
    }
    top = write(at.right, at.oy, at.rightWidth, 'Gang wars', '#f2e35c', true);
    if (gangs.wars.length === 0) top = write(at.right, top, at.rightWidth, 'None right now.', '#eeeeee');
    for (const war of gangs.wars) top = write(at.right, top, at.rightWidth, war, '#ff8a7a');
    top = write(at.right, top + 8, at.rightWidth, 'How to read it', '#f2e35c', true);
    write(at.right, top, at.rightWidth, "The stronger the colour, the tighter the gang's grip. Dots are businesses that pay. Orange rings are wars on their way. Red ones are being fought, and red crosses are the ruins.", '#eeeeee');
    return { under: [g], over };
  }

  /** The player's businesses, shares and loans: a summary line or two, then sections. */
  showPortfolio(summary: readonly string[], sections: readonly { title: string; lines: readonly string[] }[], table: SheetTable | null): void {
    this.showSheet('portfolio', 'Your businesses', 'R run · S sell · P buy buildings · L your buildings · I clean your image · B close', summary, sections, table);
  }

  /** The town statistics (T): every town's figures, as a sheet that scrolls. */
  showStats(summary: readonly string[], sections: readonly { title: string; lines: readonly string[] }[]): void {
    this.showSheet('stats', 'Town statistics', 'T close  ·  ↑↓ scroll', summary, sections);
  }

  /** The gangs (K): each one's boss, members, money and turf. `footer` says whether there are orders to give. */
  showGangs(summary: readonly string[], sections: readonly { title: string; lines: readonly string[] }[], footer: string): void {
    this.showSheet('gangs', 'Gangs', footer, summary, sections);
  }

  /** The relationships (R): who hates and likes the player, and who hates each other, and why. */
  showRelationships(summary: readonly string[], sections: readonly { title: string; lines: readonly string[] }[]): void {
    this.showSheet('relationships', 'Relationships', 'R close  ·  ↑↓ scroll', summary, sections);
  }

  /** The badges (J): what's been earned, and what there is to go for. */
  showBadges(summary: readonly string[], sections: readonly { title: string; lines: readonly string[] }[]): void {
    this.showSheet('badges', 'Badges', 'J close', summary, sections);
  }

  /** A badge just earned, in a gold box at the top of the screen. Several at once take turns. */
  announceBadge(name: string, won: string): void {
    this.badgeQueue.push({ name, won });
    if (this.badgeQueue.length === 1) this.nextBadge();
  }

  private nextBadge(): void {
    const next = this.badgeQueue[0];
    if (!next) return;
    const { width } = this.scale;
    const title = this.add.text(0, 8, `★ ${next.name} ★`, { fontFamily: GAME_FONT, fontSize: '16px', fontStyle: 'bold', color: '#2a1c00' }).setOrigin(0.5, 0);
    const text = this.add.text(0, 30, next.won, { fontFamily: GAME_FONT, fontSize: '12px', color: '#2a1c00', align: 'center', wordWrap: { width: 300 } }).setOrigin(0.5, 0);
    const w = Math.max(title.width, text.width) + 28;
    const h = 30 + text.height + 9;
    const box = this.add.graphics();
    box.fillStyle(0xf2c84b).fillRoundedRect(-w / 2, 0, w, h, BOX_RADIUS);
    box.lineStyle(2, 0x7a5200).strokeRoundedRect(-w / 2, 0, w, h, BOX_RADIUS);
    const banner = this.add.container(width / 2, -h, [box, title, text]).setDepth(120);
    this.tweens.add({ targets: banner, y: 12, duration: 350, ease: 'Back.easeOut' });
    this.time.delayedCall(BADGE_MS, () => {
      this.tweens.add({
        targets: banner,
        y: -h,
        duration: 250,
        onComplete: () => {
          banner.destroy();
          this.badgeQueue.shift();
          this.nextBadge();
        },
      });
    });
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
    kind: 'portfolio' | 'creatures' | 'stats' | 'gangs' | 'badges' | 'relationships',
    title: string,
    footer: string,
    summary: readonly string[],
    sections: readonly { title: string; lines: readonly string[] }[],
    table: SheetTable | null = null,
  ): void {
    const rows: SheetRow[] = [];
    for (const line of summary) rows.push({ text: line, style: { fontSize: '11px', color: '#ffffff', fontStyle: 'bold' }, gap: 0 });
    let gap = 4;
    if (table) {
      const cellRow = (label: string, cells: readonly string[], colour: string, bold: boolean, rowGap: number): SheetRow => ({
        text: '',
        style: { fontSize: '10px', color: colour, fontStyle: bold ? 'bold' : 'normal' },
        gap: rowGap,
        bold,
        cells: [
          { x: TABLE_LABEL_X, text: label, right: false, colour },
          ...cells.map((text, i) => ({ x: TABLE_X[i], text, right: true, colour })),
        ],
      });
      rows.push(cellRow('What you own', table.columns, '#f2e35c', true, gap));
      for (const group of table.groups) {
        rows.push({ text: group.title, style: { fontSize: '11px', color: '#f2e35c', fontStyle: 'bold' }, gap: 6 });
        for (const row of group.rows) rows.push(cellRow(row.label, row.cells, row.flag ? '#ff8a7a' : '#d8e8d0', false, 0));
      }
      rows.push(cellRow('Total', table.totals, '#ffffff', true, 4));
      gap = 8;
    }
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
    // The contents stop above the footer, which may be two lines.
    const bottom = frame.top + height - 8 - frame.foot.height - 8;
    let y = frame.top + 36;
    let shown = sheet.start;
    for (let i = sheet.start; i < sheet.rows.length; i++) {
      const row = sheet.rows[i];
      // (A section's gap above it isn't needed at the very top.)
      if (i > sheet.start) y += row.gap;
      const cells = row.cells ?? [{ x: 14, text: row.text, right: false, colour: String(row.style.color ?? '#ffffff') }];
      const texts = cells.map((cell) => {
        const wrap = cell.right ? undefined : { width: row.cells ? TABLE_LABEL_WIDTH : width - 28 };
        const t = this.add.text(frame.left + cell.x, y, cell.text, { fontFamily: GAME_FONT, wordWrap: wrap, ...row.style, color: cell.colour });
        if (cell.right) t.setOrigin(1, 0);
        return t;
      });
      const height = Math.max(...texts.map((t) => t.height));
      if (y + height > bottom) {
        texts.forEach((t) => t.destroy());
        break;
      }
      parts.push(...texts);
      y += height + 2;
      shown = i + 1;
    }
    sheet.more = shown < sheet.rows.length;
    // The scroll hint sits in the heading's row, out of the way of the footer.
    if (sheet.start > 0 || sheet.more) {
      const hint = `${sheet.start > 0 ? '▲' : ' '}${sheet.more ? '▼' : ' '} ↑↓ scroll`;
      parts.push(this.add.text(frame.left + width - 12, frame.top + 12, hint, { fontFamily: GAME_FONT, fontSize: '11px', color: '#f2e35c' }).setOrigin(1, 0));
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
    bg.fillStyle(BOX_FILL, 0.96).fillRoundedRect(left, top, NEWS_WIDTH, NEWS_HEIGHT, BOX_RADIUS);
    bg.lineStyle(2, BOX_BORDER).strokeRoundedRect(left, top, NEWS_WIDTH, NEWS_HEIGHT, BOX_RADIUS);

    const title = this.add.text(left + 12, top + 10, `Everything else · Day ${day}`, {
      fontFamily: GAME_FONT,
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#f2e35c',
    });
    const footer = this.add
      .text(left + NEWS_WIDTH - 12, top + NEWS_HEIGHT - 8, 'N close', {
        fontFamily: GAME_FONT,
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
        fontFamily: GAME_FONT,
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

  /** The local paper (npc/newspaper.ts): the big story and two smaller ones on the left, what people are saying and the small ads on the right. */
  showPaper(paper: Paper): void {
    this.hideNews();
    const { width, height } = this.scale;
    const w = PAPER_WIDTH;
    const h = PAPER_HEIGHT;
    const left = (width - w) / 2;
    const top = (height - h) / 2;
    const ink = '#2a241c';
    const parts: Phaser.GameObjects.GameObject[] = [];
    const page = this.add.graphics();
    page.fillStyle(0x000000, 0.45).fillRect(left + 4, top + 4, w, h);
    page.fillStyle(0xf1e8d2).fillRect(left, top, w, h);
    page.lineStyle(1, 0x2a241c).lineBetween(left + 12, top + 46, left + w - 12, top + 46).lineBetween(left + 12, top + 48, left + w - 12, top + 48);
    const split = left + Math.round(w * 0.62);
    page.lineBetween(split, top + 56, split, top + h - 22);
    parts.push(page);
    const write = (x: number, y: number, text: string, size: number, wrap: number, bold = false) => {
      const t = this.add.text(x, y, text, { fontFamily: GAME_FONT, fontSize: `${size}px`, fontStyle: bold ? 'bold' : '', color: ink, wordWrap: { width: wrap } });
      parts.push(t);
      return t;
    };
    write(left + w / 2, top + 7, paper.name, 20, w, true).setOrigin(0.5, 0);
    write(left + 12, top + 32, `Day ${paper.day}`, 10, 100);
    write(left + w - 12, top + 32, paper.motto, 10, w - 120).setOrigin(1, 0);

    const bottom = top + h - 20;
    /** Writes these one under another, stopping before one that wouldn't fit whole. */
    const column = (x: number, wrap: number, blocks: readonly { head?: string; size?: number; text: string }[]) => {
      let y = top + 55;
      for (const { head, size = 12, text } of blocks) {
        const mine = [...(head ? [write(x, y, head, size, wrap, true)] : [])];
        const body = write(x, y + (mine[0]?.height ?? 0), text, 11, wrap);
        if (body.y + body.height > bottom) {
          for (const t of [...mine, body]) {
            parts.splice(parts.indexOf(t), 1);
            t.destroy();
          }
          return;
        }
        y = body.y + body.height + 7;
      }
    };
    column(left + 12, split - left - 22, [{ head: paper.lead.headline, size: 17, text: paper.lead.text }, ...paper.stories.map((s) => ({ head: s.headline, size: 13, text: s.text }))]);
    column(split + 10, left + w - 22 - split, [
      ...paper.heard.map((text, i) => ({ ...(i === 0 ? { head: 'OVERHEARD' } : {}), text: `“${text}”` })),
      ...paper.ads.map((text, i) => ({ ...(i === 0 ? { head: 'SMALL ADS' } : {}), text })),
    ]);
    write(left + w - 12, top + h - 6, 'N the rest of the news · Esc close', 10, w).setOrigin(1, 1);
    this.newsPanel = this.add.container(0, 0, parts).setDepth(100);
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
    bg.fillStyle(BOX_FILL, 0.96).fillRoundedRect(left, top, boxWidth, boxHeight, BOX_RADIUS);
    bg.lineStyle(2, BOX_BORDER).strokeRoundedRect(left, top, boxWidth, boxHeight, BOX_RADIUS);
    const heading = this.add.text(left + 12, top + 10, title, { fontFamily: GAME_FONT, fontSize: '14px', fontStyle: 'bold', color: '#f2e35c' });
    const field = this.add.graphics();
    field.fillStyle(0x000000, 0.6).fillRoundedRect(left + 12, top + 34, boxWidth - 24, 22, 6);
    const typed = this.add.text(left + 18, top + 38, `the ${text}_`, { fontFamily: GAME_FONT, fontSize: '13px', color: '#ffffff' });
    const note = this.add.text(left + 12, top + 62, hint, { fontFamily: GAME_FONT, fontSize: '11px', color: '#9fbf8f', wordWrap: { width: boxWidth - 24 } });
    const footer = this.add
      .text(left + boxWidth - 12, top + boxHeight - 8, 'Enter done · Esc never mind', { fontFamily: GAME_FONT, fontSize: '11px', color: '#9fbf8f' })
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

  /** Show the story's goal under the day line, or hide it with null. */
  setObjective(text: string | null): void {
    if (!this.objective || !this.dayText) return; // Not created yet.
    if (text === null) {
      this.objective.setVisible(false);
      return;
    }
    this.objective.setY(this.dayText.y + this.dayText.height + 4);
    if (!this.objective.visible || this.objective.text !== text) this.objective.setText(text).setVisible(true);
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

  /**
   * Show a menu of options just above the dialogue box, with one highlighted.
   * When there are more options than fit between the box and the top of the
   * screen, the menu scrolls: it shows a window of them around the highlight,
   * with a hint line underneath.
   */
  showChoices(labels: readonly string[], selectedIndex: number): void {
    this.hideChoices();
    const { width, height } = this.scale;
    const dialogueTop = height - BOX_MARGIN - BOX_HEIGHT;
    // The rows that fit between the top of the screen and the box above the dialogue.
    const fitRows = Math.floor((dialogueTop - 6 - CHOICE_SCREEN_MARGIN - BOX_PADDING) / CHOICE_ROW_HEIGHT);
    // A scrolling menu gives up one row to its hint line.
    const scrolls = labels.length > fitRows;
    const capacity = scrolls ? Math.max(1, fitRows - 1) : labels.length;
    const start = scrolls ? Math.max(0, Math.min(selectedIndex - Math.floor(capacity / 2), labels.length - capacity)) : 0;
    const shown = labels.slice(start, start + capacity);
    const boxHeight = (shown.length + (scrolls ? 1 : 0)) * CHOICE_ROW_HEIGHT + BOX_PADDING;
    const top = dialogueTop - 6 - boxHeight;

    // Create the rows first so the box can grow to fit the longest one.
    const rows = shown.map((label, j) => {
      const selected = start + j === selectedIndex;
      const marker = selected ? '▶' : ' ';
      return this.add.text(0, top + BOX_PADDING / 2 + 2 + j * CHOICE_ROW_HEIGHT, `${marker} ${label}`, {
        fontFamily: GAME_FONT,
        fontSize: '13px',
        color: selected ? '#f2e35c' : '#ffffff',
      });
    });
    if (scrolls) {
      const more = `${start > 0 ? '▲' : ' '}${start + capacity < labels.length ? '▼' : ' '} ↑↓ scroll`;
      rows.push(
        this.add.text(0, top + BOX_PADDING / 2 + 2 + shown.length * CHOICE_ROW_HEIGHT, more, {
          fontFamily: GAME_FONT,
          fontSize: '11px',
          color: '#9fbf8f',
        }),
      );
    }
    const boxWidth = Math.max(CHOICE_WIDTH, ...rows.map((r) => r.width + 20));
    const left = width - BOX_MARGIN - boxWidth;
    for (const row of rows) row.setX(left + 10);

    const bg = this.add.graphics();
    bg.fillStyle(BOX_FILL, 0.94).fillRoundedRect(left, top, boxWidth, boxHeight, BOX_RADIUS);
    bg.lineStyle(2, BOX_BORDER).strokeRoundedRect(left, top, boxWidth, boxHeight, BOX_RADIUS);
    this.choiceMenu = this.add.container(0, 0, [bg, ...rows]);
  }

  hideChoices(): void {
    this.choiceMenu?.destroy();
    this.choiceMenu = undefined;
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
      fontFamily: GAME_FONT,
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#f2e35c',
    });
    this.subtitleText = this.add.text(left, top + 10, '', {
      fontFamily: GAME_FONT,
      fontSize: '11px',
      color: '#9fbf8f',
    });
    this.lineText = this.add.text(left, top + 30, '', {
      fontFamily: GAME_FONT,
      fontSize: '13px',
      color: '#ffffff',
      lineSpacing: 4,
      wordWrap: { width: boxWidth - BOX_PADDING * 2 },
    });
    this.continueText = this.add
      .text(BOX_MARGIN + boxWidth - BOX_PADDING, top + BOX_HEIGHT - 8, '', {
        fontFamily: GAME_FONT,
        fontSize: '11px',
        color: '#9fbf8f',
      })
      .setOrigin(1, 1);

    this.dialogueBox = this.add
      .container(0, 0, [bg, this.speakerText, this.subtitleText, this.lineText, this.continueText])
      .setVisible(false);
  }
}
