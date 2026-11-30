import { describe, expect, it } from 'vitest';
import { pickWeighted, SeededRandom } from './random';

describe('SeededRandom', () => {
  it('gives the same sequence for the same seed', () => {
    const a = new SeededRandom(1234);
    const b = new SeededRandom(1234);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('gives different sequences for different seeds', () => {
    const a = new SeededRandom(1);
    const b = new SeededRandom(2);
    expect(a.next()).not.toEqual(b.next());
  });

  it('returns numbers from 0 up to (not including) 1', () => {
    const random = new SeededRandom(99);
    for (let i = 0; i < 1000; i++) {
      const n = random.next();
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
    }
  });

  it('continues the same sequence when restarted from its saved seed', () => {
    const original = new SeededRandom(7);
    original.next();
    original.next();
    const resumed = new SeededRandom(original.seed);
    expect(resumed.next()).toEqual(original.next());
  });
});

describe('pickWeighted', () => {
  const items = [
    { item: 'a', weight: 1 },
    { item: 'b', weight: 0 },
    { item: 'c', weight: 3 },
  ];

  it('picks by weight: a for the first quarter of rolls, c for the rest', () => {
    expect(pickWeighted(items, () => 0)).toBe('a');
    expect(pickWeighted(items, () => 0.24)).toBe('a');
    expect(pickWeighted(items, () => 0.25)).toBe('c');
    expect(pickWeighted(items, () => 0.999)).toBe('c');
  });

  it('never picks an item with no weight', () => {
    const random = new SeededRandom(5);
    for (let i = 0; i < 500; i++) expect(pickWeighted(items, () => random.next())).not.toBe('b');
  });

  it('returns null when nothing can be picked', () => {
    expect(pickWeighted([{ item: 'a', weight: 0 }], () => 0.5)).toBeNull();
  });
});
