/**
 * The secret ranch (docs/STORYLINE.md, Chapter 6; the user's design,
 * 2026-12-27). From outside it's a tiny sewage museum at the end of a path
 * through the trees behind Hollowford, and it has never been open. Its back
 * door leads to the ranch, which like the island (islandMap.ts) is a place
 * of its own, laid over the forest as the game loads, so saved games carry
 * on unharmed. The world map shows forest there (`isInRanch`).
 *
 * One way through, from the bottom to the top: five double gates in the
 * fences, the big house and its great hall, the store and the lab. Whoever stands in a gap
 * can't be walked round. Just inside is a garden where somebody has cut the
 * bushes into rings (story/grays.ts), added at the bottom on 2026-12-30: every
 * row above it kept its number, and the ranch moved to where there was room.
 */

import { parseAsciiMap, TILE, type TileId } from './tiles';

interface Cell {
  x: number;
  y: number;
}

/** `F` fence, `B`/`D`/`P` steel walls, floor and crates, `G`/`M`/`R`/`K` the house, `T` trees and bushes, `#` the back of the museum, `=` the path. */
const RANCH: readonly string[] = [
  'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
  'BDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDB',
  'BDDDDPDDDDDPDDDDDPDDDDDPDDDDDPDDDDB',
  'BDDDDPDDDDDPDDDDDPDDDDDPDDDDDPDDDDB',
  'BDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDB',
  'BDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDB',
  'BDDDDDDDKKDDDDDDDDDDDDDDDKKDDDDDDDB',
  'BDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDB',
  'BBBBBBBBBBBBBBBBBDBBBBBBBBBBBBBBBBB',
  'BDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDB',
  'BDDPPDPPDDPPDDDDDDDDDDPPDDPPDPPDDDB',
  'BDDPPDPPDDPPDDDDDDDDDDPPDDPPDPPDDDB',
  'BDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDB',
  'BBBBBBBBBBBBBBBBBDBBBBBBBBBBBBBBBBB',
  'GMMMMMMMMMMMMMMMMRMMMMMMMMMMMMMMMMG',
  'GMMMKKKKKKMMMMMMRRRMMMMMMKKKKKKMMMG',
  'GMMMMMMMMMMMMMMMMRMMMMMMMMMMMMMMMMG',
  'GMKMMMMMMMMMMMMMRRRMMMMMMMMMMMMMKMG',
  'GMMMMMMMMMMMMMRRRRRRRMMMMMMMMMMMMMG',
  'GMMMMMMMMMMMMRRRRRRRRRMMMMMMMMMMMMG',
  'GMKMMMMMMMMMMRRRRRRRRRMMMMMMMMMMKMG',
  'GMMMMMMMMMMMMRRRRRRRRRMMMMMMMMMMMMG',
  'GMMMMMMMMMMMMMRRRRRRRMMMMMMMMMMMMMG',
  'GMKMMMMMMMMMMMMMRRRMMMMMMMMMMMMMKMG',
  'GMMMMMMMMMMMMMMMMRMMMMMMMMMMMMMMMMG',
  'GMMMMMMMMMMMMMMMMRMMMMMMMMMMMMMMMMG',
  'GGGGGGGGGGGGGGGGGRGGGGGGGGGGGGGGGGG',
  'F,.,...T.........=.........T...,.,F',
  'F..~~~~..........=..........~~~~..F',
  'F..~~~~...,......=......,...~~~~..F',
  'F........T.......=.......T........F',
  'FFFFFFFFFFFFFFFFF=FFFFFFFFFFFFFFFFF',
  'FFFFFFFFFFFFFFFFF=FFFFFFFFFFFFFFFFF',
  'F....,..........F=F..........,....F',
  'F...............F=F...............F',
  'F....O......,....=....,......O....F',
  'F................=................F',
  'FFFFFFFFFFFFFFFFF=FFFFFFFFFFFFFFFFF',
  'FFFFFFFFFFFFFFFFF=FFFFFFFFFFFFFFFFF',
  'Fqqqqqqqqqqqqqqqq=qqqqqqqqqqqqqqqqF',
  'FqqPPqqPPqqPPqqqq=qqqqPPqqPPqqPPqqF',
  'FqqPPqqPPqqPPqqqq=qqqqPPqqPPqqPPqqF',
  'Fqqqqqqqqqqqqqqqq=qqqqqqqqqqqqqqqqF',
  'FFFFFFFFFFFFFFFFF=FFFFFFFFFFFFFFFFF',
  'FFFFFFFFFFFFFFFFF=FFFFFFFFFFFFFFFFF',
  'Fffffffffffffff..=..ffffffffffffffF',
  'Fffffffffffffff..=..ffffffffffffffF',
  'Fffffffffffffff..=..ffffffffffffffF',
  'Fffffffffffffff..=..ffffffffffffffF',
  'FFFFFFFFFFFFFFFFF=FFFFFFFFFFFFFFFFF',
  'FFFFFFFFFFFFFFFFF=FFFFFFFFFFFFFFFFF',
  'F.....,..........=.........,......F',
  'F..OO............=............T...F',
  'F..........,.....=...,............F',
  'F................=................F',
  'FFFFFFFFFFFFFFFFF=FFFFFFFFFFFFFFFFF',
  'FFFFFFFFFFFFFFFFF=FFFFFFFFFFFFFFFFF',
  'F.......,........=........,.......F',
  'F................=................F',
  'F.....,..........=.............,..F',
  'F...............===...............F',
  'FFFFFFFFFFFFFFFFF=FFFFFFFFFFFFFFFFF',
  'F............TT..=..TT............F',
  'F...........TT.,,=,,.TT...........F',
  'F...........T.,.T=T.,.T...........F',
  'F..........T.,.T.=.T.,.T..........F',
  'F..........T.,T._=_.T,.T..........F',
  'F..........T..T._=_.T..T..........F',
  'F..........T.,T._=_.T,.T..........F',
  'F..........T.,.T.=.T.,.T..........F',
  'F...........T.,.T=T.,.T...........F',
  'F...........TT.,,=,,.TT...........F',
  'F............TT..=..TT............F',
  'F................=................F',
  '#################=#################',
];

