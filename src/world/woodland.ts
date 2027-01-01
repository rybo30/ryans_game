/**
 * Woodland lots (the user, 2026-12-31): patches of the forest beside the
 * roads near each farm town, which a tree company can be paid to clear.
 * Whoever pays for the clearing owns the land, and a farm goes up on it (a
 * mine, in a mining town).
 *
 * The lots are worked out from the map, so they never touch a town, a
 * reserve or anything else laid in the forest: every tile of a lot, and a
 * tree's width round it, is plain forest. Each has its building on it with
 * a path to the road. Until someone pays, it's just trees. No Phaser code.
 */

export const WOODLAND_RULES = {
  /** A lot's size, in tiles. */
  width: 15,
  height: 9,
  /** The most lots a farm town has. */
  lotsPerTown: 6,
  /** How far along the roads from the middle of town a lot can be, in tiles. */
  reach: 120,
} as const;

/** The side of the lot the road runs along. */
export type RoadSide = 'north' | 'south' | 'east' | 'west';

export interface WoodLot {
  /** Its top-left corner, in world tiles. */
  x: number;
  y: number;
  road: RoadSide;
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const touch = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const BARN = ['#######', '#######', '#######', '###D###'];
/** Where the barn's top-left corner goes on a lot, and its door's place in it. */
const BARN_AT = { x: 4, y: 2 };
const DOOR = { x: BARN_AT.x + 3, y: BARN_AT.y + BARN.length - 1 };

/** A cleared lot's tiles with its building up: a barn among fields, or a mine head in a quarry, and a path to the road. */
export function lotRows(road: RoadSide, use: 'farm' | 'mine'): string[] {
  const { width, height } = WOODLAND_RULES;
  const grid = Array.from({ length: height }, () => Array<string>(width).fill(use === 'mine' ? 'q' : 'f'));
  BARN.forEach((row, y) => [...row].forEach((ch, x) => (grid[BARN_AT.y + y][BARN_AT.x + x] = ch === 'D' ? (use === 'mine' ? 'm' : 'b') : ch)));
  if (road === 'north' || road === 'south') {
    for (let y = DOOR.y + 1; y < height; y++) grid[y][DOOR.x] = '=';
    return (road === 'south' ? grid : grid.reverse()).map((r) => r.join(''));
  }
  // The road runs up one side: out of the door, then along to it.
  const [from, to] = road === 'east' ? [DOOR.x, width - 1] : [0, DOOR.x];
  for (let x = from; x <= to; x++) grid[DOOR.y + 1][x] = '=';
  return grid.map((r) => r.join(''));
}

/** Where a lot's path meets the road: the tile just outside it. */
export function lotGate(lot: WoodLot): { x: number; y: number } {
  const { width, height } = WOODLAND_RULES;
  if (lot.road === 'south') return { x: lot.x + DOOR.x, y: lot.y + height };
  if (lot.road === 'north') return { x: lot.x + DOOR.x, y: lot.y - 1 };
  return { x: lot.road === 'east' ? lot.x + width : lot.x - 1, y: lot.y + DOOR.y + 1 };
}

/**
 * The lots of each of these towns, nearest the town first: plain forest beside a road, clear of everything in `taken`.
 * `roads` are the tiles of the roads between towns.
 */
export function findWoodland(
  map: readonly string[],
  towns: readonly { id: string; middle: { x: number; y: number } }[],
  roads: readonly { x: number; y: number }[],
  taken: readonly Box[],
): Record<string, WoodLot[]> {
  const { width, height, lotsPerTown, reach } = WOODLAND_RULES;
  const used: Box[] = [...taken];
  const isForest = (x: number, y: number) => map[y]?.[x] === 'T';
  const fits = (lot: WoodLot): boolean => {
    const gate = lotGate(lot);
    if (!'.='.includes(map[gate.y]?.[gate.x] ?? '#')) return false;
    // (A tree's width round it, but for the road's side.)
    const x0 = lot.x - (lot.road === 'west' ? 0 : 1);
    const x1 = lot.x + width + (lot.road === 'east' ? 0 : 1);
    const y0 = lot.y - (lot.road === 'north' ? 0 : 1);
    const y1 = lot.y + height + (lot.road === 'south' ? 0 : 1);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (!isForest(x, y)) return false;
    return !used.some((b) => touch(b, { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }));
  };
  const lots: Record<string, WoodLot[]> = Object.fromEntries(towns.map((t) => [t.id, []]));
  const near = towns.map((town) => ({
    id: town.id,
    tiles: roads
      .map((t) => ({ ...t, far: Math.abs(t.x - town.middle.x) + Math.abs(t.y - town.middle.y) }))
      .filter((t) => t.far <= reach)
      .sort((a, b) => a.far - b.far || a.y - b.y || a.x - b.x),
  }));
  // One lot each at a time, so neighbours share the forest between them fairly.
  for (let round = 0; round < lotsPerTown; round++) {
    for (const { id, tiles } of near) {
      const found = tiles
        .flatMap(({ x, y }): WoodLot[] => [
          // (Each side of a road tile: right beside it, or past its verge.)
          ...[0, 1].flatMap((verge): WoodLot[] => [
            { x: x - DOOR.x, y: y - verge - height, road: 'south' },
            { x: x - DOOR.x, y: y + 1 + verge, road: 'north' },
            { x: x - verge - width, y: y - DOOR.y - 1, road: 'east' },
            { x: x + 1 + verge, y: y - DOOR.y - 1, road: 'west' },
          ]),
        ])
        .find(fits);
      if (!found) continue;
      lots[id].push(found);
      used.push({ x: found.x, y: found.y, width, height });
    }
  }
  return lots;
}
