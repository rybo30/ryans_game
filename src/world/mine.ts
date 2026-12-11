/**
 * The Abandoned Mine's shafts: three levels going down into the hill, each
 * a chamber of rock in the forest above the mine, linked by stairs (see
 * caves.ts for how links work). The mine's mouth is a stair on its north
 * edge (reserves.ts paints it), and each level has a stair up and, except the
 * deepest, a stair down.
 */

import type { CaveLink } from './caves';
import { RESERVES } from './reserves';
import { onSquare } from './worldSquares';

interface Cell {
  x: number;
  y: number;
}

/** The mine reserve's top-left corner (reserves.ts) and its mouth stair, in its own tiles. */
const MINE_AT: Cell = RESERVES.find((r) => r.id === 'reserve-abandoned-mine')!.at;
const MOUTH_LOCAL: Cell = { x: 18, y: 1 };
const MOUTH: Cell = { x: MINE_AT.x + MOUTH_LOCAL.x, y: MINE_AT.y + MOUTH_LOCAL.y };
/** The grass just outside the mouth, where the player comes up. */
const SURFACE: Cell = { x: MOUTH.x, y: MOUTH.y - 1 };

const WIDTH = 11;
const HEIGHT = 9;
/** Stair positions in each level (local to the level): up on the west, down on the east. */
const UP: Cell = { x: 1, y: 4 };
const DOWN: Cell = { x: 9, y: 4 };
/** Where the player arrives from above (beside the up stair) and from below (beside the down stair). */
const FROM_ABOVE: Cell = { x: 2, y: 4 };
const FROM_BELOW: Cell = { x: 8, y: 4 };

/** A level of the mine: its top-left corner in world tiles. */
export interface MineLevel {
  id: string;
  at: Cell;
  deepest: boolean;
}

export const MINE_LEVELS: readonly MineLevel[] = [
  { id: 'mine-level-1', at: onSquare(2, 4, 162, -2), deepest: false },
  { id: 'mine-level-2', at: onSquare(2, 4, 178, -2), deepest: false },
  { id: 'mine-level-3', at: onSquare(2, 4, 194, -2), deepest: true },
];

const inLevel = (level: MineLevel, c: Cell): Cell => ({ x: level.at.x + c.x, y: level.at.y + c.y });

/** A level as text: rock rim, stone floor, a path on each stair. */
function levelRows(level: MineLevel): string[] {
  const stairs = new Set([`${UP.x},${UP.y}`, ...(level.deepest ? [] : [`${DOWN.x},${DOWN.y}`])]);
  const rows: string[] = [];
  for (let y = 0; y < HEIGHT; y++) {
    let row = '';
    for (let x = 0; x < WIDTH; x++) {
      const border = x === 0 || y === 0 || x === WIDTH - 1 || y === HEIGHT - 1;
      if (stairs.has(`${x},${y}`)) row += '=';
      else row += border ? 'C' : 'q';
    }
    rows.push(row);
  }
  return rows;
}

/** The levels as map pieces. */
export const MINE_PIECES = MINE_LEVELS.map((level) => ({ id: level.id, at: level.at, rows: levelRows(level) }));

const [one, two, three] = MINE_LEVELS;

/** Every link in the mine. Arrivals are beside the stair the player came by, never a stair itself. */
export const MINE_LINKS: readonly CaveLink[] = [
  { from: MOUTH, to: inLevel(one, FROM_ABOVE), say: 'You go down the mine shaft.' },
  { from: inLevel(one, UP), to: SURFACE, say: 'You climb up out of the mine.' },
  { from: inLevel(one, DOWN), to: inLevel(two, FROM_ABOVE), say: 'You go down to the second level.' },
  { from: inLevel(two, UP), to: inLevel(one, FROM_BELOW), say: 'You climb up to the first level.' },
  { from: inLevel(two, DOWN), to: inLevel(three, FROM_ABOVE), say: 'You go down to the deepest level.' },
  { from: inLevel(three, UP), to: inLevel(two, FROM_BELOW), say: 'You climb up to the second level.' },
];
