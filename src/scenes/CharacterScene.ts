import * as Phaser from 'phaser';
import { GAME_FONT } from '../config/font';
import { characterTextureKey, redrawCharacterTextures } from '../entities/character';
import {
  backspace,
  cycle,
  economyOf,
  finish,
  FORM_ROWS,
  lookOf,
  moveRow,
  NAME_MAX,
  newForm,
  pickLabel,
  rowOf,
  typeKey,
  type CharacterForm,
  type FormRow,
  type MadeCharacter,
} from '../player/character';
import type { Direction } from '../world/direction';

/** What each row of the screen is called. */
const ROW_LABELS: Record<FormRow, string> = {
  name: 'Name',
  gender: 'Gender',
  skin: 'Skin',
  hair: 'Hair',
  shirt: 'Shirt',
  pants: 'Pants',
  hat: 'Hat',
  economy: 'Economy',
  done: 'Start the game',
};

const PREVIEW_ID = 'character-preview';
const PREVIEW_SCALE = 7;
/** The preview turns round, one facing at a time. */
const TURN_ORDER: readonly Direction[] = ['down', 'left', 'up', 'right'];
const TURN_EVERY_MS = 900;

const ROW_TOP = 70;
const ROW_HEIGHT = 26;
const LABEL_X = 290;
const VALUE_X = 390;

/** What the world passes in to use this screen for the rival ("Do you remember me?", Chapter 2), or for the researcher (Chapter 6). */
export interface RivalMenuData {
  /** The line across the top, when it's somebody other than the rival. */
  title?: string;
  rival: (made: MadeCharacter) => void;
}

/**
 * The character screen at the start of a new game: the player types a
 * name and picks a gender, skin, hair, shirt, pants and hat, with a large
 * preview turning round beside the list. Then the world starts with them.
 * The rules live in src/player/character.ts; this only draws and passes keys.
 *
 * In Chapter 2 the same screen, opened over the paused world, makes the
 * rival: the same choices, and the made rival goes back to the world.
 */
export class CharacterScene extends Phaser.Scene {
  private form: CharacterForm = newForm();
  private problem: string | null = null;
  private facing = 0;
  private preview!: Phaser.GameObjects.Image;
  private rows: { label: Phaser.GameObjects.Text; value: Phaser.GameObjects.Text }[] = [];
  private problemText!: Phaser.GameObjects.Text;
  /** Set when the screen makes the rival: where the made rival goes. */
  private rival: RivalMenuData['rival'] | null = null;

  constructor() {
    super('CharacterScene');
  }

