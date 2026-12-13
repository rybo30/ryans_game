/**
 * Where wild creatures roam: the open ground of each natural reserve, the
 * spots they are first put down at, and the water and food spots they go
 * between. Pure logic (no game objects), so it can be tested on its own.
 *
 * Everything here is chosen from the map with a fixed seed per reserve, so a
 * reserve is laid out the same way every time.
 */

import { parseAsciiMap, SOLID_TILES, TILE } from './tiles';
import { RESERVES } from './reserves';
import { WORLD_MAP } from './worldMap';
import { CHAMBERS, STAIR_TILES } from './chambers';

export interface Cell {
  x: number;
  y: number;
}

export interface RoamingArea {
  id: string;
  /** The reserve's top-left corner and size, in world tiles. */
  at: Cell;
  width: number;
  height: number;
  /** Tiles a creature can stand on, in the largest open region of the reserve (never leaving it). */
  land: readonly Cell[];
  /** Deep water tiles (only swimmers go in). */
  deep: readonly Cell[];
  /** Where it drinks: the shore of the deep water, or a random spot on dry ground. */
  water: Cell;
  /** Where it eats: a random spot of grass. */
  food: Cell;
}

export const ROAM_RULES = {
  /** Tiles per second. */
  speed: 1.5,
  /** Pause after drinking or eating, in milliseconds (random in the range). */
  feedPauseMs: { min: 3000, max: 6000 },
  /** Pause between other wanderings, in milliseconds. */
  idlePauseMs: { min: 1000, max: 3000 },
} as const;

