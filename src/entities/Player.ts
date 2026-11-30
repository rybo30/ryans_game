import * as Phaser from 'phaser';
import type { CharacterAppearance } from '../world/appearance';
import { DIRECTION_VECTORS, type Direction } from '../world/direction';
import { addCharacterBody, characterTextureKey } from './character';

export const PLAYER_ID = 'player';
export const PLAYER_APPEARANCE: CharacterAppearance = {
  skin: 0xf1c27d,
  hair: 0x4a2f1b,
  shirt: 0xd94f3d,
  legs: 0x2b2b3a,
};

/** The player character: a physics sprite that moves in four directions. */
export class Player extends Phaser.Physics.Arcade.Sprite {
  /** Walking speed in pixels per second. */
  static readonly SPEED = 90;

  private _facing: Direction = 'down';

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, characterTextureKey(PLAYER_ID, 'down'));
    scene.add.existing(this);
    addCharacterBody(this).setCollideWorldBounds(true);
  }

  get facing(): Direction {
    return this._facing;
  }

  /** Centre of the player's feet (their collision box). */
  get feetCenter(): Phaser.Math.Vector2 {
    return (this.body as Phaser.Physics.Arcade.Body).center;
  }

  /** Turn to face a direction without moving, e.g. when loading a save. */
  face(dir: Direction): void {
    this._facing = dir;
    this.setTexture(characterTextureKey(PLAYER_ID, dir));
  }

  /** Move in a direction, or stop if null. Call once per frame. */
  move(dir: Direction | null): void {
    if (dir === null) {
      this.setVelocity(0, 0);
      return;
    }
    const v = DIRECTION_VECTORS[dir];
    this.setVelocity(v.x * Player.SPEED, v.y * Player.SPEED);

    if (dir !== this._facing) {
      this._facing = dir;
      this.setTexture(characterTextureKey(PLAYER_ID, dir));
    }
  }
}
