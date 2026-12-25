import * as Phaser from 'phaser';
import { fromJustOffScreen, gatherPace } from '../npc/gathering';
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

  /** Walking speed in pixels per second: an unhurried stroll. */
  static readonly SPEED = 40;
  /** How many times that speed they're walking now (hurrying to a scene). */
  private pace = 1;

  /** Tiles still to walk through, nearest first. */
  private route: { x: number; y: number }[] = [];
  /** True while indoors, out of sight. */
  private indoors = false;

  constructor(
    scene: Phaser.Scene,
    readonly definition: NpcDefinition,
  ) {
    const { home, facing, id } = definition;
    super(scene, (home.x + 0.5) * TILE_SIZE, (home.y + 0.5) * TILE_SIZE, characterTextureKey(id, facing));
    scene.add.existing(this);
    this.facing = facing;
    // Immovable so the player can't push the NPC around.
    const body = addCharacterBody(this).setImmovable(true);
    body.pushable = false;
    // Draw order by y position, so whoever is lower on screen is in front.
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

  /** The way the NPC is facing. */
  private facing: Direction = 'down';

  get direction(): Direction {
    return this.facing;
  }

  face(dir: Direction): void {
    this.facing = dir;
    this.setTexture(characterTextureKey(this.definition.id, dir));
  }

  /** Picks up redrawn textures (after a change of clothes), keeping the way they face. */
  refreshLook(): void {
    this.face(this.facing);
  }

  /** Return to the NPC's usual idle direction. */
  faceIdle(): void {
    this.face(this.definition.facing);
  }

  /** The tile the NPC is standing on. */
  get tile(): { x: number; y: number } {
    return { x: Math.floor(this.x / TILE_SIZE), y: Math.floor(this.y / TILE_SIZE) };
  }

  get isWalking(): boolean {
    return this.route.length > 0;
  }

  get isIndoors(): boolean {
    return this.indoors;
  }

  /** Sets off along a route of tiles (from `findPath`). */
  walk(route: readonly { x: number; y: number }[]): void {
    this.route = [...route];
    this.pace = 1;
  }

  /** Hurries along a route to a scene, so nobody is kept waiting: from just off screen, if they're further off than that. */
  comeOver(route: readonly { x: number; y: number }[], isSeen: (tile: { x: number; y: number }) => boolean): void {
    const [start, ...rest] = fromJustOffScreen([this.tile, ...route], isSeen);
    if (rest.length < route.length) (this.body as Phaser.Physics.Arcade.Body).reset((start.x + 0.5) * TILE_SIZE, (start.y + 0.5) * TILE_SIZE);
    this.walk(rest);
    this.pace = gatherPace(rest.length, NpcSprite.SPEED / TILE_SIZE);
  }

  /**
   * Walks along the route for one frame. Waits instead if the next tile is
   * blocked (for example, by the player). Returns true on the frame it arrives.
   */
  stepAlong(deltaMs: number, isBlocked: (tile: { x: number; y: number }) => boolean): boolean {
    const next = this.route[0];
    if (!next) return false;
    if (isBlocked(next)) return false;
    const target = { x: (next.x + 0.5) * TILE_SIZE, y: (next.y + 0.5) * TILE_SIZE };
    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const distance = Math.hypot(dx, dy);
    const step = (NpcSprite.SPEED * this.pace * deltaMs) / 1000;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
      this.face(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
    }
    const arrivedAtTile = distance <= step;
    const x = arrivedAtTile ? target.x : this.x + (dx / distance) * step;
    const y = arrivedAtTile ? target.y : this.y + (dy / distance) * step;
    (this.body as Phaser.Physics.Arcade.Body).reset(x, y);
    this.setDepth(this.y);
    if (!arrivedAtTile) return false;
    this.route.shift();
    return this.route.length === 0;
  }

  /** Stops walking where they are. */
  halt(): void {
    this.route = [];
  }

  /** Goes in through a door, out of sight and out of the way. */
  goIndoors(): void {
    this.indoors = true;
    this.halt();
    this.setVisible(false);
    (this.body as Phaser.Physics.Arcade.Body).enable = false;
  }

  /** Comes back out of the door they went in by. */
  comeOutdoors(): void {
    this.indoors = false;
    this.setVisible(true);
    (this.body as Phaser.Physics.Arcade.Body).enable = true;
  }
}
