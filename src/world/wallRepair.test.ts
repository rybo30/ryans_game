import { describe, expect, it } from 'vitest';
import { blast } from './destruction';
import { rebuildWalls, wallsBroken, type BuildingRect } from './wallRepair';
import { TILE, type TileId } from './tiles';

const G = TILE.GRASS;
const W = TILE.WALL;

/** Grass, with two little buildings: one at (2, 2) and one at (12, 2), each 4×3 with a door at the bottom middle. */
function street(): { grid: TileId[][]; near: BuildingRect; far: BuildingRect } {
  const grid: TileId[][] = Array.from({ length: 8 }, () => Array.from({ length: 18 }, () => G));
  const near = { x: 2, y: 2, width: 4, height: 3 };
  const far = { x: 12, y: 2, width: 4, height: 3 };
  for (const r of [near, far]) {
    for (let y = r.y; y < r.y + r.height; y++) for (let x = r.x; x < r.x + r.width; x++) grid[y][x] = W;
    grid[r.y + r.height - 1][r.x + 1] = TILE.PATH;
  }
  return { grid, near, far };
}

const strong = { speciesId: 'dragon', level: 3, attack: 9, health: 3 };

describe("a building's walls follow its repair", () => {
  it('knows which buildings a blast broke', () => {
    const { grid, near, far } = street();
    const { changes } = blast(grid, { x: 3, y: 6 }, strong);
    expect(wallsBroken(near, changes)).toBe(true);
    expect(wallsBroken(far, changes)).toBe(false);
  });

  it('stands its walls again once repaired, and only its own', () => {
    const { grid, near, far } = street();
    const broken = blast(grid, { x: 3, y: 6 }, strong).grid;
    // Make the far building rubble too, as if it had been blasted and not yet repaired.
    broken[2][12] = TILE.RUBBLE;
    const { grid: after, rebuilt } = rebuildWalls(broken, [near]);
    expect(rebuilt.length).toBeGreaterThan(0);
    for (let y = near.y; y < near.y + near.height; y++) for (let x = near.x; x < near.x + near.width; x++) expect(after[y][x]).not.toBe(TILE.RUBBLE);
    expect(after[2][12]).toBe(TILE.RUBBLE);
    // Its door is a path again only if it was one: scorched ground isn't a wall, so the healing ground grows it back.
    expect(rebuilt.every(({ x, y }) => grid[y][x] === W)).toBe(true);
    void far;
  });
});
