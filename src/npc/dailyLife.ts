/**
 * Daily life: where townsfolk go during the day, decided from their lives
 * in the world simulation. A shopkeeper stands at their shop, someone out
 * of work wanders and asks around the shops, gang members hang about the
 * shops they squeeze, an officer walks his beat, and at night everyone
 * with a home goes inside. No Phaser code here; the world scene moves the
 * sprites.
 */

import { crowdSpots } from './traces';
import type { WorldState } from '../simulation/world';
import { SOLID_TILES, type TileId } from '../world/tiles';
import { buildingById, WORLD_LAYOUT } from '../world/worldMap';
import { dayBuildingOf, spotsNear } from './townsfolk';

export type DayPart = 'morning' | 'day' | 'evening' | 'night';

/** Where each part of the day starts, as a fraction of the day. */
export const DAY_PARTS: readonly { part: DayPart; from: number }[] = [
  { part: 'morning', from: 0 },
  { part: 'day', from: 0.1 },
  { part: 'evening', from: 0.7 },
  { part: 'night', from: 0.85 },
];

/** The part of the day at a point in it (0 = start of the day, 1 = end). */
export function dayPartAt(fraction: number): DayPart {
  let current: DayPart = 'morning';
  for (const { part, from } of DAY_PARTS) if (fraction >= from) current = part;
  return current;
}

type Tile = { x: number; y: number };

/** Where someone goes next, and how long they stay. */
export interface Stop {
  tile: Tile;
  /** Seconds to stay before deciding again. */
  linger: number;
  /** Whether they go in through the door (at `tile`) and out of sight. */
  goInside: boolean;
}

/** The town a tile is in, or null on the roads and in the countryside. */
export function townAt(tile: Tile): string | null {
  for (const piece of WORLD_LAYOUT) {
    const width = piece.rows[0]?.length ?? 0;
    if (tile.x >= piece.at.x && tile.x < piece.at.x + width && tile.y >= piece.at.y && tile.y < piece.at.y + piece.rows.length) {
      return piece.id.includes('road') ? null : piece.id;
    }
  }
  return null;
}

const townTileCache = new WeakMap<object, Map<string, Tile[]>>();

/** Every walkable tile in a town, to wander between. */
export function walkableTilesIn(townId: string, grid: readonly (readonly TileId[])[]): Tile[] {
  let byTown = townTileCache.get(grid);
  if (!byTown) townTileCache.set(grid, (byTown = new Map()));
  const cached = byTown.get(townId);
  if (cached) return cached;
  const piece = WORLD_LAYOUT.find((p) => p.id === townId);
  const tiles: Tile[] = [];
  if (piece) {
    for (let y = piece.at.y; y < piece.at.y + piece.rows.length; y++) {
      for (let x = piece.at.x; x < piece.at.x + (piece.rows[0]?.length ?? 0); x++) {
        const tile = grid[y]?.[x];
        if (tile !== undefined && !SOLID_TILES.includes(tile)) tiles.push({ x, y });
      }
    }
  }
  byTown.set(townId, tiles);
  return tiles;
}

const choose = <T>(items: readonly T[], random: () => number): T | undefined =>
  items.length === 0 ? undefined : items[Math.min(items.length - 1, Math.floor(random() * items.length))];

const between = (min: number, max: number, random: () => number) => min + random() * (max - min);

/**
 * Where someone goes next, given who they are in the simulation, the part
 * of the day, and where they are now. Returns null if they should stay put.
 */
