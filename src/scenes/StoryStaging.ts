import * as Phaser from 'phaser';
import type { NpcSprite } from '../entities/NpcSprite';
import type { Player } from '../entities/Player';
import { isNearView } from '../entities/bubblePlacement';
import { SpeechBubble } from '../entities/SpeechBubble';
import { findPath } from '../npc/dailyLife';
import { spotsNear } from '../npc/townsfolk';
import { PLAYER_ID } from '../simulation/people';
import type { StagedEffect, StagedScene } from '../story/martaOpening';
import { directionToward } from '../world/direction';
import { SOLID_TILES, TILE, TILE_SIZE, type TileId } from '../world/tiles';
import { buildingById } from '../world/worldMap';

/** How long each line stays up. A little longer than the gang visits': these are the story's lines, worth reading. */
const LINE_MS = 3200;
/** Give up waiting for stragglers after this long, and start without them. */
const GATHER_TIMEOUT_MS = 3000;
/**
 * A scene gathers at its building's door when the player is this close to
 * it; otherwise round the player, wherever they are, so its lines are always
 * on screen (the user, 2026-12-22: a scene played up the road can't be read).
 */
const DOOR_NEAR_TILES = 4;

/** The nearest open tiles round a tile (not the tile itself), nearest first: up to 12. */
function openTilesNear(center: { x: number; y: number }, grid: readonly (readonly TileId[])[]): { x: number; y: number }[] {
  const spots: { x: number; y: number }[] = [];
  const seen = new Set([`${center.x},${center.y}`]);
  const queue = [center];
  while (queue.length > 0 && spots.length < 12) {
    const cell = queue.shift()!;
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const next = { x: cell.x + dx, y: cell.y + dy };
      const key = `${next.x},${next.y}`;
      const tile = grid[next.y]?.[next.x];
      if (seen.has(key) || tile === undefined || SOLID_TILES.includes(tile)) continue;
      seen.add(key);
      queue.push(next);
      spots.push(next);
    }
  }
  return spots;
}

/** What the staging needs from the world scene. */
export interface StoryStagingHooks {
  sprites: () => readonly NpcSprite[];
  grid: () => readonly (readonly TileId[])[];
  /** Whether this NPC is fixed where the story puts them (they speak, but don't walk over). */
  staysPut: (npc: NpcSprite) => boolean;
  /** Tiles the player stands on, which walkers wait for. */
  isBlocked: (tile: { x: number; y: number }) => boolean;
  /** Asks for these people to be drawn, if they aren't, near this door. */
  bring: (ids: readonly string[], door: { x: number; y: number }) => void;
  /** A line with an effect has been said: the world changes now. */
  onEffect: (scene: StagedScene, effect: StagedEffect, door: { x: number; y: number }) => void;
  /** The tile of whoever walks with the player, if anybody does. */
  companion?: () => { x: number; y: number } | null;
  /** The player's sprite, for the lines the player says. */
  player: () => Player;
  /** The scene is over (everyone has gone back to their day). */
  onDone: (scene: StagedScene) => void;
}

/**
 * Plays one of the story's scenes on the street (story/martaOpening.ts):
 * calls everyone to the building's door, plays their lines in speech
 * bubbles, and makes the world change at the lines that say so. One scene
 * at a time. Taking part makes an NPC busy, so daily life leaves them alone.
 */
export class StoryStaging {
  private scene: StagedScene | null = null;
  private stage: 'gathering' | 'talking' = 'gathering';
  private since = 0;
  private line = 0;
  private actors: NpcSprite[] = [];
  private readonly busy = new Set<NpcSprite>();

  constructor(
    private readonly phaser: Phaser.Scene,
    private readonly hooks: StoryStagingHooks,
  ) {}

  get isPlaying(): boolean {
    return this.scene !== null;
  }

  isBusy(npc: NpcSprite): boolean {
    return this.busy.has(npc);
  }

