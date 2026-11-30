import * as Phaser from 'phaser';
import { createCreatureTextures } from '../entities/creatureArt';
import { CHARACTER_HEIGHT, CHARACTER_WIDTH, characterTextureKey } from '../entities/character';
import { PLAYER_APPEARANCE, PLAYER_ID } from '../entities/Player';
import { NPCS } from '../npc/npcs';
import type { CharacterAppearance } from '../world/appearance';
import type { Direction } from '../world/direction';
import { TILE, TILE_COUNT, TILE_SIZE } from '../world/tiles';

export const TILESET_KEY = 'tiles';

/**
 * Creates placeholder textures in code so the game runs without art files,
 * then starts the world. Replace these with real pixel art later by loading
 * images under the same texture keys.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create(): void {
    this.createTileset();
    this.createCharacterTextures(PLAYER_ID, PLAYER_APPEARANCE);
    for (const npc of NPCS) this.createCharacterTextures(npc.id, npc.appearance);
    createCreatureTextures(this);
    this.scene.start('WorldScene');
  }

  /** One row of 16x16 tiles, in TILE id order. */
  private createTileset(): void {
    const g = this.add.graphics();
    const S = TILE_SIZE;
    const at = (id: number) => id * S;

    const grass = (x: number) => {
      g.fillStyle(0x5a9c4a).fillRect(x, 0, S, S);
      g.fillStyle(0x4c8a3e);
      for (const [px, py] of [[3, 4], [11, 2], [7, 10], [13, 12], [2, 13]]) g.fillRect(x + px, py, 1, 2);
    };

    grass(at(TILE.GRASS));

    grass(at(TILE.FLOWERS));
    for (const [px, py, c] of [[4, 5, 0xf2e35c], [10, 9, 0xf27a9c], [6, 12, 0xffffff], [12, 3, 0xf27a9c]]) {
      g.fillStyle(c).fillRect(at(TILE.FLOWERS) + px, py, 2, 2);
    }

    g.fillStyle(0xc9b27c).fillRect(at(TILE.PATH), 0, S, S);
    g.fillStyle(0xb39a66);
    for (const [px, py] of [[2, 3], [9, 6], [5, 11], [13, 13], [12, 1]]) g.fillRect(at(TILE.PATH) + px, py, 2, 1);

    grass(at(TILE.TREE));
    g.fillStyle(0x6b4a2b).fillRect(at(TILE.TREE) + 6, 10, 4, 5);
    g.fillStyle(0x2e6b34).fillCircle(at(TILE.TREE) + 8, 7, 7);
    g.fillStyle(0x3f8a44).fillCircle(at(TILE.TREE) + 6, 5, 3);

    g.fillStyle(0x3f7fbf).fillRect(at(TILE.WATER), 0, S, S);
    g.fillStyle(0x7fb2e5);
    g.fillRect(at(TILE.WATER) + 2, 4, 5, 1).fillRect(at(TILE.WATER) + 9, 10, 5, 1);

    g.fillStyle(0xa0524a).fillRect(at(TILE.WALL), 0, S, S);
    g.fillStyle(0x7a3c36);
    for (const y of [3, 7, 11, 15]) g.fillRect(at(TILE.WALL), y, S, 1);
    for (const [px, py] of [[4, 0], [12, 4], [4, 8], [12, 12]]) g.fillRect(at(TILE.WALL) + px, py, 1, 3);

    // Scorched ground: bare dark earth with ash and a few embers.
    g.fillStyle(0x4a3b30).fillRect(at(TILE.SCORCHED), 0, S, S);
    g.fillStyle(0x3a2e26);
    for (const [px, py] of [[1, 2], [8, 1], [12, 7], [4, 9], [10, 13], [2, 14]]) g.fillRect(at(TILE.SCORCHED) + px, py, 3, 2);
    g.fillStyle(0x8a8078);
    for (const [px, py] of [[5, 4], [13, 3], [7, 12]]) g.fillRect(at(TILE.SCORCHED) + px, py, 1, 1);
    g.fillStyle(0xd9733d).fillRect(at(TILE.SCORCHED) + 11, 10, 1, 1);

    // Rubble: broken brick and grey dust.
    g.fillStyle(0x6e6660).fillRect(at(TILE.RUBBLE), 0, S, S);
    g.fillStyle(0xa0524a);
    for (const [px, py, w, h] of [[1, 2, 4, 3], [9, 1, 5, 2], [6, 7, 4, 3], [1, 11, 3, 3], [11, 10, 4, 4]]) {
      g.fillRect(at(TILE.RUBBLE) + px, py, w, h);
    }
    g.fillStyle(0x7a3c36).fillRect(at(TILE.RUBBLE) + 6, 9, 4, 1).fillRect(at(TILE.RUBBLE) + 11, 13, 4, 1);

    g.generateTexture(TILESET_KEY, S * TILE_COUNT, S);
    g.destroy();
  }

  /** A 12x16 placeholder character, one texture per facing direction. */
  private createCharacterTextures(characterId: string, look: CharacterAppearance): void {
    const eyes: Record<Direction, [number, number][]> = {
      down: [[4, 5], [7, 5]],
      up: [],
      left: [[3, 5]],
      right: [[8, 5]],
    };

    for (const dir of Object.keys(eyes) as Direction[]) {
      const g = this.add.graphics();
      g.fillStyle(look.legs).fillRect(3, 13, 2, 3).fillRect(7, 13, 2, 3);
      g.fillStyle(look.shirt).fillRect(2, 8, 8, 6);
      g.fillStyle(look.skin).fillRect(3, 2, 6, 6); // head
      g.fillStyle(look.hair).fillRect(3, 1, 6, 2);
      if (dir === 'up') g.fillRect(3, 3, 6, 4); // back of head
      g.fillStyle(0x1a1a1a);
      for (const [x, y] of eyes[dir]) g.fillRect(x, y, 1, 1);
      g.generateTexture(characterTextureKey(characterId, dir), CHARACTER_WIDTH, CHARACTER_HEIGHT);
      g.destroy();
    }
  }
}
