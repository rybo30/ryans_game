import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { createCreatureStore, CREATURE_STORE_RULES } from './creatureStoreSimulation';
import { checkWorld } from './healthChecks';
import { PLAYER_ID } from './people';
import { creaturesWanted, scuffled } from './petSimulation';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { withPlayer } from './playerActions';
import { createWorldState, endDay, type WorldState } from './world';

const beast = (level: number, speciesId = 'rhino'): Creature => ({ speciesId, level, attack: level, health: level });

describe('keeping creatures, on paper', () => {
  it('one with comfortable savings, another for every 500 more, as far as the board allows beyond the 6 carried', () => {
    // No kennel in reach: no more than 6.
    expect([0, 200, 201, 700, 1200, 1_000_000].map((s) => creaturesWanted(s, null))).toEqual([0, 0, 1, 2, 3, 6]);
    // At a coin a day each, 5% of savings a year boards 1 more for every 7,300 saved.
    expect(creaturesWanted(10_000, 1)).toBe(7);
    expect(creaturesWanted(100_000, 1)).toBe(6 + 13);
    expect(creaturesWanted(100_000, 5)).toBe(6 + 2);
    // Wealth still limits it.
    expect(creaturesWanted(2_000, 1)).toBe(4);
  });

  it('ambition adds one more pet for every 25 points, so people with the same savings want different amounts', () => {
    expect(creaturesWanted(1_200, null, 0)).toBe(3);
    expect(creaturesWanted(1_200, null, 24)).toBe(3);
    expect(creaturesWanted(1_200, null, 75)).toBe(6);
    // Without a kennel in reach, nobody wants more than the 6 they can carry.
    expect(creaturesWanted(1_200, null, 100)).toBe(6);
  });

  it('a scuffle costs a creature some health, perhaps all of it', () => {
    expect(scuffled(beast(4), () => 0).health).toBe(3);
    expect(scuffled(beast(4), () => 0.99).health).toBe(0);
  });
});

describe('keeping creatures in the world', () => {
  it('people with spare savings buy from their town\'s creature store, and pay for the vet', () => {
    // A creature store with its pens full of level 4s in a town, and plenty of locals with savings.
    // (World 4: in one world in six, 3 among them, spare cash goes into buildings first and nobody new has bought one in 20 days. 2026-12-30.)
    let world: WorldState = withPlayer(createWorldState(4));
    const shop = Object.values(world.markets).find((m) => m.kind === 'shop' && m.workers.length === 0)!;
    const storeId = `${shop.id.split('-shop-')[0]}-creature-store-9`;
    const { [shop.id]: _replaced, ...others } = world.markets;
    world = {
      ...world,
      markets: { ...others, [storeId]: { ...createCreatureStore(storeId, shop.ownerId, 8, shop.buildingId), cash: 50, pens: Array.from({ length: CREATURE_STORE_RULES.pens }, () => beast(4)) } },
    };
    const owners = (w: WorldState) => Object.entries(w.people).filter(([id, p]) => id !== PLAYER_ID && (p.creatures?.length ?? 0) > 0).length;
    const start = owners(world);
    for (let day = 0; day < 20; day++) {
      world = endDay(world).world;
      expect(checkWorld(world)).toEqual([]);
    }
    expect(owners(world)).toBeGreaterThan(start);
    // Never more than its pens hold.
    expect(world.markets[storeId].pens!.length).toBeLessThanOrEqual(CREATURE_STORE_RULES.pens);
    // Nobody carries more than 6, and nobody in a new world has one above level 10.
    for (const [id, p] of Object.entries(world.people)) {
      if (id === PLAYER_ID || p.role === 'catcher') continue;
      expect((p.creatures ?? []).length).toBeLessThanOrEqual(MAX_PARTY_SIZE);
      for (const c of p.creatures ?? []) expect(c.level).toBeLessThanOrEqual(10);
    }
  }, 120_000);
});
