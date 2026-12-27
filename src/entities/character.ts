import * as Phaser from 'phaser';
import type { CharacterAppearance } from '../world/appearance';
import type { Direction } from '../world/direction';
import { CHARACTER_HEIGHT, CHARACTER_WIDTH, characterArt } from './characterArt';

/** Texture key for a character facing a direction, e.g. `marta-left`. */
export const characterTextureKey = (characterId: string, dir: Direction) => `${characterId}-${dir}`;

/**
 * Draws a 12x16 placeholder character, one texture per facing direction,
 * unless they already exist.
 */
export function ensureCharacterTextures(scene: Phaser.Scene, characterId: string, look: CharacterAppearance): void {
  for (const dir of ['down', 'up', 'left', 'right'] as const) {
    const key = characterTextureKey(characterId, dir);
    if (scene.textures.exists(key)) continue;
    const g = scene.add.graphics();
    for (const { x, y, width, height, colour } of characterArt(look, dir)) g.fillStyle(colour).fillRect(x, y, width, height);
    g.generateTexture(key, CHARACTER_WIDTH, CHARACTER_HEIGHT);
    g.destroy();
  }
}

/** Redraws a character's textures, for when their look changes (say, a new job's clothes). */
export function redrawCharacterTextures(scene: Phaser.Scene, characterId: string, look: CharacterAppearance): void {
  for (const dir of ['down', 'up', 'left', 'right'] as Direction[]) {
    const key = characterTextureKey(characterId, dir);
    if (scene.textures.exists(key)) scene.textures.remove(key);
  }
  ensureCharacterTextures(scene, characterId, look);
}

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
