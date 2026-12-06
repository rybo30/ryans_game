import { describe, expect, it } from 'vitest';
import { checkWorld } from './healthChecks';
import { GUARANTEED_KINDS } from './guaranteedBusinesses';
import { createWorldState } from './world';
import { runWorld } from './worldRunner';

describe('guaranteed businesses', () => {
  it('starts every world with at least one of each guaranteed kind', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const world = createWorldState(seed, { guaranteed: true });
      for (const kind of GUARANTEED_KINDS) {
        expect(Object.values(world.markets).some((m) => m.kind === kind), `seed ${seed} has a ${kind}`).toBe(true);
      }
    }
  });

  it('starts healthy, and stays healthy for a while', () => {
    for (let seed = 1; seed <= 2; seed++) {
      const start = createWorldState(seed, { guaranteed: true });
      expect(checkWorld(start)).toEqual([]);
      expect(runWorld(start, 60).problems).toEqual([]);
    }
  }, 120_000); // runs 60 days of two worlds: about 16 seconds, too close to Vitest's 30-second default under a full run

  it('leaves the default world as it was (no guarantee)', () => {
    const plain = createWorldState(3);
    const guaranteed = createWorldState(3, { guaranteed: true });
    expect(Object.keys(guaranteed.markets).length).toBeGreaterThanOrEqual(Object.keys(plain.markets).length);
    expect(Object.values(plain.markets).some((m) => m.kind === 'vet')).toBe(false);
  });
});