/** A seeded random number source (mulberry32), so a reserve's layout is the same every time. */
export function seededRandom(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const key = (c: Cell) => `${c.x},${c.y}`;
const NEIGHBOURS: readonly [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** The largest group of tiles that touch each other (by side), from a set of candidate tiles. */
function largestRegion(cells: readonly Cell[]): Cell[] {
  const left = new Set(cells.map(key));
  let best: Cell[] = [];
  for (const start of cells) {
    if (!left.has(key(start))) continue;
    const region: Cell[] = [];
    const stack = [start];
    left.delete(key(start));
    while (stack.length > 0) {
      const here = stack.pop()!;
      region.push(here);
      for (const [dx, dy] of NEIGHBOURS) {
        const next = { x: here.x + dx, y: here.y + dy };
        if (left.delete(key(next))) stack.push(next);
      }
    }
    if (region.length > best.length) best = region;
  }
  return best;
}

/** A spot spread across the land: the farthest from the spots already chosen, round after round. */
export function spreadPoints(land: readonly Cell[], count: number, random: () => number): Cell[] {
  if (land.length === 0 || count <= 0) return [];
  const chosen: Cell[] = [land[Math.floor(random() * land.length)]];
  while (chosen.length < Math.min(count, land.length)) {
    let best = land[0];
    let bestDistance = -1;
    for (const c of land) {
      if (chosen.some((p) => p.x === c.x && p.y === c.y)) continue;
      const nearest = Math.min(...chosen.map((p) => Math.max(Math.abs(p.x - c.x), Math.abs(p.y - c.y))));
      if (nearest > bestDistance) {
        bestDistance = nearest;
        best = c;
      }
    }
    chosen.push(best);
  }
  return chosen;
}

function buildArea(id: string, at: Cell, width: number, height: number, grid: readonly (readonly number[])[]): RoamingArea {
  const inside: Cell[] = [];
  for (let y = at.y; y < at.y + height; y++) for (let x = at.x; x < at.x + width; x++) inside.push({ x, y });
  const kindOf = (c: Cell) => grid[c.y][c.x];
  const deepTiles = inside.filter((c) => kindOf(c) === TILE.WATER);
  // Stairs are never roamed on, so the player can always use them.
  const landCells = inside.filter((c) => !SOLID_TILES.includes(kindOf(c) as never) && !STAIR_TILES.has(`${c.x},${c.y}`));
  const land = largestRegion(landCells);
  const deep = deepTiles;
  const random = seededRandom(id);
  const shore = land.filter((c) => NEIGHBOURS.some(([dx, dy]) => deepTiles.some((d) => d.x === c.x + dx && d.y === c.y + dy)));
  const pick = (cells: readonly Cell[]) => cells[Math.floor(random() * cells.length)];
  const water = shore.length > 0 ? pick(shore) : pick(land);
  const food = pick(land);
  return { id, at, width, height, land, deep, water, food };
}

/**
 * A smaller roaming area inside `base`: only the land tiles `keep` accepts
 * (the largest connected group of them), with no swimming. Creatures that
 * belong to one spot of a reserve, like the Blue Lagoon's hot spring, stay
 * in it.
 */
export function zoneArea(base: RoamingArea, id: string, keep: (cell: Cell) => boolean): RoamingArea {
  const land = largestRegion(base.land.filter(keep));
  if (land.length === 0) throw new Error(`The zone ${id} has no land in ${base.id}`);
  const random = seededRandom(id);
  const pick = () => land[Math.floor(random() * land.length)];
  return { ...base, id, land, deep: [], water: pick(), food: pick() };
}

const GRID = parseAsciiMap(WORLD_MAP);

/** The roaming area of every natural reserve, by reserve id. */
export const ROAMING_AREAS: Readonly<Record<string, RoamingArea>> = Object.fromEntries([
  ...RESERVES.map((r) => [r.id, buildArea(r.id, r.at, r.width, r.height, GRID)]),
  // The caves, ledges and mine levels: each has its own creatures, which stay in its chamber (chambers.ts).
  ...CHAMBERS.map((c) => [c.id, buildArea(c.id, c.at, c.width, c.height, GRID)]),
]);

/** The tiles a creature can step to: land, and deep water for swimmers. */
function stepsFor(area: RoamingArea, swims: boolean): Set<string> {
  return new Set([...area.land, ...(swims ? area.deep : [])].map(key));
}

/**
 * The way from one tile to another inside the area, as the tiles to step onto
 * (not including the start). Null if it can't be reached.
 */
export function pathWithin(area: RoamingArea, from: Cell, to: Cell, swims = false): Cell[] | null {
  if (from.x === to.x && from.y === to.y) return [];
  const steps = stepsFor(area, swims);
  if (!steps.has(key(to))) return null;
  const came = new Map<string, Cell | null>([[key(from), null]]);
  const queue: Cell[] = [from];
  for (let i = 0; i < queue.length; i++) {
    const here = queue[i];
    for (const [dx, dy] of NEIGHBOURS) {
      const next = { x: here.x + dx, y: here.y + dy };
      if (came.has(key(next)) || !steps.has(key(next))) continue;
      came.set(key(next), here);
      if (next.x === to.x && next.y === to.y) {
        const path: Cell[] = [];
        let c: Cell | null = next;
        while (c && !(c.x === from.x && c.y === from.y)) {
          path.unshift(c);
          c = came.get(key(c)) ?? null;
        }
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}

/** A level from `min` to `max`, where lower levels are more common (the square of a random number). */
export function wildLevel(range: { min: number; max: number }, random: () => number): number {
  const span = range.max - range.min + 1;
  return range.min + Math.min(span - 1, Math.floor(random() * random() * span));
}

/** Where a wild creature heads next: its water, its food, or a random spot. */
export function nextStop(area: RoamingArea, at: Cell, swims: boolean, random: () => number): { goal: Cell; kind: 'drink' | 'eat' | 'wander'; path: Cell[] } | null {
  const roll = random();
  const options: { goal: Cell; kind: 'drink' | 'eat' | 'wander' }[] = [];
  if (roll < 0.4) options.push({ goal: area.water, kind: 'drink' });
  else if (roll < 0.7) options.push({ goal: area.food, kind: 'eat' });
  else {
    const pool = swims ? [...area.land, ...area.deep] : area.land;
    options.push({ goal: pool[Math.floor(random() * pool.length)], kind: 'wander' });
  }
  for (const option of options) {
    const path = pathWithin(area, at, option.goal, swims);
    if (path !== null) return { ...option, path };
  }
  // Not reachable from here (it shouldn't happen inside one region): stay put a while.
  return null;
}
