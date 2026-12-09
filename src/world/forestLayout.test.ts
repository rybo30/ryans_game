import { describe, expect, it } from 'vitest';
import { RESERVES } from './reserves';
import { WILD_SPAWNS } from './wildCreatures';

/** Walkable in the forest: anything but a tree (T) or a boulder (C), which are solid. */
const SOLID = new Set(['T', 'C']);

describe('the Great Forest Reserve', () => {
  const forest = RESERVES.find((r) => r.id === 'reserve-big')!;
  const grid: string[][] = [];
  for (let y = 0; y < forest.height; y++) {
    const row: string[] = [];
    for (let x = 0; x < forest.width; x++) row.push(forest.tile(x, y, forest.width, forest.height));
    grid.push(row);
  }

  it('can be walked across: every open tile is reachable from every other, moving only up, down, left and right', () => {
    const open: [number, number][] = [];
    grid.forEach((row, y) => row.forEach((t, x) => { if (!SOLID.has(t)) open.push([x, y]); }));
    const seen = new Set<string>([`${open[0][0]},${open[0][1]}`]);
    const queue: [number, number][] = [open[0]];
    while (queue.length > 0) {
      const [x, y] = queue.shift()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (ny < 0 || ny >= grid.length || nx < 0 || nx >= grid[0].length) continue;
        if (SOLID.has(grid[ny][nx]) || seen.has(`${nx},${ny}`)) continue;
        seen.add(`${nx},${ny}`);
        queue.push([nx, ny]);
      }
    }
    expect(seen.size).toBe(open.length);
  });

  it('has tree clumps and boulders, not only open ground', () => {
    const all = grid.flat();
    expect(all.filter((t) => t === 'T').length).toBeGreaterThan(all.length / 10);
    expect(all.filter((t) => t === 'C').length).toBeGreaterThan(0);
  });
});

describe('the Blue Lagoon reserve', () => {
  it('holds 40 wild creatures and brings a beaten one back after 3 seconds', () => {
    const lagoon = RESERVES.find((r) => r.id === 'reserve-blue-lagoon')!;
    const spawn = WILD_SPAWNS.find((s) => s.id === lagoon.id)!;
    expect(lagoon.spawnPoints).toBe(40);
    expect(spawn.tiles).toHaveLength(40);
    expect(spawn.respawnSeconds).toBe(3);
  });

  it('the other reserves keep the usual 10 seconds', () => {
    const other = WILD_SPAWNS.find((s) => s.id === 'reserve-volcano')!;
    expect(other.respawnSeconds).toBe(10);
  });
});
