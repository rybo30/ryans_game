/**
 * The island (docs/STORYLINE.md, Chapter 8): a luxury resort that isn't on
 * any map. Like the submarine's inside (submarineRoom.ts) it is a place of
 * its own, laid over the forest as the game loads, so saved games carry on
 * unharmed. The world map shows forest there (`isIslandPatch`).
 *
 * Once Baby Nuke has been used on it, it's laid as a crater instead.
 */

import type { Direction } from './direction';
import { parseAsciiMap, SOLID_TILES, TILE, type TileId } from './tiles';

interface Cell {
  x: number;
  y: number;
}

/** How many rows of the island lie above row 0. (The pavilion was built on northwards, 2026-12-30: everything south of it kept its numbers on the island, and the island moved to where there was room.) */
const ROWS_NORTH = 12;

/** A jetty on the left, the auction pavilion and its garden at the top, the pool and terrace on the right, the golf course below, and hedges to hide behind. */
const ISLAND: readonly string[] = [
  '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
  '~~~~~~~~~~~~~~UUUUUUUUUUUUUUUUUUUUUUUUUUUUUU~~~~~~',
  '~~~~~~~~~~~UUUNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNUUU~~~',
  '~~~~~~~~~UNN................................NNNU~~',
  '~~~~~~~~UNN.GGGGGGGGGGGGGGGGGGGGGG....,.T.,.NNNU~~',
  '~~~~~~~~UNN.GMMMMMGRRRRRRRRRRRRRRG..........NNNNU~',
  '~~~~~~~~UNN.GMMMMMGRRRRRRRRRRRRRRG..=======.NNNNU~',
  '~~~~~~~UNN..GMMMMMGRRRRRRRRRRRRRR====.....=.NNNNU~',
  '~~~~~~~UNN..GMMMMMGRKKRRRRRRRRRRRG..=.TTT.=.NNNNU~',
  '~~~~~~~~UNN.GMMMMMGRRRRRRRRRRRRRRG..=.TTT.=.NNNNU~',
  '~~~~~~~~UNN.GGMGGGGMMMMRMMMMMMMMMGT.=.....=.NNNNU~',
  '~~~~~~~UNN..GMMMMMMMMMMRMMMMMMMMMGT.=.~~~.=.NNNNU~',
  '~~~~~~~UNN..GMMKKKKKKKMRMKKKKKKKMG..=.~~~.=.NNNU~~',
  '~~~~~~~UNN..GMMMMMMMMMMRMMMMMMMMMGT.=.TTT.=.NNNU~~',
  '~~~~~~UNN...GMMKKKKKKKMRMKKKKKKKMGT.=.TTT.=.NNNU~~',
  '~~~~~~UNN...GMMMMMMMMMMRMMMMMMMMMG..=.....=.NNNU~~',
  '~~~~~~UUNN..GMMKKKKKKKMRMKKKKKKKMG..=======.NNNU~~',
  '~~~~~~UUNN..GMMMMMMMMMMRMMMMMMMMMG..........NNNU~~',
  '~~~~~~UNNN..GMMKKKKKKKMRMKKKKKKKMG....,,.,..NNNU~~',
  '~~~~~UUNN...GMMMMMMMMMMRMMMMMMMMMG..........NNNU~~',
  '~~~~~UUUN...GMMKKKKKKKMRMKKKKKKKMG.MMMMMMM.NNUU~~~',
  '~~~~~UNNN..==MMMMMMMMMMRMMMMMMMMMG.MMMMMMM.NNUUU~~',
  '~~~~UNN....=GMMMMMMMMMMRMMMMMMMMMG.MMMOMMM.NNNNNU~',
  '~~~UNN.....=GMMMMMMMMMMRMMMMMMMMMG.MMMMMMM...NNNU~',
  '~~~UNN.....=GGGGGGGGGGG=GGGGGGGGGG.MMMMMMM....NNU~',
  '~~~UNN.....=T...TTTT...=...TTTT....MMMMMMM...NNNU~',
  '~~~UNN....T=...........=.........T....=......NNNN~',
  '~~~UN......=...........=..............=........NNU',
  '=======================================........NNU',
  '~~~UN............=................=............NN~',
  '~~~UNN......TTTT.=.TTTT......MMMMMMMMMMM...T.NNNU~',
  '~~~~NN...................T...MMMMMMMMMMM....NNNNU~',
  '~~~UNN............N......T...MM~~~~~~~MM..T.NNNNU~',
  '~~~~NNN.......NN.........T...MM~~~~~~~MM....NNNNU~',
  '~~~~UNNNNN............,......MM~~~~~~~MM.T.NNNUU~~',
  '~~~~~UUNNN.......,.......T...MMMMMMMMMMM..NNUU~~~~',
  '~~~~~~UUNN..,............T...MMMMMMMMMMM.NNU~~~~~~',
  '~~~~~~UUUNNN........NN...T............NNNNUU~~~~~~',
  '~~~~~~~~~~UNNNNN............T......TNNNNNNU~~~~~~~',
  '~~~~~~~~~~~UNNNNN..................NNNNNNU~~~~~~~~',
  '~~~~~~~~~~~~UNNNNNN..NNNN...NNNN..NNNUUUU~~~~~~~~~',
  '~~~~~~~~~~~~~U~~~UUNNNUNNNNNNNNNNNNU~~~~~~~~~~~~~~',
  '~~~~~~~~~~~~~~~~~~~UUUUUUNNNNUUUUU~~~~~~~~~~~~~~~~',
  '~~~~~~~~~~~~~~~~~~~~~~~~~UU~~~~~~~~~~~~~~~~~~~~~~~',
];