export const RANCH_AT: Cell = { x: 140, y: 133 };
export const RANCH_SIZE = { width: RANCH[0].length, height: RANCH.length } as const;
/** A tile of the ranch in world tiles. */
export const onRanch = (x: number, y: number): Cell => ({ x: RANCH_AT.x + x, y: RANCH_AT.y + y });

/** The museum's back door: stepping on it goes back out. */
export const RANCH_EXIT: Cell = onRanch(17, 74);
export const RANCH_ENTRANCE: Cell = onRanch(17, 72);
/** The middle of the rings cut in the garden. */
export const RANCH_RINGS: Cell = onRanch(17, 67);
export const RANCH_MIDDLE: Cell = onRanch(17, 37);

/** The gaps, nearest the door first: two to each fence, then the house, the store and the lab. */
export const RANCH_GAPS: readonly Cell[] = [56, 55, 50, 49, 44, 43, 38, 37, 32, 31, 26, 13, 8].map((y) => onRanch(17, y));
/** The five tanks in the lab, each two tiles tall. (The top tile of each.) */
export const RANCH_TANKS: readonly Cell[] = [5, 11, 17, 23, 29].map((x) => onRanch(x, 2));
/** The doctor's desk, with the papers on it. */
export const RANCH_DESK: Cell = onRanch(8, 6);

/** The middle of the great hall's carpet, where the Master of the Evening stands. */
export const HALL_MIDDLE: Cell = onRanch(17, 19);
/** Whether a tile is in the great hall, a few steps in from its door: far enough to be noticed. */
export const isInHall = ({ x, y }: Cell) => x > RANCH_AT.x && x < RANCH_AT.x + RANCH_SIZE.width - 1 && y >= RANCH_AT.y + 14 && y <= RANCH_AT.y + 23;

export function isInRanch({ x, y }: Cell): boolean {
  return x >= RANCH_AT.x && x < RANCH_AT.x + RANCH_SIZE.width && y >= RANCH_AT.y && y < RANCH_AT.y + RANCH_SIZE.height;
}

/** What's left once it's flattened: buildings and fences are rubble, and the ground is torn up. All of it can be walked over. */
const flattened = (tile: TileId): TileId =>
  tile === TILE.PATH ? TILE.PATH : ([TILE.BULKHEAD, TILE.PIPES, TILE.HALL_WALL, TILE.DESK, TILE.WALL, TILE.FENCE, TILE.BOULDER] as TileId[]).includes(tile) ? TILE.RUBBLE : TILE.SCORCHED;

/** The ranch's own tiles, whole or flattened, in world tiles. */
export function ranchTiles(gone: boolean): (Cell & { tile: TileId })[] {
  return parseAsciiMap(RANCH).flatMap((row, y) => row.map((tile, x) => ({ ...onRanch(x, y), tile: gone ? flattened(tile) : tile })));
}

// --- outside, behind Hollowford ---

const LANE_AT: Cell = { x: 2, y: 456 };
/** `m` trees with the museum drawn over them, `d` its door, `.` cleared, `T` trees left standing. */
const LANE: readonly string[] = [
  'TTTTTTTTT',
  'TmmmmTTTT',
  'TmmmmTTTT',
  'TT.d..TTT',
  'TT.....TT',
  'TTTTT..TT',
  'TTTTTT...',
];
const lane = LANE.flatMap((row, y) => [...row].map((char, x) => ({ char, x: LANE_AT.x + x, y: LANE_AT.y + y })));

/** The museum's top-left corner. It's four tiles wide and two tall, over trees nobody can walk through. */
export const MUSEUM_AT: Cell = { x: LANE_AT.x + 1, y: LANE_AT.y + 1 };
export const MUSEUM_DOOR: Cell = (({ x, y }) => ({ x, y }))(lane.find((c) => c.char === 'd')!);
/** Where the juice van parks: the edge of Hollowford's fields, by the start of the path. */
export const MUSEUM_PARKING: Cell = { x: LANE_AT.x + 10, y: LANE_AT.y + 6 };

/** Where the ranch was until 2026-12-30. An older save still has it there, and it goes back to being forest. */
const OLD_RANCH = { x: 140, y: 54, width: 35, height: 62 } as const;

/** The world's tiles with the ranch, and the path to it, laid in. Laying them again changes nothing. */
export function withRanch(grid: readonly (readonly TileId[])[], gone: boolean): TileId[][] {
  const next = grid.map((row) => [...row]);
  for (let y = OLD_RANCH.y; y < OLD_RANCH.y + OLD_RANCH.height; y++) for (let x = OLD_RANCH.x; x < OLD_RANCH.x + OLD_RANCH.width; x++) next[y][x] = TILE.TREE;
  for (const { x, y, tile } of ranchTiles(gone)) next[y][x] = tile;
  for (const { char, x, y } of lane) if ((char === '.' || char === 'd') && next[y][x] === TILE.TREE) next[y][x] = char === 'd' ? TILE.PATH : TILE.GRASS;
  return next;
}
