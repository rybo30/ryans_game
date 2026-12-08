import { describe, expect, it } from 'vitest';
import { parseAsciiMap, SOLID_TILES, type TileId } from './tiles';
import { gateOf, RESERVE_LAYOUT, TOWNS, WORLD_LAYOUT, WORLD_MAP } from './worldMap';
import { RESERVES, COAST_EAST } from './reserves';
import { SOUTH_COAST } from './ports';

const grid = parseAsciiMap(WORLD_MAP);
const walkable = (tile: TileId | undefined) => tile !== undefined && !SOLID_TILES.includes(tile);

/** Every tile reachable on foot from a start tile. */
function reachableFrom(start: { x: number; y: number }): Set<string> {
  const seen = new Set<string>([`${start.x},${start.y}`]);
  const stack = [start];
  while (stack.length > 0) {
    const { x, y } = stack.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${x + dx},${y + dy}`;
      if (seen.has(k) || !walkable(grid[y + dy]?.[x + dx])) continue;
      seen.add(k);
      stack.push({ x: x + dx, y: y + dy });
    }
  }
  return seen;
}

function insideOf(def: { at: { x: number; y: number }; width: number; height: number }) {
  const tiles: { x: number; y: number }[] = [];
  for (let y = def.at.y; y < def.at.y + def.height; y++) for (let x = def.at.x; x < def.at.x + def.width; x++) tiles.push({ x, y });
  return tiles;
}

describe('the natural reserves', () => {
  it('are five places, one per element and one for every creature, none of them towns', () => {
    expect(RESERVES.map((r) => r.element)).toEqual(['fire', 'air', 'water', 'earth', 'all']);
    expect(RESERVE_LAYOUT.map((p) => p.id)).toEqual([...RESERVES.map((r) => r.id), COAST_EAST.id, SOUTH_COAST.id]);
    for (const r of RESERVES) expect(WORLD_LAYOUT.some((p) => p.id === r.id)).toBe(false);
  });

  it('each can be walked to from both towns it links', () => {
    for (const r of RESERVES) {
      const inside = insideOf(r).filter((t) => walkable(grid[t.y][t.x]));
      expect(inside.length).toBeGreaterThan(0);
      for (const town of r.links) {
        expect(TOWNS[town]).toBeDefined();
        const reach = reachableFrom(gateOf(town));
        expect(inside.some((t) => reach.has(`${t.x},${t.y}`)), `${town} to ${r.name}`).toBe(true);
      }
    }
  });

  it('keep the towns as they were: every town is still on the map and reachable', () => {
    const reach = reachableFrom(gateOf('stonefield'));
    for (const piece of WORLD_LAYOUT.filter((p) => TOWNS[p.id])) {
      const gate = gateOf(piece.id);
      expect(reach.has(`${gate.x},${gate.y}`), piece.id).toBe(true);
    }
  });

  it('give the Blue Lagoon its waterfall, the Volcano its lava, and the Mine its spoil heaps', () => {
    const tilesOf = (id: string) => RESERVE_LAYOUT.find((p) => p.id === id)!.rows.join('');
    expect(tilesOf('reserve-blue-lagoon')).toContain('W');
    expect(tilesOf('reserve-blue-lagoon')).toContain('~');
    expect(tilesOf('reserve-volcano')).toContain('L');
    expect(tilesOf('reserve-abandoned-mine')).toContain('q');
  });
});

describe('the east coast', () => {
  it('is sea from the Skyreach Cliffs to the county edge', () => {
    const edge = WORLD_MAP[0].length - 1;
    const rows = COAST_EAST.height;
    for (let y = COAST_EAST.at.y; y < COAST_EAST.at.y + rows; y++) {
      expect(WORLD_MAP[y][edge]).toBe('~');
    }
  });

  it('is joined to the Skyreach Cliffs, which face it with rock', () => {
    const cliffs = RESERVES.find((r) => r.element === 'air')!;
    const rightEdge = cliffs.at.x + cliffs.width - 1;
    expect(WORLD_MAP[cliffs.at.y + Math.floor(cliffs.height / 2)][rightEdge]).toBe('C');
    expect(WORLD_MAP[cliffs.at.y + Math.floor(cliffs.height / 2)][rightEdge + 1]).toBe('~');
  });
});
