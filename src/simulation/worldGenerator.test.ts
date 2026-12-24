import { LUXURY_RULES } from './luxurySimulation';
import { FOOD_PRICE } from '../config/economy';
import { describe, expect, it } from 'vitest';
import { gateOf, TOWNS, WORLD_BUILDINGS } from '../world/worldMap';
import { createStartingPeople, HOMES } from './people';
import { CRESTVIEW_PIT, TIN_STREET_STORY } from './storySeeds';
import { createWorldState, endDay, withEveryTown, withoutTowns, type WorldState } from './world';
import { checkWorld } from './healthChecks';
import { generateWorld, GENERATION_RULES } from './worldGenerator';
import { runWorld } from './worldRunner';
import { tutorialWorld } from './tutorialWorld';

// (The municipal building is the council's hall: it doesn't count toward police or council seats.)
const inTown = (townId: string) => WORLD_BUILDINGS.filter((b) => b.townId === townId && b.kind !== 'municipal');

/** Checks every town of a world against the generation rules and its profile. */
function followsTheRules(world: WorldState): void {
  for (const townId of world.towns) {
    const buildings = inTown(townId);
    const profile = TOWNS[townId].profile;
    const people = Object.entries(world.people).filter(([, p]) => p.townId === townId);
    const officers = Object.keys(world.officers).filter((id) => world.people[id].townId === townId);
    const councillors = Object.keys(world.politicians).filter((id) => world.people[id].townId === townId);
    expect(officers).toHaveLength(Math.ceil(buildings.length / GENERATION_RULES.buildingsPerOfficer));
    expect(councillors).toHaveLength(Math.floor(buildings.length / GENERATION_RULES.buildingsPerCouncilSeat));

    const storefronts = buildings.filter((b) => b.kind === 'storefront');
    const shops = Object.values(world.markets).filter((m) => m.kind === 'shop' && m.buildingId.startsWith(`${townId}/`));
    // Every farm building has a farm, run by someone living there.
    const farms = Object.values(world.markets).filter((m) => m.kind === 'farm' && m.buildingId.startsWith(`${townId}/`));
    expect(farms).toHaveLength(buildings.filter((b) => b.kind === 'farm').length);
    for (const farm of farms) expect(world.people[farm.ownerId]).toMatchObject({ role: 'shop-owner', homeId: farm.buildingId });
    // A bank in every suburb and city, in the last storefront before the empty ones, run by someone living above it.
    const banks = Object.values(world.markets).filter((m) => m.kind === 'bank' && m.buildingId.startsWith(`${townId}/`));
    expect(banks).toHaveLength(TOWNS[townId].type === 'rural' ? 0 : 1);
    for (const bank of banks) expect(world.people[bank.ownerId]).toMatchObject({ role: 'shop-owner', homeId: bank.buildingId });
    // Luxury stores: one in a suburb, two in a city, just before the bank, each run by someone living above it.
    const luxury = Object.values(world.markets).filter((m) => m.kind === 'luxury' && m.buildingId.startsWith(`${townId}/`));
    expect(luxury).toHaveLength(LUXURY_RULES.storesPerTown[TOWNS[townId].type]);
    for (const store of luxury) expect(world.people[store.ownerId]).toMatchObject({ role: 'shop-owner', homeId: store.buildingId });
    expect(shops).toHaveLength(storefronts.length - profile.emptyStorefronts - banks.length - luxury.length);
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
      followsTheRules(tutorialWorld(seed));
      followsTheRules(tutorialWorld(seed, { story: null }));
    }
  });

  it('gives the same world for the same seed', () => {
    expect(generateWorld(9, null)).toEqual(generateWorld(9, null));
    expect(generateWorld(9, TIN_STREET_STORY)).toEqual(generateWorld(9, TIN_STREET_STORY));
  });

  it('without a story seed, nobody from the tutorial exists: everyone is generated', () => {
    const world = tutorialWorld(3, { story: null });
    for (const id of Object.keys(createStartingPeople())) expect(world.people[id]).toBeUndefined();
    expect(world.markets['marta-shop']).toBeUndefined();
    expect(world.gangs['tin-street-crew']).toBeUndefined();
  });

  it('with the Tin Street story seed, the tutorial is in its place', () => {
    const world = tutorialWorld(3);
    const cast = createStartingPeople();
    expect(world.people.marta).toMatchObject({ name: 'Marta Quill', role: 'shop-owner', traits: cast.marta.traits, homeId: HOMES.martasShop });
    expect(world.markets['marta-shop']).toMatchObject({ ownerId: 'marta', basePrice: FOOD_PRICE.basePrice, workers: [] });
    expect(world.people['officer-pike']).toMatchObject({ role: 'officer', homeId: HOMES.southHouse, townId: 'tin-street' });
    expect(world.people['officer-hale']).toMatchObject({ role: 'officer', homeId: HOMES.haleHouse, townId: 'crestview' });
    expect(world.people['councillor-voss']).toMatchObject({ role: 'politician', homeId: HOMES.vossHouse, bank: cast['councillor-voss'].bank });
    expect(world.gangs['tin-street-crew']).toMatchObject({ name: 'the Tin Street Crew', memberIds: ['dace-mercer', 'lonnie-vick', 'tamsin-rook'] });
    expect(Object.keys(world.gangs['tin-street-crew'].rackets)).toEqual(['marta-shop']);
    for (const id of ['abel-coyle', 'ivy-marsh', 'wren-halloway']) expect(world.people[id]).toMatchObject({ role: 'unemployed', bank: 40, homeId: HOMES.southHouse });
  });

  it("Crestview's empty storefront opens as a fighting pit; the story names it and its owner, who lives above it", () => {
    const plain = tutorialWorld(3, { story: null });
    expect(Object.values(plain.markets).filter((m) => m.kind === 'pit' && m.buildingId === CRESTVIEW_PIT)).toHaveLength(1);
    const world = tutorialWorld(3);
    expect(world.markets['crestview-pit']).toMatchObject({ kind: 'pit', ownerId: 'knuckles-barr', buildingId: CRESTVIEW_PIT });
    expect(world.people['knuckles-barr']).toMatchObject({ name: 'Knuckles Barr', role: 'shop-owner', homeId: CRESTVIEW_PIT, townId: 'crestview' });
  });

  it("the story seed only names people the generator makes anyway: the world's shape is the same with or without it", () => {
    for (let seed = 1; seed <= 5; seed++) {
      const story = tutorialWorld(seed);
      const plain = tutorialWorld(seed, { story: null });
      for (const key of ['markets', 'gangs', 'officers', 'politicians'] as const) {
        expect(Object.keys(story[key]).length).toBe(Object.keys(plain[key]).length);
      }
    }
  });
});

