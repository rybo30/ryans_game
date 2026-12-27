import { describe, expect, it } from 'vitest';
import { isNewsworthy, type MarketDayEvent } from '../simulation/world';
import { parseAsciiMap, SOLID_TILES, TILE } from '../world/tiles';
import { buildingById, PLAYER_SPAWN, WORLD_MAP } from '../world/worldMap';
import { WILD_SPAWNS } from '../world/wildCreatures';
import { NPCS } from './npcs';
import { appearanceFor, dayBuildingOf, haunt, occupationFor, townsfolkFor } from './townsfolk';
import { tutorialWorld } from '../simulation/tutorialWorld';

describe('townsfolk', () => {
  const world = tutorialWorld(3);
  const grid = parseAsciiMap(WORLD_MAP);
  const authored = new Set(NPCS.map((n) => n.id));
  const taken = [PLAYER_SPAWN, ...NPCS.map((n) => n.home), ...WILD_SPAWNS.flatMap((s) => s.tiles)];
  const folk = townsfolkFor(world, grid, authored, taken);

  it('shows everyone the simulation tracks, apart from hand-written NPCs, even the homeless', () => {
    const shown = new Set(folk.map((f) => f.id));
    for (const id of Object.keys(world.people)) expect(shown.has(id)).toBe(!authored.has(id));
    const homeless = { ...world, people: { ...world.people, 'abel-coyle': { ...world.people['abel-coyle'], homeId: null, homeless: true } } };
    expect(townsfolkFor(homeless, grid, authored, taken).some((f) => f.id === 'abel-coyle')).toBe(true);
  });

  it('dresses gang members in black, police in navy, and politicians in a grey suit', () => {
    const look = (id: string) => folk.find((f) => f.id === id)!.appearance;
    expect(look('dace-mercer')).toMatchObject({ shirt: 0x161616, legs: 0x0c0c0c });
    expect(look('officer-pike')).toMatchObject({ shirt: 0x23305c, hat: 'cap' });
    expect(look('councillor-voss')).toMatchObject({ shirt: 0x6b6b75 });
  });

  it('gives the same person the same look every time', () => {
    const person = world.people['ivy-marsh'];
    expect(appearanceFor('ivy-marsh', person)).toEqual(appearanceFor('ivy-marsh', person));
  });

  it('puts everyone on their own walkable tile, off the paths, and clear of the player, NPCs and creatures', () => {
    const spots = folk.map((f) => `${f.home.x},${f.home.y}`);
    expect(new Set(spots).size).toBe(spots.length);
    for (const f of folk) {
      const tile = grid[f.home.y][f.home.x];
      expect(SOLID_TILES).not.toContain(tile);
      expect(tile).not.toBe(TILE.PATH);
      for (const t of taken) expect(f.home).not.toEqual(t);
    }
  });

  it('puts shop owners and workers by their shop, and everyone else by their home', () => {
    for (const f of folk) {
      const door = buildingById(dayBuildingOf(f.id, world) ?? haunt(f.id, world.people[f.id].townId)!).door;
      expect(Math.abs(f.home.x - door.x) + Math.abs(f.home.y - door.y)).toBeLessThanOrEqual(8);
    }
    const shop = Object.values(world.markets).find((m) => m.workers.length > 0)!;
    expect(dayBuildingOf(shop.workers[0].personId, world)).toBe(shop.buildingId);
    expect(dayBuildingOf('councillor-voss', world)).toBe(world.people['councillor-voss'].homeId);
  });

  it("describes people by what they do, and the gang by its name", () => {
    expect(occupationFor('dace-mercer', world)).toBe('The Tin Street Crew');
    expect(occupationFor('officer-pike', world)).toBe('Police officer');
    expect(occupationFor('councillor-voss', world)).toBe('Councillor');
    expect(occupationFor('abel-coyle', { ...world, people: { ...world.people, 'abel-coyle': { ...world.people['abel-coyle'], role: 'unemployed' } } })).toBe(
      'Out of work',
    );
  });
});

describe('the town news', () => {
  const day: MarketDayEvent = {
    type: 'market-day',
    day: 3,
    marketId: 'm',
    ownerId: 'o',
    sold: 8,
    turnedAway: 0,
    takings: 64,
    closed: false,
    action: 'restock',
    amount: 8,
    wages: 0,
    banked: 10,
    cash: 40,
    ownerBank: 10,
  };

  it("leaves out a shop's ordinary day, but not debt, closures or repairs", () => {
    expect(isNewsworthy(day)).toBe(false);
    expect(isNewsworthy({ ...day, cash: -5 })).toBe(true);
    expect(isNewsworthy({ ...day, closed: true, action: 'carry-on' })).toBe(true);
    expect(isNewsworthy({ ...day, action: 'repair' })).toBe(true);
  });
});