  create(data?: Partial<RivalMenuData>): void {
    this.form = newForm();
    // (Someone new starts out looking different from the player's own starting look.)
    if (data?.title) this.form = { ...this.form, picks: { ...this.form.picks, hair: 2, shirt: 2, pants: 3 } };
    this.problem = null;
    this.rival = data?.rival ?? null;
    if (this.rival) this.form = { ...this.form, someoneElse: true };
    this.rows = [];
    const { width, height } = this.scale;
    // Over the world, a dark backdrop so the screen reads the same as at the start.
    if (this.rival) this.add.rectangle(0, 0, width, height, 0x0b0e14, 0.94).setOrigin(0);
    this.add.text(width / 2, 26, this.rival ? (data?.title ?? 'Do you remember me? Who are they?') : 'Who are you?', { fontFamily: GAME_FONT, fontSize: '20px', fontStyle: 'bold', color: '#f2e35c', stroke: '#000000', strokeThickness: 4 }).setOrigin(0.5);

    // The preview, on a soft panel, turning round.
    const panel = this.add.graphics();
    panel.fillStyle(0x10141c, 0.85).fillRoundedRect(70, 70, 170, 200, 10);
    panel.lineStyle(2, 0xe8f5d0).strokeRoundedRect(70, 70, 170, 200, 10);
    redrawCharacterTextures(this, PREVIEW_ID, lookOf(this.form));
    this.preview = this.add.image(155, 170, characterTextureKey(PREVIEW_ID, 'down')).setScale(PREVIEW_SCALE);
    this.time.addEvent({
      delay: TURN_EVERY_MS,
      loop: true,
      callback: () => {
        this.facing = (this.facing + 1) % TURN_ORDER.length;
        this.preview.setTexture(characterTextureKey(PREVIEW_ID, TURN_ORDER[this.facing]));
      },
    });

    this.rows = FORM_ROWS.map((row, i) => {
      const y = ROW_TOP + (row === 'done' && this.rival ? i - 1 : i) * ROW_HEIGHT + (row === 'done' ? 6 : 0);
      const style = { fontFamily: GAME_FONT, fontSize: '13px', color: '#e8f5d0', stroke: '#000000', strokeThickness: 3 };
      return { label: this.add.text(LABEL_X, y, '', style), value: this.add.text(VALUE_X, y, '', style) };
    });
    this.problemText = this.add.text(LABEL_X, ROW_TOP + FORM_ROWS.length * ROW_HEIGHT + 18, '', { fontFamily: GAME_FONT, fontSize: '11px', color: '#ff8a7a', stroke: '#000000', strokeThickness: 3 });
    this.add
      .text(width / 2, height - 14, `Up/Down choose a row  ·  Left/Right change it  ·  type ${this.rival ? 'their' : 'your'} name  ·  Enter next`, { fontFamily: GAME_FONT, fontSize: '11px', color: '#9fbf8f', stroke: '#000000', strokeThickness: 3 })
      .setOrigin(0.5);

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => this.onKey(event));
    this.redraw();
  }

  private onKey(event: KeyboardEvent): void {
    const onName = rowOf(this.form) === 'name';
    const before = this.form;
    if (event.code === 'ArrowUp' || (!onName && event.code === 'KeyW')) this.form = moveRow(this.form, -1);
    else if (event.code === 'ArrowDown' || event.code === 'Tab' || (!onName && event.code === 'KeyS')) this.form = moveRow(this.form, 1);
    else if (event.code === 'ArrowLeft' || (!onName && event.code === 'KeyA')) this.form = cycle(this.form, -1);
    else if (event.code === 'ArrowRight' || (!onName && event.code === 'KeyD')) this.form = cycle(this.form, 1);
    else if (event.code === 'Backspace') this.form = backspace(this.form);
    else if (event.code === 'Enter' || (!onName && event.code === 'Space')) {
      if (rowOf(this.form) !== 'done') this.form = moveRow(this.form, 1);
      else {
        const result = finish(this.form);
        if (result.ok) {
          if (this.rival) this.rival(result.character);
          else this.scene.start('WorldScene', { character: result.character, economy: economyOf(this.form) });
          return;
        }
        this.problem = result.problem;
        this.form = { ...this.form, row: FORM_ROWS.indexOf('name') };
      }
    } else if (event.key.length === 1) this.form = typeKey(this.form, event.key);
    else return;
    event.preventDefault();
    if (this.form.name !== before.name) this.problem = null;
    if (this.form.picks !== before.picks) redrawCharacterTextures(this, PREVIEW_ID, lookOf(this.form));
    this.preview.setTexture(characterTextureKey(PREVIEW_ID, TURN_ORDER[this.facing]));
    this.redraw();
  }

  private redraw(): void {
    const current = rowOf(this.form);
    FORM_ROWS.forEach((row, i) => {
      const chosen = row === current;
      const { label, value } = this.rows[i];
      if (row === 'economy' && this.rival) return;
      label.setText(`${chosen ? '> ' : '  '}${row === 'done' && this.rival ? "That's them" : ROW_LABELS[row]}`).setColor(chosen ? '#f2e35c' : '#e8f5d0');
      if (row === 'done') value.setText('');
      else if (row === 'name') value.setText(`   ${this.form.name}${chosen && this.form.name.length < NAME_MAX ? '_' : ''}`);
      else value.setText(chosen ? `<  ${pickLabel(this.form, row)}  >` : `   ${pickLabel(this.form, row)}`);
      value.setColor(chosen ? '#ffffff' : '#c8d8b8');
    });
    this.problemText.setColor(this.problem ? '#ff8a7a' : '#f2e35c').setText(this.problem ?? (current === 'economy' && economyOf(this.form) ? 'American pay, rent and savings. A coin is $1. It might all fall apart.' : ''));
  }
}
