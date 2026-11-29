import * as Phaser from 'phaser';
import type { Direction } from '../world/direction';

/** Size of a character sprite in pixels. */
export const CHARACTER_WIDTH = 12;
export const CHARACTER_HEIGHT = 16;

/** Texture key for a character facing a direction, e.g. `marta-left`. */
export const characterTextureKey = (characterId: string, dir: Direction) => `${characterId}-${dir}`;

/**
 * Give a character sprite a physics body covering only its feet, so the
 * head can overlap things above it, which reads naturally top-down.
 */
export function addCharacterBody(sprite: Phaser.Physics.Arcade.Sprite): Phaser.Physics.Arcade.Body {
  sprite.scene.physics.add.existing(sprite);
  const body = sprite.body as Phaser.Physics.Arcade.Body;
  body.setSize(10, 6).setOffset(1, 10);
  return body;
}
