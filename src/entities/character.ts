import * as Phaser from 'phaser';
import type { CharacterAppearance, HatStyle } from '../world/appearance';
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
    if (look.hat) drawHat(g, look.hat, dir);
    g.generateTexture(key, CHARACTER_WIDTH, CHARACTER_HEIGHT);
    g.destroy();
  }
}

/**
 * A hat over the top of the head (the head is x 3 to 8, y 2 to 7; the hair
 * y 1 to 2). Each style has its own colours. A cap's peak points the way
 * the character faces.
 */
function drawHat(g: Phaser.GameObjects.Graphics, hat: HatStyle, dir: Direction): void {
  switch (hat) {
    case 'cap':
      g.fillStyle(0x2f5fa8).fillRect(3, 0, 6, 2);
      g.fillStyle(0x24497f);
      if (dir === 'down') g.fillRect(3, 2, 6, 1);
      else if (dir === 'left') g.fillRect(1, 1, 3, 1);
      else if (dir === 'right') g.fillRect(8, 1, 3, 1);
      return;
    case 'beanie':
      g.fillStyle(0x3a7d44).fillRect(3, 0, 6, 2);
      g.fillStyle(0x2c6034).fillRect(3, 2, 6, 1);
      g.fillStyle(0xf2f2f2).fillRect(5, 0, 2, 1);
      return;
    case 'top-hat':
      g.fillStyle(0x1e1e1e).fillRect(4, 0, 4, 2).fillRect(2, 2, 8, 1);
      g.fillStyle(0x9e2a2a).fillRect(4, 1, 4, 1);
      return;
    case 'straw-hat':
      g.fillStyle(0xe3c878).fillRect(4, 0, 4, 2).fillRect(1, 2, 10, 1);
      g.fillStyle(0x8a5a2b).fillRect(4, 1, 4, 1);
      return;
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
