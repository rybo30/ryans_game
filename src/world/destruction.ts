import type { Creature } from '../creatures/creature';
import { TILE, type TileId } from './tiles';

/**
 * How hard each kind of map object is to break. A blast breaks a tile when
 * the creature's attack skill is at least the tile's toughness. Tiles not
 * listed here (water, and ground that is already destroyed) can't be broken.
 */
export const TILE_TOUGHNESS: Readonly<Partial<Record<TileId, number>>> = {
  [TILE.GRASS]: 1,
  [TILE.FLOWERS]: 1,
  [TILE.FARMLAND]: 1,
  [TILE.TREE]: 2,
  [TILE.QUARRY]: 2,
  [TILE.FENCE]: 2,
  [TILE.PATH]: 3,
  [TILE.WALL]: 5,
};

/** What each breakable tile turns into. */
export const DESTROYED_TILE: Readonly<Partial<Record<TileId, TileId>>> = {
  [TILE.GRASS]: TILE.SCORCHED,
  [TILE.FLOWERS]: TILE.SCORCHED,
  [TILE.FARMLAND]: TILE.SCORCHED,
  [TILE.TREE]: TILE.SCORCHED,
  [TILE.QUARRY]: TILE.SCORCHED,
  [TILE.FENCE]: TILE.SCORCHED,
  [TILE.PATH]: TILE.SCORCHED,
  [TILE.WALL]: TILE.RUBBLE,
};

/** How far, in tiles, a creature's outside-battle power reaches: its level. */
export function blastRadius(creature: Creature): number {
  return creature.level;
}

export interface TilePos {
  x: number;
  y: number;
}

/** Every tile within `radius` tiles of `center` (a circle), clipped to the map. */
export function tilesInRadius(center: TilePos, radius: number, width: number, height: number): TilePos[] {
  const tiles: TilePos[] = [];
  for (let y = Math.max(0, center.y - radius); y <= Math.min(height - 1, center.y + radius); y++) {
    for (let x = Math.max(0, center.x - radius); x <= Math.min(width - 1, center.x + radius); x++) {
      const dx = x - center.x;
      const dy = y - center.y;
      if (dx * dx + dy * dy <= radius * radius) tiles.push({ x, y });
    }
  }
  return tiles;
}

export interface TileChange extends TilePos {
  from: TileId;
  to: TileId;
}

export interface BlastResult {
  /** The map after the blast. The original grid is not changed. */
  grid: TileId[][];
  /** Every tile that was destroyed. */
  changes: TileChange[];
}

/**
 * A creature unleashes its outside-battle power at `center`: every tile in
 * range that is weak enough for its attack skill is destroyed, except any
 * `isProtected` says can't be (the story keeps towns' edges standing).
 */
export function blast(grid: readonly (readonly TileId[])[], center: TilePos, creature: Creature, isProtected: (tile: TilePos) => boolean = () => false): BlastResult {
  const next = grid.map((row) => [...row]);
  const changes: TileChange[] = [];
  const height = grid.length;
  const width = grid[0]?.length ?? 0;

  for (const { x, y } of tilesInRadius(center, blastRadius(creature), width, height)) {
    const from = grid[y][x];
    const toughness = TILE_TOUGHNESS[from];
    const to = DESTROYED_TILE[from];
    if (toughness === undefined || to === undefined || creature.attack < toughness || isProtected({ x, y })) continue;
    next[y][x] = to;
    changes.push({ x, y, from, to });
  }
  return { grid: next, changes };
}
