import { describe, expect, it } from 'vitest';
import { parseAsciiMap } from '../world/tiles';
import { buildingById, inTown, WORLD_BOARD, WORLD_MAP } from '../world/worldMap';
import { dayPartAt, findPath, nextStop, townAt, walkableTilesIn } from './dailyLife';
import { tutorialWorld } from '../simulation/tutorialWorld';

const grid = parseAsciiMap(WORLD_MAP);
const world = tutorialWorld(3);
const near = (tile: { x: number; y: number }, buildingId: string, within = 8) => {
  const door = buildingById(buildingId).door;
  return Math.abs(tile.x - door.x) + Math.abs(tile.y - door.y) <= within;
};
/** Asks many times, since choices are partly random. */
const stops = (id: string, part: Parameters<typeof nextStop>[2], w = world) =>
  Array.from({ length: 40 }, (_, i) => {
    let seed = i + 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    return nextStop(id, w, part, inTown('tin-street', 19, 13), grid, random)!;
  });

describe('the parts of the day', () => {
  it('runs morning, day, evening, night', () => {
    expect(dayPartAt(0)).toBe('morning');
    expect(dayPartAt(0.5)).toBe('day');
    expect(dayPartAt(0.75)).toBe('evening');
    expect(dayPartAt(0.9)).toBe('night');
  });
});

describe('where people go', () => {
  const crestviewShop = Object.values(world.markets).find((m) => m.ownerId !== 'councillor-voss' && m.buildingId.startsWith('crestview/'))!;

  it('a shopkeeper spends the day at their shop', () => {
    for (const stop of stops(crestviewShop.ownerId, 'day')) expect(near(stop.tile, crestviewShop.buildingId)).toBe(true);
  });

  it('a worker spends the day at the shop they work in', () => {
    const shop = Object.values(world.markets).find((m) => m.workers.length > 0)!;
    for (const stop of stops(shop.workers[0].personId, 'day')) expect(near(stop.tile, shop.buildingId)).toBe(true);
  });

  it('gang members hang about the shops their gang squeezes', () => {
    for (const stop of stops('dace-mercer', 'day')) expect(near(stop.tile, world.markets['marta-shop'].buildingId)).toBe(true);
  });

  it('someone out of work wanders their own town', () => {
    for (const stop of stops('abel-coyle', 'day')) expect(townAt(stop.tile)).toBe('tin-street');
  });

  it('at night, everyone with a home goes inside it', () => {
    const stop = stops('dace-mercer', 'night')[0];
    expect(stop.goInside).toBe(true);
    expect(stop.tile).toEqual(buildingById(world.people['dace-mercer'].homeId!).door);
  });

  it('someone with no home stays out at night', () => {
    const homeless = { ...world, people: { ...world.people, 'abel-coyle': { ...world.people['abel-coyle'], homeless: true, homeId: null } } };
    for (const stop of stops('abel-coyle', 'night', homeless)) expect(stop.goInside).toBe(false);
  });

  it('in the evening, people stroll around their town', () => {
    for (const stop of stops(crestviewShop.ownerId, 'evening')) expect(townAt(stop.tile)).toBe('crestview');
  });

  it('goes only to tiles that can be walked on', () => {
    const walkable = new Set(walkableTilesIn('tin-street', grid).map((t) => `${t.x},${t.y}`));
    for (const stop of stops('abel-coyle', 'day')) expect(walkable.has(`${stop.tile.x},${stop.tile.y}`)).toBe(true);
  });
});

describe('finding the way', () => {
  it('walks around walls, one tile at a time', () => {
    const map = parseAsciiMap(['.....', '.###.', '.....']);
    const path = findPath(map, { x: 0, y: 1 }, { x: 4, y: 1 })!;
    expect(path[path.length - 1]).toEqual({ x: 4, y: 1 });
    expect(path).toHaveLength(6);
    let from = { x: 0, y: 1 };
    for (const step of path) {
      expect(Math.abs(step.x - from.x) + Math.abs(step.y - from.y)).toBe(1);
      expect(map[step.y][step.x]).not.toBe(parseAsciiMap(['#'])[0][0]);
      from = step;
    }
  });

  it('gives up when there is no way through', () => {
    expect(findPath(parseAsciiMap(['.#.']), { x: 0, y: 0 }, { x: 2, y: 0 })).toBeNull();
  });

  it('can walk from Tin Street to Crestview', () => {
    const from = inTown('tin-street', 19, 13);
    const to = inTown('crestview', 28, 17);
    expect(findPath(grid, from, to)?.length).toBeGreaterThan(40);
  });

  it('knows which town a tile is in, and that the road is in neither', () => {
    expect(townAt(inTown('tin-street', 5, 5))).toBe('tin-street');
    expect(townAt(inTown('crestview', 5, 5))).toBe('crestview');
    // In the gap between the first two rows of towns, where the roads run.
    expect(townAt({ x: 28, y: WORLD_BOARD.rowStart[1] - 5 })).toBeNull();
  });
});
