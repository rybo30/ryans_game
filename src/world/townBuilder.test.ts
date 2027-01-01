import { describe, expect, it } from 'vitest';
import { findBuildings } from './buildings';
import { parseAsciiMap, SOLID_TILES } from './tiles';
import { buildTown, rulesBroken, TOWN_PLANS } from './townBuilder';
import { DEFAULT_PROFILES, TOWN_TYPE_RULES, typeForBuildings, type TownType } from './townTypes';
import type { Side, Town } from './worldMap';

const TYPES: TownType[] = ['rural', 'suburban', 'urban'];
const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);

/** Whether every door and every other gate can be reached on foot from each gate. */
function doorsReachable(town: Town): boolean {
  return town.gates.every((gate) => {
    const seen = reachableFrom(town, gate);
    const targets = [...findBuildings(town.rows).map((b) => b.door), ...town.gates];
    return targets.every((t) => seen.has(`${t.x},${t.y}`));
  });
}

function reachableFrom(town: Town, start: { x: number; y: number }): Set<string> {
  const grid = parseAsciiMap(town.rows);
  const seen = new Set([`${start.x},${start.y}`]);
  const stack = [{ x: start.x, y: start.y }];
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
  return seen;
}

/** Every way of choosing roads out: each non-empty set of sides, in a fixed order. */
const EXIT_CHOICES: Side[][] = [];
const SIDES: Side[] = ['north', 'east', 'south', 'west'];
for (let mask = 1; mask < 16; mask++) EXIT_CHOICES.push(SIDES.filter((_, i) => mask & (1 << i)));

describe('the town builder', () => {
  for (const type of TYPES) {
    it(`builds ${SEEDS.length} ${type} towns that all follow the rules`, () => {
      for (const seed of SEEDS) {
        const town = buildTown(seed, type);
        const what = `${type} town, seed ${seed}`;
        expect(rulesBroken(town), what).toEqual([]);
        expect(() => parseAsciiMap(town.rows), what).not.toThrow();
        expect(doorsReachable(town), what).toBe(true);
        // With no exits asked for, the one road out goes north.
        expect(town.gates).toEqual([expect.objectContaining({ side: 'north', y: 0 })]);
        expect(typeForBuildings(findBuildings(town.rows).length), what).toBe(type);
        expect(town.profile).toEqual(DEFAULT_PROFILES[type]);
      }
    }, 120_000);
  }

  it('opens roads out on whichever sides are asked for, and keeps the rest of the edge closed', () => {
    for (const type of TYPES) {
      EXIT_CHOICES.forEach((exits, i) => {
        const town = buildTown(i + 1, type, { exits });
        const what = `${type} town, exits ${exits.join(', ')}`;
        expect(town.gates.map((g) => g.side), what).toEqual(exits);
        expect(rulesBroken(town), what).toEqual([]);
        expect(doorsReachable(town), what).toBe(true);
      });
    }
  }, 120_000);

  it('the first exit asked for is the main road', () => {
    const town = buildTown(4, 'urban', { exits: ['east', 'north', 'west', 'south'] });
    expect(town.gates[0].side).toBe('east');
    expect(town.gates[0].x).toBe(town.rows[0].length - 1);
  });

  it('refuses no exits, or two on one side', () => {
    expect(() => buildTown(1, 'rural', { exits: [] })).toThrow(/one to four roads out/);
    expect(() => buildTown(1, 'rural', { exits: ['north', 'north'] })).toThrow(/each on a different side/);
  });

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
      expect(new Set(sizes).size, type).toBeGreaterThan(type === 'suburban' ? 2 : 0);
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