/** Sea all round, so the forest never shows at the edge of the screen. */
const SEA: Cell = { x: 14, y: 10 };
const WIDTH = ISLAND[0].length + 2 * SEA.x;

/** The whole patch, sea and island, and its top-left corner in world tiles. */
export const ISLAND_PATCH: { at: Cell; rows: readonly string[] } = {
  at: { x: 282, y: 40 },
  rows: [
    ...Array.from({ length: SEA.y }, () => '~'.repeat(WIDTH)),
    ...ISLAND.map((row) => '~'.repeat(SEA.x) + row + '~'.repeat(SEA.x)),
    ...Array.from({ length: SEA.y }, () => '~'.repeat(WIDTH)),
  ],
};

/** A tile of the island in world tiles. */
export const onIsland = (x: number, y: number): Cell => ({ x: ISLAND_PATCH.at.x + SEA.x + x, y: ISLAND_PATCH.at.y + SEA.y + ROWS_NORTH + y });

// --- the auction pavilion ---

/** Whether a tile is inside the pavilion. */
export function isInPavilion(tile: Cell): boolean {
  const [from, to] = [onIsland(12, -8), onIsland(33, 12)];
  return tile.x >= from.x && tile.x <= to.x && tile.y >= from.y && tile.y <= to.y;
}
/** The block, up on the stage, and the desk whoever is selling stands behind. */
export const AUCTION_BLOCK: Cell = onIsland(24, -5);
/** The only way into the pen beside the stage. */
export const PEN_GAP: Cell = onIsland(14, -2);
/** The audience's seats, five rows of fourteen with an aisle up the middle, front row first. */
export const SEATS: readonly Cell[] = [0, 2, 4, 6, 8].flatMap((y) => [15, 16, 17, 18, 19, 20, 21, 25, 26, 27, 28, 29, 30, 31].map((x) => onIsland(x, y)));
/** The five in the middle of the front row that are always kept, and always empty tonight. */
export const COUNCIL_SEATS_KEPT: readonly Cell[] = [17, 18, 19, 20, 21].map((x) => onIsland(x, 0));

/** Where somebody has left rings in the golf course (story/grays.ts). */
export const ISLAND_RINGS: Cell = onIsland(15, 22);

