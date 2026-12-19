import { describe, expect, it } from 'vitest';
import { buildingById, TOWNS, WORLD_BUILDINGS } from '../world/worldMap';
import { createStartingPeople, HOMES } from './people';
import { populateTowns, TOWN_PROFILES, VOSS_SHOPS } from './population';
import { tutorialWorld } from './tutorialWorld';

describe('populating the towns', () => {
  const world = tutorialWorld(7);
  const crestview = WORLD_BUILDINGS.filter((b) => b.townId === 'crestview');
  const profile = TOWN_PROFILES.crestview;

  it('gives every storefront at most one shop, leaving some empty for someone to open', () => {
    const used = Object.values(world.markets).map((m) => m.buildingId);
    expect(new Set(used).size).toBe(used.length);
    const empty = crestview.filter((b) => b.kind === 'storefront' && !used.includes(b.id));
    // (Since 2026-12-19 Crestview's empty storefront opens as its fighting pit, so none is left empty there.)
    expect(empty).toHaveLength(profile.emptyStorefronts - (TOWNS.crestview.profile.startingPits ?? 0));
    // Tin Street: Marta's shop is open, and the two shops by the main road start empty for the player (2026-12-13).
    const tinStreet = WORLD_BUILDINGS.filter((b) => b.kind === 'storefront' && b.townId === 'tin-street');
    expect(tinStreet.filter((b) => !used.includes(b.id))).toHaveLength(TOWNS['tin-street'].profile.emptyStorefronts);
    expect(used).toContain(world.markets['marta-shop'].buildingId);
  });

  it('Councillor Voss owns the two High Street shops by the avenue, and lives in Crestview', () => {
    const his = Object.values(world.markets).filter((m) => m.ownerId === 'councillor-voss');
    expect(his.map((m) => m.buildingId).sort()).toEqual([...VOSS_SHOPS].sort());
    expect(world.people['councillor-voss'].homeId).toBe(HOMES.vossHouse);
    expect(buildingById(HOMES.vossHouse).townId).toBe('crestview');
  });

  it('Councillor Voss starts richer than everybody else', () => {
    const others = Object.entries(world.people).filter(([id]) => id !== 'councillor-voss');
    for (const [, person] of others) expect(world.people['councillor-voss'].bank).toBeGreaterThan(person.bank);
  });

  it("every other Crestview shop has its own owner, who lives above it", () => {
    for (const market of Object.values(world.markets).filter((m) => m.buildingId.startsWith('crestview/'))) {
      if (market.ownerId === 'councillor-voss') continue;
      expect(world.people[market.ownerId]).toMatchObject({ role: 'shop-owner', homeId: market.buildingId });
    }
  });

  it("every Crestview home has residents, except Voss's, which is his alone", () => {
    for (const home of crestview.filter((b) => b.kind === 'home')) {
      const residents = Object.values(world.people).filter((p) => p.homeId === home.id);
      if (home.id === HOMES.vossHouse) {
        expect(residents.map((p) => p.name)).toEqual(['Edmund Voss']);
      } else {
        expect(residents.length).toBeGreaterThanOrEqual(profile.residentsPerHome[0]);
        expect(residents.length).toBeLessThanOrEqual(profile.residentsPerHome[1]);
      }
    }
  });

  it('some residents start with a job, and everyone employed is a worker', () => {
    const employed = Object.values(world.markets).flatMap((m) => m.workers.map((w) => w.personId));
    for (const id of employed) expect(world.people[id].role).toBe('worker');
    for (const [id, person] of Object.entries(world.people)) {
      if (person.role === 'worker') expect(employed).toContain(id);
    }
  });

  it('nobody shares a name, and everyone lives in a real building', () => {
    const names = Object.values(world.people).map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
    for (const person of Object.values(world.people)) {
      if (person.homeId) expect(() => buildingById(person.homeId!)).not.toThrow();
    }
  });

  it('the same seed always gives the same towns, and a different seed different people', () => {
    const cast = createStartingPeople();
    expect(populateTowns(7, cast)).toEqual(populateTowns(7, cast));
    const names = (seed: number) => Object.values(populateTowns(seed, cast).people).map((p) => p.name).sort();
    expect(names(7)).not.toEqual(names(8));
  });
});
