import * as Phaser from 'phaser';
import { createNpcState, type NpcDefinition, type NpcState } from '../npc/npc';
import type { Direction } from '../world/direction';
import type { Rect } from '../world/interaction';
import { TILE_SIZE } from '../world/tiles';
import { addCharacterBody, characterTextureKey } from './character';

/**
 * An NPC in the world. Holds the NPC's definition and state; the rules for
 * what they say live in `npc/npc.ts`.
 */
export class NpcSprite extends Phaser.Physics.Arcade.Sprite {
  /** What this NPC remembers. (Named to avoid Phaser's own `state` field.) */
  npcState: NpcState = createNpcState();

  constructor(
    scene: Phaser.Scene,
    readonly definition: NpcDefinition,
  ) {
    const { home, facing, id } = definition;
    super(scene, (home.x + 0.5) * TILE_SIZE, (home.y + 0.5) * TILE_SIZE, characterTextureKey(id, facing));
    scene.add.existing(this);
    // Immovable so the player can't push the NPC around.
    const body = addCharacterBody(this).setImmovable(true);
    body.pushable = false;
    // Draw order by y position, so whoever is lower on screen is in front.
    // NPCs don't move yet, so this only needs setting once.
    this.setDepth(this.y);
  }

  /** The NPC's collision box, in world coordinates. */
  get feetRect(): Rect {
    const body = this.body as Phaser.Physics.Arcade.Body;
    return { x: body.x, y: body.y, width: body.width, height: body.height };
  }

  get feetCenter(): Phaser.Math.Vector2 {
    return (this.body as Phaser.Physics.Arcade.Body).center;
  }

  face(dir: Direction): void {
    this.setTexture(characterTextureKey(this.definition.id, dir));
  }

  /** Return to the NPC's usual idle direction. */
  faceIdle(): void {
    this.face(this.definition.facing);
  }
}
