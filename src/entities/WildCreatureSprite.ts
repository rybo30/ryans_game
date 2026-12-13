import * as Phaser from 'phaser';
import { createCreature, type Creature } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { TILE_SIZE } from '../world/tiles';
import { nextStop, ROAM_RULES, type Cell } from '../world/wildRoaming';
import type { WildSpawn } from '../world/wildCreatures';
import { creatureTextureKey } from './creatureArt';

/**
 * A wild creature standing in the world. Walking into it starts a battle.
 * It wanders its spawn's area (if it has one), drinking and eating between
 * wanderings, and never leaves it. Its level and attack are its own.
 */
export class WildCreatureSprite extends Phaser.Physics.Arcade.Sprite {
  /** The tile it is on (or last left). */
  tile: Cell;
  /** The tiles still to walk to, next first. */
  private path: Cell[] = [];
  /** Milliseconds left to stand still. */
  private pauseMs = 0;
  /** How long to stand still once the current walk ends (set by where it was going). */
  private pauseAfterWalk = 0;

  constructor(
    scene: Phaser.Scene,
    readonly spawn: WildSpawn,
    readonly speciesId: string,
    readonly level: number,
    readonly attack: number,
    tile: Cell,
    /** Whether it goes into deep water. */
    readonly swims: boolean,
  ) {
    super(scene, (tile.x + 0.5) * TILE_SIZE, (tile.y + 0.5) * TILE_SIZE, creatureTextureKey(speciesId));
    this.tile = { ...tile };
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    // Collide with the lower part only, like characters' feet.
    body.setSize(12, 8).setOffset(2, 8).setImmovable(true);
    body.pushable = false;
    this.setDepth(this.y);
    // Unseen until the player comes near (see fadeToward).
    this.setAlpha(0).setVisible(false);

    // A creature that stays put hops so it reads as alive; a roaming one walks instead.
    if (!spawn.area) scene.tweens.add({ targets: this, y: this.y - 2, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  /** Milliseconds to fade fully in or out as the player comes within sight or leaves it. */
  static readonly FADE_MS = 300;

  /**
   * Fades the creature in when the player can see it, out when they can't
   * (see canSeeWild). It roams the same either way.
   */
  fadeToward(seen: boolean, deltaMs: number): void {
    const step = deltaMs / WildCreatureSprite.FADE_MS;
    this.setAlpha(seen ? Math.min(1, this.alpha + step) : Math.max(0, this.alpha - step));
    this.setVisible(this.alpha > 0);
  }

  get speciesName(): string {
    return getSpecies(this.speciesId).name;
  }

  /** A fresh, full-health creature to battle, with this creature's own level and attack. */
  toCreature(): Creature {
    const base = createCreature(getSpecies(this.speciesId));
    return { ...base, level: this.level, attack: this.attack, health: this.level };
  }

  /** Moves the creature on by `deltaMs`: walks its path, or chooses where to go next when it has stopped. */
  roam(deltaMs: number, random: () => number = Math.random): void {
    const area = this.spawn.area;
    if (!area) return;
    if (this.pauseMs > 0) {
      this.pauseMs -= deltaMs;
      return;
    }
    if (this.path.length === 0) {
      const stop = nextStop(area, this.tile, this.swims, random);
      if (!stop) {
        this.pauseMs = ROAM_RULES.idlePauseMs.min;
        return;
      }
      this.path = stop.path;
      this.pauseAfterWalk = stop.kind === 'wander' ? randomIn(ROAM_RULES.idlePauseMs, random) : randomIn(ROAM_RULES.feedPauseMs, random);
      if (this.path.length === 0) {
        this.pauseMs = this.pauseAfterWalk;
        return;
      }
    }
    const next = this.path[0];
    const targetX = (next.x + 0.5) * TILE_SIZE;
    const targetY = (next.y + 0.5) * TILE_SIZE;
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const distance = Math.hypot(dx, dy);
    const step = (ROAM_RULES.speed * TILE_SIZE * deltaMs) / 1000;
    if (distance <= step) {
      this.moveTo(targetX, targetY);
      this.tile = { ...next };
      this.path.shift();
      if (this.path.length === 0) this.pauseMs = this.pauseAfterWalk;
    } else {
      this.moveTo(this.x + (dx / distance) * step, this.y + (dy / distance) * step);
    }
  }

  private moveTo(x: number, y: number): void {
    this.setPosition(x, y);
    (this.body as Phaser.Physics.Arcade.Body).reset(x, y);
    this.setDepth(this.y);
  }
}

function randomIn(range: { min: number; max: number }, random: () => number): number {
  return range.min + random() * (range.max - range.min);
}
