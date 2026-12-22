/**
 * Inside Town Hall (docs/STORYLINE.md, Chapter 5): one big room, the first
 * building the player can walk into. Like the caves it is a place of its
 * own, hidden in the forest far from any road. Unlike them it is laid over
 * the map as the game loads, not drawn into WORLD_MAP, so adding or
 * changing it never makes a saved game start again from a fresh map.
 *
 * Three partitions cross the room, each with a single gap on the carpet:
 * whoever stands in a gap can't be walked round.
 */

import { onSquare } from './worldSquares';
import { parseAsciiMap, type TileId } from './tiles';

interface Cell {
  x: number;
  y: number;
}

/** The room: `G` wall, `M` marble, `R` carpet, `K` desk, `=` the doormat. The back of the room is at the top. */
const ROOM: readonly string[] = [
  'GGGGGGGGGGGGGGG',
  'GMMMMRRRRRMMMMG',
  'GMKKMRRRRRMKKMG',
  'GMMMMRRRRRMMMMG',
  'GMMMMMRRRMMMMMG',
  'GMMMMMMRMMMMMMG',
  'GGGGGGGRGGGGGGG',
  'GMMMMMMRMMMMMMG',
  'GMKKKMMRMMKKKMG',
  'GMMMMMMRMMMMMMG',
  'GGGGGGGRGGGGGGG',
  'GMMMMMMRMMMMMMG',
  'GMKKKMMRMMKKKMG',
  'GMMMMMMRMMMMMMG',
  'GGGGGGGRGGGGGGG',
  'GMMMMMMRMMMMMMG',
  'GMKMMMMRMMMMKMG',
  'GMMMMMMRMMMMMMG',
  'GMMMMMRRRMMMMMG',
  'GGGGGGG=GGGGGGG',
];

/** Darkness all round the room, wide enough that the forest never shows at the edge of the screen. */
const MARGIN: Cell = { x: 12, y: 8 };
const WIDTH = ROOM[0].length;

/** The whole patch, darkness and room, and its top-left corner in world tiles. */
export const TOWN_HALL_PATCH: { at: Cell; rows: readonly string[] } = {
  at: onSquare(2, 0, 8, 12),
  rows: [
    ...Array.from({ length: MARGIN.y }, () => 'X'.repeat(WIDTH + 2 * MARGIN.x)),
    ...ROOM.map((row) => 'X'.repeat(MARGIN.x) + row + 'X'.repeat(MARGIN.x)),
    ...Array.from({ length: MARGIN.y }, () => 'X'.repeat(WIDTH + 2 * MARGIN.x)),
  ],
};

/** A tile of the room in world tiles. */
const inRoom = (x: number, y: number): Cell => ({ x: TOWN_HALL_PATCH.at.x + MARGIN.x + x, y: TOWN_HALL_PATCH.at.y + MARGIN.y + y });

/** The doormat: stepping on it leaves the building. */
export const TOWN_HALL_EXIT: Cell = inRoom(7, ROOM.length - 1);
/** Where the player stands on coming in. */
export const TOWN_HALL_ENTRANCE: Cell = inRoom(7, ROOM.length - 3);
/** The gaps in the partitions, nearest the door first: the only ways on. */
export const TOWN_HALL_GAPS: readonly Cell[] = [inRoom(7, 14), inRoom(7, 10), inRoom(7, 6)];
/** The middle of the back of the room. */
export const TOWN_HALL_BACK: Cell = inRoom(7, 2);

/** Where the boss stands, where her creature looms (its middle), and where the hostages cower behind it. */
export const TOWN_HALL_BOSS: Cell = inRoom(7, 2);
export const TOWN_HALL_BEAST: Cell = inRoom(10, 3);
export const TOWN_HALL_HOSTAGES: readonly Cell[] = [inRoom(12, 1), inRoom(13, 1), inRoom(13, 2), inRoom(13, 3)];

/** Whether a tile is at the back of the room, past the last gap. */
export function isAtTownHallBack(tile: Cell): boolean {
  return isInTownHall(tile) && tile.y < inRoom(0, 6).y;
}

/** Whether a tile is inside the room. */
export function isInTownHall(tile: Cell): boolean {
  const corner = inRoom(0, 0);
  return tile.x >= corner.x && tile.x < corner.x + WIDTH && tile.y >= corner.y && tile.y < corner.y + ROOM.length;
}

/** The world's tiles with the room laid in. Laying it again changes nothing, so saved maps can have it too. */
export function withTownHall(grid: readonly (readonly TileId[])[]): TileId[][] {
  const next = grid.map((row) => [...row]);
  parseAsciiMap(TOWN_HALL_PATCH.rows).forEach((row, y) => row.forEach((tile, x) => (next[TOWN_HALL_PATCH.at.y + y][TOWN_HALL_PATCH.at.x + x] = tile)));
  return next;
}
