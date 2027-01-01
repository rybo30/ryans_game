import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { createCreatureStore, storePrice } from './creatureStoreSimulation';
import { gangBeast, guardFor, guardReady } from './guardSimulation';
import { checkWorld } from './healthChecks';
import { isPlayer } from './people';
import { createWorldState, endDay, type WorldEvent, type WorldState } from './world';

const beast = (level: number, speciesId = 'rhino'): Creature => ({ speciesId, level, attack: level, health: level });

/** A world with a gang racket on an NPC's business, due for collection today, the business guarded by `guard`. */
function guardedWorld(guard: Creature, memberBeast: Creature | null): { world: WorldState; gangId: string; marketId: string } {
  const world = createWorldState(2);
  const gangId = Object.keys(world.gangs).sort().find((id) => Object.keys(world.gangs[id].rackets).some((m) => world.markets[m] && !isPlayer(world.markets[m].ownerId)))!;
  const gang = world.gangs[gangId];
  const marketId = Object.keys(gang.rackets).sort().find((m) => world.markets[m] && !isPlayer(world.markets[m].ownerId))!;
  const people = { ...world.people };
  // Whichever members go collecting bring this beast (or none).
  for (const id of gang.memberIds) if (people[id]) people[id] = { ...people[id], creatures: memberBeast ? [memberBeast] : [] };
  return {
    world: {
      ...world,
      people,
      markets: { ...world.markets, [marketId]: { ...world.markets[marketId], guard, wrecked: false } },
      // (2026-12-10: a gang asks 10% of what the business earned since its last visit, so it has seen 500 earned: a demand of 50.)
      gangs: { ...world.gangs, [gangId]: { ...gang, rackets: { ...gang.rackets, [marketId]: { ...gang.rackets[marketId], nextCollectionDay: world.day, incomeSeen: 500, demand: 50 } } } },
    },
    gangId,
    marketId,
  };
}

const fightsAt = (events: WorldEvent[], marketId: string) => events.filter((e) => e.type === 'guard-fight' && e.marketId === marketId);

describe('guards, on paper', () => {
  it('the collectors set the strongest beast on its feet that either brought', () => {
    const person = (creatures: Creature[]) => ({ jailedUntil: null, creatures }) as never;
    const people = { a: person([beast(3)]), b: person([beast(6), { ...beast(9), health: 0 }]), c: person([beast(20)]) };
    expect(gangBeast(['a', 'b'], people)).toEqual({ memberId: 'b', index: 0, creature: beast(6) });
    expect(gangBeast(['a'], { a: person([]) })).toBeNull();
  });

  it('an owner picks the strongest guard they can comfortably afford (half their savings), of any level, but never their own', () => {
    const store = { ...createCreatureStore('s', 'o', 8, 'x/b'), pens: [beast(4), beast(9, 'dragon'), beast(12)], consigned: [{ creature: beast(50), sellerId: 'ann', since: 1 }] };
    const twice = (c: Creature) => 2 * storePrice(c, store.pens.length);
    expect(guardFor(store, twice(beast(9)))?.creature).toEqual(beast(9, 'dragon'));
    expect(guardFor(store, twice(beast(12)))?.creature).toEqual(beast(12));
    expect(guardFor(store, 38_000)).toMatchObject({ creature: beast(50), sellerId: 'ann', price: 19_000 });
    expect(guardFor(store, 38_000, 'ann')?.creature).toEqual(beast(12));
    expect(guardFor(store, twice(beast(4)) - 1)).toBeNull();
  });

  it('only a guard on its feet can fight', () => {
    expect(guardReady(beast(4))).toBe(true);
    expect(guardReady({ ...beast(4), health: 0 })).toBe(false);
    expect(guardReady(undefined)).toBe(false);
  });
});

describe('guards in the world', () => {
  it('a gang with no beast is turned away and takes nothing', () => {
    const { world, marketId } = guardedWorld(beast(8), null);
    const { world: after, events } = endDay(world);
    expect(fightsAt(events, marketId)).toMatchObject([{ winner: 'no-beast' }]);
    expect(events.some((e) => e.type === 'protection' && e.marketId === marketId)).toBe(false);
    expect(after.markets[marketId].guard).toBeDefined();
    expect(checkWorld(after)).toEqual([]);
  }, 120_000);

  it('a strong guard beats a weak beast, and the loser pays: the gang pays the owner its demand', () => {
    const { world, gangId, marketId } = guardedWorld(beast(10), beast(2));
    const rich = { ...world, gangs: { ...world.gangs, [gangId]: { ...world.gangs[gangId], bank: 10_000 } } };
    const demand = rich.gangs[gangId].rackets[marketId].demand;
    const { world: after, events } = endDay(rich);
    // (The demand is 10% of what it earned since the last visit, today's sales included, so at least the 50 set up.)
    const [fight] = fightsAt(events, marketId);
    expect(fight).toMatchObject({ winner: 'guard' });
    expect(fight.type === 'guard-fight' && fight.paid).toBeGreaterThanOrEqual(demand);
    expect(events.some((e) => e.type === 'protection' && e.marketId === marketId)).toBe(false);
    expect(after.markets[marketId].guard).toBeDefined();
    expect(checkWorld(after)).toEqual([]);
  }, 120_000);

  it('a weak guard loses to a strong beast: the gang steals it, and the owner pays the demand, no refusing', () => {
    const { world, gangId, marketId } = guardedWorld(beast(2), beast(10));
    const ownerId = world.markets[marketId].ownerId;
    const rich = { ...world, people: { ...world.people, [ownerId]: { ...world.people[ownerId], bank: 10_000 } } };
    const demand = rich.gangs[gangId].rackets[marketId].demand;
    const { world: after, events } = endDay(rich);
    const [foughtOff] = fightsAt(events, marketId);
    expect(foughtOff).toMatchObject({ winner: 'gang' });
    expect(foughtOff.type === 'guard-fight' && foughtOff.paid).toBeGreaterThanOrEqual(demand);
    // No ordinary collection after it: the fight settled it.
    expect(events.some((e) => e.type === 'protection' && e.marketId === marketId)).toBe(false);
    expect(after.markets[marketId].guard).toBeUndefined();
    const memberId = foughtOff.type === 'guard-fight' ? foughtOff.memberId! : '';
    expect(after.gangs[gangId].memberIds).toContain(memberId);
    expect(after.people[memberId].creatures?.some((c) => c.speciesId === 'rhino' && c.level === 2)).toBe(true);
    expect(checkWorld(after)).toEqual([]);
  }, 120_000);
});
