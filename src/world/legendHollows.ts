/**
 * The hidden hollows where the Legendaries sleep (docs/STORYLINE.md,
 * Chapter 6): a small clearing in the trees at the corner of a reserve,
 * reached by a short path that bends out of sight. Like Town Hall's inside
 * they are laid over the map as the game loads, not drawn into WORLD_MAP,
 * so saves carry on unharmed.
 *
 * Wild creatures keep to the ground WORLD_MAP gives them (wildRoaming.ts),
 * so none of them can ever set foot in a hollow.
 */

import { RESERVES } from './reserves';
import { TILE, type TileId } from './tiles';

interface Cell {
  x: number;
  y: number;
}

export interface Hollow {
  reserveId: string;
  /** Every tile cleared of trees, in world tiles. */
  floor: readonly Cell[];
  /** The way in, off the reserve's open ground. */
  entrance: Cell;
  /** Beside the path: where the researcher works. */
  lookout: Cell;
  /** The tiles the Legendary fills, as a rectangle. It never moves. */
  bed: { x: number; y: number; width: number; height: number };
}

/** A hollow from its shape: `.` cleared, `=` the way in, `r` the lookout, `b` the bed, `T` trees left standing. */
function hollow(reserveId: string, corner: Cell, shape: readonly string[]): Hollow {
  const { at } = RESERVES.find((r) => r.id === reserveId)!;
  const cells = shape.flatMap((row, y) => [...row].map((char, x) => ({ char, x: at.x + corner.x + x, y: at.y + corner.y + y })));
  const of = (char: string) => cells.filter((c) => c.char === char).map(({ x, y }) => ({ x, y }));
  const bed = of('b');
  const left = Math.min(...bed.map((c) => c.x));
  const top = Math.min(...bed.map((c) => c.y));
  return {
    reserveId,
    floor: cells.filter((c) => c.char !== 'T').map(({ x, y }) => ({ x, y })),
    entrance: of('=')[0],
    lookout: of('r')[0],
    bed: { x: left, y: top, width: Math.max(...bed.map((c) => c.x)) - left + 1, height: Math.max(...bed.map((c) => c.y)) - top + 1 },
  };
}

/** One hollow each, in the south-east corner of the reserve. */
export const HOLLOWS: Readonly<Record<'fire' | 'water', Hollow>> = {
  fire: hollow('reserve-volcano', { x: 33, y: 31 }, ['=...TT', 'TrT.TT', 'TTT.TT', 'T.....', 'T.bbb.', 'T.bbb.']),
  water: hollow('reserve-blue-lagoon', { x: 31, y: 25 }, ['=..TT', 'Tr.TT', 'TT.TT', '.....', '.bbb.', '.bbb.']),
};

/** The map with the hollows cleared. Only trees are cleared, so ground already changed in a saved game stays as it is. */
export function withHollows(grid: readonly (readonly TileId[])[]): TileId[][] {
  const next = grid.map((row) => [...row]);
  for (const { floor } of Object.values(HOLLOWS)) for (const { x, y } of floor) if (next[y][x] === TILE.TREE) next[y][x] = TILE.GRASS;
  return next;
}
