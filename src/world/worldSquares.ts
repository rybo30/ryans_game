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

/** Rows of sea below the land (see ports.ts), and of forest between the land and it. */
export const SOUTH_SEA = { gap: 4, height: 26 } as const;
/**
 * The hidden strip under the south sea: every place that's only reached through a door, a stair or a cave's mouth (the secret
 * rooms, the ranch, the island, the caves and the mine) is here, side by side, so none of them needs land between the towns
 * (2026-12-31, when the towns became compact). It isn't shown on the player's map.
 */
export const UNDERGROUND = { y: WORLD_BOARD.rowStart.at(-1)! + WORLD_BOARD.rowHeight.at(-1)! + SOUTH_SEA.gap + SOUTH_SEA.height + 14, height: 90 } as const;

/** A tile of the hidden strip: x across the world, y down from the strip's top. */
export function underground(x: number, y = 0): { x: number; y: number } {
  return { x, y: UNDERGROUND.y + y };
}

/** A square's far corner (just past its right and bottom edges), in world tiles, moved by (dx, dy). */
export function pastSquare(col: number, row: number, dx = 0, dy = 0): { x: number; y: number } {
  return { x: WORLD_BOARD.colStart[col] + WORLD_BOARD.colWidth[col] + dx, y: WORLD_BOARD.rowStart[row] + WORLD_BOARD.rowHeight[row] + dy };
}
