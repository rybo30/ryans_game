import { describe, expect, it } from 'vitest';
import { buildingsInWorld } from '../world/worldMap';
import { scoreCareerChoice } from './careerSimulation';
import { caughtCreature, catchesSomething, CATCHER_RULES, catchingScore, foodForTrip } from './catcherSimulation';
import { createCreatureStore, CREATURE_STORE_RULES } from './creatureStoreSimulation';
import { checkMoney, checkWorld } from './healthChecks';
import { PLAYER_ID, townOfBuilding } from './people';
import { withPlayer } from './playerActions';
import { createWorldState, describeWorldEvent, endDay, type WorldEvent, type WorldState } from './world';

const rolls = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};

describe('catching, on paper', () => {
  it('catches 40% of trips with store food, 20% with scraps', () => {
    expect(catchesSomething(true, () => 0.39)).toBe(true);
    expect(catchesSomething(true, () => 0.4)).toBe(false);
    expect(catchesSomething(false, () => 0.19)).toBe(true);
    expect(catchesSomething(false, () => 0.2)).toBe(false);
  });

  it('brings back a level 4 wild creature of any species, at full health', () => {
    const caught = [0, 0.5, 0.99].map((r) => caughtCreature(() => r));
    expect(new Set(caught.map((c) => c.speciesId)).size).toBe(3);
    for (const c of caught) expect(c).toMatchObject({ level: 4, attack: 4, health: 4, exp: 0 });
  });

  it('buys any of the four foods', () => {
    expect([0, 0.3, 0.6, 0.99].map((r) => foodForTrip(() => r))).toEqual(['fire-food', 'water-food', 'earth-food', 'air-food']);
  });

  it('appeals to the bold, and only where there is a creature store to sell to', () => {
    expect(catchingScore(0.9)).toBeGreaterThan(catchingScore(0.1));
    const person = { name: 'x', role: 'unemployed' as const, bank: 0, homeless: false, homeId: null, townId: 'crestview', traits: { ambition: 0.5, ruthlessness: 0.5, nerve: 0.8 }, notoriety: 0, jailedUntil: null };
    expect(scoreCareerChoice(person)['go-catching']).toBe(0);
    expect(scoreCareerChoice(person, true)['go-catching']).toBe(catchingScore(0.8));
  });
});

/** A world with a creature store in a town, and a catcher living there. */
function worldWithCatcher(): { world: WorldState; storeId: string; catcherId: string } {
  const start = withPlayer(createWorldState(3));
  const used = new Set(Object.values(start.markets).map((m) => m.buildingId));
  for (const townId of start.towns) {
    const front = buildingsInWorld(townId, start.built ?? {}).find((b) => b.kind === 'storefront' && !used.has(b.id));
    const owner = Object.values(start.markets).find((m) => m.kind === 'shop' && townOfBuilding(m.buildingId) === townId)?.ownerId;
    const catcherId = Object.keys(start.people)
      .sort()
      .find((id) => id !== PLAYER_ID && start.people[id].townId === townId && start.people[id].role === 'unemployed');
    if (!front || !owner || !catcherId) continue;
    const storeId = `${townId}-creature-store-1`;
    const people = { ...start.people, [catcherId]: { ...start.people[catcherId], role: 'catcher' as const, bank: start.people[catcherId].bank + 30 } };
    return { world: { ...start, people, markets: { ...start.markets, [storeId]: { ...createCreatureStore(storeId, owner, 8, front.id), cash: 200 } } }, storeId, catcherId };
  }
  throw new Error('no town with an empty storefront, a shop and someone out of work');
}

describe('catchers in the world', () => {
  it('buy food, catch creatures and sell them to the store; money only changes hands', () => {
    const { world: start, catcherId, storeId } = worldWithCatcher();
    let world = start;
    let customers = 0;
    for (let day = 0; day < 10; day++) {
      const ended = endDay(world);
      expect(checkMoney(world, ended.world, ended.money)).toBeNull();
      expect(checkWorld(ended.world)).toEqual([]);
      customers += ended.world.markets[storeId]?.regulars ?? 0;
      world = ended.world;
    }
    expect(customers).toBeGreaterThan(0);
    // What they caught is in the pens, still in their hands, or already bought by someone.
    const pets = (w: WorldState) => Object.entries(w.people).filter(([id]) => id !== catcherId && id !== PLAYER_ID).reduce((n, [, p]) => n + (p.creatures?.length ?? 0), 0);
    const caught = (world.markets[storeId].pens?.length ?? 0) + (world.people[catcherId].creatures?.length ?? 0) + pets(world) - pets(start);
    expect(caught).toBeGreaterThan(0);
  });

  it('keep what no store has room for, and stay home with their hands full', () => {
    const { world, catcherId } = worldWithCatcher();
    // Level 90s, which nobody can afford, fill every store's pens.
    const full = Array.from({ length: CREATURE_STORE_RULES.pens }, () => ({ ...caughtCreature(() => 0), level: 90, attack: 90, health: 90 }));
    let current: WorldState = { ...world, markets: Object.fromEntries(Object.entries(world.markets).map(([id, m]) => [id, m.kind === 'creatureStore' ? { ...m, pens: full } : m])) };
    current = endDay(current).world;
    for (let day = 0; day < 6; day++) current = endDay(current).world;
    expect(current.people[catcherId].creatures!.length).toBeLessThanOrEqual(CATCHER_RULES.maxKept);
    expect(checkWorld(current)).toEqual([]);
  });

  it('are taken up by people out of work once a town has a creature store', () => {
    let world = withPlayer(createWorldState(5));
    const events: WorldEvent[] = [];
    for (let day = 0; day < 150; day++) {
      const ended = endDay(world);
      events.push(...ended.events);
      world = ended.world;
    }
    const started = events.filter((e) => e.type === 'catcher' && e.change === 'started');
    expect(started.length).toBeGreaterThan(0);
    expect(describeWorldEvent(started[0], (id) => world.people[id]?.name ?? id)).toMatch(/catch/);
    // Never more than a town supports.
    const perTown = new Map<string, number>();
    for (const p of Object.values(world.people)) if (p.role === 'catcher') perTown.set(p.townId, (perTown.get(p.townId) ?? 0) + 1);
    for (const n of perTown.values()) expect(n).toBeLessThanOrEqual(CATCHER_RULES.maxPerTown);
  }, 240_000);
});

// (rolls is kept for future fixed-roll tests.)
void rolls;
