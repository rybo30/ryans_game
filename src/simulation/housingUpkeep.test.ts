import { describe, expect, it } from 'vitest';
import { HOME_RULES } from '../config/economy';
import { checkMoney, checkWorld } from './healthChecks';
import { createWorldState, endDay, type WorldState } from './world';

/**
 * Housing on the chain engine (the user, 2026-12-10): a share of every rent (and of a home owner's roof) goes into the
 * county's upkeep pot, which its builder firms lay as loads of upkeep work the next day.
 */
describe('housing upkeep (the user, 2026-12-10)', () => {
  const sum = (pots: Record<string, number> | undefined) => Object.values(pots ?? {}).reduce((a, b) => a + b, 0);

  it('rents fill the county pot, builders lay it, and no money appears or vanishes', () => {
    let world: WorldState = createWorldState(1);
    const days: number[] = [];
    const builderLoads: number[] = [];
    for (let d = 0; d < 40; d++) {
      const ended = endDay(world);
      // Every coin is somewhere: the pot is counted in the world's money like the food money.
      expect(checkMoney(world, ended.world, ended.money)).toBeNull();
      world = ended.world;
      days.push(sum(world.upkeep));
      builderLoads.push(Object.values(world.markets).filter((m) => m.kind === 'builder').reduce((n, m) => n + (m.handled ?? 0), 0));
    }
    expect(HOME_RULES.upkeepSharePercent).toBe(30);
    // The pot fills from the first day's rents...
    expect(days[0]).toBeGreaterThan(0);
    // ...and builders work through it: once firms are open they lay loads, and the pot doesn't just pile up day after day.
    expect(Math.max(...builderLoads)).toBeGreaterThan(0);
    expect(days[days.length - 1]).toBeLessThan(days[0] * 40);
    expect(checkWorld(world)).toEqual([]);
  }, 120_000);
});
