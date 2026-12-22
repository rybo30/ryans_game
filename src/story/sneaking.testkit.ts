/** For tests: whether someone could sneak past patrols, worked out step by step (Chapters 8 and 9). */

import { findPath } from '../npc/dailyLife';
import type { Direction } from '../world/direction';
import { seenFrom } from '../world/islandMap';
import { SOLID_TILES, type TileId } from '../world/tiles';

type Cell = { x: number; y: number };
type Grid = readonly (readonly TileId[])[];
const key = ({ x, y }: Cell) => `${x},${y}`;

/** A step is the time the player takes to walk one tile: 16 pixels at 90 a second. Guards walk at 30. */
export const SECONDS_A_STEP = 16 / 90;

/** A guard's patrol as they walk it: every tile, and the way they face there. */
export function walked(grid: Grid, round: readonly Cell[]): { at: Cell; facing: Direction }[] {
  return round.flatMap((from, i) => {
    let last = from;
    return findPath(grid, from, round[(i + 1) % round.length])!.filter((c) => key(c) !== key(from)).map((at) => {
      const facing: Direction = at.x > last.x ? 'right' : at.x < last.x ? 'left' : at.y > last.y ? 'down' : 'up';
      last = at;
      return { at, facing };
    });
  });
}

/** What the patrols can see between them, `t` steps in. */
export function watchedTiles(grid: Grid, rounds: readonly (readonly Cell[])[]): (t: number) => Set<string>[] {
  const walks = rounds.map((round) => walked(grid, round));
  const cache = new Map<string, Set<string>>();
  return (t) =>
    walks.map((walk, g) => {
      const i = Math.floor(t / 3) % walk.length;
      const id = `${g}:${i}`;
      if (!cache.has(id)) cache.set(id, new Set(seenFrom(grid, walk[i].at, walk[i].facing).map(key)));
      return cache.get(id)!;
    });
}

/** The fewest steps to a goal without ever being seen, starting `landed` steps in. -1 if it can't be done in 500. */
export function stepsUnseen(grid: Grid, rounds: readonly (readonly Cell[])[], from: Cell, isGoal: (tile: Cell) => boolean, inside: (tile: Cell) => boolean, landed: number): number {
  const watched = watchedTiles(grid, rounds);
  let front: Cell[] = [from];
  for (let steps = 1; steps <= 500; steps++) {
    const eyes = watched(landed + steps);
    const next = new Map<string, Cell>();
    for (const cell of front) {
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const to = { x: cell.x + dx, y: cell.y + dy };
        if (next.has(key(to)) || !inside(to) || SOLID_TILES.includes(grid[to.y][to.x]) || eyes.some((e) => e.has(key(to)))) continue;
        if (isGoal(to)) return steps;
        next.set(key(to), to);
      }
    }
    front = [...next.values()];
  }
  return -1;
}
