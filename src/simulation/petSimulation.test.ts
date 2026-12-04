import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { createBreeder } from './breederSimulation';
import { checkWorld } from './healthChecks';
import { PLAYER_ID } from './people';
import { petFor, petsWanted, PET_RULES, scuffled } from './petSimulation';
import { withPlayer } from './playerActions';
import { createWorldState, endDay, type WorldState } from './world';

const beast = (level: number, speciesId = 'rhino'): Creature => ({ speciesId, level, attack: level, health: level });

describe('pets, on paper', () => {
  it('a buyer picks the cheapest creature for sale, never one above level 10', () => {
    const breeder = { ...createBreeder('x-breeder-1', 'o', 8, 'x/b'), pens: [beast(30), beast(7), beast(4, 'dragon'), beast(3)] };
    expect(petFor(breeder)).toEqual({ index: 2, creature: beast(4, 'dragon'), price: 20 });
    expect(petFor({ ...breeder, pens: [beast(30)] })).toBeNull();
  });

  it('the rich want more pets: one above 200 saved, another for every 500 more, up to 3', () => {
    expect([0, 200, 201, 699, 700, 1200, 1_000_000].map(petsWanted)).toEqual([0, 0, 1, 1, 2, 3, 3]);
  });

  it('a scuffle costs a pet some health, perhaps all of it', () => {
    expect(scuffled(beast(4), () => 0).health).toBe(3);
    expect(scuffled(beast(4), () => 0.99).health).toBe(0);
  });
});

describe('pets in the world', () => {
  it('people with spare savings buy from their town\'s breeder, and pay for the vet', () => {
    // A breeder with a full pen of level 4s in a town, and plenty of locals with savings.
    let world: WorldState = withPlayer(createWorldState(3));
    const shop = Object.values(world.markets).find((m) => m.kind === 'shop' && m.workers.length === 0)!;
    const breederId = `${shop.id.split('-shop-')[0]}-breeder-1`;
    const { [shop.id]: _replaced, ...others } = world.markets;
    world = {
      ...world,
      markets: { ...others, [breederId]: { ...createBreeder(breederId, shop.ownerId, 8, shop.buildingId), cash: 50, pens: Array.from({ length: 9 }, () => beast(4)) } },
    };
    const owners = (w: WorldState) => Object.entries(w.people).filter(([id, p]) => id !== PLAYER_ID && (p.creatures?.length ?? 0) > 0).length;
    const start = owners(world);
    for (let day = 0; day < 20; day++) {
      world = endDay(world).world;
      expect(checkWorld(world)).toEqual([]);
    }
    expect(owners(world)).toBeGreaterThan(start);
    expect(world.markets[breederId].pens!.length).toBeLessThan(9);
    // Nobody keeps more than 3, and none above level 10.
    for (const [id, p] of Object.entries(world.people)) {
      if (id === PLAYER_ID || p.role === 'catcher') continue;
      expect((p.creatures ?? []).length).toBeLessThanOrEqual(PET_RULES.maxPets);
      for (const c of p.creatures ?? []) expect(c.level).toBeLessThanOrEqual(10);
    }
  }, 60_000);
});