/** Where the submarine puts the player ashore, on the jetty. */
export const JETTY: Cell = onIsland(1, 16);
export const ISLAND_MIDDLE: Cell = onIsland(24, 9);
/** Where there's water that isn't the sea: the garden's pond and the swimming pool. */
const isInlandWater = (at: Cell) => ((from, to) => at.x >= from.x && at.x <= to.x && at.y >= from.y && at.y <= to.y)(onIsland(31, -1), onIsland(40, 22));

/** Whether a tile is part of the patch: the island, or the sea round it. */
export function isIslandPatch({ x, y }: Cell): boolean {
  const { at, rows } = ISLAND_PATCH;
  return x >= at.x && x < at.x + rows[0].length && y >= at.y && y < at.y + rows.length;
}

/** What Baby Nuke leaves: molten rock in the middle, a rim round it, and scorched ground to the shore. */
function crater(tile: TileId, at: Cell): TileId {
  const away = Math.hypot(at.x - ISLAND_MIDDLE.x, at.y - ISLAND_MIDDLE.y);
  // The sea stays. The pond and the swimming pool don't.
  if ((tile === TILE.WATER && !isInlandWater(at)) || tile === TILE.SHALLOW) return tile;
  return away < 7 ? TILE.LAVA : away < 9 ? TILE.CLIFF : TILE.SCORCHED;
}

/** The island's own tiles, whole or as a crater, in world tiles. */
export function islandTiles(gone: boolean): (Cell & { tile: TileId })[] {
  return parseAsciiMap(ISLAND_PATCH.rows).flatMap((row, y) =>
    row.map((tile, x) => {
      const at = { x: ISLAND_PATCH.at.x + x, y: ISLAND_PATCH.at.y + y };
      return { ...at, tile: gone ? crater(tile, at) : tile };
    }),
  );
}

/** Where the island was until 2026-12-30. An older save still has a strip of its sea there, which goes back to being forest. */
const OLD_PATCH = { x: 276, y: 42, width: 78, height: 52 } as const;

/** The world's tiles with the island laid in. Laying it again changes nothing. */
export function withIsland(grid: readonly (readonly TileId[])[], gone: boolean): TileId[][] {
  const next = grid.map((row) => [...row]);
  for (let y = OLD_PATCH.y; y < OLD_PATCH.y + OLD_PATCH.height; y++) for (let x = OLD_PATCH.x; x < OLD_PATCH.x + OLD_PATCH.width; x++) next[y][x] = TILE.TREE;
  for (const { x, y, tile } of islandTiles(gone)) next[y][x] = tile;
  return next;
}

// --- what a guard sees ---

/** How far a guard sees, in tiles. */
export const GUARD_SIGHT = 5;
/** These can't be walked through, but can be seen over. */
const LOW: readonly TileId[] = [TILE.WATER, TILE.DESK, TILE.BOULDER];
const AHEAD: Readonly<Record<Direction, Cell>> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

/**
 * The tiles a guard sees: a cone ahead of them, a tile wider every two
 * steps, stopped by walls and hedges. Being behind one is safe.
 */
export function seenFrom(grid: readonly (readonly TileId[])[], at: Cell, facing: Direction): Cell[] {
  const ahead = AHEAD[facing];
  const side = { x: ahead.y, y: ahead.x };
  const blocks = ({ x, y }: Cell) => {
    const tile = grid[y]?.[x];
    return tile === undefined || (SOLID_TILES.includes(tile) && !LOW.includes(tile));
  };
  const seen: Cell[] = [];
  for (let far = 1; far <= GUARD_SIGHT; far++) {
    const wide = Math.floor(far / 2);
    for (let off = -wide; off <= wide; off++) {
      // Along the line to the tile: anything tall on the way hides it.
      let clear = true;
      for (let step = 1; step <= far && clear; step++) {
        const across = Math.round((off * step) / far);
        clear = !blocks({ x: at.x + ahead.x * step + side.x * across, y: at.y + ahead.y * step + side.y * across });
      }
      if (clear) seen.push({ x: at.x + ahead.x * far + side.x * off, y: at.y + ahead.y * far + side.y * off });
    }
  }
  return seen;
}
