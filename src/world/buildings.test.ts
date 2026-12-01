import { describe, expect, it } from 'vitest';
import { findBuildings, hasEnoughStorefronts, storefrontsRequired, type Building } from './buildings';

describe('finding buildings in a map', () => {
  it('finds a building, its kind, its door and its size', () => {
    const rows = [
      '........',
      '.####...',
      '.####...',
      '.#s##...',
      '..=.....',
    ];
    expect(findBuildings(rows)).toEqual([
      { id: 'building-2-3', kind: 'storefront', door: { x: 2, y: 3 }, x: 1, y: 1, width: 4, height: 3 },
    ]);
  });

  it('finds several buildings, homes and storefronts, with a door on any side', () => {
    const rows = [
      '###....##h',
      '#h#....###',
      '..........',
      '........#s',
    ];
    const kinds = findBuildings(rows).map((b) => [b.id, b.kind]);
    expect(kinds).toEqual([
      ['building-1-1', 'home'],
      ['building-9-0', 'home'],
      ['building-9-3', 'storefront'],
    ]);
  });

  it('says where the problem is when a building has no door', () => {
    expect(() => findBuildings(['....', '.##.', '.##.'])).toThrow(/building at \(1, 1\) has no door/);
  });

  it('says where the doors are when a building has two', () => {
    expect(() => findBuildings(['#s#h#'])).toThrow(/2 doors, at \(1, 0\) and \(3, 0\)/);
  });

  it("says where a door is that isn't set in a wall", () => {
    expect(() => findBuildings(['..s..'])).toThrow(/door at \(2, 0\) isn't set in a wall/);
  });
});

describe('the storefront rule', () => {
  const building = (kind: Building['kind'], i: number): Building => ({
    id: `b${i}`,
    kind,
    door: { x: i, y: 0 },
    x: i,
    y: 0,
    width: 1,
    height: 1,
  });
  const town = (homes: number, storefronts: number) => [
    ...Array.from({ length: homes }, (_, i) => building('home', i)),
    ...Array.from({ length: storefronts }, (_, i) => building('storefront', homes + i)),
  ];

  it('needs one storefront for every 4 buildings, rounded down', () => {
    expect(storefrontsRequired(3)).toBe(0);
    expect(storefrontsRequired(4)).toBe(1);
    expect(storefrontsRequired(18)).toBe(4); // 3 streets of 6 buildings.
  });

  it('accepts a town with enough storefronts, and rejects one without', () => {
    expect(hasEnoughStorefronts(town(14, 4))).toBe(true);
    expect(hasEnoughStorefronts(town(15, 3))).toBe(false);
  });
});
