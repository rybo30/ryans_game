/**
 * The hidden hollows where the Legendaries sleep (docs/STORYLINE.md,
 * Chapters 6 and 7): a small clearing in the trees at the edge of a reserve,
 * reached by a short path that bends out of sight, or a cave whose mouth is
 * in the forest's edge. Like Town Hall's inside
 * they are laid over the map as the game loads, not drawn into WORLD_MAP,
 * so saves carry on unharmed.
 *
 * Wild creatures keep to the ground WORLD_MAP gives them (wildRoaming.ts),
 * so none of them can ever set foot in a hollow.
 */

import type { CaveLink } from './caves';
import { RESERVES } from './reserves';
import { TILE, type TileId } from './tiles';
import { underground } from './worldSquares';

interface Cell {
  x: number;
  y: number;
}

export interface Hollow {
  reserveId: string;
  /** Every tile it changes, all of them trees before, in world tiles. */
  tiles: readonly (Cell & { tile: TileId })[];
  /** The tiles that can be walked on. */
  floor: readonly Cell[];
  /** The way in, off the reserve's open ground (a cave's mouth). */
  entrance: Cell;
  /** Beside the path: where the researcher works (Chapter 6's two). */
  lookout: Cell;
  /** The tiles the Legendary fills, as a rectangle. It never moves. */
  bed: { x: number; y: number; width: number; height: number };
}

const SOLID_ROCK = TILE.CLIFF;

/**
 * A hollow from its shape: `.` cleared, `=` the way in, `r` the lookout,
 * `b` the bed, `T` trees left standing. In a cave (`ground` rock): `C` rock.
 */
function hollow(reserveId: string, corner: Cell, shape: readonly string[], ground: TileId = TILE.GRASS): Hollow {
  const { at } = RESERVES.find((r) => r.id === reserveId)!;
  const cells = shape.flatMap((row, y) => [...row].map((char, x) => ({ char, x: at.x + corner.x + x, y: at.y + corner.y + y })));
  const of = (char: string) => cells.filter((c) => c.char === char).map(({ x, y }) => ({ x, y }));
  const bed = of('b');
  const left = Math.min(...bed.map((c) => c.x));
  const top = Math.min(...bed.map((c) => c.y));
  return {
    reserveId,
    tiles: cells.filter((c) => c.char !== 'T').map(({ char, x, y }) => ({ x, y, tile: char === 'C' ? SOLID_ROCK : ground })),
    floor: cells.filter((c) => c.char !== 'T' && c.char !== 'C').map(({ x, y }) => ({ x, y })),
    entrance: of('=')[0],
    lookout: of('r')[0] ?? of('=')[0],
    bed: { x: left, y: top, width: Math.max(...bed.map((c) => c.x)) - left + 1, height: Math.max(...bed.map((c) => c.y)) - top + 1 },
  };
}

const FOREST = 'reserve-big';
const forest = RESERVES.find((r) => r.id === FOREST)!.at;

/** The earth Legendary's cave: a chamber deep underground, out of sight of everything. */
const CHAMBER = hollow(
  FOREST,
  (({ x, y }) => ({ x: x - forest.x, y: y - forest.y }))(underground(501)),
  [
    'CCCCCCCCCCCCC',
    'CCCCCC=CCCCCC',
    'CCCC.....CCCC',
    'CC.........CC',
    'C...........C',
    'C....bbb....C',
    'C....bbb....C',
    'CC.........CC',
    'CCCC.....CCCC',
    'CCCCCCCCCCCCC',
  ],
  TILE.QUARRY,
);
/** Its mouth, in the south-west edge of the forest, with rock round it. */
const MOUTH: Cell = { x: forest.x + 10, y: forest.y + 49 };
const MOUTH_ROCKS: readonly Cell[] = [[-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1]].map(([x, y]) => ({ x: MOUTH.x + x, y: MOUTH.y + y }));

/** In and out of the cave, as caves.ts's links. */
export const HOLLOW_LINKS: readonly CaveLink[] = [
  { from: MOUTH, to: { x: CHAMBER.entrance.x, y: CHAMBER.entrance.y + 1 }, say: 'You creep down into the cave. Something is breathing.' },
  { from: CHAMBER.entrance, to: { x: MOUTH.x + 1, y: MOUTH.y } },
];

/** One hollow for each element's Legendary. */
export const HOLLOWS: Readonly<Record<'fire' | 'water' | 'earth' | 'air', Hollow>> = {
  fire: hollow('reserve-volcano', { x: 33, y: 31 }, ['=...TT', 'TrT.TT', 'TTT.TT', 'T.....', 'T.bbb.', 'T.bbb.']),
  water: hollow('reserve-blue-lagoon', { x: 31, y: 25 }, ['=..TT', 'Tr.TT', 'TT.TT', '.....', '.bbb.', '.bbb.']),
  earth: {
    ...CHAMBER,
    entrance: MOUTH,
    floor: [...CHAMBER.floor, MOUTH],
    tiles: [...CHAMBER.tiles, { ...MOUTH, tile: TILE.PATH }, ...MOUTH_ROCKS.map((c) => ({ ...c, tile: SOLID_ROCK }))],
  },
  // A ring of trees in the forest's north-east, with one way in from below.
  air: hollow(FOREST, { x: 76, y: 4 }, ['TT...TT', 'T.....T', '..bbb..', '..bbb..', '.......', 'T.....T', 'TT.TTTT', 'TT.TTTT', '=..TTTT']),
};

/** The map with the hollows cut out. Only trees are touched, so ground already changed in a saved game stays as it is. */
export function withHollows(grid: readonly (readonly TileId[])[]): TileId[][] {
  const next = grid.map((row) => [...row]);
  for (const { tiles } of Object.values(HOLLOWS)) for (const { x, y, tile } of tiles) if (next[y][x] === TILE.TREE) next[y][x] = tile;
  return next;
}
