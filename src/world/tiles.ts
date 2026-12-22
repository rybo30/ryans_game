import { DOOR_CHARS } from './buildings';

/**
 * Tile types used by world maps. The numeric id is the tile's index in the
 * tileset texture, so the order here must match the tileset drawing order.
 */
export const TILE = {
  GRASS: 0,
  FLOWERS: 1,
  PATH: 2,
  TREE: 3,
  WATER: 4,
  WALL: 5,
  /** What grass, flowers, roads, and trees become when destroyed. */
  SCORCHED: 6,
  /** What buildings become when destroyed. */
  RUBBLE: 7,
  /** Fields of crops: farmland, worked by farm hands. */
  FARMLAND: 8,
  /** Broken rock and spoil heaps around a mining town's mines; also the dug ground of a building site. */
  QUARRY: 9,
  /** A wooden hoarding round a building site. */
  FENCE: 10,
  /** Molten rock in a volcano's crater (solid: no walking in it). */
  LAVA: 11,
  /** Rock face: a volcano's slopes, a cliff, or a quarry's crag (solid). */
  CLIFF: 12,
  /** Water falling over a rim into a lagoon (solid). */
  WATERFALL: 13,
  /** Sand at a lagoon's beach: walkable. */
  SAND: 14,
  /** Shallow water at a lagoon's edge: walkable, though it is water. */
  SHALLOW: 15,
  /** A steaming hot spring's pool, where fire creatures gather (solid, like water). */
  HOT_SPRING: 16,
  /** A big rock on open ground, where earth creatures gather (solid). */
  BOULDER: 17,
  /** Inside Town Hall (townHallRoom.ts): marble floor, red carpet, white and gold wall (solid), a desk (solid), and the dark outside the room (solid). */
  MARBLE: 18,
  CARPET: 19,
  HALL_WALL: 20,
  DESK: 21,
  VOID: 22,
  /** Inside the submarine (submarineRoom.ts): steel deck, a riveted bulkhead (solid), and pipes and crates (solid). */
  DECK: 23,
  BULKHEAD: 24,
  PIPES: 25,
} as const;

export type TileId = (typeof TILE)[keyof typeof TILE];

/** Number of tile types, and so the number of tiles in the tileset. */
export const TILE_COUNT = Object.keys(TILE).length;

/** Size of one tile in pixels. */
export const TILE_SIZE = 16;

/** Tiles the player cannot walk through. */
export const SOLID_TILES: readonly TileId[] = [TILE.TREE, TILE.WATER, TILE.WALL, TILE.FENCE, TILE.LAVA, TILE.CLIFF, TILE.WATERFALL, TILE.HOT_SPRING, TILE.BOULDER, TILE.HALL_WALL, TILE.DESK, TILE.VOID, TILE.BULKHEAD, TILE.PIPES];

const CHAR_TO_TILE: Record<string, TileId> = {
  '.': TILE.GRASS,
  ',': TILE.FLOWERS,
  '=': TILE.PATH,
  T: TILE.TREE,
  '~': TILE.WATER,
  '#': TILE.WALL,
  _: TILE.SCORCHED,
  '%': TILE.RUBBLE,
  f: TILE.FARMLAND,
  q: TILE.QUARRY,
  F: TILE.FENCE,
  L: TILE.LAVA,
  C: TILE.CLIFF,
  W: TILE.WATERFALL,
  N: TILE.SAND,
  U: TILE.SHALLOW,
  H: TILE.HOT_SPRING,
  O: TILE.BOULDER,
  M: TILE.MARBLE,
  R: TILE.CARPET,
  G: TILE.HALL_WALL,
  K: TILE.DESK,
  X: TILE.VOID,
  D: TILE.DECK,
  B: TILE.BULKHEAD,
  P: TILE.PIPES,
};

/**
 * Convert an ASCII map into a grid of tile ids. Door letters (see
 * `buildings.ts`) become path.
 * Throws if rows differ in length or contain unknown characters, so map
 * typos fail loudly instead of rendering strangely.
 */
export function parseAsciiMap(rows: readonly string[]): TileId[][] {
  if (rows.length === 0) throw new Error('Map has no rows');
  const width = rows[0].length;

  return rows.map((row, y) => {
    if (row.length !== width) {
      throw new Error(`Map row ${y} has length ${row.length}, expected ${width}`);
    }
    return [...row].map((ch, x) => {
      const tile = DOOR_CHARS[ch] ? TILE.PATH : CHAR_TO_TILE[ch];
      if (tile === undefined) throw new Error(`Unknown map character '${ch}' at (${x}, ${y})`);
      return tile;
    });
  });
}

const TILE_TO_CHAR: Readonly<Record<number, string>> = Object.fromEntries(
  Object.entries(CHAR_TO_TILE).map(([ch, tile]) => [tile, ch]),
);

/** The reverse of `parseAsciiMap`: a grid of tile ids back to text rows. */
export function toAsciiMap(grid: readonly (readonly TileId[])[]): string[] {
  return grid.map((row) =>
    row
      .map((tile) => {
        const ch = TILE_TO_CHAR[tile];
        if (ch === undefined) throw new Error(`No map character for tile ${tile}`);
        return ch;
      })
      .join(''),
  );
}
