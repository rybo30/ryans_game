/**
 * The volcano's climb: three levels, linked by stairs (see caves.ts for how
 * links work). The foot is the volcano's own west slope; two ledges in the
 * forest beside it are the higher levels. Stepping on a stair takes the
 * player up or down to the next level.
 */

import type { CaveLink } from './caves';
import { RESERVES } from './reserves';
import { onSquare } from './worldSquares';

interface Cell {
  x: number;
  y: number;
}

/** The volcano reserve's top-left corner (reserves.ts) and its foot stair, in its own tiles. */
const VOLCANO_AT: Cell = RESERVES.find((r) => r.id === 'reserve-volcano')!.at;
const FOOT_STAIR_LOCAL: Cell = { x: 1, y: 18 };
/** The foot stair, and the grass just outside it, where the player comes back down. */
const FOOT_STAIR: Cell = { x: VOLCANO_AT.x + FOOT_STAIR_LOCAL.x, y: VOLCANO_AT.y + FOOT_STAIR_LOCAL.y };
const FOOT_OUTSIDE: Cell = { x: FOOT_STAIR.x + 1, y: FOOT_STAIR.y };

/** A ledge: a rectangle of ground with a rock rim, and its stairs. */
export interface Ledge {
  id: string;
  at: Cell;
  width: number;
  height: number;
  /** Stairs (local to the ledge): where each goes, by link name. */
  stairs: Record<string, Cell>;
}

const LOWER: Ledge = {
  id: 'volcano-ledge-1',
  at: onSquare(3, 0, -22, 26),
  width: 12,
  height: 9,
  stairs: { down: { x: 10, y: 4 }, up: { x: 1, y: 4 } },
};

const UPPER: Ledge = {
  id: 'volcano-ledge-2',
  at: onSquare(3, 0, -22, 12),
  width: 12,
  height: 9,
  stairs: { down: { x: 1, y: 4 } },
};

export const LEDGES: readonly Ledge[] = [LOWER, UPPER];

/** The ledge as a map piece: rock rim, grass floor, a path on each stair. */
export function ledgeRows(ledge: Ledge): string[] {
  const rows: string[] = [];
  const stairCells = new Set(Object.values(ledge.stairs).map((c) => `${c.x},${c.y}`));
  for (let y = 0; y < ledge.height; y++) {
    let row = '';
    for (let x = 0; x < ledge.width; x++) {
      const border = x === 0 || y === 0 || x === ledge.width - 1 || y === ledge.height - 1;
      if (stairCells.has(`${x},${y}`)) row += '=';
      else row += border ? 'C' : '.';
    }
    rows.push(row);
  }
  return rows;
}

/** A tile in a ledge's own coordinates, in world tiles. */
const inLedge = (ledge: Ledge, c: Cell): Cell => ({ x: ledge.at.x + c.x, y: ledge.at.y + c.y });

/** The map pieces the climb adds to the world (the volcano's own foot stair is painted by reserves.ts). */
export const LEVEL_PIECES = LEDGES.map((ledge) => ({ id: ledge.id, at: ledge.at, rows: ledgeRows(ledge) }));

/** Every link in the climb. Arrivals are the tile beside the other side's stair, never a stair itself. */
export const LEVEL_LINKS: readonly CaveLink[] = [
  // The foot to the lower ledge, and back down.
  { from: FOOT_STAIR, to: inLedge(LOWER, { x: 9, y: 4 }), say: 'You climb the volcano\'s west slope.' },
  { from: inLedge(LOWER, LOWER.stairs.down), to: FOOT_OUTSIDE, say: 'You come back down to the foot of the volcano.' },
  // The lower ledge to the upper, and back down.
  { from: inLedge(LOWER, LOWER.stairs.up), to: inLedge(UPPER, { x: 2, y: 5 }), say: 'You climb up to the next ledge.' },
  { from: inLedge(UPPER, UPPER.stairs.down), to: inLedge(LOWER, { x: 2, y: 5 }), say: 'You climb back down to the lower ledge.' },
];
