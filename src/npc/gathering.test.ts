import { describe, expect, it } from 'vitest';
import { fromJustOffScreen, GATHER_MS, gatherPace } from './gathering';

const path = Array.from({ length: 30 }, (_, x) => ({ x, y: 0 }));

describe('gathering for a scene', () => {
  it('starts someone far away from just off screen, and leaves someone in sight where they are', () => {
    expect(fromJustOffScreen(path, (t) => t.x >= 20)[0]).toEqual({ x: 19, y: 0 });
    expect(fromJustOffScreen(path, () => true)).toEqual(path);
    // Nowhere on the way is in sight: they're simply there.
    expect(fromJustOffScreen(path, () => false)).toEqual([path[29]]);
  });

  it('gets everyone there in the same short time, and nobody dawdles', () => {
    expect(gatherPace(1, 2.5)).toBe(1);
    expect(20 / (2.5 * gatherPace(20, 2.5))).toBeCloseTo(GATHER_MS / 1000);
  });
});
