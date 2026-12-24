/** A city's five boroughs (2026-12-23): see rowsFor and Borough in townBuilder.ts. */
import { describe, expect, it } from 'vitest';
import { findBuildings } from './buildings';
import { buildTown } from './townBuilder';

const inside = (b: { x: number; y: number; width: number; height: number }, x: number, y: number) => x >= b.x && x < b.x + b.width && y >= b.y && y < b.y + b.height;

describe('a city', () => {
  for (const civic of [true, false]) {
    it(`is five boroughs, each with homes, shops, a depot and land to grow into (${civic ? 'with' : 'without'} its landmarks)`, () => {
      for (let seed = 1; seed <= 25; seed++) {
        const town = buildTown(seed, 'urban', { civic, exits: ['north', 'east', 'south', 'west'] });
        const boroughs = town.boroughs!;
        expect(boroughs.map((b) => b.name)).toHaveLength(5);
        const size = { width: town.rows[0].length, height: town.rows.length };
        expect(boroughs.reduce((sum, b) => sum + b.width * b.height, 0)).toBe(size.width * size.height);
        const buildings = findBuildings(town.rows);
        for (const b of boroughs) {
          const here = (kind: string) => buildings.filter((x) => x.kind === kind && inside(b, x.door.x, x.door.y)).length;
          const what = `${b.name}, seed ${seed}`;
          expect(here('home'), what).toBeGreaterThan(0);
          expect(here('storefront'), what).toBeGreaterThan(0);
          expect(here('depot'), what).toBeGreaterThan(0);
          expect(town.plots!.filter((p) => p.growth && inside(b, p.x + 1, p.y + p.height / 2)).length, what).toBeGreaterThan(0);
        }
      }
    });
  }

  it('grows north and south by turns', () => {
    const town = buildTown(1, 'urban', { civic: true, exits: ['north', 'south'] });
    const downtown = town.boroughs![0];
    const side = (n: number) => (town.growthRoads![n][0].y < downtown.y ? 'north' : 'south');
    expect([0, 1, 2, 3].map(side)).toEqual(['north', 'south', 'north', 'south']);
  });

  it('other towns are not split', () => {
    expect(buildTown(1, 'suburban').boroughs).toBeUndefined();
    expect(buildTown(1, 'rural').boroughs).toBeUndefined();
  });
});
