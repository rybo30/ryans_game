import * as Phaser from 'phaser';
import type { CharacterAppearance } from '../world/appearance';
import type { Direction } from '../world/direction';

/** Size of a character sprite in pixels. */
export const CHARACTER_WIDTH = 12;
export const CHARACTER_HEIGHT = 16;

/** Texture key for a character facing a direction, e.g. `marta-left`. */
export const characterTextureKey = (characterId: string, dir: Direction) => `${characterId}-${dir}`;

/**
 * Draws a 12x16 placeholder character, one texture per facing direction,
 * unless they already exist.
 */
export function ensureCharacterTextures(scene: Phaser.Scene, characterId: string, look: CharacterAppearance): void {
  const eyes: Record<Direction, [number, number][]> = {
    down: [[4, 5], [7, 5]],
    up: [],
    left: [[3, 5]],
    right: [[8, 5]],
  };
  for (const dir of Object.keys(eyes) as Direction[]) {
    const key = characterTextureKey(characterId, dir);
    if (scene.textures.exists(key)) continue;
    const g = scene.add.graphics();
    g.fillStyle(look.legs).fillRect(3, 13, 2, 3).fillRect(7, 13, 2, 3);
    g.fillStyle(look.shirt).fillRect(2, 8, 8, 6);
    g.fillStyle(look.skin).fillRect(3, 2, 6, 6); // head
    g.fillStyle(look.hair).fillRect(3, 1, 6, 2);
    if (dir === 'up') g.fillRect(3, 3, 6, 4); // back of head
    g.fillStyle(0x1a1a1a);
    for (const [x, y] of eyes[dir]) g.fillRect(x, y, 1, 1);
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
