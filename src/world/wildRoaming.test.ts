import { describe, expect, it } from 'vitest';
import { parseAsciiMap, SOLID_TILES, TILE } from './tiles';
import { RESERVES } from './reserves';
import { WORLD_MAP } from './worldMap';
import { nextStop, pathWithin, ROAMING_AREAS, seededRandom, spreadPoints, type Cell } from './wildRoaming';

const grid = parseAsciiMap(WORLD_MAP);
const kindAt = (c: Cell) => grid[c.y][c.x];
const inside = (area: { at: Cell; width: number; height: number }, c: Cell) =>
  c.x >= area.at.x && c.x < area.at.x + area.width && c.y >= area.at.y && c.y < area.at.y + area.height;

describe('reserve areas', () => {
  for (const reserve of RESERVES) {
    describe(reserve.name, () => {
      const area = ROAMING_AREAS[reserve.id];

      it('has open ground to roam, with a drinking spot and a feeding spot on it', () => {
        expect(area.land.length).toBeGreaterThan(20);
        expect(area.land.some((c) => c.x === area.water.x && c.y === area.water.y)).toBe(true);
        expect(area.land.some((c) => c.x === area.food.x && c.y === area.food.y)).toBe(true);
      });

      it('keeps every tile it can roam on inside the reserve and off solid ground', () => {
        for (const c of [...area.land, ...area.deep]) {
          expect(inside(area, c)).toBe(true);
        }
        for (const c of area.land) expect(SOLID_TILES).not.toContain(kindAt(c));
      });
    });
  }

  it('gives the Blue Lagoon deep water that walkers cannot enter, with a beach on the shore', () => {
    const lagoon = ROAMING_AREAS['reserve-blue-lagoon'];
    expect(lagoon.deep.length).toBeGreaterThan(0);
    for (const c of lagoon.deep) expect(kindAt(c)).toBe(TILE.WATER);
    const shore = lagoon.land.some((c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => kindAt({ x: c.x + dx, y: c.y + dy }) === TILE.WATER));
    expect(shore).toBe(true);
    expect(lagoon.land.some((c) => kindAt(c) === TILE.SAND)).toBe(true);
    expect(lagoon.land.some((c) => kindAt(c) === TILE.SHALLOW)).toBe(true);
  });

  it('keeps the dry reserves dry: no deep water in them', () => {
    for (const id of ['reserve-volcano', 'reserve-skyreach-cliffs', 'reserve-abandoned-mine', 'reserve-big']) {
      expect(ROAMING_AREAS[id].deep).toHaveLength(0);
    }
  });
});

describe('paths and stops', () => {
  it('finds a walk between two tiles, one step at a time, ending at the goal', () => {
    const area = ROAMING_AREAS['reserve-big'];
    const from = area.land[0];
    const to = area.land[area.land.length - 1];
    const path = pathWithin(area, from, to)!;
    expect(path).not.toBeNull();
    expect(path[path.length - 1]).toEqual(to);
    let here = from;
    for (const step of path) {
      expect(Math.abs(step.x - here.x) + Math.abs(step.y - here.y)).toBe(1);
      here = step;
    }
  });

  it('will not walk into deep water unless it swims', () => {
    const lagoon = ROAMING_AREAS['reserve-blue-lagoon'];
    const deep = lagoon.deep[0];
    expect(pathWithin(lagoon, lagoon.land[0], deep, false)).toBeNull();
    expect(pathWithin(lagoon, lagoon.land[0], deep, true)).not.toBeNull();
  });

  it('never sends a creature out of its reserve, however many stops it picks', () => {
    for (const reserve of RESERVES) {
      const area = ROAMING_AREAS[reserve.id];
      for (const swims of [false, true]) {
        for (let seed = 0; seed < 25; seed++) {
          const random = seededRandom(`${reserve.id}-${swims}-${seed}`);
          let at = area.land[0];
          for (let stop = 0; stop < 12; stop++) {
            const next = nextStop(area, at, swims, random);
            if (!next) continue;
            for (const c of next.path) {
              expect(inside(area, c)).toBe(true);
              // Swimmers may enter deep water; everything else stays on solid-free ground.
              if (!(swims && kindAt(c) === TILE.WATER)) expect(SOLID_TILES).not.toContain(kindAt(c));
            }
            if (next.path.length > 0) at = next.path[next.path.length - 1];
          }
        }
      }
    }
  });
});

describe('spread-out spawn points', () => {
  it('are all different tiles, and spread across the land', () => {
    const area = ROAMING_AREAS['reserve-big'];
    const points = spreadPoints(area.land, 10, seededRandom('check'));
    expect(new Set(points.map((c) => `${c.x},${c.y}`)).size).toBe(10);
    const gaps = points.map((p) => Math.min(...points.filter((q) => q !== p).map((q) => Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)))));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(4);
  });
});