describe('which towns a world is made of', () => {
  it('a normal world is every town on the map', () => {
    expect(createWorldState(1).towns).toEqual(Object.keys(TOWNS).sort());
  });

  it("the tutorial world is Tin Street and Crestview: nobody lives anywhere else, and newcomers and new shops only come to them", () => {
    let world = tutorialWorld(2);
    expect(world.towns).toEqual(['crestview', 'tin-street']);
    for (let day = 0; day < 365; day++) {
      world = endDay(world).world;
      for (const person of Object.values(world.people)) expect(world.towns).toContain(person.townId);
      for (const market of Object.values(world.markets)) expect(world.towns).toContain(market.buildingId.split('/')[0]);
    }
  });

  it('a world can be any set of towns, and refuses towns that are not on the map', () => {
    const world = createWorldState(3, { towns: ['tin-street'], story: null });
    expect(world.towns).toEqual(['tin-street']);
    expect(Object.values(world.people).every((p) => p.townId === 'tin-street')).toBe(true);
    expect(runWorld(world, 200).problems).toEqual([]);
    expect(() => createWorldState(3, { towns: ['atlantis'] })).toThrow(/Unknown town: atlantis/);
  });
});

describe('adding and removing towns', () => {
  it('a world that has lived a while can lose towns, and nothing left refers to anyone or anything that went with them', () => {
    let world = createWorldState(4);
    for (let day = 0; day < 60; day++) world = endDay(world).world;
    const gone = world.towns.filter((t) => t !== 'tin-street' && t !== 'crestview').slice(0, 6);
    const after = withoutTowns(world, gone);
    expect(after.towns.some((t) => gone.includes(t))).toBe(false);
    expect(checkWorld(after)).toEqual([]);
    // Tin Street's own people are all still there.
    for (const [id, p] of Object.entries(world.people)) if (p.townId === 'tin-street') expect(after.people[id]).toBeDefined();
    // And it carries on running.
    expect(runWorld(after, 30).problems).toEqual([]);
  }, 120_000);

  it('a world gains the towns it lacks, and losing none changes nothing', () => {
    const tutorial = tutorialWorld(5);
    const full = withEveryTown(tutorial);
    expect(full.towns).toEqual(Object.keys(TOWNS).sort());
    expect(checkWorld(full)).toEqual([]);
    expect(withoutTowns(full, [])).toBe(full);
    expect(withEveryTown(full)).toBe(full);
  });
});

describe('the rules depend on nobody in particular', () => {
  it('worlds with no story seed run for 2 years, passing every check every day', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const report = runWorld(tutorialWorld(seed, { story: null }), 730);
      expect(report.problems).toEqual([]);
    }
  }, 120_000); // (Six two-year worlds: slow when the whole suite runs at once.)
});

describe('starting pits', () => {
  it("open with their owner's house stable", async () => {
    const { createWorldState } = await import('./world');
    const { PIT_RULES } = await import('./pitSimulation');
    const world = createWorldState(3);
    const pit = Object.values(world.markets).find((m) => m.kind === 'pit' && m.buildingId.startsWith('crestview'))!;
    const creatures = world.people[pit.ownerId].creatures ?? [];
    expect(creatures.map((c) => [c.speciesId, c.level, c.health])).toEqual(PIT_RULES.houseStable.map((h) => [h.speciesId, h.level, h.level]));
  });
});
