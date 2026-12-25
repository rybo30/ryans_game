import * as Phaser from 'phaser';
import type { NpcSprite } from '../entities/NpcSprite';
import { isNearView } from '../entities/bubblePlacement';
import { SpeechBubble } from '../entities/SpeechBubble';
import { findPath } from '../npc/dailyLife';
import type { VisitScript } from '../npc/gangVisits';
import { spotsNear } from '../npc/townsfolk';
import { directionToward } from '../world/direction';
import type { TileId } from '../world/tiles';
import { TILE_SIZE } from '../world/tiles';
import { buildingById } from '../world/worldMap';

/** How long each line stays up, and the gap before the next. */
const LINE_MS = 2600;
/** Give up waiting for stragglers after this long, and start without them. */
const GATHER_TIMEOUT_MS = 3000;

type Stage = 'waiting' | 'gathering' | 'talking' | 'done';

interface Visit {
  script: VisitScript;
  stage: Stage;
  /** Scene time the current stage started. */
  since: number;
  actors: NpcSprite[];
  line: number;
}

/** What the scene needs to know or do for the visits. */
export interface GangVisitHooks {
  /** Every NPC sprite on the map. */
  sprites: () => readonly NpcSprite[];
  grid: () => readonly (readonly TileId[])[];
  /** Whether this NPC is fixed where the story puts them (they speak, but don't walk over). */
  staysPut: (npc: NpcSprite) => boolean;
  /** Whether the player is talking to this NPC (then they can't join in). */
  isTalking: (npc: NpcSprite) => boolean;
  /** Tiles the player stands on, which walkers wait for. */
  isBlocked: (tile: { x: number; y: number }) => boolean;
  /** Asks for these people to be drawn, if they aren't, for a visit starting at this door. */
  bring: (ids: readonly string[], door: { x: number; y: number }) => void;
  /** A visit is starting. */
  onStart: (script: VisitScript) => void;
  /** A robbery or wrecking happens, at the shop's door. */
  onEffect: (effect: 'robbed' | 'wrecked', door: { x: number; y: number }) => void;
}

/**
 * Stages today's gang visits on the street (see npc/gangVisits.ts). At its
 * time, each visit calls the gang members, the owner and any officer to the
 * shop's door, plays their lines in speech bubbles, and lets them go back
 * to their day. A gang member the officer arrests is led away out of sight.
 * NPCs taking part are "busy", so daily life leaves them alone.
 */
