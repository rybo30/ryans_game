/**
 * Inside the Presidential building (docs/STORYLINE.md, Chapter 9): three
 * halls and the Council's chamber at the back. Like Town Hall's room
 * (townHallRoom.ts) it is a place of its own, laid over the forest as the
 * game loads, so saved games carry on unharmed. Each partition has one gap:
 * whoever stands in it can't be walked round.
 */

import { parseAsciiMap, type TileId } from './tiles';
import { underground } from './worldSquares';

interface Cell {
  x: number;
  y: number;
}

/** `G` wall, `M` marble, `R` carpet, `K` desk, `=` the doormat. The chamber is at the top, with the Council's long table. */
const ROOM: readonly string[] = [
  'GGGGGGGGGGGGGGGGGGGGG',
  'GMMMMMMMMMMMMMMMMMMMG',
  'GMMMMKKKKKKKKKKKMMMMG',
  'GMMMMMRRRRRRRRRMMMMMG',
  'GMMMMMRRRRRRRRRMMMMMG',
  'GMMMMMMRRRRRRRMMMMMMG',
  'GMMMMMMMMRRRMMMMMMMMG',
  'GGGGGGGGGGRGGGGGGGGGG',
  'GMMMMMMMMMRMMMMMMMMMG',
  'GMKMMKMMMMRMMMMKMMKMG',
  'GMMMMMMMMMRMMMMMMMMMG',
  'GGGGGGGGGGRGGGGGGGGGG',
  'GMMMMMMMMMRMMMMMMMMMG',
  'GMKKKKMMMMRMMMMKKKKMG',
  'GMMMMMMMMMRMMMMMMMMMG',
  'GGGGGGGGGGRGGGGGGGGGG',
  'GMMMMMMMMMRMMMMMMMMMG',
  'GMKMMMMMMMRMMMMMMMKMG',
  'GMMMMMMMMMRMMMMMMMMMG',
  'GMKMMMMMMRRRMMMMMMKMG',
  'GMMMMMMMRRRRRMMMMMMMG',
  'GGGGGGGGGG=GGGGGGGGGG',
];

/** Darkness all round, wide enough that the forest never shows at the edge of the screen. */
const MARGIN: Cell = { x: 12, y: 8 };
const WIDTH = ROOM[0].length;

/** The whole patch, darkness and room, and its top-left corner in world tiles. */
export const COUNCIL_PATCH: { at: Cell; rows: readonly string[] } = {
  at: underground(145),
  rows: [
    ...Array.from({ length: MARGIN.y }, () => 'X'.repeat(WIDTH + 2 * MARGIN.x)),
    ...ROOM.map((row) => 'X'.repeat(MARGIN.x) + row + 'X'.repeat(MARGIN.x)),
    ...Array.from({ length: MARGIN.y }, () => 'X'.repeat(WIDTH + 2 * MARGIN.x)),
  ],
};

const inRoom = (x: number, y: number): Cell => ({ x: COUNCIL_PATCH.at.x + MARGIN.x + x, y: COUNCIL_PATCH.at.y + MARGIN.y + y });

/** The doormat: stepping on it leaves the building. */
export const COUNCIL_EXIT: Cell = inRoom(10, ROOM.length - 1);
/** Where the player stands on coming in. */
export const COUNCIL_ENTRANCE: Cell = inRoom(10, ROOM.length - 3);
/** The gaps in the partitions, nearest the door first: the only ways on. */
export const COUNCIL_GAPS: readonly Cell[] = [inRoom(10, 15), inRoom(10, 11), inRoom(10, 7)];
/** The middle of the chamber. */
export const COUNCIL_CHAMBER: Cell = inRoom(10, 4);
/** Where the five councillors stand, behind their table, and where the rival does, beside it. */
export const COUNCIL_SEATS: readonly Cell[] = [inRoom(10, 1), inRoom(8, 1), inRoom(12, 1), inRoom(6, 1), inRoom(14, 1)];
export const COUNCIL_RIVAL: Cell = inRoom(16, 3);

/** Where the Council's five pets loom, in the order they come out: down both sides of the chamber. */
export const COUNCIL_PETS: readonly Cell[] = [inRoom(5, 5), inRoom(16, 5), inRoom(3, 3), inRoom(18, 3), inRoom(2, 5)];

/** Whether a tile is inside the building. */
export function isInCouncil(tile: Cell): boolean {
  const corner = inRoom(0, 0);
  return tile.x >= corner.x && tile.x < corner.x + WIDTH && tile.y >= corner.y && tile.y < corner.y + ROOM.length;
}
/** Whether a tile is in the chamber, past the last gap. */
export const isInChamber = (tile: Cell) => isInCouncil(tile) && tile.y < COUNCIL_GAPS[2].y;

/** The world's tiles with the building laid in. Laying it again changes nothing. */
export function withCouncilRoom(grid: readonly (readonly TileId[])[]): TileId[][] {
  const next = grid.map((row) => [...row]);
  parseAsciiMap(COUNCIL_PATCH.rows).forEach((row, y) => row.forEach((tile, x) => (next[COUNCIL_PATCH.at.y + y][COUNCIL_PATCH.at.x + x] = tile)));
  return next;
}