  /** Starts a scene now: everyone walks over to the door, or to the player if the door is out of the way. */
  play(scene: StagedScene, now: number): void {
    this.scene = scene;
    const grid = this.hooks.grid();
    const atDoor = buildingById(scene.buildingId).door;
    const door = this.meetingPoint(atDoor);
    this.hooks.bring(scene.actorIds, door);
    this.actors = scene.actorIds
      .map((id) => this.hooks.sprites().find((npc) => npc.definition.id === id))
      .filter((npc): npc is NpcSprite => !!npc);
    const taken = new Set(this.actors.filter((npc) => this.hooks.staysPut(npc)).map((npc) => `${npc.tile.x},${npc.tile.y}`));
    // Nobody is sent to stand where the player is.
    const player = this.hooks.player().feetCenter;
    const under = { x: Math.floor(player.x / TILE_SIZE), y: Math.floor(player.y / TILE_SIZE) };
    taken.add(`${under.x},${under.y}`);
    // Nor on whoever is walking with them.
    const beside = this.hooks.companion?.();
    if (beside) taken.add(`${beside.x},${beside.y}`);
    // ...or walks through them: the player is held still, so anyone waiting for them to move would wait for good.
    const round = grid.map((row, y) => (y === under.y ? row.map((id, x) => (x === under.x ? TILE.WALL : id)) : row));
    // Round the player (perhaps on a road), any open tile will do; at a door, the usual spots beside it.
    const spots = (door === atDoor ? spotsNear(door, grid) : openTilesNear(door, grid)).filter((s) => !taken.has(`${s.x},${s.y}`));
    for (const npc of this.actors) {
      this.busy.add(npc);
      if (this.hooks.staysPut(npc)) continue;
      if (npc.isIndoors) npc.comeOutdoors();
      // The nearest free spot they can get to: one may be shut off behind the player (a doorway they stand in front of).
      let route: { x: number; y: number }[] | null = null;
      while (!route && spots.length > 0) route = findPath(round, npc.tile, spots.shift()!);
      // Off screen, they start from just off it, and they hurry: the player shouldn't wait for anyone to speak.
      if (route) npc.comeOver(route, (tile) => isNearView({ x: (tile.x + 0.5) * TILE_SIZE, y: (tile.y + 0.5) * TILE_SIZE }, this.phaser.cameras.main.worldView, TILE_SIZE));
      else npc.halt();
    }
    this.stage = 'gathering';
    this.since = now;
  }

  /** Where a scene gathers: the door if the player is near it, otherwise where the player stands. */
  private meetingPoint(door: { x: number; y: number }): { x: number; y: number } {
    const player = this.hooks.player();
    const here = { x: Math.floor(player.feetCenter.x / TILE_SIZE), y: Math.floor(player.feetCenter.y / TILE_SIZE) };
    return Math.hypot(door.x - here.x, door.y - here.y) <= DOOR_NEAR_TILES ? door : here;
  }

  update(now: number, deltaMs: number): void {
    if (!this.scene) return;
    if (this.stage === 'gathering') {
      let walking = false;
      for (const npc of this.actors) {
        if (npc.isWalking) {
          npc.stepAlong(deltaMs, this.hooks.isBlocked);
          walking ||= npc.isWalking;
        }
      }
      if (!walking || now - this.since > GATHER_TIMEOUT_MS) {
        for (const npc of this.actors) npc.halt();
        this.stage = 'talking';
        this.since = now;
        this.line = 0;
      }
      return;
    }
    if (now - this.since >= this.line * LINE_MS) this.nextLine();
  }

  private nextLine(): void {
    const scene = this.scene!;
    const line = scene.lines[this.line];
    this.line++;
    if (!line) {
      this.finish();
      return;
    }
    if (line.speakerId === PLAYER_ID) {
      const player = this.hooks.player();
      new SpeechBubble(this.phaser, player, line.text, LINE_MS - 200, true);
      for (const npc of this.actors) npc.face(directionToward(npc.feetCenter, player.feetCenter));
    }
    const speaker = this.actors.find((npc) => npc.definition.id === line.speakerId);
    if (speaker) {
      new SpeechBubble(this.phaser, speaker, line.text, LINE_MS - 200, true);
      const others = this.actors.filter((npc) => npc !== speaker);
      for (const npc of others) npc.face(directionToward(npc.feetCenter, speaker.feetCenter));
      if (others.length > 0) {
        const middle = new Phaser.Math.Vector2(
          others.reduce((sum, npc) => sum + npc.feetCenter.x, 0) / others.length,
          others.reduce((sum, npc) => sum + npc.feetCenter.y, 0) / others.length,
        );
        speaker.face(directionToward(speaker.feetCenter, middle));
      }
    }
    if (line.effect) this.hooks.onEffect(scene, line.effect, buildingById(scene.buildingId).door);
  }

  private finish(): void {
    const scene = this.scene!;
    this.scene = null;
    for (const npc of this.actors) {
      npc.faceIdle();
      this.busy.delete(npc);
    }
    this.actors = [];
    this.hooks.onDone(scene);
  }
}
