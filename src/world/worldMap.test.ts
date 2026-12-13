import { describe, expect, it } from 'vitest';
import { NPCS } from '../npc/npcs';
import { findBuildings, hasEnoughStorefronts } from './buildings';
import { parseAsciiMap, SOLID_TILES, type TileId } from './tiles';
import { composeWorld, edgeProblems, inTown, mapFingerprint, WORLD_MAP_ID, PLAYER_SPAWN, TOWNS, WORLD_LAYOUT, WORLD_MAP } from './worldMap';

const isSolid = (tile: TileId) => SOLID_TILES.includes(tile);

/** Every tile the player can walk to from a starting tile. */
function reachableFrom(grid: TileId[][], start: { x: number; y: number }): Set<string> {
  const seen = new Set([`${start.x},${start.y}`]);
  const stack = [start];
  while (stack.length > 0) {
    const { x, y } = stack.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = { x: x + dx, y: y + dy };
      const tile = grid[next.y]?.[next.x];
      const key = `${next.x},${next.y}`;
      if (tile !== undefined && !isSolid(tile) && !seen.has(key)) {
        seen.add(key);
        stack.push(next);
      }
    }
  }
  return seen;
}

// Guards against mistakes when towns are edited by hand.
describe('every town', () => {
  for (const town of Object.values(TOWNS)) {
    describe(town.name, () => {
      it('parses without errors', () => {
        expect(() => parseAsciiMap(town.rows)).not.toThrow();
      });

      it('has buildings that each have one door, and enough storefronts', () => {
        const buildings = findBuildings(town.rows);
        expect(buildings.length).toBeGreaterThan(0);
        expect(hasEnoughStorefronts(buildings)).toBe(true);
      });

      it('is closed by trees except at its gates, which sit in their own edges', () => {
        expect(edgeProblems(town)).toEqual([]);
      });

      it('is placed in the world', () => {
        expect(WORLD_LAYOUT.some((piece) => piece.id === town.id)).toBe(true);
      });
    });
  }

  it("Tin Street has two homes, Marta's storefront and two empty ones (2026-12-13), a farm and its municipal building", () => {
    const kinds = findBuildings(TOWNS['tin-street'].rows).map((b) => b.kind);
    expect(kinds.sort()).toEqual(['farm', 'home', 'home', 'municipal', 'storefront', 'storefront', 'storefront']);
  });

  it("Tin Street's storefront is Marta's shop: she stands just outside its door", () => {
    const marta = NPCS.find((npc) => npc.id === 'marta')!;
    const shop = findBuildings(TOWNS['tin-street'].rows).find((b) => b.kind === 'storefront' && b.door.x === 26 && b.door.y === 8)!;
    const door = inTown('tin-street', shop.door.x, shop.door.y);
    expect(Math.abs(marta.home.x - door.x)).toBeLessThanOrEqual(2);
    expect(marta.home.y - door.y).toBeGreaterThan(0);
    expect(marta.home.y - door.y).toBeLessThanOrEqual(2);
  });

  it('Crestview has 3 streets of 6 buildings, with a High Street of shops, a homestead and a warehouse', () => {
    const buildings = findBuildings(TOWNS.crestview.rows);
    expect(buildings).toHaveLength(21);
    expect(buildings.filter((b) => b.kind === 'municipal')).toHaveLength(1);
    expect(buildings.filter((b) => b.kind === 'warehouse')).toHaveLength(1);
    expect(buildings.filter((b) => b.kind === 'storefront')).toHaveLength(6);
    expect(buildings.filter((b) => b.kind === 'farm')).toHaveLength(1);
  });
});

describe("the map's id", () => {
  it('changes whenever the map does, so saves made before an edit switch to the new map', () => {
    expect(mapFingerprint(['..#', '.=.'])).toBe(mapFingerprint(['..#', '.=.']));
    expect(mapFingerprint(['..#', '.=.'])).not.toBe(mapFingerprint(['..#', '.==']));
    expect(mapFingerprint(['..#', '.=.'])).not.toBe(mapFingerprint(['..#.=.']));
    expect(WORLD_MAP_ID).toBe(`world-${mapFingerprint(WORLD_MAP)}`);
  });
});

describe('the world map', () => {
  const grid = parseAsciiMap(WORLD_MAP);

  it('puts every town in one map', () => {
    const total = Object.values(TOWNS).reduce((sum, town) => sum + findBuildings(town.rows).length, 0);
    expect(findBuildings(WORLD_MAP)).toHaveLength(total);
  });

  it('spawns the player on a walkable tile in Tin Street', () => {
    expect(isSolid(grid[PLAYER_SPAWN.y][PLAYER_SPAWN.x])).toBe(false);
    expect(PLAYER_SPAWN).toEqual(inTown('tin-street', 19, 13));
  });

  it('lets the player walk from Tin Street to every building door in every town', () => {
    const reachable = reachableFrom(grid, PLAYER_SPAWN);
    for (const building of findBuildings(WORLD_MAP)) {
      expect(reachable.has(`${building.door.x},${building.door.y}`), `door of ${building.id}`).toBe(true);
    }
  });

  it('turns a position in a town into a world position', () => {
    const tin = WORLD_LAYOUT.find((p) => p.id === 'tin-street')!;
    expect(inTown('tin-street', 0, 0)).toEqual(tin.at);
    expect(inTown('tin-street', 3, 4)).toEqual({ x: tin.at.x + 3, y: tin.at.y + 4 });
    expect(() => inTown('atlantis', 0, 0)).toThrow(/Unknown town: atlantis/);
  });

  it('fills the gaps between pieces with forest', () => {
    expect(composeWorld([{ id: 'a', rows: ['..'], at: { x: 0, y: 0 } }, { id: 'b', rows: ['='], at: { x: 3, y: 1 } }])).toEqual([
      '..TT',
      'TTT=',
    ]);
  });

  it('refuses pieces that overlap, and says where', () => {
    const pieces = [
      { id: 'a', rows: ['...'], at: { x: 0, y: 0 } },
      { id: 'b', rows: ['...'], at: { x: 2, y: 0 } },
    ];
    expect(() => composeWorld(pieces)).toThrow(/b overlaps a at world tile \(2, 0\)/);
  });
});
