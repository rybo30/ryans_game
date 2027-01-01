/**
 * Inside the submarine (docs/STORYLINE.md, Chapter 8): one long steel
 * corridor of four rooms. Like Town Hall (townHallRoom.ts) it is a place of
 * its own, hidden in the forest and laid over the map as the game loads, so
 * saved games carry on unharmed.
 *
 * Three bulkheads cross it, each with a single hatchway: whoever stands in
 * one can't be walked round.
 */

import { RESERVES } from './reserves';
import { underground } from './worldSquares';
import { parseAsciiMap, type TileId } from './tiles';

interface Cell {
  x: number;
  y: number;
}

/** `B` bulkhead, `D` deck, `P` pipes and crates, `R` the mat under the ladder. The way in is on the left. */
const ROOM: readonly string[] = [
  'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
  'BDDDDDDBDDDDDDDBDDDDDDDBDDDDDDB',
  'BDPPDDDBDPPDPPDBDPDDDPDBDDDDDDB',
  'BDDDDDDBDDDDDDDBDDDDDDDBDDDDDDB',
  'BRDDDDDDDDDDDDDDDDDDDDDDDDDDDDB',
  'BDDDDDDBDDDDDDDBDDDDDDDBDDDDDDB',
  'BDPPDDDBDPPDPPDBDPDDDPDBDDDDDDB',
  'BDDDDDDBDDDDDDDBDDDDDDDBDDDDDDB',
  'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
];

/** Darkness all round, so the forest never shows at the edge of the screen. */
const MARGIN: Cell = { x: 12, y: 8 };
const WIDTH = ROOM[0].length;

/** The whole patch, darkness and rooms, and its top-left corner in world tiles. */
export const SUBMARINE_PATCH: { at: Cell; rows: readonly string[] } = {
  at: underground(261),
  rows: [
    ...Array.from({ length: MARGIN.y }, () => 'X'.repeat(WIDTH + 2 * MARGIN.x)),
    ...ROOM.map((row) => 'X'.repeat(MARGIN.x) + row + 'X'.repeat(MARGIN.x)),
    ...Array.from({ length: MARGIN.y }, () => 'X'.repeat(WIDTH + 2 * MARGIN.x)),
  ],
};

const inRoom = (x: number, y: number): Cell => ({ x: SUBMARINE_PATCH.at.x + MARGIN.x + x, y: SUBMARINE_PATCH.at.y + MARGIN.y + y });

/** The ladder: stepping on its mat climbs back out. */
export const SUBMARINE_LADDER: Cell = inRoom(1, 4);
/** Where the player stands on climbing down. */
export const SUBMARINE_ENTRANCE: Cell = inRoom(3, 4);
/** The hatchways, nearest the ladder first: the only ways on. */
export const SUBMARINE_HATCHWAYS: readonly Cell[] = [inRoom(7, 4), inRoom(15, 4), inRoom(23, 4)];
/** Where the passengers are kept, in the last room. The first is where Tuppence stands. */
export const SUBMARINE_PASSENGERS: readonly Cell[] = [inRoom(27, 4), inRoom(28, 2), inRoom(26, 2), inRoom(28, 6), inRoom(26, 6)];

/** The wheel, at the very front. */
export const SUBMARINE_HELM: Cell = inRoom(29, 4);

/** Whether a tile is aboard. */
export function isAboard(tile: Cell): boolean {
  const corner = inRoom(0, 0);
  return tile.x >= corner.x && tile.x < corner.x + WIDTH && tile.y >= corner.y && tile.y < corner.y + ROOM.length;
}

// --- outside, at the Blue Lagoon ---

const lagoon = RESERVES.find((r) => r.id === 'reserve-blue-lagoon')!.at;
/** The end of the Lagoon's west road, at the water's edge, where the submarine comes up. */
export const SUBMARINE_DOCK: Cell = { x: lagoon.x + 10, y: lagoon.y + 19 };
/** Where the van stops, a short walk from it. */
export const LAGOON_ARRIVAL: Cell = { x: lagoon.x + 3, y: lagoon.y + 19 };

/** The world's tiles with the submarine laid in. Laying it again changes nothing. */
export function withSubmarine(grid: readonly (readonly TileId[])[]): TileId[][] {
  const next = grid.map((row) => [...row]);
  parseAsciiMap(SUBMARINE_PATCH.rows).forEach((row, y) => row.forEach((tile, x) => (next[SUBMARINE_PATCH.at.y + y][SUBMARINE_PATCH.at.x + x] = tile)));
  return next;
}
