import * as Phaser from 'phaser';
import { CREATURES } from '../creatures/creatures';
import type { ElementType } from '../creatures/elements';

/** Creature textures are 16x16, drawn facing left. Scale them up for battles. */
export const CREATURE_TEXTURE_SIZE = 16;

export const creatureTextureKey = (speciesId: string) => `creature-${speciesId}`;

/** Main body colour for each type, used for creatures without their own drawing. */
export const TYPE_COLORS: Readonly<Record<ElementType, number>> = {
  fire: 0xd9533d,
  water: 0x3f8fd9,
  earth: 0x8f7a63,
  air: 0xb9d9e8,
};

type Draw = (g: Phaser.GameObjects.Graphics) => void;

const EYE = 0x1a1a1a;

/** Hand-made placeholder drawings. Creatures not listed here get a generic blob. */
const DRAWINGS: Readonly<Record<string, Draw>> = {
  dragon: (g) => {
    g.fillStyle(0xa33a2a).fillTriangle(6, 7, 11, 1, 13, 7); // wing
    g.fillStyle(0xd9533d).fillRect(5, 7, 8, 6); // body
    g.fillRect(12, 9, 3, 2).fillRect(14, 7, 1, 2); // tail
    g.fillRect(2, 4, 5, 4); // head
    g.fillStyle(0xf2c45c).fillRect(6, 10, 5, 3); // belly
    g.fillStyle(0xf2e35c).fillRect(3, 3, 1, 1).fillRect(5, 3, 1, 1); // horns
    g.fillStyle(0xa33a2a).fillRect(5, 13, 2, 2).fillRect(10, 13, 2, 2); // legs
    g.fillStyle(EYE).fillRect(3, 5, 1, 1);
  },
  sharky: (g) => {
    g.fillStyle(0x3f8fd9).fillRect(2, 6, 11, 6); // body
    g.fillRect(1, 7, 1, 4); // snout
    g.fillTriangle(6, 6, 9, 1, 10, 6); // dorsal fin
    g.fillTriangle(12, 9, 15, 4, 15, 14); // tail
    g.fillStyle(0xe8f2f8).fillRect(2, 10, 10, 2); // belly
    g.fillStyle(0x2c6aa6).fillTriangle(6, 11, 8, 15, 9, 11); // side fin
    g.fillStyle(EYE).fillRect(3, 8, 1, 1);
    g.fillStyle(0xffffff).fillRect(2, 10, 1, 1).fillRect(4, 10, 1, 1); // teeth
  },
  rhino: (g) => {
    g.fillStyle(0x8f7a63).fillRect(4, 5, 10, 7); // body
    g.fillRect(1, 6, 4, 5); // head
    g.fillStyle(0x6e5c49).fillRect(5, 12, 2, 3).fillRect(11, 12, 2, 3); // legs
    g.fillRect(4, 4, 9, 1); // back plates
    g.fillStyle(0xf2ead8).fillTriangle(1, 6, 2, 1, 3, 6); // horn
    g.fillStyle(EYE).fillRect(3, 7, 1, 1);
  },
};

/** A simple round creature in its type's colour. */
function drawGeneric(g: Phaser.GameObjects.Graphics, type: ElementType): void {
  g.fillStyle(TYPE_COLORS[type]).fillCircle(8, 9, 6);
  g.fillStyle(0xffffff, 0.35).fillCircle(6, 7, 2);
  g.fillStyle(EYE).fillRect(4, 8, 1, 1).fillRect(7, 8, 1, 1);
}

/** Creates a placeholder texture for every creature in creatures.ts. */
export function createCreatureTextures(scene: Phaser.Scene): void {
  for (const species of CREATURES) {
    const g = scene.add.graphics();
    const draw = DRAWINGS[species.id];
    if (draw) draw(g);
    else drawGeneric(g, species.type);
    g.generateTexture(creatureTextureKey(species.id), CREATURE_TEXTURE_SIZE, CREATURE_TEXTURE_SIZE);
    g.destroy();
  }
}
