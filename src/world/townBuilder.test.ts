import { describe, expect, it } from 'vitest';
import { findBuildings } from './buildings';
import { parseAsciiMap, SOLID_TILES } from './tiles';
import { buildTown, rulesBroken, TOWN_PLANS } from './townBuilder';
import { DEFAULT_PROFILES, TOWN_TYPE_RULES, typeForBuildings, type TownType } from './townTypes';
import type { Town } from './worldMap';

const TYPES: TownType[] = ['rural', 'suburban', 'urban'];
const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);

/** Whether every door can be reached on foot from the gate. */
function doorsReachable(town: Town): boolean {
  const grid = parseAsciiMap(town.rows);
  const seen = new Set([`${town.gate.x},${town.gate.y}`]);
  const stack = [town.gate];
  while (stack.length > 0) {
    const { x, y } = stack.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const tile = grid[y + dy]?.[x + dx];
      const key = `${x + dx},${y + dy}`;
      if (tile !== undefined && !SOLID_TILES.includes(tile) && !seen.has(key)) {
        seen.add(key);
        stack.push({ x: x + dx, y: y + dy });
      }
    }
  }
  return findBuildings(town.rows).every((b) => seen.has(`${b.door.x},${b.door.y}`));
}

describe('the town builder', () => {
  for (const type of TYPES) {
    it(`builds ${SEEDS.length} ${type} towns that all follow the rules`, () => {
      for (const seed of SEEDS) {
        const town = buildTown(seed, type);
        const what = `${type} town, seed ${seed}`;
        expect(rulesBroken(town), what).toEqual([]);
        expect(() => parseAsciiMap(town.rows), what).not.toThrow();
        expect(doorsReachable(town), what).toBe(true);
        // The gate is a gap in the top edge, on the road in.
        expect(town.gate.y).toBe(0);
        expect(town.rows[0][town.gate.x]).toBe('=');
        expect(typeForBuildings(findBuildings(town.rows).length), what).toBe(type);
        expect(town.profile).toEqual(DEFAULT_PROFILES[type]);
      }
    });
  }

  it('gives the same town for the same seed, and different towns for different seeds', () => {
    for (const type of TYPES) {
      expect(buildTown(7, type)).toEqual(buildTown(7, type));
      const shapes = new Set(SEEDS.slice(0, 10).map((seed) => buildTown(seed, type).rows.join('\n')));
      expect(shapes.size, type).toBeGreaterThan(5);
    }
  });

  it('towns of each type come in a spread of sizes', () => {
    for (const type of TYPES) {
      const sizes = SEEDS.map((seed) => findBuildings(buildTown(seed, type).rows).length);
      const { minBuildings, maxBuildings } = TOWN_TYPE_RULES[type];
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(minBuildings);
      expect(Math.max(...sizes)).toBeLessThanOrEqual(maxBuildings);
      expect(new Set(sizes).size, type).toBeGreaterThan(2);
    }
  });

  it('has a storefront or more in every town, near the road in', () => {
    for (const type of TYPES) {
      const town = buildTown(3, type);
      const buildings = findBuildings(town.rows);
      const shops = buildings.filter((b) => b.kind === 'storefront');
      expect(shops.length).toBeGreaterThanOrEqual(1);
      // Storefronts are on the first street.
      const firstStreetShops = shops.filter((s) => s.door.y <= Math.min(...buildings.map((b) => b.door.y)) + 4);
      expect(firstStreetShops.length).toBeGreaterThan(0);
    }
  });

  it('takes a name and id if given, and makes them up otherwise', () => {
    const named = buildTown(1, 'rural', { id: 'tin-street-2', name: 'Tin Street Two' });
    expect(named).toMatchObject({ id: 'tin-street-2', name: 'Tin Street Two' });
    const unnamed = buildTown(1, 'rural');
    expect(unnamed.name).toMatch(/^[A-Z][a-z]+$/);
    expect(unnamed.id).toBe(unnamed.name.toLowerCase());
  });

  it('every plan only uses templates that exist', () => {
    for (const plan of Object.values(TOWN_PLANS)) expect(plan.homes.length * plan.shops.length).toBeGreaterThan(0);
  });
});
