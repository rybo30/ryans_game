import { describe, expect, it } from 'vitest';
import { CREATURES } from '../creatures/creatures';
import { DRAWN_SPECIES } from './creatureArt';

describe('creature drawings', () => {
  it.each(['fire', 'water'] as const)('draws every %s creature (hand-drawn batches so far)', (type) => {
    const ids = CREATURES.filter((c) => c.type === type).map((c) => c.id);
    const missing = ids.filter((id) => !DRAWN_SPECIES.includes(id));
    expect(missing).toEqual([]);
  });

  it('only lists species that exist', () => {
    const ids = new Set(CREATURES.map((c) => c.id));
    expect(DRAWN_SPECIES.filter((id) => !ids.has(id))).toEqual([]);
  });
});