export function nextStop(
  id: string,
  world: WorldState,
  part: DayPart,
  at: Tile,
  grid: readonly (readonly TileId[])[],
  random: () => number,
): Stop | null {
  const person = world.people[id];
  if (!person) return null;
  const town = person.townId ?? townAt(at);
  const wander = (min: number, max: number): Stop | null => {
    const tile = town ? choose(walkableTilesIn(town, grid), random) : undefined;
    return tile ? { tile, linger: between(min, max, random), goInside: false } : null;
  };
  const near = (buildingId: string, min: number, max: number): Stop | null => {
    const tile = choose(spotsNear(buildingById(buildingId).door, grid), random);
    return tile ? { tile, linger: between(min, max, random), goInside: false } : null;
  };

  // Something to stare at in town (traces.ts) draws anyone with nothing better to do.
  const drift = (chance: number): Stop | null => {
    const spots = town ? crowdSpots(world, town) : [];
    const spot = spots.length > 0 && random() < chance ? choose(spots, random) : undefined;
    return spot ? near(spot, 6, 16) : null;
  };

  if (part === 'night') {
    if (!person.homeId) return wander(20, 40); // Sleeping rough: find a corner and stay there.
    return { tile: buildingById(person.homeId).door, linger: 30, goInside: true };
  }
  if (part === 'evening') return drift(0.25) ?? wander(3, 8);

  // Morning and day: wherever their life takes them.
  const markets = Object.values(world.markets).sort((a, b) => a.id.localeCompare(b.id));
  switch (person.role) {
    case 'shop-owner':
    case 'worker': {
      const shop = dayBuildingOf(id, world);
      return shop ? near(shop, 8, 20) : wander(3, 8);
    }
    case 'gang-member': {
      // Hang about the shops the gang squeezes.
      const gang = Object.values(world.gangs).find((g) => g.memberIds.includes(id));
      const targets = markets.filter((m) => gang?.rackets[m.id]).map((m) => m.buildingId);
      const target = choose(targets, random);
      return target ? near(target, 6, 14) : wander(4, 10);
    }
    case 'officer': {
      // Walk the beat: the shops he protects, and the streets between them.
      const beat = markets.filter((m) => world.officers[id]?.beats[m.id]).map((m) => m.buildingId);
      const target = random() < 0.5 ? choose(beat, random) : undefined;
      return target ? near(target, 4, 8) : wander(3, 6);
    }
    case 'politician': {
      // Checks on the shops he owns, then goes home.
      const owned = markets.filter((m) => m.ownerId === id).map((m) => m.buildingId);
      const target = random() < 0.6 ? choose(owned, random) : (person.homeId ?? undefined);
      return target ? near(target, 6, 14) : wander(4, 10);
    }
    case 'catcher': {
      // Off to the creature store, the breeder or the kennel in town, or out about the streets.
      const trade = markets.filter((m) => (m.kind === 'creatureStore' || m.kind === 'breeder' || m.kind === 'kennel') && town && buildingById(m.buildingId).townId === town).map((m) => m.buildingId);
      const target = random() < 0.5 ? choose(trade, random) : undefined;
      return target ? near(target, 4, 10) : wander(6, 14);
    }
    case 'unemployed': {
      // Mostly wandering; sometimes asking around the shops for work.
      const nosy = drift(0.4);
      if (nosy) return nosy;
      const shops = markets.filter((m) => town && buildingById(m.buildingId).townId === town).map((m) => m.buildingId);
      const shop = random() < 0.3 ? choose(shops, random) : undefined;
      return shop ? near(shop, 3, 6) : wander(3, 8);
    }
  }
}

/**
 * The shortest walk between two tiles, avoiding anything solid, as the
 * tiles to step through (not including the start). Null if there's no way.
 */
export function findPath(grid: readonly (readonly TileId[])[], from: Tile, to: Tile): Tile[] | null {
  if (from.x === to.x && from.y === to.y) return [];
  const key = (t: Tile) => t.y * 10_000 + t.x;
  const cameFrom = new Map<number, Tile | null>([[key(from), null]]);
  const queue: Tile[] = [from];
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = { x: cell.x + dx, y: cell.y + dy };
      const tile = grid[next.y]?.[next.x];
      if (tile === undefined || SOLID_TILES.includes(tile) || cameFrom.has(key(next))) continue;
      cameFrom.set(key(next), cell);
      if (next.x === to.x && next.y === to.y) {
        const path: Tile[] = [];
        for (let step: Tile | null = next; step && key(step) !== key(from); step = cameFrom.get(key(step)) ?? null) {
          path.unshift(step);
        }
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}
