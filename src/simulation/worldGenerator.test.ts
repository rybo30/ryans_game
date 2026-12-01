import { describe, expect, it } from 'vitest';
import { gateOf, TOWNS, WORLD_BUILDINGS } from '../world/worldMap';
import { createStartingPeople, HOMES } from './people';
import { TIN_STREET_STORY } from './storySeeds';
import { createWorldState, type WorldState } from './world';
import { generateWorld, GENERATION_RULES } from './worldGenerator';
import { runWorld } from './worldRunner';

const inTown = (townId: string) => WORLD_BUILDINGS.filter((b) => b.townId === townId);

/** Checks every town of a world against the generation rules and its profile. */
function followsTheRules(world: WorldState): void {
  for (const townId of Object.keys(TOWNS).sort()) {
    const buildings = inTown(townId);
    const profile = TOWNS[townId].profile;
    const people = Object.entries(world.people).filter(([, p]) => p.townId === townId);
    const officers = Object.keys(world.officers).filter((id) => world.people[id].townId === townId);
    const councillors = Object.keys(world.politicians).filter((id) => world.people[id].townId === townId);
    expect(officers).toHaveLength(Math.ceil(buildings.length / GENERATION_RULES.buildingsPerOfficer));
    expect(councillors).toHaveLength(Math.floor(buildings.length / GENERATION_RULES.buildingsPerCouncilSeat));

    const storefronts = buildings.filter((b) => b.kind === 'storefront');
    const shops = Object.values(world.markets).filter((m) => m.buildingId.startsWith(`${townId}/`));
    expect(shops).toHaveLength(storefronts.length - profile.emptyStorefronts);
    for (const shop of shops) {
      const [low, high] = profile.basePrice;
      if (shop.id !== 'marta-shop') {
        expect(shop.basePrice).toBeGreaterThanOrEqual(low);
        expect(shop.basePrice).toBeLessThanOrEqual(high);
      }
      const owner = world.people[shop.ownerId];
      if (owner.role === 'shop-owner') expect(owner.homeId).toBe(shop.buildingId);
    }

    // Councillors own the shops nearest the road in.
    const theirs = shops.filter((s) => councillors.includes(s.ownerId));
    if (councillors.length > 0) {
      expect(theirs).toHaveLength(Math.floor((storefronts.length * GENERATION_RULES.councillorShopsPercent) / 100));
      const gate = gateOf(townId);
      const distance = (id: string) => {
        const door = WORLD_BUILDINGS.find((b) => b.id === id)!.door;
        return Math.abs(door.x - gate.x) + Math.abs(door.y - gate.y);
      };
      const farthestOfTheirs = Math.max(...theirs.map((s) => distance(s.buildingId)));
      for (const other of shops.filter((s) => !councillors.includes(s.ownerId))) expect(distance(other.buildingId)).toBeGreaterThanOrEqual(farthestOfTheirs);
    }

    // Starting gangs, each with its own house and its members in it, already eyeing a shop in town.
    const gangs = Object.values(world.gangs).filter((g) => g.homeId?.startsWith(`${townId}/`));
    expect(gangs).toHaveLength(profile.startingGangs);
    for (const gang of gangs) {
      expect(gang.memberIds).toHaveLength(profile.membersPerStartingGang);
      for (const id of gang.memberIds) expect(world.people[id]).toMatchObject({ role: 'gang-member', homeId: gang.homeId });
      expect(Object.keys(gang.rackets)).toHaveLength(1);
      expect(world.markets[Object.keys(gang.rackets)[0]].buildingId.startsWith(`${townId}/`)).toBe(true);
    }
    expect(people.length).toBeGreaterThan(0);
  }
}

describe('the world generator', () => {
  it('fills every town by the same rules, from its own profile', () => {
    for (let seed = 1; seed <= 5; seed++) {
      followsTheRules(createWorldState(seed));
      followsTheRules(createWorldState(seed, { story: null }));
    }
  });

  it('gives the same world for the same seed', () => {
    expect(generateWorld(9, null)).toEqual(generateWorld(9, null));
    expect(generateWorld(9, TIN_STREET_STORY)).toEqual(generateWorld(9, TIN_STREET_STORY));
  });

  it('without a story seed, nobody from the tutorial exists: everyone is generated', () => {
    const world = createWorldState(3, { story: null });
    for (const id of Object.keys(createStartingPeople())) expect(world.people[id]).toBeUndefined();
    expect(world.markets['marta-shop']).toBeUndefined();
    expect(world.gangs['tin-street-crew']).toBeUndefined();
  });

  it('with the Tin Street story seed, the tutorial is in its place', () => {
    const world = createWorldState(3);
    const cast = createStartingPeople();
    expect(world.people.marta).toMatchObject({ name: 'Marta Quill', role: 'shop-owner', traits: cast.marta.traits, homeId: HOMES.martasShop });
    expect(world.markets['marta-shop']).toMatchObject({ ownerId: 'marta', basePrice: 8, workers: [] });
    expect(world.people['officer-pike']).toMatchObject({ role: 'officer', homeId: HOMES.southHouse, townId: 'tin-street' });
    expect(world.people['officer-hale']).toMatchObject({ role: 'officer', homeId: HOMES.haleHouse, townId: 'crestview' });
    expect(world.people['councillor-voss']).toMatchObject({ role: 'politician', homeId: HOMES.vossHouse, bank: cast['councillor-voss'].bank });
    expect(world.gangs['tin-street-crew']).toMatchObject({ name: 'the Tin Street Crew', memberIds: ['dace-mercer', 'lonnie-vick', 'tamsin-rook'] });
    expect(Object.keys(world.gangs['tin-street-crew'].rackets)).toEqual(['marta-shop']);
    for (const id of ['abel-coyle', 'ivy-marsh', 'wren-halloway']) expect(world.people[id]).toMatchObject({ role: 'unemployed', bank: 40, homeId: HOMES.southHouse });
  });

  it("the story seed only names people the generator makes anyway: the world's shape is the same with or without it", () => {
    for (let seed = 1; seed <= 5; seed++) {
      const story = createWorldState(seed);
      const plain = createWorldState(seed, { story: null });
      for (const key of ['markets', 'gangs', 'officers', 'politicians'] as const) {
        expect(Object.keys(story[key]).length).toBe(Object.keys(plain[key]).length);
      }
    }
  });
});

describe('the rules depend on nobody in particular', () => {
  it('worlds with no story seed run for 2 years, passing every check every day', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const report = runWorld(createWorldState(seed, { story: null }), 730);
      expect(report.problems).toEqual([]);
    }
  });
});
