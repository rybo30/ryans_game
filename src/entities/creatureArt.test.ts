import { describe, expect, it } from 'vitest';
import { CREATURES, FINALISTS, HYBRIDS, LEGENDARIES } from '../creatures/creatures';
import { DRAWN_SPECIES } from './creatureArt';

describe('creature drawings', () => {
  it.each(['fire', 'water', 'earth', 'air'] as const)('draws every %s creature', (type) => {
    const ids = CREATURES.filter((c) => c.type === type).map((c) => c.id);
    const missing = ids.filter((id) => !DRAWN_SPECIES.includes(id));
    expect(missing).toEqual([]);
  });

  it('only lists species that exist', () => {
    const ids = new Set([...CREATURES, ...LEGENDARIES, ...HYBRIDS, ...FINALISTS].map((c) => c.id));
    for (const c of [...LEGENDARIES, ...HYBRIDS, ...FINALISTS]) expect(DRAWN_SPECIES).toContain(c.id);
    expect(DRAWN_SPECIES.filter((id) => !ids.has(id))).toEqual([]);
  });
});
