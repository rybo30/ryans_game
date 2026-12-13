import { getSpecies } from '../creatures/creatures';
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
  it('holds 20 wild creatures and brings a beaten one back after 3 seconds', () => {
    const lagoon = RESERVES.find((r) => r.id === 'reserve-blue-lagoon')!;
    const spawns = WILD_SPAWNS.filter((s) => s.id === lagoon.id || s.id.startsWith('lagoon-'));
    expect(lagoon.spawnPoints).toBe(20);
    expect(spawns.reduce((sum, s) => sum + s.tiles.length, 0)).toBe(20);
    for (const s of spawns) expect(s.respawnSeconds).toBe(3);
  });

  it('is a training ground with every element (2026-12-13): fire by the hot spring, earth by the boulders, air on the grass round the edge, water everywhere else', () => {
    const lagoon = RESERVES.find((r) => r.id === 'reserve-blue-lagoon')!;
    const local = (c: { x: number; y: number }) => [c.x - lagoon.at.x, c.y - lagoon.at.y] as const;
    const tileAt = (c: { x: number; y: number }) => lagoon.tile(...local(c), lagoon.width, lagoon.height);
    const spawnOf = (id: string) => WILD_SPAWNS.find((s) => s.id === id)!;
    const elementsOf = (id: string) => new Set(spawnOf(id).speciesIds.map((s) => getSpecies(s).type));
    expect(elementsOf('reserve-blue-lagoon')).toEqual(new Set(['water']));
    expect(elementsOf('lagoon-hot-spring')).toEqual(new Set(['fire']));
    expect(elementsOf('lagoon-boulders')).toEqual(new Set(['earth']));
    expect(elementsOf('lagoon-meadow')).toEqual(new Set(['air']));
    for (const id of ['lagoon-hot-spring', 'lagoon-boulders', 'lagoon-meadow']) {
      const spawn = spawnOf(id);
      expect(spawn.tiles).toHaveLength(3);
      expect(spawn.swimShare).toBe(0);
      // They stay on their spot: none roams where another spot's creatures live.
      for (const other of ['lagoon-hot-spring', 'lagoon-boulders', 'lagoon-meadow'].filter((o) => o !== id)) {
        const theirs = new Set(spawnOf(other).area!.land.map((c) => `${c.x},${c.y}`));
        expect(spawn.area!.land.some((c) => theirs.has(`${c.x},${c.y}`))).toBe(false);
      }
    }
    // The hot spring's creatures stay up by the spring, above the waterfall.
    expect(spawnOf('lagoon-hot-spring').area!.land.every((c) => local(c)[1] <= 4)).toBe(true);
    // The meadow is grass; the boulders' ground is the beach.
    expect(spawnOf('lagoon-meadow').area!.land.every((c) => tileAt(c) === '.')).toBe(true);
    expect(spawnOf('lagoon-boulders').area!.land.filter((c) => tileAt(c) === 'N').length).toBeGreaterThan(10);
    // The hot spring and the boulders are on the map, and the spring sits right above the waterfall.
    const tiles = Array.from({ length: lagoon.height }, (_, y) => Array.from({ length: lagoon.width }, (_, x) => lagoon.tile(x, y, lagoon.width, lagoon.height)).join(''));
    expect(tiles.join('')).toContain('H');
    expect(tiles.join('')).toContain('O');
    expect(tiles[2].indexOf('H')).toBeLessThanOrEqual(tiles[3].indexOf('W'));
  });

  it('the other reserves keep the usual 10 seconds', () => {
    const other = WILD_SPAWNS.find((s) => s.id === 'reserve-volcano')!;
    expect(other.respawnSeconds).toBe(10);
  });
});