export class GangVisits {
  private visits: Visit[] = [];
  private readonly busy = new Set<NpcSprite>();
  /** Businesses whose visit today the player has already fought over. */
  private readonly steppedInto = new Set<string>();
  private day = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hooks: GangVisitHooks,
  ) {}

  /** A new day's visits. Anything still going from before ends; visits whose time has long passed are skipped. */
  setDay(scripts: readonly VisitScript[], dayFraction: number, day: number): void {
    if (day !== this.day) this.steppedInto.clear();
    this.day = day;
    for (const npc of this.busy) npc.halt();
    this.busy.clear();
    this.visits = scripts.map((script) => ({
      script,
      stage: dayFraction > script.startsAt + 0.05 ? 'done' : 'waiting',
      since: 0,
      actors: [],
      line: 0,
    }));
  }

  /** Whether an NPC is taking part in a visit. */
  isBusy(npc: NpcSprite): boolean {
    return this.busy.has(npc);
  }

  /** A visit going on at one of this person's businesses with its door this near, that nobody has stepped into yet. */
  visitAt(ownerId: string, tile: { x: number; y: number }, tiles: number): VisitScript | null {
    const found = this.visits.find((v) => {
      if (v.script.ownerId !== ownerId || (v.stage !== 'gathering' && v.stage !== 'talking') || this.steppedInto.has(v.script.marketId) || v.actors.length === 0) return false;
      const { door } = buildingById(v.script.buildingId);
      return Math.hypot(door.x - tile.x, door.y - tile.y) <= tiles;
    });
    return found?.script ?? null;
  }

  /** The player steps in: they only get one go at each visit. */
  stepInto(script: VisitScript): void {
    this.steppedInto.add(script.marketId);
  }

  /** The gang gives up on a visit, with a last word. */
  callOff(script: VisitScript, lastWord: string): void {
    const visit = this.visits.find((v) => v.script.marketId === script.marketId);
    if (!visit || visit.stage === 'done') return;
    const speaker = visit.actors.find((npc) => script.gangIds.includes(npc.definition.id));
    if (speaker) new SpeechBubble(this.scene, speaker, lastWord, LINE_MS);
    this.finish(visit);
  }

  update(now: number, deltaMs: number, dayFraction: number): void {
    for (const visit of this.visits) {
      switch (visit.stage) {
        case 'waiting':
          if (dayFraction >= visit.script.startsAt) this.gather(visit, now);
          break;
        case 'gathering': {
          let walking = false;
          for (const npc of visit.actors) {
            if (npc.isWalking) {
              npc.stepAlong(deltaMs, this.hooks.isBlocked);
              walking ||= npc.isWalking;
            }
          }
          if (!walking || now - visit.since > GATHER_TIMEOUT_MS) this.startTalking(visit, now);
          break;
        }
        case 'talking':
          if (now - visit.since >= visit.line * LINE_MS) this.nextLine(visit);
          break;
        case 'done':
          break;
      }
    }
  }

  private sprite(id: string | null): NpcSprite | undefined {
    if (!id) return undefined;
    return this.hooks.sprites().find((npc) => npc.definition.id === id);
  }

  /** Calls everyone involved to the shop's door. */
  private gather(visit: Visit, now: number): void {
    const { script } = visit;
    const door = buildingById(script.buildingId).door;
    const grid = this.hooks.grid();
    const ids = [script.ownerId, ...script.gangIds, script.officerId];
    this.hooks.bring(
      ids.filter((id): id is string => id !== null),
      door,
    );
    const actors = ids
      .map((id) => this.sprite(id))
      .filter((npc): npc is NpcSprite => !!npc && !this.hooks.isTalking(npc) && !this.busy.has(npc));
    const taken = new Set(actors.filter((npc) => this.hooks.staysPut(npc)).map((npc) => `${npc.tile.x},${npc.tile.y}`));
    const spots = spotsNear(door, grid).filter((s) => !taken.has(`${s.x},${s.y}`));
    for (const npc of actors) {
      this.busy.add(npc);
      if (this.hooks.staysPut(npc)) continue;
      if (npc.isIndoors) npc.comeOutdoors();
      const spot = spots.shift();
      const route = spot && findPath(grid, npc.tile, spot);
      // Off screen, they start from just off it, and they hurry: the player shouldn't wait for anyone to speak.
      if (route) npc.comeOver(route, (tile) => isNearView({ x: (tile.x + 0.5) * TILE_SIZE, y: (tile.y + 0.5) * TILE_SIZE }, this.scene.cameras.main.worldView, TILE_SIZE));
      else npc.halt();
    }
    visit.actors = actors;
    visit.stage = 'gathering';
    visit.since = now;
    this.hooks.onStart(script);
  }

  private startTalking(visit: Visit, now: number): void {
    for (const npc of visit.actors) npc.halt();
    visit.stage = 'talking';
    visit.since = now;
    visit.line = 0;
  }

  /** Says the next line, or, after the last one, ends the visit. */
  private nextLine(visit: Visit): void {
    const { script } = visit;
    const line = script.lines[visit.line];
    visit.line++;
    if (!line) {
      this.finish(visit);
      return;
    }
    const speaker = visit.actors.find((npc) => npc.definition.id === line.speakerId);
    if (speaker) {
      new SpeechBubble(this.scene, speaker, line.text, LINE_MS - 200);
      // Everyone turns to whoever is talking; they turn to the rest.
      for (const npc of visit.actors) if (npc !== speaker) npc.face(directionToward(npc.feetCenter, speaker.feetCenter));
      const others = visit.actors.filter((npc) => npc !== speaker);
      if (others.length > 0) {
        const middle = new Phaser.Math.Vector2(
          others.reduce((sum, npc) => sum + npc.feetCenter.x, 0) / others.length,
          others.reduce((sum, npc) => sum + npc.feetCenter.y, 0) / others.length,
        );
        speaker.face(directionToward(speaker.feetCenter, middle));
      }
    }
    if (line.effect) this.hooks.onEffect(line.effect, buildingById(script.buildingId).door);
  }

  /** Lets everyone go back to their day, except anyone being led away to the cells. */
  private finish(visit: Visit): void {
    visit.stage = 'done';
    for (const npc of visit.actors) {
      if (npc.definition.id === visit.script.arrestedId) {
        npc.goIndoors(); // Led away; they stay out of sight (and busy) until the day ends and the cells take them.
        continue;
      }
      npc.faceIdle();
      this.busy.delete(npc);
    }
  }
}

/** How far, in tiles, the player can be from a visit and still be told about it. */
export const VISIT_NOTICE_RANGE = 16;

/** Whether the player is near enough a door to notice what happens there. */
export function isNear(player: { x: number; y: number }, door: { x: number; y: number }): boolean {
  const dx = player.x / TILE_SIZE - door.x;
  const dy = player.y / TILE_SIZE - door.y;
  return Math.hypot(dx, dy) <= VISIT_NOTICE_RANGE;
}
