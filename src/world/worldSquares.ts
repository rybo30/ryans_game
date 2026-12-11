/**
 * The one world board (see worldBoard.ts), and where its squares sit in
 * world tiles. Hand-placed pieces (the reserves, the coast, the caves and
 * the mine's levels) are set from the corner of a square, not from fixed
 * tiles, so they stay in the same place among the towns when towns change
 * size (2026-12-10: towns keep far more meadow to grow by, which makes
 * every row of the board taller).
 */

import { buildBoard, type Board } from './worldBoard';
import { CRESTVIEW } from './towns/crestview';
import { TIN_STREET } from './towns/tinStreet';

/** The seed the world board is built from. The world is generated once, the same every time. */
export const WORLD_SEED = 1;

/** How many counties the world has, across and down (see worldBoard.ts). */
export const WORLD_COUNTIES = { across: 1, down: 1 } as const;

/**
 * The world board: the hand-drawn towns on their squares (Crestview at the
 * south-west corner of the first county's ring of suburbs, Tin Street the
 * farm town just south of it), and generated towns everywhere else.
 */
export const WORLD_BOARD: Board = buildBoard(WORLD_SEED, {
  counties: WORLD_COUNTIES,
  fixed: { '1,3': CRESTVIEW, '1,4': TIN_STREET },
});

/** A square's corner, in world tiles, moved by (dx, dy). */
export function onSquare(col: number, row: number, dx = 0, dy = 0): { x: number; y: number } {
  return { x: WORLD_BOARD.colStart[col] + dx, y: WORLD_BOARD.rowStart[row] + dy };
}

/** A square's far corner (just past its right and bottom edges), in world tiles, moved by (dx, dy). */
export function pastSquare(col: number, row: number, dx = 0, dy = 0): { x: number; y: number } {
  return { x: WORLD_BOARD.colStart[col] + WORLD_BOARD.colWidth[col] + dx, y: WORLD_BOARD.rowStart[row] + WORLD_BOARD.rowHeight[row] + dy };
}
