import * as Phaser from 'phaser';
import { createCreature, type Creature } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { TILE_SIZE } from '../world/tiles';
import type { WildSpawn } from '../world/wildCreatures';
import { creatureTextureKey } from './creatureArt';

/**
 * A wild creature standing in the world. Walking into it starts a battle.
 * Its stats come from the spawn it belongs to.
 */
export class WildCreatureSprite extends Phaser.Physics.Arcade.Sprite {
  constructor(
    scene: Phaser.Scene,
    readonly spawn: WildSpawn,
    readonly speciesId: string,
  ) {
    super(scene, (spawn.tile.x + 0.5) * TILE_SIZE, (spawn.tile.y + 0.5) * TILE_SIZE, creatureTextureKey(speciesId));
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    // Collide with the lower part only, like characters' feet.
    body.setSize(12, 8).setOffset(2, 8).setImmovable(true);
    body.pushable = false;
    this.setDepth(this.y);

    // A gentle hop so it reads as alive.
    scene.tweens.add({ targets: this, y: this.y - 2, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  get speciesName(): string {
    return getSpecies(this.speciesId).name;
  }

  /** A fresh, full-health creature to battle, using this spawn's stats. */
  toCreature(): Creature {
    const base = createCreature(getSpecies(this.speciesId));
    const { level, attack } = this.spawn;
    return { ...base, level, attack, health: level };
  }
}
