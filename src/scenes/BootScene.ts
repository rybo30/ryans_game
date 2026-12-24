import * as Phaser from 'phaser';
import { createCreatureTextures } from '../entities/creatureArt';
import { ensureCharacterTextures } from '../entities/character';
import { PLAYER_APPEARANCE, PLAYER_ID } from '../entities/Player';
import { NPCS } from '../npc/npcs';
import { gameStore } from '../save/gameStore';
import { SAVE_KEY } from '../save/storage';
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
    ensureCharacterTextures(this, PLAYER_ID, PLAYER_APPEARANCE);
    for (const npc of NPCS) ensureCharacterTextures(this, npc.id, npc.appearance);
    createCreatureTextures(this);
    // A new game (nothing saved) starts on the character screen; a saved one goes straight back to the world.
    const store = gameStore();
    this.scene.start(!store || store.getItem(SAVE_KEY) === null ? 'CharacterScene' : 'WorldScene');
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

    // Farmland: ploughed earth in rows, with green crops growing along them.
    g.fillStyle(0x8a6a3e).fillRect(at(TILE.FARMLAND), 0, S, S);
    g.fillStyle(0x6e5230);
    for (const y of [3, 7, 11, 15]) g.fillRect(at(TILE.FARMLAND), y, S, 1);
    g.fillStyle(0x7fae3c);
    for (const y of [1, 5, 9, 13]) for (const x of [1, 5, 9, 13]) g.fillRect(at(TILE.FARMLAND) + x, y, 2, 2);

    // Quarry: grey broken rock with darker cracks and a few pale stones.
    g.fillStyle(0x8c8a84).fillRect(at(TILE.QUARRY), 0, S, S);
    g.fillStyle(0x6a6863);
    for (const [px, py, w, h] of [[0, 4, 6, 1], [9, 2, 1, 5], [3, 10, 7, 1], [12, 9, 1, 6], [6, 13, 1, 3]]) g.fillRect(at(TILE.QUARRY) + px, py, w, h);
    g.fillStyle(0xb5b2aa);
    for (const [px, py] of [[2, 1], [12, 5], [5, 7], [1, 13], [14, 14]]) g.fillRect(at(TILE.QUARRY) + px, py, 2, 2);

    // Fence: a building site's hoarding, grass behind upright planks on two rails.
    grass(at(TILE.FENCE));
    g.fillStyle(0x8a6238);
    for (const px of [1, 5, 9, 13]) g.fillRect(at(TILE.FENCE) + px, 2, 2, 13);
    g.fillStyle(0x6b4a2b).fillRect(at(TILE.FENCE), 5, S, 2).fillRect(at(TILE.FENCE), 11, S, 2);

    // Lava: orange with yellow hot spots.
    g.fillStyle(0xd9441f).fillRect(at(TILE.LAVA), 0, S, S);
    g.fillStyle(0xffb13b);
    for (const [px, py] of [[3, 3], [10, 6], [5, 11], [12, 13]]) g.fillRect(at(TILE.LAVA) + px, py, 2, 2);
    // Cliff: grey rock with cracks.
    g.fillStyle(0x6f6a63).fillRect(at(TILE.CLIFF), 0, S, S);
    g.fillStyle(0x4f4a45);
    for (const [px, py, w, h] of [[0, 5, 7, 1], [8, 9, 1, 5], [2, 12, 6, 1], [11, 2, 1, 4]]) g.fillRect(at(TILE.CLIFF) + px, py, w, h);
    // Waterfall: pale blue with white streaks down the tile.
    g.fillStyle(0x6fb8e0).fillRect(at(TILE.WATERFALL), 0, S, S);
    g.fillStyle(0xe6f6ff);
    for (const px of [2, 7, 12]) g.fillRect(at(TILE.WATERFALL) + px, 0, 1, S);
    // Sand: pale yellow with a few darker grains.
    g.fillStyle(0xe8d49a).fillRect(at(TILE.SAND), 0, S, S);
    g.fillStyle(0xd0b77a);
    for (const [px, py] of [[3, 4], [10, 2], [6, 11], [13, 12]]) g.fillRect(at(TILE.SAND) + px, py, 1, 1);
    // Shallow water: lighter blue than the deep water, with ripples.
    g.fillStyle(0x7cc4ea).fillRect(at(TILE.SHALLOW), 0, S, S);
    g.fillStyle(0xbfe6f7).fillRect(at(TILE.SHALLOW) + 3, 5, 5, 1).fillRect(at(TILE.SHALLOW) + 8, 11, 5, 1);

    // Hot spring: warm turquoise water with pale steam curling off it.
    g.fillStyle(0x5fd0c4).fillRect(at(TILE.HOT_SPRING), 0, S, S);
    g.fillStyle(0x9fe8de).fillRect(at(TILE.HOT_SPRING) + 2, 12, 5, 1).fillRect(at(TILE.HOT_SPRING) + 9, 8, 5, 1);
    g.fillStyle(0xf2fbfa);
    for (const [px, py] of [[3, 2], [4, 3], [3, 4], [4, 5], [11, 1], [12, 2], [11, 3]]) g.fillRect(at(TILE.HOT_SPRING) + px, py, 1, 1);
    // Boulder: a round grey rock sitting on sand, lit from the top left.
    g.fillStyle(0xe8d49a).fillRect(at(TILE.BOULDER), 0, S, S);
    g.fillStyle(0x5e5850).fillRect(at(TILE.BOULDER) + 2, 4, 12, 11).fillRect(at(TILE.BOULDER) + 4, 2, 8, 13).fillRect(at(TILE.BOULDER) + 1, 7, 14, 6);
    g.fillStyle(0x8a8278).fillRect(at(TILE.BOULDER) + 3, 4, 9, 8).fillRect(at(TILE.BOULDER) + 5, 3, 6, 2).fillRect(at(TILE.BOULDER) + 2, 7, 11, 4);
    g.fillStyle(0xb0a99f).fillRect(at(TILE.BOULDER) + 5, 4, 3, 2).fillRect(at(TILE.BOULDER) + 4, 6, 2, 2);

    // Inside Town Hall: marble, carpet, the white wall with its gold trim, desks, and the dark round the room.
    g.fillStyle(0xe6e3dc).fillRect(at(TILE.MARBLE), 0, S, S);
    g.fillStyle(0xd2cec4).fillRect(at(TILE.MARBLE), 15, S, 1).fillRect(at(TILE.MARBLE) + 15, 0, 1, S).fillRect(at(TILE.MARBLE) + 4, 5, 4, 1).fillRect(at(TILE.MARBLE) + 9, 10, 3, 1);
    g.fillStyle(0xa32638).fillRect(at(TILE.CARPET), 0, S, S);
    g.fillStyle(0xb8374a);
    for (const [px, py] of [[3, 3], [11, 3], [7, 8], [3, 13], [11, 13]]) g.fillRect(at(TILE.CARPET) + px, py, 2, 1);
    g.fillStyle(0xf2f2f2).fillRect(at(TILE.HALL_WALL), 0, S, S);
    g.fillStyle(0xd4af37).fillRect(at(TILE.HALL_WALL), 0, S, 3);
    g.fillStyle(0xcfcfcf).fillRect(at(TILE.HALL_WALL), 9, S, 1).fillRect(at(TILE.HALL_WALL) + 7, 3, 1, 6).fillRect(at(TILE.HALL_WALL) + 12, 10, 1, 6);
    g.fillStyle(0xe6e3dc).fillRect(at(TILE.DESK), 0, S, S);
    g.fillStyle(0x7a4e2a).fillRect(at(TILE.DESK), 2, S, 12);
    g.fillStyle(0x94633a).fillRect(at(TILE.DESK), 2, S, 7);
    g.fillStyle(0xf7f3e6).fillRect(at(TILE.DESK) + 4, 4, 5, 3);
    g.fillStyle(0x08080c).fillRect(at(TILE.VOID), 0, S, S);

    // Inside the submarine: a steel deck with treads, a riveted bulkhead with a pipe along it, and crates under pipes.
    g.fillStyle(0x6f7a84).fillRect(at(TILE.DECK), 0, S, S);
    g.fillStyle(0x7f8b96);
    for (const [px, py] of [[2, 3], [10, 3], [6, 8], [14, 8], [2, 13], [10, 13]]) g.fillRect(at(TILE.DECK) + px, py, 2, 1);
    g.fillStyle(0x5d6771).fillRect(at(TILE.DECK), 15, S, 1);
    g.fillStyle(0x36454f).fillRect(at(TILE.BULKHEAD), 0, S, S);
    g.fillStyle(0x4d5f6b).fillRect(at(TILE.BULKHEAD), 0, S, 3);
    g.fillStyle(0xc77a3a).fillRect(at(TILE.BULKHEAD), 7, S, 2);
    g.fillStyle(0x8fa1ad);
    for (const px of [2, 7, 12]) g.fillRect(at(TILE.BULKHEAD) + px, 1, 1, 1).fillRect(at(TILE.BULKHEAD) + px, 13, 1, 1);
    g.fillStyle(0x6f7a84).fillRect(at(TILE.PIPES), 0, S, S);
    g.fillStyle(0x7a5a34).fillRect(at(TILE.PIPES) + 1, 2, 14, 13);
    g.fillStyle(0x9a7446).fillRect(at(TILE.PIPES) + 2, 3, 12, 4).fillRect(at(TILE.PIPES) + 2, 8, 12, 6);
    g.fillStyle(0x7a5a34).fillRect(at(TILE.PIPES) + 7, 3, 2, 11);

    g.generateTexture(TILESET_KEY, S * TILE_COUNT, S);
    g.destroy();
  }
}
